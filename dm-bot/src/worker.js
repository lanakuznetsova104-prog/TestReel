// Cloudflare Worker entry point. Meta (Instagram + Facebook) webhooks post here.
import Anthropic from "@anthropic-ai/sdk";
import { handleMessage, parseCsv } from "./core.js";
import { verifySignature, parseWebhook, graphClient } from "./meta.js";
import { renderLinkPage, parseLead, buildFubLeadEvent, leadSummary, parseSubscriber, buildFubSubscribeEvent, parseReferral, buildFubReferralEvent, referralSummary, parseValuation, buildFubValuationEvent, valuationSummary, parseMapLead, buildFubMapLeadEvent, mapLeadSummary, DEFAULT_GUIDES } from "./linkpage.js";
import { sendToFub, sendAlert } from "./core.js";
import { handleSiteRoutes, loadSite } from "./site.js";

let listingsCache = { at: 0, data: [] };

export function config(env) {
  return {
    agentName: env.AGENT_NAME || "the agent",
    brokerage: env.BROKERAGE || "",
    bookingUrl: env.BOOKING_URL || "",
    reviewsUrl: env.REVIEWS_URL || "",
    newsletterUrl: env.NEWSLETTER_URL || "",
    websiteUrl: env.WEBSITE_URL || "https://thelanacollection.com",
    brandName: env.BRAND_NAME || "The Lana Collection",
    firstName: env.FIRST_NAME || "Lana",
    logoUrl: env.LOGO_URL ?? "/img/signature-white.png",
    aboutImage: env.ABOUT_IMAGE ?? "/img/about.jpg",
    brokerLogoUrl: env.BROKER_LOGO_URL ?? "/img/lana-liv-lockup.png",
    aboutUrl: env.ABOUT_URL || "",
    aboutTitle: env.ABOUT_TITLE || "",
    aboutText: env.ABOUT_TEXT || "",
    searchUrl: env.SEARCH_URL || "",
    homeValueUrl: env.HOME_VALUE_URL || "",
    photoUrl: env.PHOTO_URL ?? "/img/avatar.jpg",
    tagline: env.TAGLINE || "",
    motto: env.MOTTO || "",
    socials: {
      instagram: env.INSTAGRAM_URL ?? "",
      facebook: env.FACEBOOK_URL ?? "",
      youtube: env.YOUTUBE_URL ?? "",
      pinterest: env.PINTEREST_URL ?? "",
    },
    license: env.LICENSE_NUMBER || "",
    brandColor: env.BRAND_COLOR || "",
    leadMagnets: env.LEAD_MAGNETS ? JSON.parse(env.LEAD_MAGNETS) : [],
    guides: env.GUIDES ? JSON.parse(env.GUIDES) : DEFAULT_GUIDES,
    publicUrl: (env.PUBLIC_URL || "").replace(/\/$/, ""),
    blogUrl: env.BLOG_URL || "",
    lifeUrl: env.LIFE_URL || "",
    lifeLabel: env.LIFE_LABEL || "Lana Life",
    lifeSub: env.LIFE_SUB || "Lana Life Design",
    model: env.CLAUDE_MODEL || "claude-opus-5-5",
    effort: env.CLAUDE_EFFORT || "low",
    timeoutMs: Number(env.REPLY_TIMEOUT_MS || 20000),
    fubApiKey: (env.FUB_API_KEY || "").trim(),
    resendApiKey: env.RESEND_API_KEY || "",
    alertEmail: env.ALERT_EMAIL || "",
    alertFrom: env.ALERT_FROM || "Listing DM Bot <onboarding@resend.dev>",
    humanPauseHours: Number(env.HUMAN_PAUSE_HOURS || 12),
    botPaused: env.BOT_PAUSED === "true",
  };
}

async function loadListings(env, fetchFn) {
  if (!env.LISTINGS_CSV_URL) return [];
  if (Date.now() - listingsCache.at < 5 * 60 * 1000) return listingsCache.data;
  const res = await fetchFn(env.LISTINGS_CSV_URL);
  if (!res.ok) throw new Error(`listings ${res.status}`);
  listingsCache = { at: Date.now(), data: parseCsv(await res.text()) };
  return listingsCache.data;
}

// Which listing a post/comment is about: the sheet's post_ids column, else a keyword in the comment.
export function listingForComment(listings, mediaId, text) {
  const byPost = listings.find((l) =>
    (l.post_ids || "").split(/[\s,]+/).filter(Boolean).includes(String(mediaId))
  );
  if (byPost) return byPost.keyword || "";
  const words = String(text || "").toLowerCase();
  const byWord = listings.find((l) => l.keyword && new RegExp(`\\b${escapeRe(l.keyword.toLowerCase())}\\b`).test(words));
  return byWord ? byWord.keyword : "";
}
// "Comment CASTLE ROCK" style triggers. Each guide has comma-separated keywords
// (defaults to its area name). Matches whole words, case-insensitive.
// Only short messages ("Castle Rock", "Parker please!") trigger a guide; longer
// questions ("what's the market like in Denver?") go to the AI, which can still
// offer the guide link in its reply.
export function guideForText(guides, text) {
  const t = " " + String(text || "").toLowerCase().replace(/[^a-z0-9]+/g, " ") + " ";
  if (t.trim().split(/\s+/).length > 5) return -1;
  // The most specific (longest) matching keyword wins, so "castle rock new build"
  // picks the new-construction guide over the Castle Rock area guide.
  let best = -1, bestLen = 0;
  guides.forEach((g, i) => {
    for (const raw of String(g.keywords || g.area || "").split(",")) {
      const k = raw.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      if (k && t.includes(" " + k + " ") && k.length > bestLen) { best = i; bestLen = k.length; }
    }
  });
  return best;
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function processEvent(ev, env, deps) {
  const cfg = config(env);
  const { kv, graph, log } = deps;

  // A person on your team replied from the inbox: pause the bot for that conversation.
  if (ev.kind === "echo") {
    if (kv && ev.app_id !== String(env.META_APP_ID || "")) {
      await kv.put(`pause:${ev.user_id}`, "1", { expirationTtl: cfg.humanPauseHours * 3600 });
    }
    return { skipped: "echo" };
  }
  if (cfg.botPaused) return { skipped: "bot_paused" };

  const dedupeKey = `seen:${ev.mid || ev.comment_id}`;
  if (kv && (ev.mid || ev.comment_id)) {
    if (await kv.get(dedupeKey)) return { skipped: "duplicate" };
    await kv.put(dedupeKey, "1", { expirationTtl: 3 * 86400 });
  }
  if (kv && (await kv.get(`pause:${ev.user_id}`))) return { skipped: "human_takeover" };

  // Guide keyword: send the gated registration link right away, no AI needed.
  const guides = kv ? (await loadSite(kv, cfg)).guides : cfg.guides;
  const gi = guideForText(guides, ev.text);
  if (gi >= 0 && cfg.publicUrl) {
    const g = guides[gi];
    const link = `${cfg.publicUrl}/?guide=${gi}`;
    const text = `Here's your free ${g.title}! 🏡 Grab it here: ${link}${cfg.websiteUrl ? ` More homes and local info at ${cfg.websiteUrl}` : ""}`;
    const sent = [];
    try {
      if (ev.kind === "dm") {
        await graph.sendDm(ev.user_id, text);
        sent.push("dm");
      } else {
        await graph.privateReply(ev.comment_id, text);
        sent.push("private_reply");
        await graph.publicReply(ev.platform, ev.comment_id, "Sent! Check your DMs 📩");
        sent.push("public_reply");
      }
    } catch (e) {
      log("send_failed", e.message);
    }
    return { guide: g.area, sent };
  }

  const listings = await deps.loadListings().catch((e) => {
    log("listings_load_failed", e.message);
    return [];
  });

  let first_name = "", last_name = "", ig_username = ev.username || "";
  if (ev.kind === "dm") {
    const p = await graph.profile(ev.user_id, ev.platform);
    if (ev.platform === "instagram") {
      [first_name, ...last_name] = String(p.name || "").split(" ");
      last_name = last_name.join(" ");
      ig_username = p.username || "";
    } else {
      first_name = p.first_name || "";
      last_name = p.last_name || "";
    }
  } else if (ev.name) {
    [first_name, ...last_name] = ev.name.split(" ");
    last_name = last_name.join(" ");
  }

  const input = {
    subscriber_id: ev.user_id,
    channel: `${ev.platform}_${ev.kind === "dm" ? "dm" : "comment"}`,
    first_name,
    last_name,
    ig_username,
    message: ev.text,
    listing_keyword: ev.kind === "comment" ? listingForComment(listings, ev.media_id, ev.text) : "",
  };

  const result = await handleMessage(input, { ...cfg, guides }, {
    client: deps.client,
    fetchFn: deps.fetchFn,
    kv,
    loadListings: async () => listings,
    log,
  });

  if (result.intent === "spam" && !result.reply) return { result, sent: [] };

  const sent = [];
  try {
    if (ev.kind === "dm") {
      if (result.reply) {
        await graph.sendDm(ev.user_id, result.reply);
        sent.push("dm");
      }
    } else {
      if (result.reply) {
        await graph.privateReply(ev.comment_id, result.reply);
        sent.push("private_reply");
      }
      if (result.public_comment_reply) {
        await graph.publicReply(ev.platform, ev.comment_id, result.public_comment_reply);
        sent.push("public_reply");
      }
    }
  } catch (e) {
    log("send_failed", e.message);
  }
  return { result, sent };
}

// Send to Follow Up Boss. Never lose a lead: if FUB refuses it (or no key is set),
// keep a copy in KV for 90 days and remember the last result for /health.
async function fubSend(env, cfg, event, kind) {
  const now = new Date().toISOString();
  try {
    if (!cfg.fubApiKey) throw new Error("FUB_API_KEY not set");
    await sendToFub(fetch, cfg, event);
    await env.BOT_KV?.put("fub:last", JSON.stringify({ ok: true, at: now, kind }));
  } catch (e) {
    const msg = String(e.message || e).slice(0, 200);
    console.log("fub_failed", msg);
    await env.BOT_KV?.put("fub:last", JSON.stringify({ ok: false, at: now, kind, error: msg.replace(/[\w.+-]+@[\w.-]+/g, "[email]") })).catch(() => {});
    await env.BOT_KV?.put(`fubfail:${now}:${crypto.randomUUID().slice(0, 8)}`, JSON.stringify(event), { expirationTtl: 90 * 86400 }).catch(() => {});
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/health") return Response.json({ ok: true });

    // Built-in photos and logo (public/img), stored in KV by `npm run upload-img`.
    if (request.method === "GET" && url.pathname.startsWith("/img/")) {
      const file = url.pathname.slice(5);
      const type = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", svg: "image/svg+xml" }[file.split(".").pop().toLowerCase()];
      if (!/^[\w.-]+$/.test(file) || !type || !env.BOT_KV) return new Response("Not found", { status: 404 });
      const body = await env.BOT_KV.get(`asset:img/${file}`, { type: "arrayBuffer" });
      if (!body) return new Response("Not found", { status: 404 });
      return new Response(body, { headers: { "Content-Type": type, "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff" } });
    }

    // Link-in-bio page.
    if (request.method === "GET" && url.pathname === "/") {
      const cfg = config(env);
      const [listings, site] = await Promise.all([loadListings(env, fetch).catch(() => []), loadSite(env.BOT_KV, cfg)]);
      return new Response(renderLinkPage(cfg, listings, site), {
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=60" },
      });
    }

    // Page editor (/admin), its API, and uploaded photos (/media/...).
    if (url.pathname.startsWith("/admin") || url.pathname.startsWith("/media/")) {
      const r = await handleSiteRoutes(request, env, config(env));
      if (r) return r;
    }

    // Registration form on the link-in-bio page.
    if (request.method === "GET" && url.pathname === "/status") {
      const fub = JSON.parse((await env.BOT_KV?.get("fub:last")) || "null");
      return Response.json({ ok: true, fub_key_set: Boolean(config(env).fubApiKey), fub_last: fub }, { headers: { "Cache-Control": "no-store" } });
    }

    if (request.method === "POST" && url.pathname === "/lead") {
      const cfg = config(env);
      const { guides } = await loadSite(env.BOT_KV, cfg);
      const { lead, error } = parseLead(await request.json().catch(() => null), guides);
      if (!lead) return Response.json({ error }, { status: 400 });
      ctx.waitUntil(
        (async () => {
          await fubSend(env, cfg, buildFubLeadEvent(lead), "lead");
          if (cfg.resendApiKey && cfg.alertEmail)
            await sendAlert(fetch, cfg, {
              subject: `New registration: ${lead.name}${lead.guide ? ` (${lead.guide.area} guide)` : ""}`,
              text: leadSummary(lead),
            }).catch((e) => console.log("alert_failed", e.message));
        })()
      );
      return Response.json({ ok: true, download_url: lead.guide && /^(https:\/\/|\/media\/[a-f0-9-]{36}$)/.test(lead.guide.url || "") ? lead.guide.url : "" });
    }

    if (request.method === "POST" && url.pathname === "/valuation") {
      const cfg = config(env);
      const { val, error } = parseValuation(await request.json().catch(() => null));
      if (!val) return Response.json({ error }, { status: 400 });
      ctx.waitUntil(
        (async () => {
          await fubSend(env, cfg, buildFubValuationEvent(val), "valuation");
          if (cfg.resendApiKey && cfg.alertEmail)
            await sendAlert(fetch, cfg, { subject: `Home valuation request: ${val.name} · ${val.address}`, text: valuationSummary(val) }).catch((e) => console.log("alert_failed", e.message));
        })()
      );
      return Response.json({ ok: true });
    }

    if (request.method === "POST" && url.pathname === "/maplead") {
      const cfg = config(env);
      const { m, error } = parseMapLead(await request.json().catch(() => null));
      if (!m) return Response.json({ error }, { status: 400 });
      ctx.waitUntil(
        (async () => {
          await fubSend(env, cfg, buildFubMapLeadEvent(m), "maplead");
          if (cfg.resendApiKey && cfg.alertEmail)
            await sendAlert(fetch, cfg, { subject: `Map visitor: ${m.name}${m.area ? ` · ${m.area}` : ""}`, text: mapLeadSummary(m) }).catch((e) => console.log("alert_failed", e.message));
        })()
      );
      return Response.json({ ok: true });
    }

    if (request.method === "POST" && url.pathname === "/referral") {
      const cfg = config(env);
      const { ref, error } = parseReferral(await request.json().catch(() => null));
      if (!ref) return Response.json({ error }, { status: 400 });
      ctx.waitUntil(
        (async () => {
          await fubSend(env, cfg, buildFubReferralEvent(ref), "referral");
          if (cfg.resendApiKey && cfg.alertEmail)
            await sendAlert(fetch, cfg, { subject: `Agent referral request: ${ref.name} → ${ref.moving_to}`, text: referralSummary(ref) }).catch((e) => console.log("alert_failed", e.message));
        })()
      );
      return Response.json({ ok: true });
    }

    if (request.method === "POST" && url.pathname === "/subscribe") {
      const cfg = config(env);
      const { sub, error } = parseSubscriber(await request.json().catch(() => null));
      if (!sub) return Response.json({ error }, { status: 400 });
      ctx.waitUntil(
        (async () => {
          await fubSend(env, cfg, buildFubSubscribeEvent(sub), "subscribe");
          if (cfg.resendApiKey && cfg.alertEmail)
            await sendAlert(fetch, cfg, { subject: `Monthly news sign-up: ${sub.name || sub.email}`, text: `Name: ${sub.name}\nEmail: ${sub.email}${sub.via ? `\nCame from: ${sub.via}` : ""}` }).catch((e) => console.log("alert_failed", e.message));
        })()
      );
      return Response.json({ ok: true });
    }

    // Meta webhook verification handshake.
    if (request.method === "GET" && url.pathname === "/webhook") {
      const ok =
        url.searchParams.get("hub.mode") === "subscribe" &&
        url.searchParams.get("hub.verify_token") === env.META_VERIFY_TOKEN;
      return ok ? new Response(url.searchParams.get("hub.challenge")) : new Response("Forbidden", { status: 403 });
    }

    if (request.method === "POST" && url.pathname === "/webhook") {
      const raw = await request.text();
      if (!(await verifySignature(env.META_APP_SECRET, raw, request.headers.get("x-hub-signature-256")))) {
        return new Response("Bad signature", { status: 401 });
      }
      let body;
      try {
        body = JSON.parse(raw);
      } catch {
        return new Response("Bad JSON", { status: 400 });
      }
      const events = parseWebhook(body, [env.META_PAGE_ID, env.META_IG_USER_ID]);
      const deps = {
        client: new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1 }),
        fetchFn: fetch,
        kv: env.BOT_KV || null,
        graph: graphClient({ fetchFn: fetch, token: env.META_PAGE_TOKEN, pageId: env.META_PAGE_ID, version: env.META_GRAPH_VERSION }),
        loadListings: () => loadListings(env, fetch),
        log: (...a) => console.log(...a),
      };
      // Acknowledge Meta immediately; do the work in the background.
      ctx.waitUntil(
        Promise.all(events.map((ev) => processEvent(ev, env, deps).catch((e) => console.log("event_failed", e.message))))
      );
      return new Response("EVENT_RECEIVED");
    }

    return new Response("Not found", { status: 404 });
  },
};

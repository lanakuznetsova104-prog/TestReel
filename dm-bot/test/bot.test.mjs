import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import worker, { processEvent, listingForComment, guideForText } from "../src/worker.js";
import { parseCsv, buildSystemPrompt, buildFubEvent } from "../src/core.js";
import { parseWebhook, verifySignature } from "../src/meta.js";
import { parseLead, DEFAULT_GUIDES } from "../src/linkpage.js";

const CSV = `keyword,address,city,state,zip,price,beds,baths,sqft,status,open_house,listing_url,photo_url,post_ids,mls_number
OAK,"12 Oak St, Unit 3",Austin,TX,78701,"$650,000",3,2,1800,Active,Sat 1-3pm,https://thelanacollection.com/oak,https://img.example/oak.jpg,"17900001,123_456",MLS1
ELM,9 Elm Ave,Austin,TX,78702,$500000,2,1,1100,Pending,,https://thelanacollection.com/elm,,,MLS2
`;

function kvMock() {
  const m = new Map();
  const meta = new Map();
  return {
    m,
    get: async (k) => m.get(k) ?? null,
    put: async (k, v, o = {}) => { m.set(k, v); meta.set(k, o.metadata ?? null); },
    delete: async (k) => { m.delete(k); meta.delete(k); },
    getWithMetadata: async (k) => ({ value: m.get(k) ?? null, metadata: meta.get(k) ?? null }),
  };
}

const ENV = {
  AGENT_NAME: "Lana",
  WEBSITE_URL: "https://thelanacollection.com",
  BOOKING_URL: "https://calendly.com/example/showing",
  LISTINGS_CSV_URL: "https://sheet.example/listings.csv",
  META_APP_SECRET: "appsecret",
  META_VERIFY_TOKEN: "verifyme",
  META_PAGE_ID: "PAGE1",
  META_IG_USER_ID: "IG1",
  META_APP_ID: "APP1",
  META_PAGE_TOKEN: "pagetoken",
  ANTHROPIC_API_KEY: "sk-test",
  FUB_API_KEY: "fubkey",
  RESEND_API_KEY: "re_test",
  ALERT_EMAIL: "agent@example.com",
  PUBLIC_URL: "https://links.example",
  BLOG_URL: "https://thelanacollection.com/blog",
  LIFE_URL: "https://lanalifedesign.example",
  GUIDES: JSON.stringify([
    { area: "Castle Rock", keywords: "castle rock", title: "Castle Rock Living Guide", blurb: "b", url: "https://files.example/castle-rock.pdf" },
    { area: "Castle Pines", title: "Castle Pines Living Guide", blurb: "b", url: "https://files.example/castle-pines.pdf" },
  ]),
};

function claudeReply(obj) {
  return {
    id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-5",
    content: [{ type: "text", text: JSON.stringify(obj) }],
    stop_reason: "end_turn", stop_details: null,
    usage: { input_tokens: 10, output_tokens: 10 },
  };
}

const HOT = {
  reply: "12 Oak St is $650,000, 3 bd/2 ba. Book a showing: https://calendly.com/example/showing",
  public_comment_reply: "Just sent you a DM! 📩",
  intent: "showing_request",
  matched_listing_keyword: "OAK",
  hot_lead: true,
  needs_human: false,
  contact: { name: "Jane Doe", phone: "512-555-0100", email: "" },
};

// Global fetch mock routing every outbound call.
function installFetch(claudeObj) {
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url instanceof Request ? url.url : url);
    const body = init.body ? (typeof init.body === "string" ? init.body : await new Response(init.body).text()) : "";
    calls.push({ url: u, method: init.method || "GET", body });
    const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });
    if (u.startsWith("https://api.anthropic.com/")) return json(claudeReply(claudeObj));
    if (u.startsWith("https://sheet.example/")) return new Response(CSV);
    if (u.includes("graph.facebook.com") && (init.method || "GET") === "GET") return json({ name: "Jane Doe", username: "janed" });
    if (u.includes("graph.facebook.com")) return json({ recipient_id: "x", message_id: "m" });
    if (u.startsWith("https://api.followupboss.com/")) return json({ id: 1 });
    if (u.startsWith("https://api.resend.com/")) return json({ id: "e1" });
    return json({ error: "unexpected " + u }, 500);
  };
  return calls;
}

function sign(raw) {
  return "sha256=" + crypto.createHmac("sha256", ENV.META_APP_SECRET).update(raw).digest("hex");
}

async function runWorker(req, env = ENV) {
  const pending = [];
  const res = await worker.fetch(req, env, { waitUntil: (p) => pending.push(p) });
  await Promise.all(pending);
  return res;
}

test("CSV parsing handles quotes and commas", () => {
  const rows = parseCsv(CSV);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].address, "12 Oak St, Unit 3");
  assert.equal(rows[0].price, "$650,000");
  assert.equal(rows[0].post_ids, "17900001,123_456");
});

test("system prompt carries listings, website, fair housing rules", () => {
  const p = buildSystemPrompt({ agentName: "Lana", websiteUrl: "https://thelanacollection.com", bookingUrl: "" }, parseCsv(CSV));
  assert.match(p, /12 Oak St/);
  assert.match(p, /thelanacollection\.com/);
  assert.match(p, /FAIR HOUSING/);
  assert.match(p, /untrusted/);
});

test("comment is matched to listing by post id, then by keyword", () => {
  const l = parseCsv(CSV);
  assert.equal(listingForComment(l, "17900001", "hi"), "OAK");
  assert.equal(listingForComment(l, "999", "info on ELM please"), "ELM");
  assert.equal(listingForComment(l, "999", "nice kitchen"), "");
});

test("webhook verification handshake", async () => {
  const ok = await runWorker(new Request("https://bot/webhook?hub.mode=subscribe&hub.verify_token=verifyme&hub.challenge=42"));
  assert.equal(await ok.text(), "42");
  const bad = await runWorker(new Request("https://bot/webhook?hub.mode=subscribe&hub.verify_token=nope&hub.challenge=42"));
  assert.equal(bad.status, 403);
});

test("rejects unsigned / wrongly signed webhooks", async () => {
  const raw = JSON.stringify({ object: "instagram", entry: [] });
  const res = await runWorker(new Request("https://bot/webhook", { method: "POST", body: raw, headers: { "x-hub-signature-256": "sha256=deadbeef" } }));
  assert.equal(res.status, 401);
  assert.equal(await verifySignature("appsecret", raw, sign(raw)), true);
});

test("end to end: Instagram DM -> Claude -> DM sent, FUB lead, email alert", async () => {
  const calls = installFetch(HOT);
  const raw = JSON.stringify({
    object: "instagram",
    entry: [{ id: "IG1", messaging: [{ sender: { id: "U1" }, recipient: { id: "IG1" }, message: { mid: "mid.1", text: "Is the Oak St house available? Can I see it Saturday? 512-555-0100" } }] }],
  });
  const res = await runWorker(new Request("https://bot/webhook", { method: "POST", body: raw, headers: { "x-hub-signature-256": sign(raw) } }));
  assert.equal(res.status, 200);

  const claude = calls.find((c) => c.url.startsWith("https://api.anthropic.com/"));
  assert.ok(claude, "Claude called");
  const req = JSON.parse(claude.body);
  assert.equal(req.model, "claude-opus-5-5");
  assert.equal(req.output_config.format.type, "json_schema");
  assert.match(req.messages.at(-1).content, /Oak St house/);

  const dm = calls.find((c) => c.url.includes("/PAGE1/messages"));
  assert.ok(dm, "DM sent");
  assert.deepEqual(JSON.parse(dm.body).recipient, { id: "U1" });
  assert.match(JSON.parse(dm.body).message.text, /650,000/);

  const fub = calls.find((c) => c.url.startsWith("https://api.followupboss.com/"));
  assert.ok(fub, "FUB event created");
  const ev = JSON.parse(fub.body);
  assert.equal(ev.source, "Instagram DM");
  assert.equal(ev.person.phones[0].value, "512-555-0100");
  assert.equal(ev.property.street, "12 Oak St, Unit 3");
  assert.equal(ev.property.price, 650000);

  assert.ok(calls.find((c) => c.url.startsWith("https://api.resend.com/")), "email alert sent");
});

test("Instagram comment -> private DM + public reply, listing from post id", async () => {
  const calls = installFetch(HOT);
  const raw = JSON.stringify({
    object: "instagram",
    entry: [{ id: "IG1", changes: [{ field: "comments", value: { id: "C1", text: "Price?", from: { id: "U2", username: "buyer2" }, media: { id: "17900001" } } }] }],
  });
  await runWorker(new Request("https://bot/webhook", { method: "POST", body: raw, headers: { "x-hub-signature-256": sign(raw) } }));
  const userTurn = JSON.parse(calls.find((c) => c.url.startsWith("https://api.anthropic.com/")).body).messages.at(-1).content;
  assert.match(userTurn, /listing keyword: OAK/);
  assert.match(userTurn, /channel: instagram_comment/);
  const priv = calls.find((c) => c.url.includes("/PAGE1/messages"));
  assert.deepEqual(JSON.parse(priv.body).recipient, { comment_id: "C1" });
  assert.ok(calls.find((c) => c.url.includes("/C1/replies")), "public reply posted");
});

test("Facebook page comment -> private reply + /comments public reply", async () => {
  const calls = installFetch(HOT);
  const raw = JSON.stringify({
    object: "page",
    entry: [{ id: "PAGE1", changes: [{ field: "feed", value: { item: "comment", verb: "add", comment_id: "FC1", post_id: "123_456", parent_id: "123_456", message: "Details?", from: { id: "U3", name: "Sam Lee" } } }] }],
  });
  await runWorker(new Request("https://bot/webhook", { method: "POST", body: raw, headers: { "x-hub-signature-256": sign(raw) } }));
  assert.ok(calls.find((c) => c.url.includes("/FC1/comments")));
  assert.ok(calls.find((c) => c.url.includes("/PAGE1/messages") && JSON.parse(c.body).recipient.comment_id === "FC1"));
});

test("own comments, echoes and duplicates are not answered; human reply pauses bot", async () => {
  const calls = installFetch(HOT);
  const kv = kvMock();
  const deps = {
    client: { beta: { messages: { create: async () => claudeReply(HOT) } } },
    fetchFn: globalThis.fetch,
    kv,
    graph: { sendDm: async () => calls.push({ url: "sendDm" }), privateReply: async () => {}, publicReply: async () => {}, profile: async () => ({}) },
    loadListings: async () => parseCsv(CSV),
    log: () => {},
  };
  assert.equal(parseWebhook({ object: "instagram", entry: [{ changes: [{ field: "comments", value: { id: "C", text: "x", from: { id: "IG1" }, media: { id: "1" } } }] }] }, ["IG1"]).length, 0);

  const dm = { kind: "dm", platform: "instagram", user_id: "U9", text: "hi", mid: "m9" };
  assert.ok((await processEvent(dm, ENV, deps)).sent.includes("dm"));
  assert.equal((await processEvent(dm, ENV, deps)).skipped, "duplicate");

  await processEvent({ kind: "echo", platform: "instagram", user_id: "U9", app_id: "" }, ENV, deps); // human replied from inbox
  assert.equal((await processEvent({ ...dm, mid: "m10" }, ENV, deps)).skipped, "human_takeover");

  await processEvent({ kind: "echo", platform: "instagram", user_id: "U8", app_id: "APP1" }, ENV, deps); // bot's own echo
  assert.ok((await processEvent({ ...dm, user_id: "U8", mid: "m11" }, ENV, deps)).sent.includes("dm"));
});

test("Claude failure falls back to a safe holding reply and alerts", async () => {
  installFetch(HOT);
  const sent = [];
  const deps = {
    client: { beta: { messages: { create: async () => { throw new Error("boom"); } } } },
    fetchFn: async (u) => { sent.push(String(u)); return new Response("{}"); },
    kv: null,
    graph: { sendDm: async (_, t) => sent.push(t), privateReply: async () => {}, publicReply: async () => {}, profile: async () => ({}) },
    loadListings: async () => [],
    log: () => {},
  };
  const r = await processEvent({ kind: "dm", platform: "facebook", user_id: "U5", text: "hello", mid: "" }, ENV, deps);
  assert.equal(r.result.needs_human, true);
  assert.ok(sent.some((s) => /get back to you/.test(s)));
  assert.ok(sent.includes("https://api.resend.com/emails"));
});

test("link-in-bio page renders website, booking, active listings only, escapes HTML", async () => {
  installFetch(HOT);
  const res = await runWorker(new Request("https://bot/"), { ...ENV, TAGLINE: "<script>x</script>" });
  const html = await res.text();
  assert.match(html, /href="https:\/\/thelanacollection\.com"/);
  assert.match(html, /calendly\.com\/example\/showing/);
  assert.match(html, /12 Oak St/);
  assert.doesNotMatch(html, /9 Elm Ave/); // pending hidden
  assert.doesNotMatch(html, /<script>x<\/script>/);
  assert.match(html, /Equal Housing Opportunity/);
});

const REG = { name: "Ann Buyer", email: "ann@example.com", phone: "303-555-0199", role: "Buying", timeframe: "3–6 months", budget: "$600K–$800K", lender: "I'd like a lender recommendation", question: "How much home can I afford?", guide: "0" };

test("registration -> FUB + email, returns guide download link", async () => {
  const calls = installFetch(HOT);
  const ok = await runWorker(new Request("https://bot/lead", { method: "POST", body: JSON.stringify(REG) }));
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).download_url, "https://files.example/castle-rock.pdf");
  const fub = JSON.parse(calls.find((c) => c.url.startsWith("https://api.followupboss.com/")).body);
  assert.equal(fub.source, "Link in Bio");
  assert.ok(fub.person.tags.includes("Buyer"));
  assert.equal(fub.type, "Registration");
  assert.equal(fub.message, "How much home can I afford?");
  assert.ok(fub.person.tags.includes("Guide: Castle Rock"));
  assert.ok(fub.person.tags.includes("Timeframe: 3–6 months"));
  assert.equal(fub.person.phones[0].value, "303-555-0199");
  assert.ok(fub.person.tags.includes("Budget: $600K–$800K"));
  assert.ok(fub.person.tags.includes("Needs Lender"));
  assert.match(fub.description, /Financing: I'd like a lender recommendation/);
  const mail = JSON.parse(calls.find((c) => c.url.startsWith("https://api.resend.com/")).body);
  assert.match(mail.subject, /Castle Rock guide/);
  assert.match(mail.text, /Timeframe: 3–6 months/);
});

test("registration validation", () => {
  assert.ok(parseLead(REG, DEFAULT_GUIDES).lead);
  assert.equal(parseLead({ ...REG, company: "x" }).error, "invalid");
  assert.match(parseLead({ ...REG, phone: "" }).error, /phone/);
  assert.match(parseLead({ ...REG, email: "nope" }).error, /email/);
  assert.match(parseLead({ ...REG, role: "Hacker" }).error, /buyer/);
  assert.match(parseLead({ ...REG, timeframe: "" }).error, /timeframe/);
  assert.match(parseLead({ ...REG, question: "x" }).error, /question/);
  assert.match(parseLead({ ...REG, budget: "" }).error, /budget/);                    // buyers must give budget
  assert.match(parseLead({ ...REG, lender: "bogus" }).error, /financing/);
  assert.ok(parseLead({ ...REG, role: "Just curious", budget: "", lender: "", timeframe: "Just researching for now" }).lead);
  assert.ok(parseLead({ ...REG, role: "Buying new construction", lender: "I plan to use the builder's lender" }).lead);
});

test("guide keyword matching", () => {
  const g = JSON.parse(ENV.GUIDES);
  assert.equal(guideForText(g, "CASTLE ROCK please!"), 0);
  assert.equal(guideForText(g, "castle pines"), 1);
  assert.equal(guideForText(g, "love this kitchen"), -1);
  assert.equal(guideForText(g, "castlerocky"), -1);
  assert.equal(guideForText(g, "what is the market like in castle rock right now"), -1); // long question -> AI
  const all = DEFAULT_GUIDES;
  assert.equal(all.filter((x) => !x.category || x.category === "area").length, 11);
  assert.equal(all.filter((x) => x.category === "newbuild").length, 1);          // one complete new-construction guide
  for (const t of ["castle rock new build", "NEW BUILD", "custom home", "parker new construction"]) assert.equal(all[guideForText(all, t)].title, "The Complete Guide to New Construction South of Denver", t);
  assert.equal(all[guideForText(all, "Castle Rock")].title, "Castle Rock Living Guide");
  assert.equal(all[guideForText(all, "Highlands Ranch")].area, "Highlands Ranch");
  assert.equal(all[guideForText(all, "inglewood pls")].area, "Englewood");
  assert.equal(all[guideForText(all, "AURORA")].area, "Aurora");
});

test("comment 'Castle Rock' -> DM with gated guide link + public reply, no AI call", async () => {
  const calls = installFetch(HOT);
  const raw = JSON.stringify({
    object: "instagram",
    entry: [{ id: "IG1", changes: [{ field: "comments", value: { id: "C7", text: "Castle Rock", from: { id: "U7", username: "mover" }, media: { id: "555" } } }] }],
  });
  await runWorker(new Request("https://bot/webhook", { method: "POST", body: raw, headers: { "x-hub-signature-256": sign(raw) } }));
  assert.equal(calls.filter((c) => c.url.startsWith("https://api.anthropic.com/")).length, 0);
  const dm = JSON.parse(calls.find((c) => c.url.includes("/PAGE1/messages")).body);
  assert.deepEqual(dm.recipient, { comment_id: "C7" });
  assert.match(dm.message.text, /https:\/\/links\.example\/\?guide=0/);
  assert.ok(calls.find((c) => c.url.includes("/C7/replies")));
});

test("link page has blog, Lana Life, guides; ?guide opens form", async () => {
  installFetch(HOT);
  const html = await (await runWorker(new Request("https://bot/?guide=0"))).text();
  assert.match(html, /The Homeowner Blog/);
  assert.match(html, /Lana Life Design/);
  assert.match(html, /Castle Rock Living Guide/);
  assert.match(html, /class="track"/);                              // swipe carousel
  assert.match(html, /Learn about the neighborhood/);
  assert.match(html, /Buying new construction/);
  assert.match(html, /I plan to use the builder&#39;s lender/);
  assert.match(html, /Just researching for now/);
  const def = await (await runWorker(new Request("https://bot/"), { ...ENV, GUIDES: "" })).text();
  assert.match(def, /<h2 id="newbuilds">New Construction<\/h2>/);       // default guides include new builds
  assert.match(def, /The Complete Guide to New Construction South of Denver/);
  assert.match(def, /class="carousel single"/);                         // one block, no arrows
  assert.doesNotMatch(html, /output=embed/);                          // no map embeds
  assert.match(html, /src="\/img\/signature-white\.png"/);      // white signature on navy header
  assert.match(html, /The Lana Collection/);
  assert.match(html, /How much home can I afford\?/);
  assert.doesNotMatch(html, /castle-rock\.pdf/); // download URL never exposed before registration
});

test("FUB event for DM without contact info still tags IG handle", () => {
  const ev = buildFubEvent({}, { channel: "instagram_dm", first_name: "Jo", ig_username: "jo1", message: "hi" }, { ...HOT, contact: { name: "", phone: "", email: "" } }, null);
  assert.equal(ev.person.firstName, "Jo");
  assert.ok(ev.person.tags.includes("IG @jo1"));
  assert.equal(ev.person.emails, undefined);
});

// ---------- page editor ----------
const AENV = (kv) => ({ ...ENV, ADMIN_PASSWORD: "s3cret-pass", BOT_KV: kv });
const auth = { Authorization: "Bearer s3cret-pass" };

test("editor is off without ADMIN_PASSWORD and rejects wrong passwords", async () => {
  installFetch(HOT);
  const kv = kvMock();
  assert.equal((await runWorker(new Request("https://bot/admin/api/site"), { ...ENV, BOT_KV: kv })).status, 503);
  assert.equal((await runWorker(new Request("https://bot/admin/api/site", { headers: { Authorization: "Bearer nope" } }), AENV(kv))).status, 401);
  for (let i = 0; i < 10; i++) await runWorker(new Request("https://bot/admin/api/site", { headers: { Authorization: "Bearer x" } }), AENV(kv));
  assert.equal((await runWorker(new Request("https://bot/admin/api/site", { headers: auth }), AENV(kv))).status, 429); // locked out
  const page = await runWorker(new Request("https://bot/admin"), AENV(kvMock()));
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Page Editor/);
});

test("editor: upload photo, save links/socials/gallery, page shows them, unsafe input dropped", async () => {
  installFetch(HOT);
  const kv = kvMock();
  const env = AENV(kv);
  const png = new Uint8Array([137, 80, 78, 71, 1, 2, 3]);
  const up = await runWorker(new Request("https://bot/admin/api/media", { method: "POST", headers: { ...auth, "Content-Type": "image/png" }, body: png }), env);
  const { url } = await up.json();
  assert.match(url, /^\/media\/[a-f0-9-]{36}$/);
  const img = await runWorker(new Request("https://bot" + url), env);
  assert.equal(img.headers.get("content-type"), "image/png");
  assert.equal((await img.arrayBuffer()).byteLength, png.length);
  assert.equal((await runWorker(new Request("https://bot/admin/api/media", { method: "POST", headers: { ...auth, "Content-Type": "text/html" }, body: "<x>" }), env)).status, 415);

  const { site } = await (await runWorker(new Request("https://bot/admin/api/site", { headers: auth }), env)).json();
  site.images.headshot = url;
  site.socials.instagram = "@thelanacollection";
  site.socials.facebook = "javascript:alert(1)";
  site.socials.phone = "303.847.6425";
  site.links = [{ label: "Search Homes", sub: "All of Denver", url: "https://thelanacollection.com/search", highlight: true }, { label: "Bad", url: "javascript:alert(1)" }];
  site.gallery = [{ img: url, caption: "Castle Pines <b>Estate</b>", url: "" }, { img: "javascript:x", caption: "nope" }];
  site.colors.primary = "red;}</style><script>";
  site.sections.guides = false;
  site.videos = [{ url: "https://youtube.com/shorts/abcdefghijk", caption: "Castle Pines tour" }, { url: "https://www.instagram.com/reel/xyz", caption: "Reel" }, { url: "javascript:x" }];
  const saved = await runWorker(new Request("https://bot/admin/api/site", { method: "PUT", headers: { ...auth, "Content-Type": "application/json" }, body: JSON.stringify(site) }), env);
  assert.equal(saved.status, 200);
  const stale = await runWorker(new Request("https://bot/admin/api/site", { method: "PUT", headers: { ...auth, "Content-Type": "application/json" }, body: JSON.stringify(site) }), env);
  assert.equal(stale.status, 409);                                            // an old editor copy can't overwrite newer changes
  Object.assign(site, { savedAt: (await saved.json()).site.savedAt });

  const html = await (await runWorker(new Request("https://bot/"), env)).text();
  assert.ok(html.includes(`src="${url}"`));                                   // uploaded headshot
  assert.match(html, /href="https:\/\/www\.instagram\.com\/thelanacollection"/); // @handle -> URL
  assert.match(html, /href="tel:3038476425"/);
  assert.doesNotMatch(html, /javascript:/);
  assert.match(html, /Search Homes/);
  assert.match(html, /Castle Pines &lt;b&gt;Estate&lt;\/b&gt;/);              // caption escaped
  assert.match(html, /class="carousel gallery single"/);                     // gallery is a slider
  assert.match(html, /youtube-nocookie\.com\/embed\/abcdefghijk/);     // YouTube Short embedded
  assert.match(html, /class="video tall"/);
  assert.match(html, /href="https:\/\/www\.instagram\.com\/reel\/xyz"/); // other links become a button
  assert.match(html, /--ink:#002349/);                                         // bad color ignored
  assert.doesNotMatch(html, /id="guides"/);                                   // guides section hidden
  assert.doesNotMatch(html, /The Homeowner Blog/);                             // her link list replaced defaults

  // Replacing the headshot deletes the old upload.
  site.images.headshot = "";
  site.gallery = [];
  await runWorker(new Request("https://bot/admin/api/site", { method: "PUT", headers: { ...auth, "Content-Type": "application/json" }, body: JSON.stringify(site) }), env);
  assert.equal((await runWorker(new Request("https://bot" + url), env)).status, 404);
});

test("guides edited in the editor drive the carousel, the comment trigger and the download", async () => {
  const calls = installFetch(HOT);
  const kv = kvMock();
  const env = AENV(kv);
  const { site } = await (await runWorker(new Request("https://bot/admin/api/site", { headers: auth }), env)).json();
  assert.equal(site.guides[0].area, "Castle Rock");                    // seeded from wrangler GUIDES
  site.guides = [{ area: "Parker", title: "Parker Living Guide", blurb: "x", keywords: "parker, parker co", image: "", learnUrl: "https://thelanacollection.com/parker", url: "https://files.example/parker.pdf" }];
  await runWorker(new Request("https://bot/admin/api/site", { method: "PUT", headers: { ...auth, "Content-Type": "application/json" }, body: JSON.stringify(site) }), env);

  const html = await (await runWorker(new Request("https://bot/"), env)).text();
  assert.match(html, /Parker Living Guide/);
  assert.match(html, /href="https:\/\/thelanacollection\.com\/parker"/);
  assert.doesNotMatch(html, /parker\.pdf/);                           // PDF stays hidden until registration

  const raw = JSON.stringify({ object: "instagram", entry: [{ id: "IG1", changes: [{ field: "comments", value: { id: "C9", text: "PARKER!", from: { id: "U9", username: "m" }, media: { id: "1" } } }] }] });
  await runWorker(new Request("https://bot/webhook", { method: "POST", body: raw, headers: { "x-hub-signature-256": sign(raw) } }), env);
  const dm = JSON.parse(calls.find((c) => c.url.includes("/PAGE1/messages")).body);
  assert.match(dm.message.text, /Parker Living Guide/);

  const r = await runWorker(new Request("https://bot/lead", { method: "POST", body: JSON.stringify({ ...REG, guide: "0" }) }), env);
  assert.equal((await r.json()).download_url, "https://files.example/parker.pdf");
});

test("guide PDF uploaded in the editor is kept, hidden, and handed out after registration", async () => {
  installFetch(HOT);
  const kv = kvMock();
  const env = AENV(kv);
  const pdf = new TextEncoder().encode("%PDF-1.7 fake guide");
  const notPdf = await runWorker(new Request("https://bot/admin/api/media", { method: "POST", headers: { ...auth, "Content-Type": "application/pdf" }, body: "<html>" }), env);
  assert.equal(notPdf.status, 415);
  const { url } = await (await runWorker(new Request("https://bot/admin/api/media", { method: "POST", headers: { ...auth, "Content-Type": "application/pdf" }, body: pdf }), env)).json();
  assert.match(url, /^\/media\/[a-f0-9-]{36}$/);
  const { site } = await (await runWorker(new Request("https://bot/admin/api/site", { headers: auth }), env)).json();
  site.guides = [{ area: "Parker", title: "Parker Living Guide", blurb: "x", keywords: "parker", url, pdfName: "Parker Guide.pdf" }];
  await runWorker(new Request("https://bot/admin/api/site", { method: "PUT", headers: { ...auth, "Content-Type": "application/json" }, body: JSON.stringify(site) }), env);
  await runWorker(new Request("https://bot/admin/api/site", { method: "PUT", headers: { ...auth, "Content-Type": "application/json" }, body: JSON.stringify(site) }), env);
  const file = await runWorker(new Request("https://bot" + url), env);
  assert.equal(file.status, 200);                                     // survives saves
  assert.equal(file.headers.get("content-type"), "application/pdf");
  assert.doesNotMatch(await (await runWorker(new Request("https://bot/"), env)).text(), new RegExp(url));
  const r = await runWorker(new Request("https://bot/lead", { method: "POST", body: JSON.stringify({ ...REG, guide: "0" }) }), env);
  assert.equal((await r.json()).download_url, url);
});

test("reviews: default real reviews with stars, editable, unsafe input dropped", async () => {
  const { renderLinkPage } = await import("../src/linkpage.js");
  const { defaultSite, sanitizeSite } = await import("../src/site.js");
  const cfg = { name: "Lana", websiteUrl: "https://example.com", reviewsUrl: "https://g.page/r/abc" };
  let html = renderLinkPage(cfg, [], defaultSite(cfg));
  assert.match(html, /See What Others Are Saying/);
  assert.match(html, /aria-label="5 out of 5 stars">★★★★★/);
  assert.match(html, /Ralph C\./);
  assert.match(html, /Read all reviews on Google/);
  const site = sanitizeSite({ reviews: [{ quote: "<b>Great</b>", name: "Ann B.", stars: 9 }, { quote: "" }], reviewsUrl: "javascript:alert(1)" }, defaultSite(cfg));
  assert.equal(site.reviews.length, 1);
  assert.equal(site.reviews[0].stars, 5);
  assert.equal(site.reviewsUrl, "");
  html = renderLinkPage(cfg, [], site);
  assert.match(html, /&lt;b&gt;Great&lt;\/b&gt;/);
  assert.doesNotMatch(html, /Ralph C\./);
  assert.doesNotMatch(html, /Read all reviews on Google/);
  const withPhoto = sanitizeSite({ reviews: [{ quote: "Lovely", name: "Ann B.", img: "/media/123e4567-e89b-12d3-a456-426614174000" }, { quote: "Bad photo", img: "javascript:x" }] }, defaultSite(cfg));
  assert.equal(withPhoto.reviews[1].img, "");
  html = renderLinkPage(cfg, [], withPhoto);
  assert.match(html, /class="slide review has-photo">\s*<img class="home" src="\/media\/123e4567/);
  assert.equal((html.match(/has-photo"/g) || []).length, 1);
  html = renderLinkPage(cfg, [], sanitizeSite({ sections: { reviews: false } }, defaultSite(cfg)));
  assert.doesNotMatch(html, /id="reviews"/);
});

test("lead source: Link in Bio + channel tag, Seller tag for sellers, unknown channel ignored", async () => {
  const { parseLead, buildFubLeadEvent } = await import("../src/linkpage.js");
  const base = { name: "Sam Seller", email: "s@example.com", phone: "303-555-0100", role: "Selling", timeframe: "0–3 months", question: "What is my home worth?" };
  const { QUESTIONS } = await import("../src/linkpage.js");
  base.question = QUESTIONS[0];
  let ev = buildFubLeadEvent(parseLead({ ...base, via: "Facebook" }).lead);
  assert.equal(ev.source, "Link in Bio");
  assert.ok(ev.person.tags.includes("Seller"));
  assert.ok(ev.person.tags.includes("Via Facebook"));
  assert.match(ev.description, /Came from: Facebook/);
  ev = buildFubLeadEvent(parseLead({ ...base, via: "<script>" }).lead);
  assert.ok(!ev.person.tags.some((t) => t.startsWith("Via ")));
});

test("relocation: side-by-side guides, roles, keyword trigger, FUB tags", async () => {
  const { renderLinkPage, parseLead, buildFubLeadEvent, QUESTIONS, DEFAULT_GUIDES } = await import("../src/linkpage.js");
  const { defaultSite } = await import("../src/site.js");
  const { guideForText } = await import("../src/worker.js");
  const cfg = { name: "Lana", websiteUrl: "https://example.com", guides: DEFAULT_GUIDES, tagline: "Global Real Estate Advisor", motto: "Local roots. Global reach." };
  const html = renderLinkPage(cfg, [], defaultSite(cfg));
  assert.match(html, /Moving To or From Colorado\?/);
  const rel = html.slice(html.indexOf('id="relocation"'), html.indexOf("</section>", html.indexOf('id="relocation"')));
  assert.equal((rel.match(/class="pcard"/g) || []).length, 2);
  assert.match(html, /Relocating to Colorado/);
  assert.match(html, /class="motto"><span class="ml"><span class="ph">Local roots\.<\/span><\/span><span class="ml">Global reach\.<\/span>/);
  const area = (t) => DEFAULT_GUIDES[guideForText(DEFAULT_GUIDES, t)]?.area;
  assert.equal(area("moving to colorado"), "Moving to Colorado");
  assert.equal(area("Moving out of Colorado"), "Moving Out of Colorado");
  assert.equal(area("relocating to denver"), "Moving to Colorado");
  assert.equal(area("denver"), "Denver");
  const base = { name: "Pat Mover", email: "p@example.com", phone: "303-555-0101", timeframe: "0–3 months", question: QUESTIONS[0] };
  let ev = buildFubLeadEvent(parseLead({ ...base, role: "Moving out of Colorado" }).lead);
  assert.ok(ev.person.tags.includes("Moving Out of Colorado") && ev.person.tags.includes("Referral"));
  assert.ok(!ev.person.tags.includes("Buyer"));
  assert.equal(parseLead({ ...base, role: "Relocating to Colorado" }).error, "choose budget and financing");
  ev = buildFubLeadEvent(parseLead({ ...base, role: "Relocating to Colorado", budget: "$600K–$800K", lender: "Not sure yet" }).lead);
  assert.ok(ev.person.tags.includes("Moving to Colorado") && ev.person.tags.includes("Buyer"));
});

test("monthly news sign-up -> FUB tagged Monthly News", async () => {
  const calls = installFetch(HOT);
  const bad = await runWorker(new Request("https://bot/subscribe", { method: "POST", body: JSON.stringify({ email: "nope" }) }));
  assert.equal(bad.status, 400);
  const ok = await runWorker(new Request("https://bot/subscribe", { method: "POST", body: JSON.stringify({ name: "Ann Reader", email: "ann@example.com", via: "instagram" }) }));
  assert.equal(ok.status, 200);
  const fub = JSON.parse(calls.find((c) => c.url.startsWith("https://api.followupboss.com/")).body);
  assert.equal(fub.source, "Link in Bio");
  assert.ok(fub.person.tags.includes("Monthly News") && fub.person.tags.includes("Via Instagram"));
  assert.equal(fub.person.emails[0].value, "ann@example.com");
});

test("out-of-state agent request -> FUB Referral Out with destination, timing, price", async () => {
  const calls = installFetch(HOT);
  const body = { name: "Pat Mover", email: "p@example.com", phone: "303-555-0101", moving_to: "Austin, TX", timeframe: "3–6 months", price: "$750,000", plan: "Buying", selling: "Yes", address: "123 Main St, Castle Rock, CO 80104", priorities: ["Local market expert", "Fast-acting", "not-a-choice"], note: "Two dogs, need a yard.", via: "facebook" };
  const bad = await runWorker(new Request("https://bot/referral", { method: "POST", body: JSON.stringify({ ...body, moving_to: "" }) }));
  assert.equal(bad.status, 400);
  const noAddr = await runWorker(new Request("https://bot/referral", { method: "POST", body: JSON.stringify({ ...body, address: "" }) }));
  assert.equal(noAddr.status, 400);
  const ok = await runWorker(new Request("https://bot/referral", { method: "POST", body: JSON.stringify(body) }));
  assert.equal(ok.status, 200);
  const fub = JSON.parse(calls.find((c) => c.url.startsWith("https://api.followupboss.com/")).body);
  assert.equal(fub.source, "Link in Bio");
  assert.match(fub.message, /Austin, TX · 3–6 months · \$750,000 · Buying · wants: Local market expert, Fast-acting · also selling in Colorado: 123 Main St, Castle Rock/);
  assert.equal(fub.property.street, "123 Main St, Castle Rock, CO 80104");
  for (const t of ["Referral Out", "Moving Out of Colorado", "Seller", "Via Facebook"]) assert.ok(fub.person.tags.includes(t), t);
  const { renderLinkPage, DEFAULT_GUIDES } = await import("../src/linkpage.js");
  const { defaultSite } = await import("../src/site.js");
  const cfg = { name: "Lana", websiteUrl: "https://example.com", guides: DEFAULT_GUIDES };
  const html = renderLinkPage(cfg, [], defaultSite(cfg));
  assert.equal((html.match(/data-referral="out">Request a trusted agent in your new state/g) || []).length, 1);
  assert.equal((html.match(/data-referral="in">Request a trusted agent in your current state/g) || []).length, 1);
  assert.match(html, /Request a trusted agent in your new state/);
  assert.match(html, /Are you selling your Colorado home\?/);
  assert.match(html, /What matters most in your agent\?/);
  assert.equal((html.match(/name="priority"/g) || []).length, 15);
  assert.match(html, /I trust you, Lana/);
  assert.match(html, /Anything else you want Lana to know\?/);
  assert.match(fub.description, /Note: Two dogs, need a yard\./);
  assert.doesNotMatch(fub.message, /not-a-choice/);
});

test("old separate new-construction cards fold into the one complete guide; edited ones are kept", async () => {
  const { defaultSite, sanitizeSite, collapseOldNewBuilds } = await import("../src/site.js");
  const { DEFAULT_GUIDES } = await import("../src/linkpage.js");
  const cfg = { name: "Lana", websiteUrl: "https://example.com", guides: DEFAULT_GUIDES };
  const d = defaultSite(cfg);
  const oldCards = ["New Construction", "Castle Rock New Builds", "Parker New Builds", "Build a Custom Home"].map((area) => ({ area, title: area + " Guide", category: "newbuild" }));
  const saved = sanitizeSite({ guides: [{ area: "Parker", title: "Parker Living Guide" }, ...oldCards, { area: "Moving to Colorado", title: "Moving", category: "relocation" }] }, d);
  const out = collapseOldNewBuilds(saved, d);
  assert.deepEqual(out.guides.map((g) => g.category), ["area", "newbuild", "relocation"]);
  assert.equal(out.guides[1].title, "The Complete Guide to New Construction South of Denver");
  saved.guides[2].url = "https://files.example/castle-rock.pdf";                  // she added a PDF: leave her cards alone
  assert.equal(collapseOldNewBuilds(saved, d).guides.filter((g) => g.category === "newbuild").length, 4);
});

test("local guides link to Lana's neighborhood pages; a link typed in the editor wins", async () => {
  const { defaultSite, sanitizeSite, fillGuideLinks } = await import("../src/site.js");
  const { DEFAULT_GUIDES } = await import("../src/linkpage.js");
  const d = defaultSite({ name: "Lana", websiteUrl: "https://example.com", guides: DEFAULT_GUIDES });
  assert.equal(d.guides.find((g) => g.area === "Parker").learnUrl, "https://thelanacollection.com/neighborhoods/parker");
  const saved = sanitizeSite({ guides: [{ area: "Parker", title: "P" }, { area: "Castle Rock", title: "C", learnUrl: "https://example.com/mine" }, { area: "Nowhere", title: "N" }] }, d);
  const out = fillGuideLinks(saved, d).guides;
  assert.equal(out[0].learnUrl, "https://thelanacollection.com/neighborhoods/parker");
  assert.equal(out[1].learnUrl, "https://example.com/mine");
  assert.equal(out[2].learnUrl, "");
});

test("returning visitor: tagged in Follow Up Boss, page has welcome-back prefill", async () => {
  const { parseLead, buildFubLeadEvent, leadSummary, renderLinkPage, DEFAULT_GUIDES } = await import("../src/linkpage.js");
  const { defaultSite } = await import("../src/site.js");
  const base = { name: "Ann Buyer", email: "ann@example.com", phone: "303-555-0199", role: "Just curious", timeframe: "Just researching for now", question: "What are today's interest rates?" };
  const { lead } = parseLead({ ...base, returning: "1" });
  assert.ok(buildFubLeadEvent(lead).person.tags.includes("Returning Visitor"));
  assert.match(leadSummary(lead), /Returning visitor: yes/);
  assert.ok(!buildFubLeadEvent(parseLead(base).lead).person.tags.includes("Returning Visitor"));
  const cfg = { name: "Lana", websiteUrl: "https://example.com", guides: DEFAULT_GUIDES };
  const html = renderLinkPage(cfg, [], defaultSite(cfg));
  assert.match(html, /id="welcome" hidden>Welcome back/);
  assert.match(html, /name="returning"/);
});

test("moving TO Colorado: agent request in their current state -> FUB Moving to Colorado", async () => {
  const { parseReferral, buildFubReferralEvent, referralSummary } = await import("../src/linkpage.js");
  const base = { name: "Kim Mover", email: "kim@example.com", phone: "312-555-0101", moving_to: "Chicago, IL", timeframe: "In 3–6 months", price: "$900,000", plan: "Buying", selling: "Yes", address: "12 Elm St, Chicago, IL", priorities: ["Strong negotiator"], direction: "in" };
  const { ref } = parseReferral({ ...base, timeframe: (await import("../src/linkpage.js")).TIMEFRAMES[1] });
  assert.equal(ref.direction, "in");
  const ev = buildFubReferralEvent(ref);
  assert.ok(ev.person.tags.includes("Moving to Colorado") && ev.person.tags.includes("Referral Out") && ev.person.tags.includes("Selling Out of State"));
  assert.ok(!ev.person.tags.includes("Moving Out of Colorado"));
  assert.match(ev.message, /Moving to Colorado from Chicago, IL/);
  assert.equal(ev.property.state, undefined);
  assert.match(referralSummary(ref), /Moving from: Chicago, IL[\s\S]*Current home address: 12 Elm St/);
  assert.match(parseReferral({ ...base, timeframe: (await import("../src/linkpage.js")).TIMEFRAMES[1], selling: "Yes", address: "" }).error, /Current home address/);
});

test("upsizing / downsizing cards -> FUB Upsizer / Downsizer tag", async () => {
  const { parseLead, buildFubLeadEvent, leadSummary, renderLinkPage, DEFAULT_GUIDES } = await import("../src/linkpage.js");
  const { defaultSite } = await import("../src/site.js");
  const cfg = { name: "Lana", websiteUrl: "https://example.com", guides: DEFAULT_GUIDES };
  const html = renderLinkPage(cfg, [], defaultSite(cfg));
  const a = html.indexOf('id="sizers"'), q = html.indexOf('id="ask"'), r = html.indexOf('id="reviews"');
  assert.ok(a > 0 && (q < 0 || a > q) && (r < 0 || a < r), "sits after Have a Question?, before reviews");
  assert.match(html, /data-move="up">Start planning/);
  assert.match(html, /data-move="down">Start planning/);
  const base = { name: "Ann Buyer", email: "ann@example.com", phone: "303-555-0199", role: "Buying & selling", timeframe: "3–6 months", budget: "", lender: "", question: "How much home can I afford?" };
  const { BUDGETS, LENDER } = await import("../src/linkpage.js");
  const up = parseLead({ ...base, budget: BUDGETS[1], lender: LENDER[0], move: "up" }).lead;
  assert.ok(buildFubLeadEvent(up).person.tags.includes("Upsizer"));
  assert.match(leadSummary(up), /Interested in: Upsizing/);
  const noted = parseLead({ ...base, budget: BUDGETS[1], lender: LENDER[0], move: "up", note: "Need a bigger yard" }).lead;
  assert.match(leadSummary(noted), /Note: Need a bigger yard/);
  assert.match(buildFubLeadEvent(noted).message, /Upsizing · Note: Need a bigger yard/);
  assert.match(html, /id="note-wrap" hidden/);
  const down = parseLead({ ...base, budget: BUDGETS[1], lender: LENDER[0], move: "down" }).lead;
  assert.ok(buildFubLeadEvent(down).person.tags.includes("Downsizer"));
  assert.equal(parseLead({ ...base, budget: BUDGETS[1], lender: LENDER[0], move: "sideways" }).lead.move, "");
});

test("Ask a question: typed question required and sent to FUB as the message", async () => {
  const { parseLead, buildFubLeadEvent, renderLinkPage, DEFAULT_GUIDES } = await import("../src/linkpage.js");
  const { defaultSite } = await import("../src/site.js");
  const base = { name: "Ann Buyer", email: "ann@example.com", phone: "303-555-0199", role: "Selling", timeframe: "3–6 months", question: "Something else" };
  assert.match(parseLead(base).error, /type your question/);
  const { lead } = parseLead({ ...base, question_other: "What could my home sell for?" });
  assert.equal(buildFubLeadEvent(lead).message, "What could my home sell for?");
  const html = renderLinkPage({ name: "Lana", websiteUrl: "https://example.com", guides: DEFAULT_GUIDES }, [], defaultSite({ guides: DEFAULT_GUIDES }));
  assert.match(html, /Get my question answered/);
  assert.match(html, /id="q-wrap"/);
});

test("home valuation questionnaire -> FUB Seller - Home Valuation", async () => {
  const L = await import("../src/linkpage.js");
  const { defaultSite } = await import("../src/site.js");
  const cfg = { name: "Lana", websiteUrl: "https://example.com", guides: L.DEFAULT_GUIDES };
  const site = defaultSite(cfg);
  site.links = [{ label: "What Is My Home Worth?", sub: "", url: "https://example.com/home-valuation", highlight: false }];
  const html = L.renderLinkPage(cfg, [], site);
  assert.match(html, /data-valuation><span class="link-label">What Is My Home Worth\?<\/span><span class="link-sub">Get a personalized home valuation/);
  assert.match(html, /Get my personalized home valuation/);
  const good = { name: "Sam Seller", email: "sam@example.com", phone: "303-555-0111", address: "1 Main St, Castle Rock, CO 80104", beds: "4", baths: "2.5", sqft: "2,400", condition: "Needs some updates", upgrades: ["Roof", "Kitchen", "Hacked"], timing: "3–6 months", buying: "Yes", note: "Backs to open space" };
  const { val } = L.parseValuation(good);
  assert.deepEqual(val.upgrades, ["Roof", "Kitchen"]);
  const ev = L.buildFubValuationEvent(val);
  assert.ok(ev.person.tags.includes("Seller - Home Valuation") && ev.person.tags.includes("Buyer/Seller"));
  assert.equal(ev.type, "Seller Inquiry");
  assert.equal(ev.property.street, "1 Main St, Castle Rock, CO 80104");
  assert.match(ev.message, /4 bd \/ 2.5 ba · 2,400 sq ft · Needs some updates · selling 3–6 months · also buying/);
  assert.match(L.valuationSummary(val), /Recent upgrades: Roof, Kitchen/);
  assert.match(L.parseValuation({ ...good, address: "" }).error, /address/);
  assert.match(L.parseValuation({ ...good, beds: "9" }).error, /bedrooms/);
});


test("map section embeds only Google My Maps", async () => {
  const { safeMap } = await import("../src/site.js");
  assert.equal(safeMap('<iframe src="https://www.google.com/maps/d/u/0/embed?mid=abc_1&ehbc=2E312F" width="640"></iframe>'), "https://www.google.com/maps/d/u/0/embed?mid=abc_1&ehbc=2E312F");
  assert.equal(safeMap("https://evil.example/embed?mid=abc"), "");
  assert.equal(safeMap('https://www.google.com/maps/d/embed?mid=a" onload="x'), "");
});

test("several maps: viewer links become embeds, labels kept", async () => {
  const { safeMaps, mapList } = await import("../src/site.js");
  const out = safeMaps("Parks | https://www.google.com/maps/d/u/0/viewer?mid=19Our&ll=39.29%2C-104.9&z=9\n<iframe src=\"https://www.google.com/maps/d/u/0/embed?mid=1_TS&ehbc=2E312F\"></iframe>\nhttps://bad.example/x");
  assert.deepEqual(mapList(out), [
    { label: "Parks", url: "https://www.google.com/maps/d/u/0/embed?mid=19Our&ll=39.29%2C-104.9&z=9" },
    { label: "", url: "https://www.google.com/maps/d/u/0/embed?mid=1_TS&ehbc=2E312F" },
  ]);
});

test("map visitor lead: needs name, email, phone; tagged for FUB", async () => {
  const { parseMapLead, buildFubMapLeadEvent } = await import("../src/linkpage.js");
  assert.ok(parseMapLead({ name: "Ann", email: "bad", phone: "3035550111" }).error);
  const { m } = parseMapLead({ name: "Ann Lee", email: "ann@example.com", phone: "303-555-0111", area: "Castle Rock", via: "instagram" });
  const ev = buildFubMapLeadEvent(m);
  assert.equal(ev.person.firstName, "Ann");
  assert.ok(ev.person.tags.includes("Map Explorer") && ev.person.tags.includes("Area: Castle Rock"));
  const res = await (await import("../src/worker.js")).default.fetch(new Request("https://x/maplead", { method: "POST", body: JSON.stringify({ name: "Ann" }) }), {}, { waitUntil() {} });
  assert.equal(res.status, 400);
});

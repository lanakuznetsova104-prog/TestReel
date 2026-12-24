// Editable site content (the "mini Linktree/WordPress" part).
// Everything Lana can change from /admin lives in one JSON document in KV
// (key "site:v1"); photos she uploads live in KV under "media:<id>" and are
// served at /media/<id>. Anything not saved yet falls back to defaults.

export const SITE_KEY = "site:v1";
const MAX_LINKS = 20;
const MAX_GALLERY = 12;
const MAX_GUIDES = 30;
const MAX_VIDEOS = 8;
const MAX_REVIEWS = 12;
const MAX_MEDIA_BYTES = 4 * 1024 * 1024;
const MEDIA_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_PDF_BYTES = 20 * 1024 * 1024; // guide PDFs (KV values can be up to 25 MiB)
const SERVE_TYPES = new Set([...MEDIA_TYPES, "application/pdf"]);
// A guide PDF: one uploaded in the editor (/media/<id>) or an https link.
const safePdf = (u) => (/^\/media\/[a-f0-9-]{36}$/.test(String(u || "")) ? String(u) : safeHttps(u));

// Social platforms shown as icons under the name. Order = display order.
// Real Google reviews of Lana's Business Profile (excerpts, word for word,
// trimmed to whole sentences from Google's review notifications). Edit or
// replace with full text in /admin. Never add made-up reviews.
export const DEFAULT_REVIEWS = [
  { quote: "Lana and her team go out of their way to make me feel as if I am the only client they have ever had.", name: "Ralph C.", stars: 5 },
  { quote: "Lana is an amazing real estate agent! She\u2019s knowledgeable, experienced, and always has your back.", name: "Tetyana K.", stars: 5 },
  { quote: "Lana was very helpful when we were ready to buy a home.", name: "Michelle M.", stars: 5 },
  { quote: "I want to shout out about Lana Kuznetsova! She\u2019s an outstanding realtor.", name: "Roger M.", stars: 5 },
  { quote: "Lana is the best agent you can ever have.", name: "Renata D.", stars: 5 },
  { quote: "Lana is a professional and outstanding realtor.", name: "Alexandr A.", stars: 5 },
  { quote: "Lana and her team are the best!", name: "Jennifer S.", stars: 5 },
  { quote: "I had great experience working with Lana.", name: "Inna S.", stars: 5 },
];

export const SOCIALS = [
  { key: "instagram", label: "Instagram" },
  { key: "facebook", label: "Facebook" },
  { key: "youtube", label: "YouTube" },
  { key: "tiktok", label: "TikTok" },
  { key: "pinterest", label: "Pinterest" },
  { key: "linkedin", label: "LinkedIn" },
  { key: "x", label: "X" },
  { key: "zillow", label: "Zillow" },
  { key: "email", label: "Email" },
  { key: "phone", label: "Call or text" },
];

// Simple line icons (24x24, stroke = currentColor).
const P = 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';
export const ICONS = {
  instagram: `<svg viewBox="0 0 24 24" ${P}><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6" fill="currentColor"/></svg>`,
  facebook: `<svg viewBox="0 0 24 24" ${P}><path d="M14.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.5V4.4a20 20 0 0 0-2.3-.1c-2.3 0-3.8 1.4-3.8 3.9v2.3H9v3h2.5V21"/></svg>`,
  youtube: `<svg viewBox="0 0 24 24" ${P}><rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10.5 9.3v5.4l4.5-2.7z" fill="currentColor"/></svg>`,
  tiktok: `<svg viewBox="0 0 24 24" ${P}><path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.4 2.6 2.1 4.2 4.8 4.4"/></svg>`,
  pinterest: `<svg viewBox="0 0 24 24" ${P}><circle cx="12" cy="12" r="9"/><path d="M10.6 20.5l1.8-7.2"/><path d="M9.3 13.6c-.9-2.9 1-5.8 3.6-5.8 2.3 0 3.6 1.6 3.6 3.6 0 2.4-1.2 4.4-3 4.4-1 0-1.6-.8-1.4-1.8"/></svg>`,
  linkedin: `<svg viewBox="0 0 24 24" ${P}><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10.5V17M8 7.4v.1M11.5 17v-6.5M11.5 13.2c0-1.6 1-2.7 2.5-2.7s2.3 1 2.3 2.7V17"/></svg>`,
  x: `<svg viewBox="0 0 24 24" ${P}><path d="M4 4l16 16M20 4L4 20"/></svg>`,
  zillow: `<svg viewBox="0 0 24 24" ${P}><path d="M3 11l9-7 9 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M9.5 13.5h5l-5 4h5"/></svg>`,
  email: `<svg viewBox="0 0 24 24" ${P}><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6l8.5 7 8.5-7"/></svg>`,
  phone: `<svg viewBox="0 0 24 24" ${P}><path d="M5 4h3.5l1.7 4.3-2.2 1.4a11 11 0 0 0 6.3 6.3l1.4-2.2L20 15.5V19a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/></svg>`,
};

// Color presets offered in the editor. Default = LIV Sotheby's navy with champagne.
export const THEMES = [
  { name: "Navy & Champagne", primary: "#002349", accent: "#b8975a", background: "#f7f5f0" },
  { name: "Navy & White", primary: "#002349", accent: "#7f93ad", background: "#ffffff" },
  { name: "Midnight & Blush", primary: "#1c2336", accent: "#c9a29b", background: "#faf6f4" },
  { name: "Classic Black & Gold", primary: "#1a1a1a", accent: "#a8894f", background: "#faf8f4" },
];

// Defaults built from wrangler.toml vars, used until Lana saves her own.
export function defaultSite(cfg) {
  const host = (cfg.websiteUrl || "").replace(/^https:\/\//, "").replace(/\/$/, "");
  return {
    name: cfg.agentName || "",
    brand: cfg.brandName || "",
    tagline: cfg.tagline || "South Denver Real Estate",
    motto: cfg.motto || "",
    trust: cfg.trust ?? "2008 | In real estate since · 93 | Homes sold · $53.4M | In sales",
    aboutTitle: cfg.aboutTitle || "Your South Denver home, curated",
    aboutText:
      cfg.aboutText ||
      "Helping buyers and sellers across Castle Rock, Castle Pines and the south metro with design-minded guidance and local know-how.",
    aboutUrl: cfg.aboutUrl || "",
    mapTitle: "Living in South Denver",
    mapSub: "Every suburb explained. Tap a pin to explore.",
    mapUrl: "https://www.google.com/maps/d/u/0/embed?mid=1_TSuIE7xNuEZKohXqfJnL4Owv5kmoo0&ehbc=2E312F",
    brokerage: cfg.brokerage || "",
    license: cfg.license || "",
    colors: { ...THEMES[0] },
    images: {
      headshot: cfg.photoUrl || "",
      about: cfg.aboutImage || "",
      logo: cfg.logoUrl || "",
      brokerLogo: cfg.brokerLogoUrl || "",
      upsize: cfg.upsizeImage ?? "/img/upsize.jpg",
      downsize: cfg.downsizeImage ?? "/img/downsize.jpg",
    },
    socials: {
      instagram: cfg.socials?.instagram || "",
      facebook: cfg.socials?.facebook || "",
      youtube: cfg.socials?.youtube || "",
      tiktok: "",
      pinterest: cfg.socials?.pinterest || "",
      linkedin: "",
      x: "",
      zillow: "",
      email: "",
      phone: "",
    },
    links: [
      { label: "Visit My Website", sub: host, url: cfg.websiteUrl || "", highlight: true },
      { label: "Book a Strategy Call", sub: "30 minutes with Lana · pick a time that suits you", url: cfg.bookingUrl || "", highlight: false },
      { label: "The Homeowner Blog", sub: "Tips, market updates and home advice", url: cfg.blogUrl || "", highlight: false },
      { label: cfg.lifeLabel || "Lana Life", sub: cfg.lifeSub || "Lana Life Design", url: cfg.lifeUrl || "", highlight: false },
      { label: "What Is My Home Worth?", sub: "", url: cfg.homeValueUrl || "", highlight: false },
    ],
    gallery: [],
    galleryTitle: "The Collection",
    videos: [],
    videosTitle: "Watch",
    reviews: DEFAULT_REVIEWS.map((r) => ({ ...r })),
    reviewsTitle: "See What Others Are Saying",
    reviewsUrl: cfg.reviewsUrl || "",
    newsletterUrl: cfg.newsletterUrl || "",
    guides: (cfg.guides || []).map((g) => ({
      area: g.area || "",
      title: g.title || "",
      blurb: g.blurb || "",
      keywords: g.keywords || g.area || "",
      image: g.image || "",
      learnUrl: g.learnUrl || "",
      mapUrl: g.mapUrl || "",
      url: g.url || "",
      category: ["newbuild", "relocation"].includes(g.category) ? g.category : "area",
    })),
    sections: { about: true, gallery: true, videos: true, guides: true, map: true, relocation: true, newbuilds: true, listings: true, question: true, sizers: true, reviews: true, newsletter: true },
  };
}

// ---------- validation ----------
const clip = (s, n) => String(s ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
// Google My Maps embed only. Accepts the embed link, the viewer link or the whole <iframe> code.
export const safeMap = (u) => {
  let v = String(u || "").trim();
  const m = v.match(/src=["']([^"']+)["']/i); if (m) v = m[1];
  v = v.replace(/&amp;/g, "&").replace("/maps/d/u/0/viewer?", "/maps/d/u/0/embed?").replace("/maps/d/viewer?", "/maps/d/embed?");
  return /^https:\/\/www\.google\.com\/maps\/d\/(u\/\d\/)?embed\?mid=[\w-]+(&[\w=%.-]*)*$/.test(v) ? v : "";
};
// One map per line: "Label | link" or just the link. Returns clean lines.
export const safeMaps = (text) =>
  String(text || "").split(/\n+|(?=<iframe)/i).map((line) => {
    const [a, b] = line.includes("|") && !/^\s*</.test(line) ? line.split("|") : ["", line];
    const url = safeMap(b);
    return url ? (clip(a, 60) ? `${clip(a, 60)} | ${url}` : url) : "";
  }).filter(Boolean).slice(0, 6).join("\n");
export const mapList = (text) => String(text || "").split("\n").filter(Boolean).map((l) => {
  const i = l.lastIndexOf(" | "); return i > -1 ? { label: l.slice(0, i), url: l.slice(i + 3) } : { label: "", url: l };
});
const isHex = (c) => /^#[0-9a-f]{6}$/i.test(String(c || ""));
export const safeHttps = (u) => {
  const s = String(u || "").trim();
  return /^https:\/\/[^\s"'<>]+$/i.test(s) ? s.slice(0, 500) : "";
};
// Images: uploaded media, bundled /img files, or an https URL.
export const safeImg = (u) => {
  const s = String(u || "").trim();
  if (/^\/media\/[a-f0-9-]{36}$/.test(s) || /^\/img\/[a-z0-9_.-]+$/i.test(s)) return s;
  return safeHttps(s);
};
function safeSocial(key, v) {
  const s = String(v || "").trim();
  if (!s) return "";
  if (key === "email") {
    const e = s.replace(/^mailto:/i, "");
    return /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(e) ? `mailto:${e.slice(0, 120)}` : "";
  }
  if (key === "phone") {
    const d = s.replace(/^tel:/i, "").replace(/[^\d+]/g, "");
    return d.replace(/\D/g, "").length >= 7 ? `tel:${d.slice(0, 20)}` : "";
  }
  // Accept "@handle" or "handle" for Instagram/TikTok/X/Pinterest; full https URL otherwise.
  const handle = s.replace(/^@/, "");
  if (/^[a-z0-9._]{1,40}$/i.test(handle)) {
    const base = { instagram: "https://www.instagram.com/", tiktok: "https://www.tiktok.com/@", x: "https://x.com/", pinterest: "https://www.pinterest.com/", facebook: "https://www.facebook.com/", youtube: "https://www.youtube.com/@" }[key];
    if (base) return base + handle;
  }
  return safeHttps(s);
}

// Cleans whatever the editor sends. Never trusts the browser.
export function sanitizeSite(input, defaults) {
  const d = defaults;
  const i = input && typeof input === "object" ? input : {};
  const colors = i.colors || {};
  const images = i.images || {};
  const socials = i.socials || {};
  const sections = i.sections || {};
  return {
    name: clip(i.name ?? d.name, 80),
    brand: clip(i.brand ?? d.brand, 80),
    tagline: clip(i.tagline ?? d.tagline, 140),
    motto: clip(i.motto ?? d.motto, 160),
    trust: clip(i.trust ?? d.trust, 160),
    aboutTitle: clip(i.aboutTitle ?? d.aboutTitle, 120),
    aboutText: clip(i.aboutText ?? d.aboutText, 900),
    aboutUrl: safeHttps(i.aboutUrl ?? d.aboutUrl),
    mapTitle: clip(i.mapTitle ?? d.mapTitle, 80),
    mapSub: clip(i.mapSub ?? d.mapSub, 160),
    mapUrl: "mapUrl" in i ? safeMaps(i.mapUrl) : d.mapUrl,
    brokerage: clip(i.brokerage ?? d.brokerage, 120),
    license: clip(i.license ?? d.license, 60),
    colors: {
      primary: isHex(colors.primary) ? colors.primary : d.colors.primary,
      accent: isHex(colors.accent) ? colors.accent : d.colors.accent,
      background: isHex(colors.background) ? colors.background : d.colors.background,
    },
    images: {
      headshot: "headshot" in images ? safeImg(images.headshot) : d.images.headshot,
      about: "about" in images ? safeImg(images.about) : d.images.about,
      logo: "logo" in images ? safeImg(images.logo) : d.images.logo,
      brokerLogo: "brokerLogo" in images ? safeImg(images.brokerLogo) : d.images.brokerLogo,
      upsize: "upsize" in images ? safeImg(images.upsize) : d.images.upsize,
      downsize: "downsize" in images ? safeImg(images.downsize) : d.images.downsize,
    },
    socials: Object.fromEntries(SOCIALS.map(({ key }) => [key, safeSocial(key, key in socials ? socials[key] : d.socials[key])])),
    links: (Array.isArray(i.links) ? i.links : d.links)
      .slice(0, MAX_LINKS)
      .map((l) => ({ label: clip(l?.label, 80), sub: clip(l?.sub, 120), url: safeSocialOrHttps(l?.url), highlight: !!l?.highlight }))
      .filter((l) => l.label),
    gallery: (Array.isArray(i.gallery) ? i.gallery : d.gallery)
      .slice(0, MAX_GALLERY)
      .map((g) => ({ img: safeImg(g?.img), caption: clip(g?.caption, 100), url: safeHttps(g?.url) }))
      .filter((g) => g.img),
    galleryTitle: clip(i.galleryTitle ?? d.galleryTitle, 60),
    videos: (Array.isArray(i.videos) ? i.videos : d.videos)
      .slice(0, MAX_VIDEOS)
      .map((v) => ({ url: safeHttps(v?.url), caption: clip(v?.caption, 100) }))
      .filter((v) => v.url),
    videosTitle: clip(i.videosTitle ?? d.videosTitle, 60),
    reviews: (Array.isArray(i.reviews) ? i.reviews : d.reviews)
      .slice(0, MAX_REVIEWS)
      .map((r) => ({ quote: clip(r?.quote, 600), name: clip(r?.name, 60), img: safeImg(r?.img), stars: Math.min(5, Math.max(1, Math.round(Number(r?.stars) || 5))) }))
      .filter((r) => r.quote),
    reviewsTitle: clip(i.reviewsTitle ?? d.reviewsTitle, 60),
    reviewsUrl: safeHttps(i.reviewsUrl ?? d.reviewsUrl),
    newsletterUrl: safeHttps(i.newsletterUrl ?? d.newsletterUrl),
    guides: (Array.isArray(i.guides) ? i.guides : d.guides)
      .slice(0, MAX_GUIDES)
      .map((g) => ({
        area: clip(g?.area, 60),
        title: clip(g?.title, 100),
        blurb: clip(g?.blurb, 300),
        keywords: clip(g?.keywords, 600).toLowerCase(),
        image: safeImg(g?.image),
        learnUrl: safeHttps(g?.learnUrl),
        mapUrl: safeMap(g?.mapUrl),
        url: safePdf(g?.url), // the PDF: only revealed after registration
        pdfName: clip(g?.pdfName, 120),
        category: ["newbuild", "relocation"].includes(g?.category) ? g.category : "area",
      }))
      .filter((g) => g.area && g.title),
    sections: Object.fromEntries(Object.keys(d.sections).map((k) => [k, k in sections ? !!sections[k] : d.sections[k]])),
    savedAt: Number(i.savedAt) > 0 ? Math.floor(Number(i.savedAt)) : 0, // when last saved: guards against overwriting newer changes
  };
}
// Link buttons may point to a website, or be a mailto:/tel: button.
function safeSocialOrHttps(u) {
  const s = String(u || "").trim();
  if (/^mailto:/i.test(s)) return safeSocial("email", s);
  if (/^tel:/i.test(s)) return safeSocial("phone", s);
  return safeHttps(s);
}

// The 8 separate new-construction cards were replaced by one complete guide. A page saved
// before that (or re-saved from an editor tab opened before it) still lists the old cards:
// fold them into the one guide, but only while they are untouched defaults (no photo or PDF).
const OLD_NEWBUILDS = new Set(["New Construction", "Castle Rock New Builds", "Castle Pines New Builds", "Parker New Builds", "Lone Tree New Builds", "Littleton New Builds", "Aurora New Builds", "Build a Custom Home"]);
export function collapseOldNewBuilds(site, defaults) {
  const old = site.guides.filter((g) => g.category === "newbuild");
  const one = defaults.guides.find((g) => g.category === "newbuild");
  if (old.length < 2 || !one || !old.every((g) => OLD_NEWBUILDS.has(g.area) && !g.image && !g.url)) return site;
  const at = site.guides.findIndex((g) => g.category === "newbuild");
  const rest = site.guides.filter((g) => g.category !== "newbuild");
  rest.splice(site.guides.slice(0, at).filter((g) => g.category !== "newbuild").length, 0, { ...one });
  return { ...site, guides: rest };
}

// A guide with no "learn more" link borrows the built-in one for the same area
// (e.g. Parker -> thelanacollection.com/neighborhoods/parker). A link typed in the editor wins.
export function fillGuideLinks(site, defaults) {
  const pick = (key) => new Map(defaults.guides.filter((g) => g[key]).map((g) => [g.area.toLowerCase(), g[key]]));
  const learn = pick("learnUrl"), map = pick("mapUrl");
  return { ...site, guides: site.guides.map((g) => {
    const k = g.area.toLowerCase();
    return { ...g, learnUrl: g.learnUrl || learn.get(k) || "", mapUrl: g.mapUrl || map.get(k) || "" };
  }) };
}

export async function loadSite(kv, cfg) {
  const d = defaultSite(cfg);
  if (!kv) return d;
  const raw = await kv.get(SITE_KEY).catch(() => null);
  if (!raw) return d;
  try {
    return fillGuideLinks(collapseOldNewBuilds(sanitizeSite(JSON.parse(raw), d), d), d);
  } catch {
    return d;
  }
}

const mediaIds = (site) =>
  [site.images.headshot, site.images.about, site.images.logo, site.images.brokerLogo, site.images.upsize, site.images.downsize, ...site.gallery.map((g) => g.img), ...site.guides.map((g) => g.image), ...site.guides.map((g) => g.url), ...(site.reviews || []).map((r) => r.img)]
    .map((u) => /^\/media\/([a-f0-9-]{36})$/.exec(u || "")?.[1])
    .filter(Boolean);

// ---------- admin auth ----------
async function sha256(s) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
}
async function passwordOk(given, expected) {
  if (!expected || !given) return false;
  const [a, b] = await Promise.all([sha256(given), sha256(expected)]);
  let diff = 0;
  for (let k = 0; k < a.length; k++) diff |= a[k] ^ b[k];
  return diff === 0;
}
// Returns null when allowed, or a Response to send back.
async function checkAdmin(request, env) {
  if (!env.ADMIN_PASSWORD) return Response.json({ error: "Editor is off. Set the ADMIN_PASSWORD secret." }, { status: 503 });
  const kv = env.BOT_KV;
  const ip = request.headers.get("cf-connecting-ip") || "local";
  const failKey = `adminfail:${ip}`;
  const fails = kv ? Number((await kv.get(failKey)) || 0) : 0;
  if (fails >= 10) return Response.json({ error: "Too many attempts. Try again in 15 minutes." }, { status: 429 });
  const given = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (await passwordOk(given, env.ADMIN_PASSWORD)) return null;
  if (kv) await kv.put(failKey, String(fails + 1), { expirationTtl: 900 });
  return Response.json({ error: "Wrong password" }, { status: 401 });
}

// Handles /admin, /admin/api/*, /media/*. Returns a Response, or null if not ours.
export async function handleSiteRoutes(request, env, cfg) {
  const url = new URL(request.url);
  const path = url.pathname;
  const kv = env.BOT_KV;

  if (request.method === "GET" && path.startsWith("/media/")) {
    const id = path.slice(7);
    if (!/^[a-f0-9-]{36}$/.test(id) || !kv) return new Response("Not found", { status: 404 });
    const { value, metadata } = await kv.getWithMetadata(`media:${id}`, { type: "arrayBuffer" });
    if (!value) return new Response("Not found", { status: 404 });
    return new Response(value, {
      headers: {
        "Content-Type": SERVE_TYPES.has(metadata?.type) ? metadata.type : "image/jpeg",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  if (request.method === "GET" && (path === "/admin" || path === "/admin/")) {
    return new Response(renderAdmin(cfg), {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex",
        "X-Frame-Options": "DENY",
        "Referrer-Policy": "no-referrer",
      },
    });
  }

  if (!path.startsWith("/admin/api/")) return null;
  const denied = await checkAdmin(request, env);
  if (denied) return denied;
  if (!kv) return Response.json({ error: "KV storage is not set up (BOT_KV)." }, { status: 503 });
  const defaults = defaultSite(cfg);

  if (path === "/admin/api/site" && request.method === "GET") {
    return Response.json({ site: await loadSite(kv, cfg), socials: SOCIALS, themes: THEMES });
  }

  if (path === "/admin/api/site" && request.method === "PUT") {
    const body = await request.json().catch(() => null);
    if (!body) return Response.json({ error: "Bad data" }, { status: 400 });
    const before = await loadSite(kv, cfg);
    // Refuse to overwrite changes saved after this editor loaded the page (another tab,
    // another device, or a direct update). A stale KV read only ever looks older, so it passes.
    if ((before.savedAt || 0) > (Number(body.savedAt) || 0))
      return Response.json({ error: "Your page was changed somewhere else after you opened the editor (another tab, your phone, or an update from Claude). Reload this page to get the latest version, then make your change again.", conflict: true }, { status: 409 });
    const site = sanitizeSite({ ...body, savedAt: Math.max(Date.now(), (before.savedAt || 0) + 1) }, defaults);
    await kv.put(SITE_KEY, JSON.stringify(site));
    // Delete photos that were replaced or removed.
    const keep = new Set(mediaIds(site));
    await Promise.all(mediaIds(before).filter((id) => !keep.has(id)).map((id) => kv.delete(`media:${id}`)));
    return Response.json({ ok: true, site });
  }

  if (path === "/admin/api/media" && request.method === "POST") {
    const type = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const pdf = type === "application/pdf";
    if (!pdf && !MEDIA_TYPES.has(type)) return Response.json({ error: "Use a JPG, PNG or WebP photo, or a PDF for guides." }, { status: 415 });
    const buf = await request.arrayBuffer();
    if (!buf.byteLength || buf.byteLength > (pdf ? MAX_PDF_BYTES : MAX_MEDIA_BYTES))
      return Response.json({ error: pdf ? "That PDF is over 20 MB. Export it smaller (in Canva: Download, PDF Standard, compress) and try again." : "Photo is too large." }, { status: 413 });
    if (pdf && new TextDecoder().decode(new Uint8Array(buf, 0, 5)) !== "%PDF-") return Response.json({ error: "That file is not a PDF." }, { status: 415 });
    const id = crypto.randomUUID();
    await kv.put(`media:${id}`, buf, { metadata: { type } });
    return Response.json({ ok: true, url: `/media/${id}` });
  }

  return Response.json({ error: "Not found" }, { status: 404 });
}

// ---------- the editor page ----------
function renderAdmin(cfg) {
  const name = String(cfg.brandName || "Your page").replace(/[<>&"]/g, "");
  return `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Edit page · ${name}</title>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
  :root { --navy:#002349; --gold:#b8975a; --bg:#f4f2ee; --line:#dfdad1; --muted:#6c6860; --serif:"Cormorant Garamond", Georgia, serif; --sans:Inter, -apple-system, "Segoe UI", sans-serif; }
  * { box-sizing:border-box; }
  body { margin:0; background:var(--bg); color:#1d1d1d; font:400 16px/1.5 var(--sans); }
  header.bar { position:sticky; top:0; z-index:5; background:var(--navy); color:#fff; display:flex; align-items:center; gap:12px; padding:12px 18px; }
  header.bar h1 { font:600 1.35rem var(--serif); margin:0; flex:1; letter-spacing:.02em; }
  header.bar a { color:#fff; font-size:.88rem; }
  main { max-width:760px; margin:0 auto; padding:22px 16px 120px; }
  section.card { background:#fff; border:1px solid var(--line); border-radius:10px; padding:20px; margin:0 0 18px; }
  h2 { font:600 1.45rem var(--serif); margin:0 0 4px; color:var(--navy); }
  .hint { color:var(--muted); font-size:.88rem; margin:0 0 16px; }
  label { display:block; font-size:.78rem; font-weight:600; letter-spacing:.06em; text-transform:uppercase; margin:12px 0 5px; color:#333; }
  input[type=text], input[type=url], input[type=password], textarea, select { width:100%; padding:11px 12px; border:1px solid var(--line); border-radius:6px; font:inherit; background:#fcfbf9; }
  input:focus, textarea:focus { outline:2px solid var(--gold); border-color:transparent; }
  textarea { min-height:90px; resize:vertical; }
  .grid2 { display:grid; grid-template-columns:1fr 1fr; gap:0 14px; }
  button { font:600 .9rem var(--sans); border-radius:6px; cursor:pointer; padding:10px 14px; border:1px solid var(--navy); background:#fff; color:var(--navy); }
  button.primary { background:var(--navy); color:#fff; }
  button.small { padding:6px 10px; font-size:.8rem; }
  button.danger { border-color:#b5483f; color:#b5483f; }
  .frames { display:flex; gap:18px; flex-wrap:wrap; }
  .frame { position:relative; width:150px; cursor:pointer; text-align:center; }
  .frame .box { width:150px; height:150px; border:2px dashed var(--gold); border-radius:8px; background:#faf7f1 center/cover no-repeat; display:flex; align-items:center; justify-content:center; color:var(--muted); font-size:.82rem; padding:10px; }
  .frame.round .box { border-radius:50%; }
  .frame.tall .box { height:190px; }
  .frame .box.filled { border-style:solid; color:transparent; }
  .frame .cap { font-size:.8rem; font-weight:600; margin-top:6px; }
  .frame .busy { position:absolute; inset:0 0 auto 0; height:150px; display:none; align-items:center; justify-content:center; background:rgba(255,255,255,.7); font-size:.85rem; }
  .frame.loading .busy { display:flex; }
  .row { border:1px solid var(--line); border-radius:8px; padding:12px; margin:0 0 10px; background:#fcfbf9; }
  .row .tools { display:flex; gap:6px; flex-wrap:wrap; margin-top:10px; align-items:center; }
  .row .tools .sp { flex:1; }
  .pdfrow { display:flex; gap:8px; align-items:center; flex-wrap:wrap; padding:10px 12px; border:1px dashed var(--line); border-radius:6px; background:#fcfbf9; }
  .pdfrow .sp { flex:1; }
  .pdfstate { color:var(--muted); font-size:.9rem; }
  .pdfstate.ok { color:#1e6b3a; font-weight:600; }
  dialog#crop { border:0; border-radius:12px; padding:18px; max-width:calc(100vw - 24px); box-shadow:0 20px 60px rgba(0,0,0,.35); }
  dialog#crop::backdrop { background:rgba(0,20,45,.6); }
  #crop h3 { font:600 1.3rem var(--serif); color:var(--navy); margin:0 0 4px; }
  #crop .hint { margin:0 0 12px; }
  .cstage { position:relative; overflow:hidden; border-radius:6px; background:#eee; margin:0 auto; touch-action:none; cursor:grab; }
  .cstage:active { cursor:grabbing; }
  .cstage canvas { display:block; }
  .cstage.round::after { content:""; position:absolute; inset:0; border-radius:50%; box-shadow:0 0 0 999px rgba(0,20,45,.5); pointer-events:none; }
  .cstage::before { content:""; position:absolute; inset:0; border:2px solid rgba(255,255,255,.8); border-radius:inherit; pointer-events:none; z-index:1; }
  .czoom { display:flex; align-items:center; gap:10px; margin:14px 0 4px; font-size:.85rem; color:var(--muted); }
  .czoom input { flex:1; accent-color:var(--navy); }
  .cbtns { display:flex; gap:10px; justify-content:flex-end; margin-top:12px; }
  .pdflink summary { cursor:pointer; color:var(--muted); font-size:.85rem; margin-top:8px; }
  .check { display:flex; align-items:center; gap:8px; text-transform:none; letter-spacing:0; font-weight:500; font-size:.9rem; margin:0; }
  .gal { display:grid; grid-template-columns:repeat(auto-fill, minmax(200px, 1fr)); gap:14px; }
  .gal .row { margin:0; }
  .gal .frame, .gal .frame .box { width:100%; }
  .gal .frame .box { height:auto; aspect-ratio:4/5; }
  .gal .frame .busy { height:100%; }
  .social { display:grid; grid-template-columns:120px 1fr; gap:8px; align-items:center; margin:6px 0; }
  .social span { font-size:.88rem; font-weight:600; }
  .themes { display:flex; gap:10px; flex-wrap:wrap; }
  .theme { display:flex; align-items:center; gap:8px; border:1px solid var(--line); background:#fff; color:#222; }
  .sw { width:18px; height:18px; border-radius:50%; display:inline-block; border:1px solid rgba(0,0,0,.1); }
  .colors { display:flex; gap:18px; flex-wrap:wrap; margin-top:10px; }
  .colors label { margin:0; }
  .savebar { position:fixed; left:0; right:0; bottom:0; background:#fff; border-top:1px solid var(--line); padding:12px 16px; display:flex; gap:12px; align-items:center; justify-content:center; z-index:5; }
  .status { font-size:.88rem; color:var(--muted); min-width:140px; }
  #login { max-width:380px; margin:12vh auto; }
  .err { color:#b5483f; font-size:.9rem; min-height:1.2em; }
  @media (max-width:560px) { .grid2 { grid-template-columns:1fr; } .frame, .frame .box { width:130px; } .frame .box { height:130px; } .social { grid-template-columns:96px 1fr; } }
</style></head>
<body>
<header class="bar"><h1>${name} · Page Editor</h1><a href="/" target="_blank" rel="noopener">View page ↗</a></header>

<section class="card" id="login">
  <h2>Sign in</h2>
  <p class="hint">Enter your editor password.</p>
  <form id="loginForm"><input type="password" id="pw" autocomplete="current-password" required>
  <p class="err" id="loginErr"></p><button class="primary" type="submit">Sign in</button></form>
</section>

<main id="app" hidden>
  <section class="card">
    <h2>Photos</h2>
    <p class="hint">Tap a frame to upload. You can drag and zoom to crop each photo before it's saved, and use "Crop" later to adjust it. Use your best, brightest images.</p>
    <div class="frames">
      <div class="frame round" data-img="headshot" data-aspect="1" data-round="1"><div class="box">Tap to add your headshot</div><div class="busy">Uploading…</div><div class="cap">Headshot</div></div>
      <div class="frame tall" data-img="about" data-aspect="1"><div class="box">Tap to add a second photo</div><div class="busy">Uploading…</div><div class="cap">Featured photo</div></div>
      <div class="frame" data-img="logo" data-png="1"><div class="box" style="background-color:var(--navy);background-size:contain;background-origin:content-box">Tap to add a logo (white PNG)</div><div class="busy">Uploading…</div><div class="cap">Signature logo</div></div>
      <div class="frame" data-img="brokerLogo" data-png="1"><div class="box" style="background-size:contain;background-origin:content-box;background-color:#fff">Tap to add your brand + brokerage logo</div><div class="busy">Uploading…</div><div class="cap">Brand + brokerage logo</div></div>
      <div class="frame" data-img="upsize" data-aspect="1"><div class="box">Tap to add a photo</div><div class="busy">Uploading…</div><div class="cap">Upsizing card</div></div>
      <div class="frame" data-img="downsize" data-aspect="1"><div class="box">Tap to add a photo</div><div class="busy">Uploading…</div><div class="cap">Downsizing card</div></div>
    </div>
    <div class="tools" style="margin-top:10px"><button class="small" type="button" data-crop="headshot">Crop headshot</button> <button class="small" type="button" data-crop="about">Crop featured photo</button> <button class="small danger" type="button" data-clear="headshot">Remove headshot</button> <button class="small danger" type="button" data-clear="about">Remove featured photo</button> <button class="small danger" type="button" data-clear="logo">Remove logo</button> <button class="small danger" type="button" data-clear="brokerLogo">Remove brokerage logo</button> <button class="small" type="button" data-crop="upsize">Crop upsizing photo</button> <button class="small" type="button" data-crop="downsize">Crop downsizing photo</button> <button class="small danger" type="button" data-clear="upsize">Remove upsizing photo</button> <button class="small danger" type="button" data-clear="downsize">Remove downsizing photo</button></div>
  </section>

  <section class="card">
    <h2>Name &amp; About</h2>
    <div class="grid2">
      <div><label for="name">Name</label><input type="text" id="name" data-f="name" maxlength="80"></div>
      <div><label for="brand">Brand</label><input type="text" id="brand" data-f="brand" maxlength="80"></div>
    </div>
    <label for="tagline">Tagline (small line under your signature)</label><input type="text" id="tagline" data-f="tagline" maxlength="140">
    <label for="motto">Your catchy line (shown under the tagline)</label><input type="text" id="motto" data-f="motto" maxlength="160">
    <label for="trust">Trust line (under your catchy line). Separate items with " · ". For big numbers write number | label, e.g. 93 | Homes sold</label><input type="text" id="trust" data-f="trust" maxlength="160" placeholder="In real estate since 2008">
    <label for="aboutTitle">About headline</label><input type="text" id="aboutTitle" data-f="aboutTitle" maxlength="120">
    <label for="aboutText">About text</label><textarea id="aboutText" data-f="aboutText" maxlength="900"></textarea>
    <label for="aboutUrl">"More about me" link</label><input type="url" id="aboutUrl" data-f="aboutUrl" placeholder="https://">
    <label for="mapTitle">Map heading</label><input type="text" id="mapTitle" data-f="mapTitle" maxlength="80">
    <label for="mapSub">Map line under the heading</label><input type="text" id="mapSub" data-f="mapSub" maxlength="160">
    <label for="mapUrl">Google maps, one per line (paste the embed code or link from Google My Maps; add a name first like: Parks | link)</label><textarea id="mapUrl" data-f="mapUrl" rows="3"></textarea>
    <div class="grid2">
      <div><label for="brokerage">Brokerage</label><input type="text" id="brokerage" data-f="brokerage" maxlength="120"></div>
      <div><label for="license">License #</label><input type="text" id="license" data-f="license" maxlength="60"></div>
    </div>
  </section>

  <section class="card">
    <h2>Social Icons</h2>
    <p class="hint">Paste a link or just your @handle. Leave blank to hide an icon.</p>
    <div id="socials"></div>
  </section>

  <section class="card">
    <h2>Link Buttons</h2>
    <p class="hint">Your buttons, top to bottom. Use ↑ ↓ to reorder. "Highlight" makes a button navy.</p>
    <div id="links"></div>
    <button type="button" id="addLink">+ Add a button</button>
  </section>

  <section class="card">
    <h2>Luxury Home Gallery</h2>
    <p class="hint">Up to 12 photos. Add a caption (e.g. "Castle Pines Village · Just Listed") and an optional link.</p>
    <label for="galleryTitle">Gallery title</label><input type="text" id="galleryTitle" data-f="galleryTitle" maxlength="60">
    <div class="gal" id="gallery" style="margin-top:14px"></div>
    <p style="margin-top:14px"><button type="button" id="addPhoto">+ Add a photo</button></p>
  </section>

  <section class="card">
    <h2>Videos</h2>
    <p class="hint">Paste a YouTube link (videos or Shorts) or a Vimeo link and it plays right on your page. Instagram or TikTok links show as a "Watch" button. Tip: upload reels to YouTube Shorts too, so they play on the page.</p>
    <label for="videosTitle">Section title</label><input type="text" id="videosTitle" data-f="videosTitle" maxlength="60">
    <div id="videos" style="margin-top:14px"></div>
    <button type="button" id="addVideo">+ Add a video</button>
  </section>

  <section class="card">
    <h2>Reviews</h2>
    <p class="hint">Shown near the bottom of your page with gold stars. Copy your best Google reviews here, word for word. Use first name and last initial. Optional: tap the circle to add a photo of the home they bought (with their OK; no addresses).</p>
    <label for="reviewsTitle">Section title</label><input type="text" id="reviewsTitle" data-f="reviewsTitle" maxlength="60">
    <label for="reviewsUrl">"Read all reviews on Google" link</label><input type="text" id="reviewsUrl" data-f="reviewsUrl" maxlength="500" placeholder="https://g.page/...">
    <div id="reviews" style="margin-top:14px"></div>
    <button type="button" id="addReview">+ Add a review</button>
  </section>

  <section class="card">
    <h2>Local Guides</h2>
    <p class="hint">Each guide is one slide. Choose which carousel it shows in: Local guides or New construction. "Comment words" are what people comment or DM to get it (e.g. castle rock). The PDF link is only revealed after someone registers.</p>
    <div class="gal" id="guides"></div>
    <p style="margin-top:14px"><button type="button" id="addGuide">+ Add a guide</button></p>
  </section>

  <section class="card">
    <h2>Monthly News</h2>
    <p class="hint">A small sign-up near the bottom of your page. Sign-ups go to Follow Up Boss tagged "Monthly News". Optional: link to a past issue so people can see a sample.</p>
    <label for="newsletterUrl">"See a sample issue" link</label><input type="text" id="newsletterUrl" data-f="newsletterUrl" maxlength="500" placeholder="https://">
  </section>

  <section class="card">
    <h2>Colors</h2>
    <div class="themes" id="themes"></div>
    <div class="colors">
      <label>Main <input type="color" id="c-primary"></label>
      <label>Accent <input type="color" id="c-accent"></label>
      <label>Background <input type="color" id="c-background"></label>
    </div>
  </section>

  <section class="card">
    <h2>Sections</h2>
    <p class="hint">Show or hide parts of your page.</p>
    <label class="check"><input type="checkbox" data-s="about"> About me</label>
    <label class="check"><input type="checkbox" data-s="gallery"> Luxury home gallery</label>
    <label class="check"><input type="checkbox" data-s="videos"> Videos</label>
    <label class="check"><input type="checkbox" data-s="guides"> Local guides</label>
    <label class="check"><input type="checkbox" data-s="map"> Map</label>
    <label class="check"><input type="checkbox" data-s="relocation"> Moving to / from Colorado</label>
    <label class="check"><input type="checkbox" data-s="newbuilds"> New construction &amp; custom homes</label>
    <label class="check"><input type="checkbox" data-s="listings"> Featured listings (from your sheet)</label>
    <label class="check"><input type="checkbox" data-s="question"> "Have a question?" button</label>
    <label class="check"><input type="checkbox" data-s="sizers"> Upsizing or Downsizing?</label>
    <label class="check"><input type="checkbox" data-s="reviews"> Reviews</label>
    <label class="check"><input type="checkbox" data-s="newsletter"> Monthly news sign-up</label>
  </section>
</main>
<dialog id="crop">
  <h3>Crop your photo</h3>
  <p class="hint">Drag the photo to move it. Use the slider to zoom.</p>
  <div class="cstage" id="cropStage"><canvas id="cropCanvas"></canvas></div>
  <div class="czoom"><span>−</span><input type="range" id="cropZoom" min="1" max="4" step="0.01" value="1" aria-label="Zoom"><span>+</span></div>
  <div class="cbtns"><button type="button" id="cropCancel">Cancel</button><button type="button" class="primary" id="cropOk">Use this crop</button></div>
</dialog>

<div class="savebar" id="savebar" hidden><span class="status" id="status">All changes saved</span><button class="primary" type="button" id="save">Save &amp; publish</button></div>
<input type="file" id="file" accept="image/jpeg,image/png,image/webp" hidden>
<input type="file" id="pdf" accept="application/pdf" hidden>

<script>
(() => {
  let pw = sessionStorage.getItem("pw") || "";
  let site = null, SOCIALS = [], THEMES = [], dirty = false;
  const $ = (s) => document.querySelector(s);
  const api = async (path, opts = {}) => {
    const r = await fetch(path, { ...opts, headers: { ...(opts.headers || {}), Authorization: "Bearer " + pw } });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(data.error || "Error " + r.status), { status: r.status });
    return data;
  };
  const el = (tag, props = {}, kids = []) => { const e = document.createElement(tag); Object.assign(e, props); kids.forEach((k) => e.append(k)); return e; };
  const mark = () => { dirty = true; $("#status").textContent = "Unsaved changes"; };
  window.addEventListener("beforeunload", (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });

  async function login() {
    try {
      const data = await api("/admin/api/site");
      sessionStorage.setItem("pw", pw);
      site = data.site; SOCIALS = data.socials; THEMES = data.themes;
      $("#login").hidden = true; $("#app").hidden = false; $("#savebar").hidden = false;
      render();
    } catch (e) {
      sessionStorage.removeItem("pw");
      $("#login").hidden = false; $("#loginErr").textContent = e.message;
    }
  }
  $("#loginForm").addEventListener("submit", (e) => { e.preventDefault(); pw = $("#pw").value; login(); });
  if (pw) login();

  // Resize in the browser so phone photos (often 5-10 MB) upload fast.
  async function shrink(file, keepPng) {
    const img = await createImageBitmap(file).catch(() => null);
    if (!img) throw new Error("Could not read that photo. Try a JPG or PNG.");
    const max = 1800, s = Math.min(1, max / Math.max(img.width, img.height));
    const c = el("canvas", { width: Math.round(img.width * s), height: Math.round(img.height * s) });
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const type = keepPng ? "image/png" : "image/jpeg";
    return await new Promise((res) => c.toBlob(res, type, 0.86));
  }
  let pick = null;
  $("#file").addEventListener("change", async () => {
    const f = $("#file").files[0]; $("#file").value = "";
    if (f && pick) pick(f);
  });
  // Crop: drag to move, slider / wheel to zoom. Resolves to a JPEG blob, or null if cancelled.
  function cropper(src, aspect, round) {
    return new Promise(async (resolve, reject) => {
      const bmp = await createImageBitmap(src).catch(() => null);
      if (!bmp) return reject(new Error("Could not read that photo. Try a JPG or PNG."));
      const dlg = $("#crop"), stage = $("#cropStage"), cv = $("#cropCanvas"), zoom = $("#cropZoom"), dpr = 2;
      const W = Math.min(window.innerWidth - 60, 440), H = Math.round(W / aspect);
      stage.style.width = W + "px"; stage.style.height = H + "px"; stage.classList.toggle("round", !!round);
      cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px";
      const base = Math.max(W / bmp.width, H / bmp.height);
      let z = 1, x = 0, y = 0, drag = null, done = false;
      const clamp = () => { const s = base * z, mx = (bmp.width * s - W) / 2, my = (bmp.height * s - H) / 2; x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y)); };
      const draw = () => {
        clamp(); const ctx = cv.getContext("2d"), s = base * z * dpr;
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.drawImage(bmp, cv.width / 2 + x * dpr - bmp.width * s / 2, cv.height / 2 + y * dpr - bmp.height * s / 2, bmp.width * s, bmp.height * s);
      };
      zoom.value = "1"; zoom.oninput = () => { z = +zoom.value; draw(); };
      cv.onpointerdown = (e) => { drag = { sx: e.clientX, sy: e.clientY, x, y }; cv.setPointerCapture(e.pointerId); };
      cv.onpointermove = (e) => { if (!drag) return; x = drag.x + e.clientX - drag.sx; y = drag.y + e.clientY - drag.sy; draw(); };
      cv.onpointerup = cv.onpointercancel = () => { drag = null; };
      cv.onwheel = (e) => { e.preventDefault(); z = Math.min(4, Math.max(1, z * (e.deltaY < 0 ? 1.08 : 1 / 1.08))); zoom.value = String(z); draw(); };
      const finish = (ok) => {
        if (done) return; done = true; if (dlg.open) dlg.close();
        if (!ok) return resolve(null);
        const s = base * z, sw = W / s, sh = H / s, sx = bmp.width / 2 - x / s - sw / 2, sy = bmp.height / 2 - y / s - sh / 2;
        const k = Math.min(1, 1600 / Math.max(sw, sh)), out = el("canvas", { width: Math.round(sw * k), height: Math.round(sh * k) });
        out.getContext("2d").drawImage(bmp, sx, sy, sw, sh, 0, 0, out.width, out.height);
        out.toBlob(resolve, "image/jpeg", 0.88);
      };
      $("#cropOk").onclick = () => finish(true);
      $("#cropCancel").onclick = () => finish(false);
      dlg.oncancel = (e) => { e.preventDefault(); finish(false); };
      draw(); dlg.showModal();
    });
  }
  async function upload(frame, blob, done) {
    frame.classList.add("loading");
    try {
      const r = await api("/admin/api/media", { method: "POST", headers: { "Content-Type": blob.type }, body: blob });
      done(r.url); mark(); render();
    } catch (e) { alert(e.message); }
    finally { frame.classList.remove("loading"); }
  }
  // Pick a new photo. Logos (keepPng) skip cropping; photos get the crop step.
  function choose(frame, keepPng, done, aspect, round) {
    pick = async (f) => {
      try {
        const blob = keepPng ? await shrink(f, true) : await cropper(f, aspect || 1, round);
        if (blob) await upload(frame, blob, done);
      } catch (e) { alert(e.message); }
    };
    $("#file").click();
  }
  // Re-crop a photo that is already uploaded.
  async function recrop(frame, url, aspect, round, done) {
    if (!url) return alert("Add a photo first, then you can crop it.");
    try {
      const src = await (await fetch(url)).blob();
      const blob = await cropper(src, aspect, round);
      if (blob) await upload(frame, blob, done);
    } catch (e) { alert(e.message || "Could not open that photo."); }
  }
  let pickPdf = null;
  $("#pdf").addEventListener("change", () => { const f = $("#pdf").files[0]; $("#pdf").value = ""; if (f && pickPdf) pickPdf(f); });
  function choosePdf(btn, done) {
    pickPdf = async (f) => {
      if (f.size > 20 * 1024 * 1024) { alert("That PDF is over 20 MB. Export it smaller and try again."); return; }
      btn.disabled = true; btn.textContent = "Uploading…";
      try {
        const r = await api("/admin/api/media", { method: "POST", headers: { "Content-Type": "application/pdf" }, body: f });
        done(r.url, f.name); mark(); render();
      } catch (e) { alert(e.message); btn.disabled = false; btn.textContent = "Upload PDF"; }
    };
    $("#pdf").click();
  }
  const paint = (box, url) => { box.classList.toggle("filled", !!url); box.style.backgroundImage = url ? "url('" + url + "')" : ""; };

  function render() {
    document.querySelectorAll("[data-f]").forEach((i) => { i.value = site[i.dataset.f] || ""; i.oninput = () => { site[i.dataset.f] = i.value; mark(); }; });
    document.querySelectorAll("[data-img]").forEach((f) => {
      paint(f.querySelector(".box"), site.images[f.dataset.img]);
      f.onclick = () => choose(f, !!f.dataset.png, (u) => { site.images[f.dataset.img] = u; }, +f.dataset.aspect || 1, !!f.dataset.round);
    });
    document.querySelectorAll("[data-crop]").forEach((b) => b.onclick = () => {
      const f = document.querySelector('[data-img="' + b.dataset.crop + '"]');
      recrop(f, site.images[b.dataset.crop], +f.dataset.aspect || 1, !!f.dataset.round, (u) => { site.images[b.dataset.crop] = u; });
    });
    document.querySelectorAll("[data-clear]").forEach((b) => b.onclick = () => { site.images[b.dataset.clear] = ""; mark(); render(); });
    document.querySelectorAll("[data-s]").forEach((c) => { c.checked = !!site.sections[c.dataset.s]; c.onchange = () => { site.sections[c.dataset.s] = c.checked; mark(); }; });

    const so = $("#socials"); so.innerHTML = "";
    SOCIALS.forEach(({ key, label }) => {
      const shown = String(site.socials[key] || "").replace(/^mailto:|^tel:/, "");
      const inp = el("input", { type: "text", value: shown, placeholder: key === "email" ? "you@email.com" : key === "phone" ? "303-555-0100" : "https:// or @handle" });
      inp.oninput = () => { site.socials[key] = inp.value; mark(); };
      so.append(el("div", { className: "social" }, [el("span", { textContent: label }), inp]));
    });

    const ls = $("#links"); ls.innerHTML = "";
    site.links.forEach((l, i) => {
      const f = (k, ph) => { const x = el("input", { type: "text", value: l[k] || "", placeholder: ph }); x.oninput = () => { l[k] = x.value; mark(); }; return x; };
      const hl = el("input", { type: "checkbox", checked: !!l.highlight }); hl.onchange = () => { l.highlight = hl.checked; mark(); };
      const move = (d) => { const j = i + d; if (j < 0 || j >= site.links.length) return; [site.links[i], site.links[j]] = [site.links[j], site.links[i]]; mark(); render(); };
      ls.append(el("div", { className: "row" }, [
        el("div", { className: "grid2" }, [el("div", {}, [el("label", { textContent: "Button text" }), f("label", "e.g. Search Homes")]), el("div", {}, [el("label", { textContent: "Small line under it (optional)" }), f("sub", "")])]),
        el("label", { textContent: "Link" }), f("url", "https://"),
        el("div", { className: "tools" }, [
          el("label", { className: "check" }, [hl, " Highlight"]), el("span", { className: "sp" }),
          el("button", { type: "button", className: "small", textContent: "↑", onclick: () => move(-1) }),
          el("button", { type: "button", className: "small", textContent: "↓", onclick: () => move(1) }),
          el("button", { type: "button", className: "small danger", textContent: "Delete", onclick: () => { if (confirm("Delete this button?")) { site.links.splice(i, 1); mark(); render(); } } }),
        ]),
      ]));
    });

    const gl = $("#gallery"); gl.innerHTML = "";
    site.gallery.forEach((g, i) => {
      const box = el("div", { className: "box", textContent: "Tap to choose photo" }); paint(box, g.img);
      const fr = el("div", { className: "frame" }, [box, el("div", { className: "busy", textContent: "Uploading…" })]);
      fr.onclick = () => choose(fr, false, (u) => { g.img = u; }, 4 / 5);
      const cap = el("input", { type: "text", value: g.caption || "", placeholder: "Caption" }); cap.oninput = () => { g.caption = cap.value; mark(); };
      const url = el("input", { type: "text", value: g.url || "", placeholder: "Link (optional) https://" }); url.oninput = () => { g.url = url.value; mark(); };
      const move = (d) => { const j = i + d; if (j < 0 || j >= site.gallery.length) return; [site.gallery[i], site.gallery[j]] = [site.gallery[j], site.gallery[i]]; mark(); render(); };
      gl.append(el("div", { className: "row" }, [fr, el("label", { textContent: "Caption" }), cap, el("label", { textContent: "Link" }), url,
        el("div", { className: "tools" }, [
          el("button", { type: "button", className: "small", textContent: "←", onclick: () => move(-1) }),
          el("button", { type: "button", className: "small", textContent: "→", onclick: () => move(1) }), el("span", { className: "sp" }),
          el("button", { type: "button", className: "small", textContent: "Crop", onclick: () => recrop(fr, g.img, 4 / 5, false, (u) => { g.img = u; }) }),
          el("button", { type: "button", className: "small danger", textContent: "Remove", onclick: () => { site.gallery.splice(i, 1); mark(); render(); } }),
        ])]));
    });

    const vd = $("#videos"); vd.innerHTML = "";
    site.videos.forEach((v, i) => {
      const f = (k, ph) => { const x = el("input", { type: "text", value: v[k] || "", placeholder: ph }); x.oninput = () => { v[k] = x.value; mark(); }; return x; };
      const move = (d) => { const j = i + d; if (j < 0 || j >= site.videos.length) return; [site.videos[i], site.videos[j]] = [site.videos[j], site.videos[i]]; mark(); render(); };
      vd.append(el("div", { className: "row" }, [el("label", { textContent: "Video link" }), f("url", "https://youtube.com/..."), el("label", { textContent: "Caption" }), f("caption", "e.g. Tour: Castle Pines estate"),
        el("div", { className: "tools" }, [
          el("button", { type: "button", className: "small", textContent: "↑", onclick: () => move(-1) }),
          el("button", { type: "button", className: "small", textContent: "↓", onclick: () => move(1) }), el("span", { className: "sp" }),
          el("button", { type: "button", className: "small danger", textContent: "Delete", onclick: () => { site.videos.splice(i, 1); mark(); render(); } }),
        ])]));
    });

    const rv = $("#reviews"); rv.innerHTML = "";
    site.reviews.forEach((r, i) => {
      const q = el("textarea", { value: r.quote || "", placeholder: "What they wrote" }); q.oninput = () => { r.quote = q.value; mark(); };
      const n = el("input", { type: "text", value: r.name || "", placeholder: "e.g. Ralph C." }); n.oninput = () => { r.name = n.value; mark(); };
      const st = el("select", {}, [5, 4, 3, 2, 1].map((k) => el("option", { value: String(k), textContent: "\u2605".repeat(k) })));
      st.value = String(r.stars || 5); st.onchange = () => { r.stars = Number(st.value); mark(); };
      const move = (d) => { const j = i + d; if (j < 0 || j >= site.reviews.length) return; [site.reviews[i], site.reviews[j]] = [site.reviews[j], site.reviews[i]]; mark(); render(); };
      const box = el("div", { className: "box", textContent: "Tap to add their home (optional)" }); paint(box, r.img);
      const fr = el("div", { className: "frame round" }, [box, el("div", { className: "busy", textContent: "Uploading…" })]);
      fr.onclick = () => choose(fr, false, (u) => { r.img = u; }, 1, true);
      rv.append(el("div", { className: "row" }, [fr, el("label", { textContent: "Review" }), q, el("label", { textContent: "Name" }), n, el("label", { textContent: "Stars" }), st,
        el("div", { className: "tools" }, [
          el("button", { type: "button", className: "small", textContent: "\u2191", onclick: () => move(-1) }),
          el("button", { type: "button", className: "small", textContent: "\u2193", onclick: () => move(1) }), el("span", { className: "sp" }),
          el("button", { type: "button", className: "small", textContent: "Crop", onclick: () => recrop(fr, r.img, 1, true, (u) => { r.img = u; }) }),
          el("button", { type: "button", className: "small", textContent: "Remove photo", onclick: () => { r.img = ""; mark(); render(); } }),
          el("button", { type: "button", className: "small danger", textContent: "Delete", onclick: () => { site.reviews.splice(i, 1); mark(); render(); } }),
        ])]));
    });

    const gd = $("#guides"); gd.innerHTML = "";
    site.guides.forEach((g, i) => {
      const box = el("div", { className: "box", textContent: "Tap to add a photo behind the city name" }); paint(box, g.image);
      const fr = el("div", { className: "frame" }, [box, el("div", { className: "busy", textContent: "Uploading…" })]);
      fr.onclick = () => choose(fr, false, (u) => { g.image = u; }, 4 / 3);
      const f = (k, lbl, ph) => { const x = el(k === "blurb" ? "textarea" : "input", { value: g[k] || "", placeholder: ph || "" }); if (k !== "blurb") x.type = "text"; x.oninput = () => { g[k] = x.value; mark(); }; return [el("label", { textContent: lbl }), x]; };
      const move = (d) => { const j = i + d; if (j < 0 || j >= site.guides.length) return; [site.guides[i], site.guides[j]] = [site.guides[j], site.guides[i]]; mark(); render(); };
      const cat = el("select", {}, [el("option", { value: "area", textContent: "Local guides carousel" }), el("option", { value: "newbuild", textContent: "New construction carousel" }), el("option", { value: "relocation", textContent: "Moving to / from Colorado carousel" })]);
      cat.value = g.category || "area"; cat.onchange = () => { g.category = cat.value; mark(); };
      gd.append(el("div", { className: "row" }, [fr, el("label", { textContent: "Show in" }), cat,
        ...f("area", "Area", "Castle Rock"), ...f("title", "Guide title", "Castle Rock Living Guide"), ...f("blurb", "Short description"),
        ...f("keywords", "Comment words (comma separated)", "castle rock"), ...f("learnUrl", "Learn about the neighborhood link", "https://thelanacollection.com/..."), ...f("mapUrl", "Google map for this area (My Maps link or embed code; blank = your main map)", "https://www.google.com/maps/d/..."),
        el("label", { textContent: "Guide PDF (sent only after someone registers)" }),
        el("div", { className: "pdfrow" }, [
          el("span", { className: "pdfstate" + (g.url ? " ok" : ""), textContent: g.url ? (g.url.startsWith("/media/") ? "✓ " + (g.pdfName || "PDF uploaded") : "✓ Linked PDF") : "No PDF yet" }),
          ...(g.url ? [el("a", { href: g.url, target: "_blank", rel: "noopener", textContent: "View" })] : []),
          el("span", { className: "sp" }),
          el("button", { type: "button", className: "small", textContent: g.url ? "Replace PDF" : "Upload PDF", onclick: (e) => choosePdf(e.currentTarget, (u, n) => { g.url = u; g.pdfName = n; }) }),
          ...(g.url ? [el("button", { type: "button", className: "small", textContent: "Remove PDF", onclick: () => { g.url = ""; g.pdfName = ""; mark(); render(); } })] : []),
        ]),
        el("details", { className: "pdflink" }, [el("summary", { textContent: "Or paste a link instead (Google Drive, Canva, Dropbox)" }), ...f("url", "PDF link", "https://")]),
        el("div", { className: "tools" }, [
          el("button", { type: "button", className: "small", textContent: "←", onclick: () => move(-1) }),
          el("button", { type: "button", className: "small", textContent: "→", onclick: () => move(1) }), el("span", { className: "sp" }),
          el("button", { type: "button", className: "small", textContent: "Crop", onclick: () => recrop(fr, g.image, 4 / 3, false, (u) => { g.image = u; }) }),
          el("button", { type: "button", className: "small", textContent: "Remove photo", onclick: () => { g.image = ""; mark(); render(); } }),
          el("button", { type: "button", className: "small danger", textContent: "Delete", onclick: () => { if (confirm("Delete this guide?")) { site.guides.splice(i, 1); mark(); render(); } } }),
        ])]));
    });

    const th = $("#themes"); th.innerHTML = "";
    THEMES.forEach((t) => th.append(el("button", { type: "button", className: "theme", onclick: () => { site.colors = { primary: t.primary, accent: t.accent, background: t.background }; mark(); render(); } },
      [el("span", { className: "sw", style: "background:" + t.primary }), el("span", { className: "sw", style: "background:" + t.accent }), t.name])));
    ["primary", "accent", "background"].forEach((k) => { const c = $("#c-" + k); c.value = site.colors[k]; c.oninput = () => { site.colors[k] = c.value; mark(); }; });
  }

  $("#addVideo").onclick = () => { if (site.videos.length >= 8) return alert("Up to 8 videos."); site.videos.push({ url: "", caption: "" }); mark(); render(); };
  $("#addReview").onclick = () => { if (site.reviews.length >= 12) return alert("Up to 12 reviews."); site.reviews.push({ quote: "", name: "", stars: 5, img: "" }); mark(); render(); };
  $("#addGuide").onclick = () => { if (site.guides.length >= 30) return alert("Up to 30 guides."); site.guides.push({ area: "New area", title: "New Area Living Guide", blurb: "", keywords: "", image: "", learnUrl: "", mapUrl: "", url: "", category: "area" }); mark(); render(); };
  $("#addLink").onclick = () => { site.links.push({ label: "New button", sub: "", url: "", highlight: false }); mark(); render(); };
  $("#addPhoto").onclick = () => {
    if (site.gallery.length >= 12) return alert("The gallery holds up to 12 photos.");
    const g = { img: "", caption: "", url: "" };
    const tmp = el("div");
    choose(tmp, false, (u) => { g.img = u; site.gallery.push(g); }, 4 / 5);
  };
  $("#save").onclick = async () => {
    const pending = site.gallery.filter((g) => !g.img).length;
    $("#save").disabled = true; $("#status").textContent = "Saving…";
    try {
      const r = await api("/admin/api/site", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(site) });
      site = r.site; dirty = false; render();
      $("#status").textContent = "Saved. Live within a minute.";
    } catch (e) {
      $("#status").textContent = e.status === 409 ? "Not saved: reload the editor" : e.message;
      if (e.status === 409) alert(e.message);
      if (e.status === 401) { $("#app").hidden = true; $("#savebar").hidden = true; $("#login").hidden = false; }
    } finally { $("#save").disabled = false; }
  };
})();
</script>
</body></html>`;
}

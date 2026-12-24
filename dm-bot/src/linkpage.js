// Link-in-bio page (served at "/") with gated local-guide downloads, and its
// registration handler (POST /lead) -> Follow Up Boss + email.
// Content (photos, links, socials, colors, gallery) comes from the editable
// site document (see site.js); guides + listings come from config / the sheet.
import { defaultSite, SOCIALS, ICONS, mapList } from "./site.js";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const safeUrl = (u) => (/^https:\/\//i.test(String(u || "").trim()) ? String(u).trim() : "");
// Images may also be served from this worker (/img/...).
const imgUrl = (u) => (/^\/[a-z0-9/_.-]+$/i.test(String(u || "")) ? u : safeUrl(u));
// YouTube / Vimeo links become privacy-friendly embeds; anything else is a link card.
export function videoEmbed(url) {
  const u = String(url || "");
  let m = u.match(/^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  if (m) return { src: `https://www.youtube-nocookie.com/embed/${m[1]}?rel=0`, tall: /\/shorts\//.test(u) };
  m = u.match(/^https:\/\/(?:www\.)?vimeo\.com\/(\d{4,12})/);
  if (m) return { src: `https://player.vimeo.com/video/${m[1]}?dnt=1`, tall: false };
  return null;
}
export const mapLink = (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

export const ROLES = ["Buying", "Buying new construction", "Building a custom home", "Relocating to Colorado", "Moving out of Colorado", "Selling", "Buying & selling", "Just curious"];
export const TIMEFRAMES = ["0–3 months", "3–6 months", "6–12 months", "12+ months", "Just researching for now"];
export const BUDGETS = ["Under $400K", "$400K–$600K", "$600K–$800K", "$800K–$1M", "$1M–$1.5M", "$1.5M+", "Not sure yet"];
export const LENDER = ["I have a lender", "I'd like a lender recommendation", "I plan to use the builder's lender", "Paying cash", "Not sure yet"];
const BUYING = (role) => /buy|build|relocating to/i.test(role || "");
// Upsizing / downsizing cards (between "Have a Question?" and the reviews).
const TOWN_LL = {
  "castle pines": "39.4719%2C-104.8961", "castle rock": "39.3722%2C-104.8561", "highlands ranch": "39.5539%2C-104.9694",
  "greenwood village": "39.6172%2C-104.9508", "englewood": "39.6478%2C-104.9878", "lone tree": "39.5372%2C-104.8970",
  "parker": "39.5186%2C-104.7614", "littleton": "39.6133%2C-105.0166", "denver": "39.7392%2C-104.9903",
  "centennial": "39.5807%2C-104.8772", "aurora": "39.6650%2C-104.7600",
};
export const MOVES = {
  up: { tag: "Upsizer", area: "Upsizing", title: "Let's plan your upsize", blurb: "More room to grow. I'll time your sale and purchase so you move once, not twice.", button: "Start planning" },
  down: { tag: "Downsizer", area: "Downsizing", title: "Let's plan your downsize", blurb: "Less house, more life. I'll sell yours well and find the right-size next home.", button: "Start planning" },
};

export const QUESTIONS = [
  "What are today's interest rates?",
  "How much home can I afford?",
  "How do I buy a house, step by step?",
  "Which new-build communities fit my budget?",
  "What builder incentives are available right now?",
  "Do I need my own agent when buying from a builder?",
  "How does building a custom home work?",
  "What is my home worth?",
  "When is the best time to sell?",
  "Which neighborhood is right for me?",
  "What will closing costs be?",
  "How do I buy and sell at the same time?",
  "Which South Denver area fits my move to Colorado?",
  "Can you connect me with a great agent in my new state?",
  "Something else",
];

export const DEFAULT_GUIDES = [
  {"area": "Castle Pines", "keywords": "castle pines", "title": "Castle Pines Living Guide", "blurb": "Golf, open space, master-planned communities and what homes cost.", "learnUrl": "https://thelanacollection.com/neighborhoods/castle-pines", "url": ""},
  {"area": "Castle Rock", "keywords": "castle rock", "title": "Castle Rock Living Guide", "blurb": "Neighborhoods, trails, downtown dining and a market snapshot.", "learnUrl": "https://thelanacollection.com/neighborhoods/castle-rock", "mapUrl": "https://www.google.com/maps/d/u/0/embed?mid=19OurR9P0BLFB9p49AjfMgxZItevwS3Y&ll=39.292240326260234%2C-104.90462250000002&z=9", "url": ""},
  {"area": "Highlands Ranch", "keywords": "highlands ranch", "title": "Highlands Ranch Living Guide", "blurb": "Rec centers, trails, neighborhoods and what homes cost.", "learnUrl": "https://thelanacollection.com/neighborhoods/highlands-ranch", "url": ""},
  {"area": "Greenwood Village", "keywords": "greenwood village, greenwood", "title": "Greenwood Village Living Guide", "blurb": "Commute, amenities, neighborhoods and a market snapshot.", "learnUrl": "https://thelanacollection.com/neighborhoods/greenwood-village", "url": ""},
  {"area": "Englewood", "keywords": "englewood, inglewood", "title": "Englewood Living Guide", "blurb": "Walkable neighborhoods, light rail, local shops and home values.", "learnUrl": "https://thelanacollection.com/neighborhoods/englewood", "url": ""},
  {"area": "Lone Tree", "keywords": "lone tree", "title": "Lone Tree Living Guide", "blurb": "Park Meadows, light rail, newer communities and a market snapshot.", "learnUrl": "https://thelanacollection.com/neighborhoods/lone-tree", "url": ""},
  {"area": "Parker", "keywords": "parker", "title": "Parker Living Guide", "blurb": "Historic Mainstreet, trails, neighborhoods and what homes cost.", "learnUrl": "https://thelanacollection.com/neighborhoods/parker", "url": ""},
  {"area": "Littleton", "keywords": "littleton", "title": "Littleton Living Guide", "blurb": "Historic downtown, parks, light rail and neighborhood prices.", "learnUrl": "https://thelanacollection.com/neighborhoods/littleton", "url": ""},
  {"area": "Denver", "keywords": "denver", "title": "Denver Living Guide", "blurb": "City neighborhoods, lifestyle, commute and a market snapshot.", "learnUrl": "https://thelanacollection.com/neighborhoods/denver", "url": ""},
  {"area": "Centennial", "keywords": "centennial", "title": "Centennial Living Guide", "blurb": "Neighborhoods, parks, commute and a market snapshot.", "learnUrl": "https://thelanacollection.com/neighborhoods/centennial", "url": ""},
  {"area": "Aurora", "keywords": "aurora", "title": "Aurora Living Guide", "blurb": "Neighborhoods, Southlands, reservoirs and a market snapshot.", "learnUrl": "https://thelanacollection.com/neighborhoods", "url": ""},
  {"area": "New Construction South of Denver", "keywords": "new build, new builds, new construction, new home, new homes, castle rock new build, castle rock new construction, new build castle rock, new construction castle rock, castle pines new build, castle pines new construction, new build castle pines, new construction castle pines, parker new build, parker new construction, new build parker, new construction parker, lone tree new build, lone tree new construction, new build lone tree, new construction lone tree, littleton new build, littleton new construction, new build littleton, new construction littleton, aurora new build, aurora new construction, new build aurora, new construction aurora, custom home, custom build, build a home, build my home, build a house, south denver new construction, new construction south of denver, new construction guide", "title": "The Complete Guide to New Construction South of Denver", "blurb": "Every new-build community south of Denver in one guide: Castle Rock, Castle Pines, Parker, Lone Tree, Littleton and Aurora. Builders, price ranges, current incentives, and building a custom home.", "url": "", "category": "newbuild"},
  {"area": "Moving to Colorado", "keywords": "moving to colorado, move to colorado, relocating to colorado, relocate to colorado, relocating, relocation, moving to denver, relocating to denver", "title": "Moving to Colorado Relocation Guide", "blurb": "Where to live south of Denver, cost of living, schools, commutes and how to buy from out of state.", "learnUrl": "https://thelanacollection.com/neighborhoods", "url": "", "category": "relocation"},
  {"area": "Moving Out of Colorado", "keywords": "moving out of colorado, leaving colorado, moving from colorado, moving out of state, relocating out of state, moving to another state", "title": "Moving Out of Colorado Guide", "blurb": "Selling here and buying there: timing both moves, and a trusted agent in your new city through the Sotheby's International Realty global network.", "url": "", "category": "relocation"},
];

const SHOWN_STATUSES = new Set(["active", "coming soon", "coming_soon", "open house", "new", ""]);

export function renderLinkPage(cfg, listings, site = defaultSite(cfg)) {
  const S = site.sections;
  const hex = (c, d) => (/^#[0-9a-f]{6}$/i.test(c || "") ? c : d);
  const guides = (site.guides || []).map((g, i) => ({ ...g, id: i }));
  const featured = listings.filter(
    (l) => SHOWN_STATUSES.has((l.status || "").toLowerCase()) && (l.show_on_link_page || "yes").toLowerCase() !== "no"
  );

  const okHref = (u) => (/^(mailto:|tel:)/i.test(String(u || "")) ? String(u) : safeUrl(u));
  const link = (href, label, sub = "", primary = false) =>
    okHref(href)
      ? `<a class="link${primary ? " primary" : ""}" href="${esc(okHref(href))}"${/^https/i.test(okHref(href)) ? ' target="_blank" rel="noopener"' : ""}>
           <span class="link-label">${esc(label)}</span>${sub ? `<span class="link-sub">${esc(sub)}</span>` : ""}</a>`
      : "";
  const socialIcons = SOCIALS.filter(({ key }) => okHref(site.socials[key]))
    .map(({ key, label }) => `<a class="soc" href="${esc(okHref(site.socials[key]))}" aria-label="${esc(label)}" title="${esc(label)}"${/^https/i.test(site.socials[key]) ? ' target="_blank" rel="noopener"' : ""}>${ICONS[key]}</a>`)
    .join("");
  const videoCards = (site.videos || [])
    .map((v) => {
      const e = videoEmbed(v.url);
      if (e) return `<figure class="video${e.tall ? " tall" : ""}"><iframe src="${esc(e.src)}" title="${esc(v.caption || "Video")}" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>${v.caption ? `<figcaption>${esc(v.caption)}</figcaption>` : ""}</figure>`;
      return safeUrl(v.url) ? link(v.url, v.caption || "Watch the video", "Opens in a new tab") : "";
    })
    .join("");
  // Gallery: swipeable photo slider.
  const galleryPics = site.gallery.filter((g) => imgUrl(g.img));
  const galleryCards = galleryPics
    .map((g, i) => {
      const inner = `<img src="${esc(imgUrl(g.img))}" alt="${esc(g.caption || "Luxury home")}"${i ? ' loading="lazy"' : ""}>${g.caption ? `<span class="gcap">${esc(g.caption)}</span>` : ""}`;
      const attrs = `class="gitem gslide" aria-roledescription="slide" aria-label="${i + 1} of ${galleryPics.length}"`;
      return safeUrl(g.url) ? `<a ${attrs} href="${esc(safeUrl(g.url))}" target="_blank" rel="noopener">${inner}</a>` : `<figure ${attrs}>${inner}</figure>`;
    })
    .join("");
  const galleryMany = galleryPics.length > 1;

  // Guides: Instagram-style swipe carousels (local areas + new construction).
  // Each slide links to the website and opens the gated guide download.
  // Each area card opens its own Google map, or the main map centered on that town.
  const mainMap = mapList(site.mapUrl)[0]?.url || "";
  const areaMap = (g) => {
    if ((g.category || "area") !== "area") return "";
    if (g.mapUrl) return g.mapUrl;
    const ll = TOWN_LL[String(g.area).toLowerCase()];
    return mainMap && ll ? `${mainMap.replace(/&(ll|z)=[^&]*/g, "")}&ll=${ll}&z=12` : mainMap;
  };
  const slide = (g, learnText) => {
    const learn = safeUrl(g.learnUrl) || safeUrl(cfg.websiteUrl);
    const img = imgUrl(g.image);
    return `<article class="slide" aria-roledescription="slide" aria-label="${esc(g.area)}">
        <div class="slide-media plain${img ? " photo" : ""}">
          ${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : ""}
          <span class="slide-area">${esc(g.area)}</span>
        </div>
        <div class="slide-body">
          <h3>${esc(g.title)}</h3>
          ${g.blurb ? `<p>${esc(g.blurb)}</p>` : ""}
          <button type="button" class="solid slim" data-guide="${g.id}">Download the free guide</button>
          ${learn ? `<a class="text-link" href="${esc(learn)}" target="_blank" rel="noopener">${learnText} &rarr;</a>` : ""}
          ${(() => { const m = areaMap(g); return m ? `<button type="button" class="text-link map-btn" data-map="${esc(m)}" data-map-title="${esc(g.area)}">Explore the map &rarr;</button>` : ""; })()}
        </div>
      </article>`;
  };
  const carousel = (list, id, title, sub, learnText) => {
    if (!list.length) return "";
    const many = list.length > 1;
    return `<section aria-labelledby="${id}">
    <h2 id="${id}">${title}</h2>
    <p class="section-sub">${sub}</p>
    <div class="carousel${many ? "" : " single"}">
      <div class="track" aria-roledescription="carousel" aria-label="${title}">${list.map((g) => slide(g, learnText)).join("")}</div>
      ${many ? `<button type="button" class="arrow prev" aria-label="Previous" data-dir="-1">&#8249;</button><button type="button" class="arrow next" aria-label="Next" data-dir="1">&#8250;</button>` : ""}
    </div>
    ${many ? `<div class="dots">${list.map((g, i) => `<button type="button" class="dot" aria-label="Show ${esc(g.area)}" data-slide="${i}"${i === 0 ? ' aria-current="true"' : ""}></button>`).join("")}</div>` : ""}
  </section>`;
  };
  // Relocation: two guides side by side (moving to / moving out of Colorado).
  const pair = (list) => !list.length ? "" : `<section aria-labelledby="relocation">
    <h2 id="relocation">Moving To or From Colorado?</h2>
    <p class="section-sub">Relocating here, or moving on? Free guides for both, plus trusted agents worldwide through Sotheby&#39;s International Realty.</p>
    <div class="pair">${list.map((g) => {
      const img = imgUrl(g.image);
      return `<article class="pcard">
        <div class="pmedia plain${img ? " photo" : ""}">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : ""}<span>${esc(g.area)}</span></div>
        <div class="pbody">
          ${g.blurb ? `<p>${esc(g.blurb)}</p>` : ""}
          ${/out of colorado/i.test(g.area) ? `<button type="button" class="ref-link" data-referral="out">Request a trusted agent in your new state &rarr;</button>` : /to colorado/i.test(g.area) ? `<button type="button" class="ref-link" data-referral="in">Request a trusted agent in your current state &rarr;</button>` : ""}
          <button type="button" class="solid slim" data-guide="${g.id}">Free guide</button>
        </div>
      </article>`;
    }).join("")}</div>
  </section>`;
  const areaGuides = guides.filter((g) => g.category !== "newbuild" && g.category !== "relocation");
  const relGuides = guides.filter((g) => g.category === "relocation");
  const newGuides = guides.filter((g) => g.category === "newbuild");

  const listingCards = featured
    .map((l) => {
      const facts = [l.price, l.beds && `${l.beds} bed`, l.baths && `${l.baths} bath`, l.sqft && `${l.sqft} sq ft`].filter(Boolean).join("  ·  ");
      const href = safeUrl(l.listing_url) || safeUrl(cfg.websiteUrl);
      const photo = imgUrl(l.photo_url);
      const where = [l.address, l.city, l.state, l.zip].filter(Boolean).join(", ");
      return `<article class="listing">
        ${photo ? `<a href="${esc(href)}" target="_blank" rel="noopener"><img src="${esc(photo)}" alt="${esc(where)}" loading="lazy"></a>` : ""}
        <div>
          ${l.status && l.status.toLowerCase() !== "active" ? `<p class="eyebrow">${esc(l.status)}</p>` : ""}
          <h3><a href="${esc(href)}" target="_blank" rel="noopener">${esc(l.address)}${l.city ? `, ${esc(l.city)}` : ""}</a></h3>
          ${facts ? `<p>${esc(facts)}</p>` : ""}
          ${l.open_house ? `<p class="accent">Open house ${esc(l.open_house)}</p>` : ""}
          <p class="row-links"><a href="${esc(href)}" target="_blank" rel="noopener">View details</a><a href="${esc(mapLink(where))}" target="_blank" rel="noopener">View on map</a></p>
        </div></article>`;
    })
    .join("");

  const opts = (arr) => arr.map((v) => `<option value="${esc(v)}">${esc(v)}</option>`).join("");
  const radios = (name, arr) =>
    arr.map((v, i) => `<label class="choice"><input type="radio" name="${name}" value="${esc(v)}"${i === 0 ? " required" : ""}><span>${esc(v)}</span></label>`).join("");

  // Guide download URLs are only sent to the browser after registration (see /lead response).
  const guideMeta = guides.map((g) => ({ id: g.id, title: g.title, area: g.area, category: g.category || "area" }));

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(site.name)}${site.brand ? ` · ${esc(site.brand)}` : ""}</title>
<meta name="description" content="${esc(site.tagline || `South Denver real estate with ${site.name}`)}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
  :root {
    --ivory:${hex(site.colors.background, "#f7f5f0")}; --paper:#ffffff; --ink:${hex(site.colors.primary, "#002349")}; --text:#1f2430; --muted:#646a76; --line:#e3e0d8;
    --accent:${hex(site.colors.accent, "#b8975a")};
    --serif:"Cormorant Garamond", Georgia, "Times New Roman", serif;
    --sans:Inter, -apple-system, "Segoe UI", Roboto, sans-serif;
  }
  * { box-sizing:border-box; }
  html { -webkit-text-size-adjust:100%; }
  body { margin:0; background:var(--ivory); color:var(--text); font:400 17px/1.6 var(--sans); }
  main { max-width:560px; margin:0 auto; padding:0 22px 64px; }
  .top { background:var(--ink); color:#fff; margin:0 -22px 28px; padding:46px 22px 34px; text-align:center; }
  .top .avatar { width:132px; height:132px; border:2px solid var(--accent); padding:4px; background:transparent; }
  .top .signature { width:min(270px, 72%); margin:16px auto 0; }
  .top h1 { color:#fff; }
  .top .brand { color:var(--accent); }
  .top .tagline { color:var(--accent); font:600 .74rem/1.6 var(--sans); letter-spacing:.2em; text-transform:uppercase; margin-top:6px; }
  .motto .ph { white-space:nowrap; }
  .tagline .tl { display:block; white-space:nowrap; }
  .motto { margin:10px auto 0; color:#fff; font:italic 400 clamp(1rem, 4.6vw, 1.25rem)/1.45 var(--serif); text-align:center; }
  .motto .ml { display:block; white-space:nowrap; }
  .trustline { margin:14px auto 0; color:var(--accent); font:600 .72rem/1.6 var(--sans); letter-spacing:.18em; text-transform:uppercase; display:flex; justify-content:center; flex-wrap:wrap; gap:0 10px; }
  .trustline span { text-align:center; }
  .stats { list-style:none; margin:20px auto 0; padding:0; display:flex; justify-content:center; max-width:420px; }
  .stats li { flex:1 1 auto; padding:0 10px; display:flex; flex-direction:column; align-items:center; gap:4px; }
  .stats li + li { border-left:1px solid rgba(184,151,90,.45); }
  .stats b { color:var(--accent); font:500 clamp(1.45rem, 6.4vw, 1.8rem)/1 var(--serif); }
  .stats span { color:rgba(255,255,255,.88); font:italic 400 clamp(.9rem, 3.7vw, 1.08rem)/1.25 var(--serif); }
  @media (min-width:370px) { .stats span { white-space:nowrap; } }
  .trustline i { font-style:normal; opacity:.7; }
  .socials { display:flex; justify-content:center; flex-wrap:wrap; gap:10px; margin-top:20px; }
  .soc { width:42px; height:42px; border-radius:50%; border:1px solid rgba(255,255,255,.35); display:inline-flex; align-items:center; justify-content:center; color:#fff; transition:background .2s, border-color .2s; }
  .soc:hover { background:rgba(255,255,255,.1); border-color:var(--accent); }
  .soc svg { width:20px; height:20px; }
  .gitem { position:relative; display:block; margin:0; border-radius:12px; overflow:hidden; color:#fff; text-decoration:none; }
  .gslide { flex:0 0 84%; scroll-snap-align:center; box-shadow:0 2px 10px rgba(0,20,50,.08); }
  .carousel.single .gslide { flex-basis:100%; }
  .gitem img { width:100%; aspect-ratio:4/5; object-fit:cover; display:block; transition:transform .6s; }
  .gitem:hover img { transform:scale(1.03); }
  .gcap { position:absolute; inset:auto 0 0 0; padding:36px 12px 10px; font:600 1.05rem/1.2 var(--serif); background:linear-gradient(to top, rgba(0,12,30,.72), rgba(0,12,30,0)); }
  header { text-align:center; margin-bottom:32px; }
  .avatar { width:112px; height:112px; border-radius:50%; object-fit:cover; border:1px solid var(--line); padding:4px; background:var(--paper); }
  h1 { font:600 2.3rem/1.1 var(--serif); color:var(--ink); letter-spacing:.01em; margin:16px 0 6px; }
  .tagline { color:var(--muted); margin:0; font-size:.98rem; }
  .rule { width:48px; height:1px; background:var(--accent); margin:20px auto 0; border:0; }
  h2 { font:600 1.75rem/1.2 var(--serif); margin:46px 0 6px; text-align:center; color:var(--ink); }
  .section-sub { text-align:center; color:var(--muted); margin:0 0 20px; font-size:.95rem; }
  .eyebrow { font:600 .72rem/1 var(--sans); letter-spacing:.16em; text-transform:uppercase; color:var(--accent); margin:0 0 8px; }
  .link { display:block; text-align:center; padding:17px 18px; margin:12px 0; background:var(--paper); border:1px solid var(--line);
          border-radius:12px; color:var(--ink); box-shadow:0 1px 2px rgba(0,20,50,.04); text-decoration:none; transition:border-color .2s, transform .2s; }
  .link:hover { border-color:var(--accent); transform:translateY(-1px); }
  button.link { width:100%; font:inherit; cursor:pointer; }
  .link.primary { background:var(--ink); border-color:var(--ink); color:#fff; }
  .link-label { display:block; font:500 1rem var(--sans); letter-spacing:.02em; }
  .link-sub { display:block; font-size:.82rem; color:var(--muted); margin-top:2px; }
  .link.primary .link-sub { color:rgba(255,255,255,.7); }
  .guide { background:var(--paper); border:1px solid var(--line); border-radius:12px; padding:24px 22px; margin:14px 0; text-align:center; }
  .guide h3, .listing h3 { font:600 1.35rem/1.25 var(--serif); margin:0 0 6px; }
  .guide p { color:var(--muted); margin:0 0 16px; font-size:.95rem; }
  button { font:600 .95rem var(--sans); letter-spacing:.03em; cursor:pointer; border-radius:12px; }
  .ghost { background:transparent; border:1px solid var(--ink); color:var(--ink); padding:12px 20px; }
  .ghost:hover { background:var(--ink); color:#fff; }
  .solid { width:100%; background:var(--ink); color:#fff; border:0; padding:16px; margin-top:22px; }
  .solid:disabled { opacity:.6; }
  .listing { display:block; background:var(--paper); border:1px solid var(--line); border-radius:12px; overflow:hidden; margin:14px 0; color:inherit; text-decoration:none; }
  .listing img { width:100%; aspect-ratio:3/2; object-fit:cover; display:block; }
  .listing div { padding:18px 20px; }
  .listing p { margin:0; color:var(--muted); font-size:.93rem; }
  .listing .accent { color:var(--accent); font-weight:600; margin-top:6px; }
  .center { text-align:center; margin-top:18px; }
  .signature { display:block; width:min(250px, 68%); height:auto; margin:14px auto 0; }
  .brand { font:600 .78rem/1 var(--sans); letter-spacing:.24em; text-transform:uppercase; margin:14px 0 6px; }
  .about { background:var(--paper); border:1px solid var(--line); border-radius:12px; overflow:hidden; margin:40px 0 0; }
  .about img { width:100%; aspect-ratio:1/1; object-fit:cover; object-position:50% 40%; display:block; }
  .about div { padding:22px; text-align:center; }
  .about h2 { margin:0 0 8px; }
  .about p { color:var(--muted); margin:0 0 12px; font-size:.95rem; }
  .text-link, .row-links a { color:var(--ink); font-weight:600; font-size:.9rem; text-decoration:none; border-bottom:1px solid var(--accent); padding-bottom:1px; }
  .carousel { position:relative; margin:18px -22px 0; }
  .track { display:flex; gap:14px; overflow-x:auto; scroll-snap-type:x mandatory; padding:4px 22px 8px; scroll-padding:0 22px; -webkit-overflow-scrolling:touch; scrollbar-width:none; }
  .track::-webkit-scrollbar { display:none; }
  .carousel.single .slide { flex-basis:100%; }
  .slide { flex:0 0 84%; scroll-snap-align:center; background:var(--paper); border:1px solid var(--line); border-radius:12px; overflow:hidden; display:flex; flex-direction:column; box-shadow:0 2px 10px rgba(0,20,50,.06); }
  .slide-media { position:relative; aspect-ratio:4/5; background:var(--ink); }
  .slide-media img { width:100%; height:100%; object-fit:cover; display:block; }
  .slide-media::after { content:""; position:absolute; inset:0; background:linear-gradient(to top, rgba(0,12,30,.65), rgba(0,12,30,0) 55%); }
  .slide-media.plain { aspect-ratio:4/3; display:flex; align-items:center; justify-content:center; background:radial-gradient(circle at 30% 20%, rgba(255,255,255,.08), transparent 60%), var(--ink); }
  .slide-media.plain::before { content:""; position:absolute; inset:14px; border:1px solid var(--accent); opacity:.6; }
  .slide-area { position:absolute; left:20px; right:20px; bottom:16px; z-index:1; color:#fff; font:600 1.9rem/1.1 var(--serif); letter-spacing:.01em; }
  /* A cover photo sits sharp behind a see-through navy layer; the city name stays big, centered and framed. */
  .slide-media.photo img, .pmedia.photo img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
  .slide-media.photo::after, .pmedia.plain.photo::after { content:""; display:block; position:absolute; inset:0; z-index:0;
    background:linear-gradient(rgba(0,30,66,.46), rgba(0,24,54,.6)); }
  .slide-media.plain::before, .pmedia.plain::before { z-index:1; }
  .slide-media.photo .slide-area, .pmedia.photo span { text-shadow:0 2px 14px rgba(0,10,30,.55); }
  .slide-media.plain .slide-area { position:relative; z-index:2; text-align:center; font-size:1.85rem; padding:0 36px; }
  .slide-body { padding:20px 20px 22px; text-align:center; display:flex; flex-direction:column; align-items:center; gap:12px; flex:1; }
  .slide-body h3 { font:600 1.35rem/1.25 var(--serif); margin:0; color:var(--ink); }
  .slide-body p { color:var(--muted); margin:0; font-size:.93rem; }
  .solid.slim { margin-top:auto; padding:14px; }
  .arrow { display:block; position:absolute; top:38%; z-index:3; width:36px; height:36px; cursor:pointer; box-shadow:0 2px 8px rgba(0,20,50,.18); border-radius:50%; border:1px solid var(--line); background:rgba(255,255,255,.92); color:var(--ink); font-size:1.6rem; line-height:1; padding:0; }
  .arrow.prev { left:6px; } .arrow.next { right:6px; }
  @media (min-width:600px) { .arrow { width:40px; height:40px; } }
  .dots { display:flex; justify-content:center; gap:8px; margin-top:12px; }
  .dot { width:7px; height:7px; border-radius:50%; border:0; padding:0; background:var(--line); }
  .dot[aria-current="true"] { background:var(--ink); width:20px; border-radius:4px; transition:width .2s; }
  .listing h3 a { color:inherit; text-decoration:none; }
  .row-links { display:flex; gap:18px; margin-top:10px !important; }
  .mapbox { margin:18px 0 0; border:1px solid var(--line); border-radius:12px; overflow:hidden; background:var(--paper); }
  .mapbox iframe { width:100%; aspect-ratio:4/3; border:0; display:block; }
  .mapbox figcaption { padding:12px 14px; font:600 1.05rem/1.3 var(--serif); color:var(--ink); }
  .mapbox .maplink { display:block; text-align:center; padding:10px; margin:0; border-top:1px solid var(--line); }
  .mapwrap { position:relative; }
  .mapnudge { position:absolute; left:10px; right:10px; bottom:10px; background:var(--paper); border:1px solid var(--line); border-radius:12px; padding:14px 14px 12px; box-shadow:0 8px 28px rgba(0,20,50,.25); animation:mnUp .35s ease-out; }
  @keyframes mnUp { from { transform:translateY(16px); opacity:0; } to { transform:none; opacity:1; } }
  .mapnudge .close { position:absolute; top:6px; right:8px; }
  .mapnudge input:not(.hp) { width:100%; margin:0 0 8px; padding:9px 11px; font:inherit; font-size:.95rem; border:1px solid var(--line); border-radius:8px; background:var(--ivory); }
  .mapnudge .hp { position:absolute; left:-9999px; }
  .mapnudge button[type=submit] { width:100%; }
  .mn-title { font:600 1.15rem/1.25 var(--serif); color:var(--ink); margin:0 28px 4px 0; }
  .mn-sub { font-size:.88rem; color:var(--muted, #6b6f76); margin:0 0 10px; }
  .mn-err { color:#a33; font-size:.85rem; margin:6px 0 0; min-height:0; }
  .mn-done { margin:4px 0; font:600 1.05rem/1.4 var(--serif); color:var(--ink); }
  #mapdlg .mapbox iframe { aspect-ratio:3/4; max-height:70dvh; }
  button.text-link.map-btn { background:none; border:0; border-bottom:1px solid var(--accent); padding:0 0 1px; border-radius:0; font-family:inherit; cursor:pointer; }
  .maplink { display:inline-block; margin-top:12px; color:var(--ink); font-weight:600; font-size:.92rem; text-decoration:underline; text-underline-offset:3px; }
  .videos { margin-top:18px; display:grid; gap:16px; }
  .video { margin:0; background:var(--paper); border:1px solid var(--line); border-radius:12px; overflow:hidden; }
  .video iframe { width:100%; aspect-ratio:16/9; border:0; display:block; background:#000; }
  .video.tall iframe { aspect-ratio:9/16; max-height:80vh; }
  .video figcaption { padding:12px 16px; font:600 1.1rem/1.3 var(--serif); color:var(--ink); text-align:center; }
  .slide.review { flex-basis:86%; border-top:2px solid var(--accent); padding:30px 24px 24px; text-align:center; justify-content:center; min-height:250px; margin:0; }
  .stars { color:var(--accent); font-size:1.15rem; letter-spacing:.18em; margin-bottom:10px; }
  .stars .off { color:var(--line); }
  .slide.review.has-photo { flex-direction:row; align-items:center; gap:16px; padding:26px 18px; }
  .review .home { flex:0 0 104px; width:104px; height:104px; border-radius:50%; object-fit:cover; border:3px solid var(--paper); box-shadow:0 0 0 2px var(--accent); }
  .review .txt { flex:1; min-width:0; }
  .has-photo .stars { font-size:1rem; letter-spacing:.12em; margin-bottom:8px; }
  .has-photo blockquote { font-size:1.08rem; }
  @media (max-width:340px) { .slide.review.has-photo { flex-direction:column; } }
  section[aria-labelledby="reviews"] .dots { margin-bottom:18px; }
  .review blockquote { margin:0; font:italic 400 1.18rem/1.45 var(--serif); color:var(--ink); }
  .review blockquote::before { content:"\\201C"; } .review blockquote::after { content:"\\201D"; }
  .review figcaption { margin-top:12px; font:600 .78rem/1.4 var(--sans); letter-spacing:.14em; text-transform:uppercase; color:var(--ink); }
  .review figcaption span { display:block; font-weight:400; letter-spacing:.06em; text-transform:none; color:var(--muted); margin-top:2px; }
  .pair { display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:18px; }
  .pcard { background:var(--paper); border:1px solid var(--line); border-radius:12px; overflow:hidden; display:flex; flex-direction:column; box-shadow:0 2px 10px rgba(0,20,50,.06); }
  .pmedia { position:relative; aspect-ratio:1/1; background:var(--ink); display:flex; align-items:flex-end; }
  .pmedia img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
  .pmedia::after { content:""; position:absolute; inset:0; background:linear-gradient(to top, rgba(0,12,30,.7), rgba(0,12,30,0) 60%); }
  .pmedia.plain { align-items:center; justify-content:center; background:radial-gradient(circle at 30% 20%, rgba(255,255,255,.08), transparent 60%), var(--ink); }
  .pmedia.plain::before { content:""; position:absolute; inset:10px; border:1px solid var(--accent); opacity:.6; }
  .pmedia.plain::after { display:none; }
  .pmedia span { position:relative; z-index:2; color:#fff; font:600 1.3rem/1.15 var(--serif); padding:14px; text-align:center; width:100%; }
  .pbody { padding:14px 12px 16px; text-align:center; display:flex; flex-direction:column; align-items:center; gap:10px; flex:1; }
  .pbody p { margin:0; color:var(--muted); font-size:.84rem; line-height:1.45; }
  .pbody p { flex:1; } /* push the agent request and Free guide to the bottom so both cards line up */
  .pbody .ref-link { min-height:2.7em; display:flex; align-items:center; justify-content:center; }
  .pbody .solid.slim { width:100%; padding:11px 8px; }
  .welcome { background:#f3efe6; border-left:3px solid var(--accent); padding:10px 12px; border-radius:8px; font-size:.92rem; color:var(--ink); margin:0 0 6px; }
  .ref-link { background:none; border:0; padding:0; color:var(--ink); font:600 .8rem/1.35 var(--sans); text-decoration:underline; text-decoration-color:var(--accent); text-underline-offset:3px; cursor:pointer; }
  .chips { border:0; padding:0; margin:0 0 16px; min-width:0; }
  .lbl .opt { display:inline; font-weight:400; text-transform:none; letter-spacing:0; color:var(--muted, #6b7280); margin-left:6px; }
  .chip-row { display:flex; flex-wrap:wrap; gap:7px; margin-top:8px; }
  .chip { position:relative; cursor:pointer; }
  .chip input { position:absolute; opacity:0; width:1px; height:1px; }
  .chip span { display:inline-block; padding:7px 12px; border:1px solid #d8d2c4; border-radius:999px; background:#f6f4ef; color:var(--ink); font-size:.84rem; line-height:1.2; transition:background .15s, color .15s, border-color .15s; }
  .chip input:checked + span { background:var(--ink); color:#fff; border-color:var(--ink); }
  .chip input:checked + span::before { content:"\\2713\\00a0"; }
  .chip.trust span { border-style:dashed; border-color:#b8975a; }
  .chip input:focus-visible + span { outline:2px solid #b8975a; outline-offset:2px; }
  .chk { display:flex; gap:10px; align-items:center; font-size:.92rem; margin:4px 0 16px; color:var(--ink); }
  .chk input { width:18px; height:18px; accent-color:var(--ink); }
  .news { text-align:center; margin:48px 0 0; padding:26px 20px; border:1px solid var(--line); border-radius:12px; background:var(--paper); }
  .news .eyebrow { margin:0 0 6px; }
  .news-sub { color:var(--muted); font-size:.9rem; margin:0 0 14px; }
  .news-form { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:12px; }
  .news-form input:not(.hp) { width:100%; padding:12px; border:1px solid var(--line); border-radius:10px; font:inherit; font-size:.95rem; background:#fff; }
  .news-form button { grid-column:1 / -1; }
  .news-done { color:var(--ink); font-weight:600; margin:0 0 12px; }
  .lockup { text-align:center; margin:56px 0 0; padding-top:30px; border-top:1px solid var(--line); }
  .lockup img { width:min(260px, 70%); height:auto; }
  footer { text-align:center; color:rgba(255,255,255,.75); background:var(--ink); font-size:.78rem; margin:36px -22px -64px; padding:30px 22px 36px; line-height:1.8; letter-spacing:.03em; }

  dialog { width:min(560px, 100%); max-height:100dvh; border:0; padding:0; border-radius:12px; background:var(--paper); color:var(--ink); }
  dialog::backdrop { background:rgba(24,22,20,.55); }
  .dlg { padding:30px 26px 26px; position:relative; }
  .close { position:absolute; top:10px; right:12px; background:none; border:0; font-size:1.7rem; color:var(--muted); line-height:1; padding:6px; }
  .dlg h2 { margin:0 0 4px; text-align:left; }
  .dlg .section-sub { text-align:left; margin-bottom:8px; }
  fieldset { border:0; padding:0; margin:20px 0 0; }
  legend, .lbl { display:block; font:600 .78rem var(--sans); letter-spacing:.1em; text-transform:uppercase; color:var(--ink); margin:0 0 8px; }
  .row { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
  .field { margin-top:16px; }
  input[type=text], input[type=email], input[type=tel], select, textarea {
    width:100%; padding:13px 14px; border:1px solid var(--line); border-radius:10px; background:var(--ivory); font:400 1rem var(--sans); color:var(--ink); }
  input:focus, select:focus, textarea:focus { outline:2px solid var(--accent); outline-offset:1px; border-color:transparent; }
  .choices { display:flex; flex-wrap:wrap; gap:8px; }
  .choice input { position:absolute; opacity:0; pointer-events:none; }
  .choice span { display:inline-block; padding:10px 14px; border:1px solid var(--line); border-radius:999px; font-size:.92rem; cursor:pointer; background:var(--ivory); }
  .choice input:checked + span { background:var(--ink); color:#fff; border-color:var(--ink); }
  .choice input:focus-visible + span { outline:2px solid var(--accent); }
  .hp { position:absolute; left:-9999px; }
  .fine { font-size:.75rem; color:var(--muted); margin-top:12px; }
  .done { text-align:center; padding:10px 0; }
  .done .link { margin-top:18px; }
  .nudge { margin:26px 0 -6px; font:italic 600 1.15rem/1.4 var(--serif); color:var(--ink); }
  .err { color:#a33; font-size:.9rem; margin-top:10px; min-height:1em; }
  @media (max-width:420px) { .row { grid-template-columns:1fr; } h1 { font-size:2rem; } }
</style>
</head>
<body>
<main>
  <header class="top">
    ${imgUrl(site.images.headshot) ? `<img class="avatar" src="${esc(imgUrl(site.images.headshot))}" alt="${esc(site.name)}">` : ""}
    ${imgUrl(site.images.logo) ? `<img class="signature" src="${esc(imgUrl(site.images.logo))}" alt="${esc(site.name)}">` : `<h1>${esc(site.name)}</h1>`}
    ${site.brand && !imgUrl(site.images.logo) ? `<p class="brand">${esc(site.brand)}</p>` : ""}
    <p class="tagline">${String(site.tagline || "").split(" · ").map((t, i) => `<span class="tl">${i === 0 ? `&middot; ${esc(t)} &middot;` : esc(t)}</span>`).join("")}</p>
    ${site.motto ? (() => { const ph = String(site.motto).split(/(?<=\.)\s+/).filter(Boolean); const last = ph.length > 1 ? ph.pop() : "";
      return `<p class="motto"><span class="ml">${ph.map((t) => `<span class="ph">${esc(t)}</span>`).join(" ")}</span>${last ? `<span class="ml">${esc(last)}</span>` : ""}</p>`; })() : ""}
    ${site.trust ? (() => { const items = String(site.trust).split(/\s+·\s+/).filter(Boolean);
      return items.some((t) => t.includes("|"))
        ? `<ul class="stats">${items.map((t) => { const [v, ...l] = t.split("|"); return `<li><b>${esc(v.trim())}</b><span>${esc(l.join("|").trim())}</span></li>`; }).join("")}</ul>`
        : `<p class="trustline">${items.map((t) => `<span>${esc(t)}</span>`).join(`<i aria-hidden="true">·</i>`)}</p>`; })() : ""}
    ${socialIcons ? `<nav class="socials" aria-label="Social media">${socialIcons}</nav>` : ""}
  </header>

  <nav aria-label="Links">
    ${site.links.map((l) => isValuationLink(l)
      ? `<button type="button" class="link${l.highlight ? " primary" : ""}" data-valuation><span class="link-label">${esc(l.label)}</span><span class="link-sub">${esc(l.sub || "Get a personalized home valuation")}</span></button>`
      : link(l.url, l.label, l.sub, l.highlight)).join("")}
  </nav>

  ${S.videos && videoCards ? `<section aria-labelledby="vid"><h2 id="vid">${esc(site.videosTitle || "Watch")}</h2><div class="videos">${videoCards}</div></section>` : ""}

  ${S.about && imgUrl(site.images.about) ? `<section class="about">
    <a href="${esc(safeUrl(site.aboutUrl) || safeUrl(cfg.websiteUrl))}" target="_blank" rel="noopener"><img src="${esc(imgUrl(site.images.about))}" alt="Meet ${esc(site.name)}" loading="lazy"></a>
    <div>
      <p class="eyebrow">Meet ${esc((site.name || "").split(" ")[0])}</p>
      <h2>${esc(site.aboutTitle)}</h2>
      <p>${esc(site.aboutText)}</p>
      <a class="text-link" href="${esc(safeUrl(site.aboutUrl) || safeUrl(cfg.websiteUrl))}" target="_blank" rel="noopener">More about me &rarr;</a>
    </div>
  </section>` : ""}

  ${S.guides ? carousel(areaGuides, "guides", "Local Guides", "Living south of Denver: swipe through free guides to each community", "Learn about the neighborhood") : ""}

  ${S.map && site.mapUrl ? `<section aria-labelledby="map">
    <h2 id="map">${esc(site.mapTitle || "Explore the Area")}</h2>
    ${site.mapSub ? `<p class="section-sub">${esc(site.mapSub)}</p>` : ""}
    ${mapList(site.mapUrl).map((m) => `<figure class="mapbox">${m.label ? `<figcaption>${esc(m.label)}</figcaption>` : ""}<iframe src="${esc(m.url)}" title="${esc(m.label || site.mapTitle || "Map")}" loading="lazy"></iframe><a class="maplink" href="${esc(m.url.replace("/embed?", "/viewer?"))}" target="_blank" rel="noopener">Open the full map</a></figure>`).join("")}
  </section>` : ""}

  ${S.relocation ? pair(relGuides) : ""}

  ${S.newbuilds ? carousel(newGuides, "newbuilds", "New Construction", "One complete guide to every new-build community south of Denver", "Explore new homes") : ""}

  ${S.listings && listingCards ? `<section aria-labelledby="listings"><h2 id="listings">Featured Homes</h2>${listingCards}</section>` : ""}

  ${S.question ? `<section aria-labelledby="ask">
    <h2 id="ask">Have a Question?</h2>
    <p class="section-sub">Rates, budget, buying or selling: ask me directly.</p>
    <div class="center"><button type="button" class="ghost" data-guide="">Ask a question</button></div>
  </section>` : ""}

  ${S.sizers ? `<section aria-labelledby="sizers">
    <h2 id="sizers">Upsizing or Downsizing?</h2>
    <p class="section-sub">Whatever size your next chapter, I&#39;ll plan both moves so they line up.</p>
    <div class="pair">${["up", "down"].map((k) => `<article class="pcard">
        ${(() => { const im = imgUrl(site.images[k === "up" ? "upsize" : "downsize"]); return `<div class="pmedia plain${im ? " photo" : ""}">${im ? `<img src="${esc(im)}" alt="" loading="lazy">` : ""}<span>${MOVES[k].area}</span></div>`; })()}
        <div class="pbody">
          <p>${esc(MOVES[k].blurb)}</p>
          <button type="button" class="solid slim" data-move="${k}">${MOVES[k].button}</button>
        </div>
      </article>`).join("")}</div>
  </section>` : ""}

  ${S.reviews && (site.reviews || []).length ? `<section aria-labelledby="reviews">
    <h2 id="reviews">${esc(site.reviewsTitle || "See What Others Are Saying")}</h2>
    <p class="section-sub">Real words from real clients</p>
    <div class="carousel" data-step="1">
      <div class="track" aria-roledescription="carousel" aria-label="Client reviews">${site.reviews.map((r) => `<figure class="slide review${imgUrl(r.img) ? " has-photo" : ""}">
      ${imgUrl(r.img) ? `<img class="home" src="${esc(imgUrl(r.img))}" alt="" loading="lazy"><div class="txt">` : ""}
      <div class="stars" role="img" aria-label="${Number(r.stars) || 5} out of 5 stars">${"\u2605".repeat(Number(r.stars) || 5)}<span class="off">${"\u2605".repeat(5 - (Number(r.stars) || 5))}</span></div>
      <blockquote>${esc(r.quote)}</blockquote>
      ${r.name ? `<figcaption>${esc(r.name)}<span>Google review</span></figcaption>` : ""}
      ${imgUrl(r.img) ? "</div>" : ""}
    </figure>`).join("")}</div>
      ${site.reviews.length > 1 ? `<button type="button" class="arrow prev" aria-label="Previous review" data-dir="-1">&#8249;</button><button type="button" class="arrow next" aria-label="Next review" data-dir="1">&#8250;</button>` : ""}
    </div>
    ${site.reviews.length > 1 ? `<div class="dots">${site.reviews.map((r, i) => `<button type="button" class="dot" aria-label="Show review ${i + 1}" data-slide="${i}"${i === 0 ? ' aria-current="true"' : ""}></button>`).join("")}</div>` : ""}
    ${safeUrl(site.reviewsUrl) ? `<div class="center"><a class="text-link" href="${esc(safeUrl(site.reviewsUrl))}" target="_blank" rel="noopener">Read all reviews on Google &rarr;</a></div>` : ""}
  </section>` : ""}

  ${S.gallery && galleryCards ? `<section aria-labelledby="gal"><h2 id="gal">${esc(site.galleryTitle || "The Collection")}</h2><div class="carousel gallery${galleryMany ? "" : " single"}"><div class="track" aria-roledescription="carousel" aria-label="Photo gallery">${galleryCards}</div>${galleryMany ? `<button type="button" class="arrow prev" aria-label="Previous photo" data-dir="-1">&#8249;</button><button type="button" class="arrow next" aria-label="Next photo" data-dir="1">&#8250;</button>` : ""}</div>${galleryMany ? `<div class="dots">${galleryPics.map((g, i) => `<button type="button" class="dot" aria-label="Show photo ${i + 1}" data-slide="${i}"${i === 0 ? ' aria-current="true"' : ""}></button>`).join("")}</div>` : ""}</section>` : ""}

  ${S.newsletter ? `<section class="news" aria-labelledby="news">
    <p class="eyebrow" id="news">Monthly news from ${esc((site.name || "").split(" ")[0] || "Lana")}</p>
    <p class="news-sub">Market updates, new listings and local happenings, once a month.</p>
    <form id="news-form" class="news-form" novalidate>
      <input type="text" name="name" placeholder="First name" maxlength="80" autocomplete="given-name" aria-label="First name">
      <input type="email" name="email" placeholder="Email" required maxlength="120" autocomplete="email" aria-label="Email">
      <input class="hp" name="company" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button type="submit" class="solid slim">Sign me up</button>
    </form>
    <p class="news-done" id="news-done" role="status" hidden>You&#39;re on the list. Watch your inbox for the next issue.</p>
    ${safeUrl(site.newsletterUrl) ? `<a class="text-link" href="${esc(safeUrl(site.newsletterUrl))}" target="_blank" rel="noopener">See a sample issue &rarr;</a>` : ""}
  </section>` : ""}

  ${imgUrl(site.images.brokerLogo) ? `<div class="lockup"><a href="${esc(safeUrl(cfg.websiteUrl) || "#")}" target="_blank" rel="noopener"><img src="${esc(imgUrl(site.images.brokerLogo))}" alt="${esc([site.brand, site.brokerage].filter(Boolean).join(" · "))}" loading="lazy"></a></div>` : ""}
  <footer>
    ${esc(site.name)}${site.brand ? ` · ${esc(site.brand)}` : ""}${site.brokerage ? `<br>${esc(site.brokerage)}` : ""}${site.license ? `<br>License ${esc(site.license)}` : ""}<br>Equal Housing Opportunity
  </footer>
</main>

<dialog id="reg" aria-labelledby="reg-title">
  <div class="dlg">
    <button type="button" class="close" aria-label="Close" data-close>&times;</button>
    <form id="lead" novalidate>
      <p class="eyebrow" id="reg-area"></p>
      <h2 id="reg-title">Get the guide</h2>
      <p class="section-sub" id="reg-sub">Tell me a little about you and the guide is yours.</p>
      <p class="welcome" id="welcome" hidden>Welcome back, <span id="wb-name"></span>! Your details are filled in. <button type="button" class="ref-link" id="not-me">Not you?</button></p>
      <input type="hidden" name="guide">
      <input type="hidden" name="move">
      <input type="hidden" name="via">
      <input type="hidden" name="returning">
      <div class="row">
        <div class="field"><label class="lbl" for="f-name">Name</label><input type="text" id="f-name" name="name" required maxlength="80" autocomplete="name"></div>
        <div class="field"><label class="lbl" for="f-phone">Phone</label><input type="tel" id="f-phone" name="phone" required maxlength="30" autocomplete="tel"></div>
      </div>
      <div class="field"><label class="lbl" for="f-email">Email</label><input type="email" id="f-email" name="email" required maxlength="120" autocomplete="email"></div>
      <fieldset><legend>I am</legend><div class="choices">${radios("role", ROLES)}</div></fieldset>
      <div class="row" id="buy-wrap">
        <div class="field"><label class="lbl" for="f-budget">My budget</label>
          <select id="f-budget" name="budget"><option value="" disabled selected>Choose a range</option>${opts(BUDGETS)}</select></div>
        <div class="field"><label class="lbl" for="f-lender">Financing</label>
          <select id="f-lender" name="lender"><option value="" disabled selected>Do you have a lender?</option>${opts(LENDER)}</select></div>
      </div>
      <div class="field"><label class="lbl" for="f-time">When would you like to make a move?</label>
        <select id="f-time" name="timeframe" required><option value="" disabled selected>Choose a timeframe</option>${opts(TIMEFRAMES)}</select></div>
      <div class="field" id="q-wrap"><label class="lbl" for="f-q">The one question you'd most like answered</label>
        <select id="f-q" name="question" required><option value="" disabled selected>Choose a question</option>${opts(QUESTIONS)}</select></div>
      <div class="field" id="other-wrap" hidden><label class="lbl" for="f-other">Your question</label><textarea id="f-other" name="question_other" maxlength="500" rows="3" placeholder="Ask me anything: rates, budget, a neighborhood, a home you saw..."></textarea></div>
      <div class="field" id="note-wrap" hidden><label class="lbl" for="f-note">Anything else you want ${esc((site.name || "").split(" ")[0] || "Lana")} to know? <span class="opt">Optional</span></label><textarea id="f-note" name="note" maxlength="500" rows="3" placeholder="e.g. need a bigger yard, want single-level living, timing with school"></textarea></div>
      <input class="hp" name="company" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button type="submit" class="solid">Register</button>
      <p class="err" id="err" role="alert"></p>
      <p class="fine">By registering you agree to be contacted by ${esc(site.name)} by phone, text or email. No spam. Unsubscribe anytime.</p>
    </form>
    <div id="done" class="done" hidden>
      <p class="eyebrow" id="done-eyebrow">Thank you</p>
      <h2 id="done-title">You're all set</h2>
      <p class="section-sub" id="done-msg">I'll be in touch shortly.</p>
      <div id="done-link"></div>
    </div>
  </div>
</dialog>

<dialog id="ref" aria-labelledby="ref-title">
  <div class="dlg">
    <button type="button" class="close" aria-label="Close" data-close-ref>&times;</button>
    <form id="ref-form" novalidate>
      <input type="hidden" name="direction" value="out">
      <p class="eyebrow" data-t-out="Moving out of Colorado" data-t-in="Moving to Colorado">Moving out of Colorado</p>
      <h2 id="ref-title" data-t-out="Request a trusted agent in your new state" data-t-in="Request a trusted agent in your current state">Request a trusted agent in your new state</h2>
      <p class="section-sub" data-t-out="Tell me where you&#39;re headed and I&#39;ll personally connect you with a vetted agent there, through the Sotheby&#39;s International Realty global network and my own referral partners." data-t-in="Tell me where you live now and I&#39;ll personally connect you with a vetted agent there to handle your move on that end, through the Sotheby&#39;s International Realty global network and my own referral partners, while I find your home in Colorado.">Tell me where you&#39;re headed and I&#39;ll personally connect you with a vetted agent there, through the Sotheby&#39;s International Realty global network and my own referral partners.</p>
      <div class="row">
        <div class="field"><label class="lbl" for="r-name">Name</label><input type="text" id="r-name" name="name" required maxlength="80" autocomplete="name"></div>
        <div class="field"><label class="lbl" for="r-phone">Phone</label><input type="tel" id="r-phone" name="phone" required maxlength="30" autocomplete="tel"></div>
      </div>
      <div class="field"><label class="lbl" for="r-email">Email</label><input type="email" id="r-email" name="email" required maxlength="120" autocomplete="email"></div>
      <div class="field"><label class="lbl" for="r-to" data-t-out="Where are you moving?" data-t-in="Where are you moving from?">Where are you moving?</label><input type="text" id="r-to" name="moving_to" required maxlength="100" placeholder="City and state, e.g. Austin, TX" data-ph-out="City and state, e.g. Austin, TX" data-ph-in="City and state, e.g. Chicago, IL"></div>
      <div class="row">
        <div class="field"><label class="lbl" for="r-time">When?</label>
          <select id="r-time" name="timeframe" required><option value="" disabled selected>Choose a timeframe</option>${opts(TIMEFRAMES)}</select></div>
        <div class="field"><label class="lbl" for="r-price" data-t-out="Price point there" data-t-in="Price point in Colorado">Price point there</label>
          <input type="text" id="r-price" name="price" required maxlength="40" placeholder="e.g. $750,000" autocomplete="off"></div>
      </div>
      <fieldset class="field chips"><legend class="lbl">What matters most in your agent? <span class="opt">Pick any</span></legend>
        <div class="chip-row">${AGENT_PRIORITIES.map((x) => `<label class="chip"><input type="checkbox" name="priority" value="${esc(x)}"><span>${esc(x)}</span></label>`).join("")}<label class="chip trust"><input type="checkbox" name="priority" value="${TRUST_PICK}" data-trust><span>Not sure, I trust you, ${esc((site.name || "").split(" ")[0] || "Lana")}</span></label></div></fieldset>
      <div class="field"><label class="lbl" for="r-plan" data-t-out="Buying or renting there?" data-t-in="Buying or renting in Colorado?">Buying or renting there?</label>
        <select id="r-plan" name="plan" required><option value="" disabled selected>Choose one</option>${opts(REF_PLANS)}</select></div>
      <div class="field"><label class="lbl" for="r-sell" data-t-out="Are you selling your Colorado home?" data-t-in="Are you selling your current home?">Are you selling your Colorado home?</label>
        <select id="r-sell" name="selling" required><option value="" disabled selected>Choose one</option>${opts(SELL_OPTS)}</select></div>
      <div class="field" id="r-addr-wrap" hidden><label class="lbl" for="r-addr" data-t-out="Colorado home address" data-t-in="Current home address">Colorado home address</label><input type="text" id="r-addr" name="address" maxlength="160" autocomplete="street-address" placeholder="Street, city, ZIP"></div>
      <div class="field"><label class="lbl" for="r-note">Anything else you want ${esc((site.name || "").split(" ")[0] || "Lana")} to know? <span class="opt">Optional</span></label><textarea id="r-note" name="note" maxlength="500" rows="3"></textarea></div>
      <input class="hp" name="company" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button type="submit" class="solid">Request my agent</button>
      <p class="err" id="ref-err" role="alert"></p>
      <p class="fine">By submitting you agree to be contacted by ${esc(site.name)} by phone, text or email. No spam.</p>
    </form>
    <div id="ref-done" class="done" hidden>
      <p class="eyebrow">Onward and upward</p>
      <h2>Your agent match is on its way</h2>
      <p class="section-sub" id="ref-done-msg">I&#39;ll personally connect you with a trusted agent shortly.</p>
    </div>
  </div>
</dialog>

<dialog id="mapdlg" aria-labelledby="mapdlg-title">
  <div class="dlg">
    <button type="button" class="close" aria-label="Close" data-close-map>&times;</button>
    <p class="eyebrow">Explore the map</p>
    <h2 id="mapdlg-title"></h2>
    <p class="section-sub">Click on a pin to learn more.</p>
    <div class="mapbox mapwrap"><iframe id="mapdlg-frame" title="Map" loading="lazy"></iframe>
      <form class="mapnudge" id="mapnudge" hidden novalidate>
        <button type="button" class="close" aria-label="Close" data-close-nudge>&times;</button>
        <div id="mapnudge-form">
          <p class="mn-title">Like what you see<span id="mapnudge-area"></span>?</p>
          <p class="mn-sub">Leave your details and I&#39;ll send you local tips and homes that fit.</p>
          <input name="name" autocomplete="name" placeholder="Name" required>
          <input name="email" type="email" autocomplete="email" placeholder="Email" required>
          <input name="phone" type="tel" autocomplete="tel" placeholder="Phone" required>
          <input name="company" tabindex="-1" autocomplete="off" class="hp" aria-hidden="true">
          <button type="submit" class="solid slim">Send me local info</button>
          <p class="mn-err" role="alert"></p>
        </div>
        <p class="mn-done" hidden>Thank you! I&#39;ll be in touch soon.</p>
      </form>
    </div>
    <p class="center"><a class="maplink" id="mapdlg-open" target="_blank" rel="noopener">Open the full map</a></p>
  </div>
</dialog>
<dialog id="val" aria-labelledby="val-title">
  <div class="dlg">
    <button type="button" class="close" aria-label="Close" data-close-val>&times;</button>
    <form id="val-form" novalidate>
      <p class="eyebrow">What is my home worth?</p>
      <h2 id="val-title">Get your personalized home valuation</h2>
      <p class="section-sub">Not a computer estimate. I&#39;ll study recent sales around you and prepare a personalized valuation of your home myself.</p>
      <div class="field"><label class="lbl" for="v-address">Home address</label><input type="text" id="v-address" name="address" required maxlength="160" autocomplete="street-address" placeholder="Street, city, ZIP"></div>
      <div class="row">
        <div class="field"><label class="lbl" for="v-beds">Bedrooms</label><select id="v-beds" name="beds" required><option value="" disabled selected>Beds</option>${opts(VAL_BEDS)}</select></div>
        <div class="field"><label class="lbl" for="v-baths">Bathrooms</label><select id="v-baths" name="baths" required><option value="" disabled selected>Baths</option>${opts(VAL_BATHS)}</select></div>
      </div>
      <div class="field"><label class="lbl" for="v-sqft">Approx. square feet <span class="opt">Optional</span></label><input type="text" id="v-sqft" name="sqft" maxlength="20" inputmode="numeric" placeholder="e.g. 2,400"></div>
      <div class="field"><label class="lbl" for="v-condition">Condition</label><select id="v-condition" name="condition" required><option value="" disabled selected>Choose one</option>${opts(VAL_CONDITION)}</select></div>
      <fieldset class="field chips"><legend class="lbl">Recent upgrades <span class="opt">Pick any</span></legend>
        <div class="chip-row">${VAL_UPGRADES.map((x) => `<label class="chip"><input type="checkbox" name="upgrades" value="${esc(x)}"><span>${esc(x)}</span></label>`).join("")}</div></fieldset>
      <div class="row">
        <div class="field"><label class="lbl" for="v-timing">Thinking of selling</label><select id="v-timing" name="timing" required><option value="" disabled selected>When?</option>${opts(VAL_TIMING)}</select></div>
        <div class="field"><label class="lbl" for="v-buying">Also buying?</label><select id="v-buying" name="buying" required><option value="" disabled selected>Choose one</option>${opts(VAL_BUYING)}</select></div>
      </div>
      <div class="row">
        <div class="field"><label class="lbl" for="v-name">Name</label><input type="text" id="v-name" name="name" required maxlength="80" autocomplete="name"></div>
        <div class="field"><label class="lbl" for="v-phone">Phone</label><input type="tel" id="v-phone" name="phone" required maxlength="30" autocomplete="tel"></div>
      </div>
      <div class="field"><label class="lbl" for="v-email">Email</label><input type="email" id="v-email" name="email" required maxlength="120" autocomplete="email"></div>
      <div class="field"><label class="lbl" for="v-note">Anything else you want ${esc((site.name || "").split(" ")[0] || "Lana")} to know? <span class="opt">Optional</span></label><textarea id="v-note" name="note" maxlength="500" rows="3" placeholder="e.g. new roof in 2023, backs to open space"></textarea></div>
      <input class="hp" name="company" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button type="submit" class="solid">Get my personalized home valuation</button>
      <p class="err" id="val-err" role="alert"></p>
      <p class="fine">By submitting you agree to be contacted by ${esc(site.name)} by phone, text or email. No spam.</p>
    </form>
    <div id="val-done" class="done" hidden>
      <p class="eyebrow">Thank you</p>
      <h2>Your personalized valuation is in the works</h2>
      <p class="section-sub" id="val-done-msg">I&#39;ll personally prepare your home valuation and be in touch shortly.</p>
    </div>
  </div>
</dialog>

<script>
  const GUIDES = ${JSON.stringify(guideMeta).replace(/</g, "\\u003c")};
  const BOOKING = ${JSON.stringify(safeUrl(cfg.bookingUrl)).replace(/</g, "\\u003c")};
  document.querySelectorAll(".carousel").forEach((car) => {
    const track = car.querySelector(".track"), slides = [...track.children];
    const dotEls = [...car.parentElement.querySelectorAll(".dot")];
    const mid = (el) => el.offsetLeft + el.offsetWidth / 2 - track.scrollLeft - track.clientWidth / 2;
    const current = () => slides.reduce((best, sl, i) => (Math.abs(mid(sl)) < Math.abs(mid(slides[best])) ? i : best), 0);
    const go = (i) => { const el = slides[Math.max(0, Math.min(slides.length - 1, i))]; track.scrollBy({ left: mid(el), behavior: "smooth" }); };
    track.addEventListener("scroll", () => { const c = current(); dotEls.forEach((d, i) => d.setAttribute("aria-current", i === c ? "true" : "false")); }, { passive: true });
    dotEls.forEach((d) => d.addEventListener("click", () => go(Number(d.dataset.slide))));
    car.querySelectorAll(".arrow").forEach((a) => a.addEventListener("click", () => go(current() + Number(a.dataset.dir))));
    // Auto-slide every few seconds while the carousel is on screen; loops back to the start.
    // A swipe or tap pauses it; it picks up again a few seconds after the visitor lets go.
    if (slides.length < 2) return;
    let visible = false, pausedUntil = 0, holding = false, hovering = false;
    const pause = (ms) => { pausedUntil = Math.max(pausedUntil, Date.now() + ms); };
    ["pointerdown", "touchstart"].forEach((ev) => car.addEventListener(ev, () => { holding = true; }, { passive: true }));
    ["pointerup", "pointercancel", "touchend", "touchcancel"].forEach((ev) => car.addEventListener(ev, () => { holding = false; pause(6000); }, { passive: true }));
    ["wheel", "keydown", "click"].forEach((ev) => car.addEventListener(ev, () => pause(6000), { passive: true }));
    car.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") hovering = true; });
    car.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") hovering = false; });
    new IntersectionObserver((es) => { visible = es[0].isIntersecting; }, { threshold: 0.3 }).observe(car);
    const idle = () => !holding && !hovering && Date.now() >= pausedUntil && visible && !document.hidden;
    if (car.dataset.step) {
      // Reviews: step one card every few seconds (people are reading).
      setInterval(() => {
        if (!idle()) return;
        const c = current();
        if (c >= slides.length - 1) track.scrollTo({ left: 0 }); else track.scrollBy({ left: mid(slides[c + 1]), behavior: "smooth" });
      }, 4500);
      return;
    }
    // Guides and gallery: drift slowly and continuously; stop while a mouse hovers or a finger touches.
    const SPEED = 24; // pixels per second
    // No snapping on these: snapping is what yanked the cards back when someone clicked or touched.
    track.style.scrollSnapType = "none";
    let pos = track.scrollLeft, last = 0, wasIdle = false, endWait = 0;
    const frame = (t) => {
      const dt = last ? Math.min(t - last, 100) : 0; last = t;
      const now = idle();
      if (now && !wasIdle) pos = track.scrollLeft; // pick up from wherever the visitor left it
      wasIdle = now;
      if (now) {
        const max = track.scrollWidth - track.clientWidth;
        if (pos >= max - 1) {
          if (!endWait) endWait = t + 1500;
          else if (t >= endWait) { endWait = 0; pos = 0; wasIdle = false; track.scrollTo({ left: 0, behavior: "smooth" }); pause(1200); }
        } else { pos = Math.min(max, pos + (SPEED * dt) / 1000); track.scrollLeft = pos; }
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  const dlg = document.getElementById("reg"), form = document.getElementById("lead");
  const q = form.elements.question, otherWrap = document.getElementById("other-wrap");
  q.addEventListener("change", () => { otherWrap.hidden = q.value !== "Something else"; form.elements.question_other.required = !otherWrap.hidden; });
  // "Ask a question": a box to type the question instead of the pick-a-question list.
  const setAsk = (on) => {
    document.getElementById("q-wrap").hidden = on;
    if (on) q.value = "Something else"; else if (q.value === "Something else" && !form.elements.question_other.value) q.selectedIndex = 0;
    otherWrap.hidden = q.value !== "Something else";
    form.elements.question_other.required = !otherWrap.hidden;
    form.querySelector("button[type=submit]").textContent = on ? "Get my question answered" : "Register";
    if (on) document.getElementById("reg-sub").textContent = "Type your question below and I'll answer you personally, usually the same day.";
  };
  const buyWrap = document.getElementById("buy-wrap");
  const syncRole = () => {
    const r = (form.querySelector("input[name=role]:checked") || {}).value || "";
    const buying = /buy|build|relocating to/i.test(r);
    buyWrap.hidden = !buying && r !== "";
    form.elements.budget.required = form.elements.lender.required = buying;
  };
  form.querySelectorAll("input[name=role]").forEach((x) => x.addEventListener("change", syncRole));
  // Returning visitors: their name, phone and email are remembered on their own device only,
  // so the form comes pre-filled and the lead is tagged as returning (no duplicate typing).
  const ME = "lanaLinksMe";
  const loadMe = () => { try { return JSON.parse(localStorage.getItem(ME) || "null"); } catch { return null; } };
  const saveMe = (f) => { try { localStorage.setItem(ME, JSON.stringify({ name: f.elements.name.value.trim(), phone: f.elements.phone.value.trim(), email: f.elements.email.value.trim() })); } catch {} };
  const fillMe = (f) => { const me = loadMe(); if (!me || !me.email) return false; for (const k of ["name", "phone", "email"]) if (!f.elements[k].value) f.elements[k].value = me[k] || ""; return me; };
  document.getElementById("not-me").addEventListener("click", () => {
    try { localStorage.removeItem(ME); } catch {}
    for (const k of ["name", "phone", "email"]) form.elements[k].value = "";
    form.elements.returning.value = ""; document.getElementById("welcome").hidden = true; form.elements.name.focus();
  });
  const openReg = (id) => {
    const me = fillMe(form);
    form.elements.returning.value = me ? "1" : "";
    document.getElementById("welcome").hidden = !me;
    if (me) document.getElementById("wb-name").textContent = (me.name || "").split(/\\s+/)[0];
    const g = GUIDES.find((x) => String(x.id) === String(id));
    form.elements.guide.value = g ? g.id : "";
    document.getElementById("reg-area").textContent = g ? g.area : "";
    document.getElementById("reg-title").textContent = g ? g.title : "Ask me anything";
    form.elements.move.value = "";
    form.querySelector("button[type=submit]").textContent = "Register";
    document.getElementById("note-wrap").hidden = true; form.elements.note.value = "";
    document.getElementById("reg-sub").textContent = "Tell me a little about you and the guide is yours.";
    setAsk(!g);
    dlg.showModal();
  };
  const MOVES = ${JSON.stringify(MOVES).replace(/</g, "\\u003c")};
  document.querySelectorAll("[data-move]").forEach((b) => b.addEventListener("click", () => {
    const m = MOVES[b.dataset.move]; openReg("");
    form.elements.move.value = b.dataset.move;
    document.getElementById("reg-area").textContent = m.area;
    document.getElementById("reg-title").textContent = m.title;
    setAsk(false);
    document.getElementById("reg-sub").textContent = "Tell me a little about your plans and we'll map out both moves together.";
    form.querySelector("button[type=submit]").textContent = "Let's plan together";
    document.getElementById("note-wrap").hidden = false;
    const bs = form.querySelector('input[name=role][value="Buying & selling"]');
    if (bs && !form.querySelector("input[name=role]:checked")) { bs.checked = true; bs.dispatchEvent(new Event("change", { bubbles: true })); }
  }));
  document.querySelectorAll("[data-guide]").forEach((b) => b.addEventListener("click", () => openReg(b.dataset.guide)));
  // Where the visitor came from (for the Follow Up Boss tag): ?src=facebook wins, else the in-app browser / referrer.
  form.elements.via.value = (() => {
    const p = (new URLSearchParams(location.search).get("src") || "").toLowerCase();
    if (p) return p;
    const ua = navigator.userAgent, ref = document.referrer;
    if (/Instagram/i.test(ua) || /instagram\.com/i.test(ref)) return "instagram";
    if (/FBAN|FBAV|FB_IAB/i.test(ua) || /facebook\.com/i.test(ref)) return "facebook";
    if (/musical_ly|TikTok|BytedanceWebview/i.test(ua) || /tiktok\.com/i.test(ref)) return "tiktok";
    if (/linkedin/i.test(ua + ref)) return "linkedin";
    if (/youtube\.com|youtu\.be/i.test(ref)) return "youtube";
    if (/pinterest/i.test(ua + ref)) return "pinterest";
    return "";
  })();
  const nf = document.getElementById("news-form");
  if (nf) nf.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!nf.checkValidity()) { nf.reportValidity(); return; }
    const b = nf.querySelector("button"); b.disabled = true; b.textContent = "Signing you up…";
    try {
      const r = await fetch("/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...Object.fromEntries(new FormData(nf)), via: form.elements.via.value }) });
      if (!r.ok) throw new Error();
      nf.hidden = true; document.getElementById("news-done").hidden = false;
    } catch { b.disabled = false; b.textContent = "Try again"; }
  });
  const refDlg = document.getElementById("ref"), rf = document.getElementById("ref-form");
  const setDir = (d) => {
    rf.elements.direction.value = d;
    rf.querySelectorAll("[data-t-" + d + "]").forEach((el) => { el.textContent = el.getAttribute("data-t-" + d); });
    rf.querySelectorAll("[data-ph-" + d + "]").forEach((el) => { el.placeholder = el.getAttribute("data-ph-" + d); });
  };
  document.querySelectorAll("[data-referral]").forEach((b) => b.addEventListener("click", () => { setDir(b.dataset.referral === "in" ? "in" : "out"); fillMe(rf); refDlg.showModal(); }));
  document.querySelector("[data-close-ref]").addEventListener("click", () => refDlg.close());
  const mapDlg = document.getElementById("mapdlg");
  document.querySelectorAll("[data-map]").forEach((b) => b.addEventListener("click", () => {
    document.getElementById("mapdlg-title").textContent = b.dataset.mapTitle || "";
    document.getElementById("mapdlg-frame").src = b.dataset.map;
    document.getElementById("mapdlg-open").href = b.dataset.map.replace("/embed?", "/viewer?");
    mapDlg.showModal();
  }));
  document.querySelector("[data-close-map]").addEventListener("click", () => mapDlg.close());
  // After 30 seconds on a map, a small card asks for name, email and phone (once per visit).
  const mn = document.getElementById("mapnudge"); let mnTimer = 0, mnArea = "";
  const mnSeen = () => { try { return sessionStorage.getItem("mapnudge"); } catch { return null; } };
  const mnShow = () => { if (mnSeen() || !mapDlg.open) return; try { sessionStorage.setItem("mapnudge", "1"); } catch {}
    document.getElementById("mapnudge-area").textContent = mnArea ? " in " + mnArea : ""; fillMe(mn); mn.hidden = false; };
  document.querySelectorAll("[data-map]").forEach((b) => b.addEventListener("click", () => { mnArea = b.dataset.mapTitle || ""; clearTimeout(mnTimer); if (!mnSeen()) mnTimer = setTimeout(mnShow, 30000); }));
  mapDlg.addEventListener("close", () => { clearTimeout(mnTimer); mn.hidden = true; });
  document.querySelector("[data-close-nudge]").addEventListener("click", () => { mn.hidden = true; });
  mn.addEventListener("submit", async (e) => {
    e.preventDefault(); const err = mn.querySelector(".mn-err"); err.textContent = "";
    if (!mn.checkValidity()) { err.textContent = "Please add your name, email and phone."; return; }
    const b = mn.querySelector("button[type=submit]"); b.disabled = true; b.textContent = "Sending…";
    try {
      const r = await fetch("/maplead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...Object.fromEntries(new FormData(mn)), area: mnArea, via: form.elements.via.value }) });
      if (!r.ok) throw new Error();
      saveMe(mn); document.getElementById("mapnudge-form").hidden = true; mn.querySelector(".mn-done").hidden = false;
      setTimeout(() => { mn.hidden = true; }, 4000);
    } catch { b.disabled = false; b.textContent = "Send me local info"; err.textContent = "Something went wrong. Please try again."; }
  });
  const valDlg = document.getElementById("val"), vf = document.getElementById("val-form");
  document.querySelectorAll("[data-valuation]").forEach((b) => b.addEventListener("click", () => { fillMe(vf); valDlg.showModal(); }));
  document.querySelector("[data-close-val]").addEventListener("click", () => valDlg.close());
  vf.addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = document.getElementById("val-err"); err.textContent = "";
    if (!vf.checkValidity()) { err.textContent = "Please answer every question so I can value your home accurately."; vf.reportValidity(); return; }
    const b = vf.querySelector("button[type=submit]"); b.disabled = true; b.textContent = "Sending…";
    try {
      const r = await fetch("/valuation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...Object.fromEntries(new FormData(vf)), upgrades: new FormData(vf).getAll("upgrades"), via: form.elements.via.value }) });
      if (!r.ok) throw new Error();
      const street = vf.elements.address.value.split(",")[0].trim();
      document.getElementById("val-done-msg").textContent = "I'll study recent sales around " + street + " and personally prepare your home valuation. I'll be in touch shortly." + (vf.elements.buying.value === "Yes" ? " We'll talk about your next home too." : "");
      saveMe(vf);
      vf.hidden = true; document.getElementById("val-done").hidden = false;
    } catch { b.disabled = false; b.textContent = "Get my personalized home valuation"; err.textContent = "Something went wrong. Please try again."; }
  });
  const syncSell = () => { const v = rf.elements.selling.value, a = rf.elements.address;
    document.getElementById("r-addr-wrap").hidden = !v || v === "No"; a.required = v === "Yes"; };
  rf.elements.selling.addEventListener("change", syncSell);
  // "I trust you" clears the other picks, and any other pick clears it.
  rf.querySelectorAll("input[name=priority]").forEach((cb) => cb.addEventListener("change", () => {
    if (!cb.checked) return;
    rf.querySelectorAll("input[name=priority]").forEach((o) => { if (o !== cb && (cb.hasAttribute("data-trust") || o.hasAttribute("data-trust"))) o.checked = false; });
  }));
  rf.addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = document.getElementById("ref-err"); err.textContent = "";
    if (!rf.checkValidity()) { err.textContent = "Please fill in every field so I can find the right agent."; rf.reportValidity(); return; }
    const b = rf.querySelector("button[type=submit]"); b.disabled = true; b.textContent = "Sending…";
    try {
      const r = await fetch("/referral", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...Object.fromEntries(new FormData(rf)), priorities: new FormData(rf).getAll("priority"), via: form.elements.via.value }) });
      if (!r.ok) throw new Error();
      const to = rf.elements.moving_to.value.trim(), inbound = rf.elements.direction.value === "in", sv = rf.elements.selling.value;
      document.getElementById("ref-done-msg").textContent = inbound
        ? "I'll personally connect you with a trusted agent in " + to + ", and I'll start on your Colorado home search." + (sv === "Yes" || sv === "Thinking about it" ? " Your agent there will help with selling your current home." : "")
        : "I'll personally connect you with a trusted agent in " + to + " and help with anything you need here." + (sv === "Yes" ? " I'll also be in touch about selling your Colorado home." : sv === "Thinking about it" ? " I'll also send you what your Colorado home could sell for." : "");
      saveMe(rf);
      rf.hidden = true; document.getElementById("ref-done").hidden = false;
    } catch { b.disabled = false; b.textContent = "Request my agent"; err.textContent = "Something went wrong. Please try again."; }
  });
  const pre = new URLSearchParams(location.search).get("guide");
  if (pre !== null && GUIDES.some((x) => String(x.id) === pre)) openReg(pre);
  document.querySelector("[data-close]").addEventListener("click", () => dlg.close());
  // Thank-you wording that fits what they signed up for.
  const thanks = (gid, role, ready, move) => {
    if (move === "up") return ["Let's plan together", "More room is on the way", "I'll reach out personally to map out the timing of your sale and your next home, so you only move once."];
    if (move === "down") return ["Let's plan together", "Your next chapter starts here", "I'll reach out personally to map out selling your home and finding the right-size next one, at your pace."];
    const g = GUIDES.find((x) => String(x.id) === String(gid));
    const area = g ? g.area.replace(/ New Builds$/, "") : "";
    const guideLine = g ? (ready ? "Your " + g.title + " is ready below. " : "I'll personally send your " + g.title + " shortly. ") : "";
    const follow = "I'll follow up with a personal answer to your question.";
    if (/custom home/i.test(role) || (g && /custom/i.test(g.title)))
      return ["Let's build something beautiful", "You're one step closer to building your dream home", guideLine + follow];
    if (/moving out/i.test(role) || (g && /out of colorado/i.test(g.area)))
      return ["Onward and upward", "You're one step closer to your next home, wherever it is", guideLine + "I'll connect you with a trusted agent in your new city and help with your home here."];
    if (/relocating/i.test(role) || (g && g.category === "relocation"))
      return ["Welcome to Colorado", "You're one step closer to calling Colorado home", guideLine + follow];
    if (/new construction/i.test(role) || (g && g.category === "newbuild"))
      return ["Your new home starts here", area && !/new construction/i.test(area) ? "You're one step closer to your brand-new home in " + area : "You're one step closer to your brand-new home", guideLine + follow];
    if (role === "Selling")
      return ["Let's make your move", "You're one step closer to your next chapter", guideLine + "I'll be in touch about your home and your question."];
    if (g)
      return ["Welcome to " + area, "You're one step closer to calling " + area + " home", guideLine + follow];
    return ["Thank you", "Great question. I'm on it", "I'll get back to you personally, usually the same day."];
  };
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = document.getElementById("err"); err.textContent = "";
    if (!form.checkValidity()) { err.textContent = "Please fill in every field so I can get back to you."; form.reportValidity(); return; }
    const btn = form.querySelector("button[type=submit]"); btn.disabled = true; btn.textContent = "Sending…";
    try {
      const r = await fetch("/lead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "error");
      saveMe(form);
      form.hidden = true; document.getElementById("done").hidden = false;
      const c = thanks(form.elements.guide.value, (form.querySelector("input[name=role]:checked") || {}).value || "", !!data.download_url, form.elements.move.value);
      document.getElementById("done-eyebrow").textContent = c[0];
      document.getElementById("done-title").textContent = c[1];
      document.getElementById("done-msg").textContent = c[2];
      if (data.download_url) {
        const a = document.createElement("a"); a.className = "link primary"; a.href = data.download_url; a.target = "_blank"; a.rel = "noopener";
        a.innerHTML = '<span class="link-label">Download your guide</span>';
        document.getElementById("done-link").appendChild(a);
      }
      if (BOOKING) {
        const c = document.createElement("a"); c.className = data.download_url ? "link" : "link primary"; c.href = BOOKING; c.target = "_blank"; c.rel = "noopener";
        c.innerHTML = '<span class="link-label">Book a 30-minute strategy call</span><span class="link-sub">On your schedule</span>';
        const lead = document.createElement("p"); lead.className = "nudge";
        lead.textContent = "Can't wait to get started? Skip the queue.";
        document.getElementById("done-link").append(lead, c);
      }
    } catch (x) {
      err.textContent = "Something went wrong. Please check your details and try again.";
      btn.disabled = false; btn.textContent = form.elements.move.value ? "Let's plan together" : !form.elements.guide.value && document.getElementById("q-wrap").hidden ? "Get my question answered" : "Register";
    }
  });
</script>
</body>
</html>`;
}

// Validates a registration. Returns { lead } or { error }.
// Channels the link page can be opened from (Follow Up Boss tag "Via X").
export const VIA = { instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", youtube: "YouTube", linkedin: "LinkedIn", pinterest: "Pinterest", email: "Email", qr: "QR Code", website: "Website", text: "Text" };
export const LEAD_SOURCE = "Link in Bio";
export const AGENT_PRIORITIES = ["Local market expert", "Years of experience", "Patient & explains", "Fast-acting", "Strong negotiator", "Quick to respond", "Luxury expertise", "First-time buyers", "Investment savvy", "Family & schools", "Acreage & land", "Mountain homes", "Waterfront", "Has a team"];
export const TRUST_PICK = "Not sure, trusts Lana to choose";
export const SELL_OPTS = ["Yes", "No", "Thinking about it"];
// "What Is My Home Worth?" questionnaire.
export const VAL_BEDS = ["1", "2", "3", "4", "5", "6+"];
export const VAL_BATHS = ["1", "1.5", "2", "2.5", "3", "3.5", "4+"];
export const VAL_CONDITION = ["Move-in ready", "Needs some updates", "Needs work"];
export const VAL_UPGRADES = ["Kitchen", "Bathrooms", "Flooring", "Roof", "Windows", "HVAC / furnace", "Finished basement", "Yard / landscaping", "Fresh paint", "Solar"];
export const VAL_TIMING = ["0–3 months", "3–6 months", "6–12 months", "12+ months", "Just curious"];
export const VAL_BUYING = ["Yes", "No", "Not sure yet"];
export const isValuationLink = (l) => String(l?.url || "") === "#valuation" || /home (is )?worth|home valu/i.test(String(l?.label || ""));

export function parseValuation(data) {
  if (!data || typeof data !== "object" || data.company) return { error: "invalid" };
  const c = (v, n) => String(v ?? "").trim().slice(0, n);
  const pick = (list, v) => list.find((o) => o === String(v ?? "").trim()) || "";
  const v = { name: c(data.name, 80), email: c(data.email, 120), phone: c(data.phone, 30), address: c(data.address, 160),
    beds: pick(VAL_BEDS, data.beds), baths: pick(VAL_BATHS, data.baths), sqft: c(data.sqft, 20), condition: pick(VAL_CONDITION, data.condition),
    upgrades: [...new Set((Array.isArray(data.upgrades) ? data.upgrades : []).filter((x) => VAL_UPGRADES.includes(x)))],
    timing: pick(VAL_TIMING, data.timing), buying: pick(VAL_BUYING, data.buying), note: c(data.note, 500),
    via: VIA[String(data.via || "").toLowerCase()] || "" };
  if (!v.address) return { error: "home address required" };
  if (!v.beds || !v.baths) return { error: "bedrooms and bathrooms required" };
  if (!v.condition || !v.timing || !v.buying) return { error: "please answer every question" };
  if (!v.name) return { error: "name required" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) return { error: "valid email required" };
  if (v.phone.replace(/\D/g, "").length < 7) return { error: "valid phone required" };
  return { val: v };
}

export function valuationSummary(v) {
  return ["HOME VALUATION REQUEST", `Name: ${v.name}`, `Email: ${v.email}`, `Phone: ${v.phone}`, `Address: ${v.address}`,
    `Beds / baths: ${v.beds} bd / ${v.baths} ba`, ...(v.sqft ? [`Approx. sq ft: ${v.sqft}`] : []), `Condition: ${v.condition}`,
    `Recent upgrades: ${v.upgrades.length ? v.upgrades.join(", ") : "None listed"}`, `Thinking of selling: ${v.timing}`, `Also buying: ${v.buying}`,
    ...(v.note ? [`Note: ${v.note}`] : []), ...(v.via ? [`Came from: ${v.via}`] : [])].join("\n");
}

export function buildFubValuationEvent(v) {
  const [firstName, ...rest] = v.name.split(/\s+/);
  const tags = ["Link in Bio", "Seller - Home Valuation", v.buying === "Yes" ? "Buyer/Seller" : "Seller", `Timeframe: ${v.timing}`];
  if (v.via) tags.push(`Via ${v.via}`);
  return {
    source: LEAD_SOURCE,
    system: "Listing DM Bot",
    type: "Seller Inquiry",
    message: `Home valuation: ${v.address} · ${v.beds} bd / ${v.baths} ba${v.sqft ? ` · ${v.sqft} sq ft` : ""} · ${v.condition} · selling ${v.timing}${v.buying === "Yes" ? " · also buying" : ""}${v.note ? ` · Note: ${v.note}` : ""}`,
    description: valuationSummary(v),
    property: { street: v.address },
    person: { firstName, lastName: rest.join(" "), emails: [{ value: v.email }], phones: [{ value: v.phone }], tags },
  };
}
export function parseMapLead(data) {
  if (!data || typeof data !== "object" || data.company) return { error: "invalid" };
  const c = (v, n) => String(v ?? "").trim().slice(0, n);
  const m = { name: c(data.name, 80), email: c(data.email, 120), phone: c(data.phone, 30), area: c(data.area, 60), via: VIA[String(data.via || "").toLowerCase()] || "" };
  if (!m.name) return { error: "name required" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.email)) return { error: "valid email required" };
  if (m.phone.replace(/\D/g, "").length < 7) return { error: "valid phone required" };
  return { m };
}
export const mapLeadSummary = (m) => ["MAP VISITOR", `Name: ${m.name}`, `Email: ${m.email}`, `Phone: ${m.phone}`, `Was exploring: ${m.area || "the area map"}`, ...(m.via ? [`Came from: ${m.via}`] : [])].join("\n");
export function buildFubMapLeadEvent(m) {
  const [firstName, ...rest] = m.name.split(/\s+/);
  const tags = ["Link in Bio", "Map Explorer", ...(m.area ? [`Area: ${m.area}`] : [])];
  if (m.via) tags.push(`Via ${m.via}`);
  return { source: LEAD_SOURCE, system: "Listing DM Bot", type: "General Inquiry",
    message: `Explored the ${m.area || "area"} map on the link page and asked for local info.`,
    description: mapLeadSummary(m),
    person: { firstName, lastName: rest.join(" "), emails: [{ value: m.email }], phones: [{ value: m.phone }], tags } };
}
export const REF_PLANS = ["Buying", "Renting first", "Not sure yet"];

export function parseLead(data, guides = DEFAULT_GUIDES) {
  if (!data || typeof data !== "object") return { error: "invalid" };
  if (data.company) return { error: "invalid" }; // honeypot filled = bot
  const clip = (s, n) => String(s ?? "").trim().slice(0, n);
  const lead = {
    name: clip(data.name, 80),
    email: clip(data.email, 120),
    phone: clip(data.phone, 30),
    role: clip(data.role, 40),
    timeframe: clip(data.timeframe, 40),
    budget: clip(data.budget, 40),
    lender: clip(data.lender, 60),
    question: clip(data.question, 120),
    question_other: clip(data.question_other, 500),
    via: VIA[String(data.via || "").toLowerCase()] || "",
    returning: data.returning === "1",
    move: MOVES[String(data.move || "")] ? String(data.move) : "",
    note: clip(data.note, 500),
    guide: null,
  };
  if (!lead.name) return { error: "name required" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email)) return { error: "valid email required" };
  if (lead.phone.replace(/\D/g, "").length < 7) return { error: "valid phone required" };
  if (!ROLES.includes(lead.role)) return { error: "choose buyer/seller" };
  if (!TIMEFRAMES.includes(lead.timeframe)) return { error: "choose timeframe" };
  if (lead.budget && !BUDGETS.includes(lead.budget)) return { error: "choose budget" };
  if (lead.lender && !LENDER.includes(lead.lender)) return { error: "choose financing" };
  if (BUYING(lead.role) && (!lead.budget || !lead.lender)) return { error: "choose budget and financing" };
  if (!QUESTIONS.includes(lead.question)) return { error: "choose a question" };
  if (lead.question === "Something else" && !lead.question_other) return { error: "type your question" };
  if (data.guide !== undefined && data.guide !== "") {
    const g = guides[Number(data.guide)];
    if (g) lead.guide = g;
  }
  return { lead };
}

// "Request a trusted agent in your new state" (out-of-state referral).
export function parseReferral(data) {
  if (!data || typeof data !== "object" || data.company) return { error: "invalid" };
  const c = (v, n) => String(v ?? "").trim().slice(0, n);
  const r = { name: c(data.name, 80), email: c(data.email, 120), phone: c(data.phone, 30), moving_to: c(data.moving_to, 100),
    timeframe: c(data.timeframe, 40), price: c(data.price, 40), plan: c(data.plan, 40), selling: SELL_OPTS.find((o) => o.toLowerCase() === String(data.selling || "").trim().toLowerCase()) || "", address: c(data.address, 160),
    priorities: [...new Set((Array.isArray(data.priorities) ? data.priorities : [data.priority]).filter((x) => AGENT_PRIORITIES.includes(x) || x === TRUST_PICK))],
    note: c(data.note, 500), direction: String(data.direction || "").toLowerCase() === "in" ? "in" : "out",
    via: VIA[String(data.via || "").toLowerCase()] || "" };
  if (!r.name) return { error: "name required" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) return { error: "valid email required" };
  if (r.phone.replace(/\D/g, "").length < 7) return { error: "valid phone required" };
  if (!r.moving_to) return { error: r.direction === "in" ? "where are you moving from?" : "where are you moving?" };
  if (!TIMEFRAMES.includes(r.timeframe) || !REF_PLANS.includes(r.plan)) return { error: "choose timeframe and plan" };
  if (!r.price) return { error: "price point required" };
  const home = r.direction === "in" ? "current" : "Colorado";
  if (!r.selling) return { error: `are you selling your ${home} home?` };
  if (r.selling === "Yes" && !r.address) return { error: `${home === "current" ? "Current" : "Colorado"} home address required` };
  if (r.selling === "No") r.address = "";
  return { ref: r };
}

export function referralSummary(r) {
  const inb = r.direction === "in";
  return [inb ? "MOVING TO COLORADO: wants an agent where they live now" : "MOVING OUT OF COLORADO: wants an agent in their new state",
    `Name: ${r.name}`, `Email: ${r.email}`, `Phone: ${r.phone}`, inb ? `Moving from: ${r.moving_to}` : `Moving to: ${r.moving_to}`, `When: ${r.timeframe}`,
    inb ? `Price point in Colorado: ${r.price}` : `Price point: ${r.price}`, inb ? `Buying or renting in Colorado: ${r.plan}` : `Buying or renting: ${r.plan}`, `Wants in an agent: ${r.priorities.length ? r.priorities.join(", ") : "No preference given"}`, ...(r.note ? [`Note: ${r.note}`] : []),
    `${inb ? "Selling current home" : "Selling Colorado home"}: ${r.selling}`, ...(r.address ? [`${inb ? "Current" : "Colorado"} home address: ${r.address}`] : []), ...(r.via ? [`Came from: ${r.via}`] : [])].join("\n");
}

export function buildFubReferralEvent(r) {
  const [firstName, ...rest] = r.name.split(/\s+/);
  const inb = r.direction === "in";
  const tags = inb
    ? ["Link in Bio", "Relocation", "Moving to Colorado", "Buyer", "Referral", "Referral Out", `Timeframe: ${r.timeframe}`]
    : ["Link in Bio", "Relocation", "Moving Out of Colorado", "Referral", "Referral Out", `Timeframe: ${r.timeframe}`];
  if (!inb && r.selling === "Yes") tags.push("Seller");
  if (!inb && r.selling === "Thinking about it") tags.push("Possible Seller");
  if (inb && r.selling !== "No") tags.push("Selling Out of State");
  if (r.via) tags.push(`Via ${r.via}`);
  return {
    source: LEAD_SOURCE,
    system: "Listing DM Bot",
    type: inb ? "General Inquiry" : r.selling === "Yes" ? "Seller Inquiry" : "General Inquiry",
    message: inb
      ? `Moving to Colorado from ${r.moving_to}: wants an agent there · ${r.timeframe} · Colorado price ${r.price} · ${r.plan} in Colorado${r.priorities.length ? ` · wants: ${r.priorities.join(", ")}` : ""}${r.selling === "Yes" ? ` · selling current home: ${r.address}` : r.selling === "Thinking about it" ? ` · may sell current home${r.address ? `: ${r.address}` : ""}` : ""}`
      : `Agent referral request: ${r.moving_to} · ${r.timeframe} · ${r.price} · ${r.plan}${r.priorities.length ? ` · wants: ${r.priorities.join(", ")}` : ""}${r.selling === "Yes" ? ` · also selling in Colorado: ${r.address}` : r.selling === "Thinking about it" ? ` · may sell in Colorado${r.address ? `: ${r.address}` : ""}` : ""}`,
    description: referralSummary(r),
    ...(r.address ? { property: inb ? { street: r.address } : { street: r.address, state: "CO" } } : {}),
    person: { firstName, lastName: rest.join(" "), emails: [{ value: r.email }], phones: [{ value: r.phone }], tags },
  };
}

// Monthly-news sign-ups (just name + email).
export function parseSubscriber(data) {
  if (!data || typeof data !== "object" || data.company) return { error: "invalid" };
  const name = String(data.name ?? "").trim().slice(0, 80);
  const email = String(data.email ?? "").trim().slice(0, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "valid email required" };
  return { sub: { name, email, via: VIA[String(data.via || "").toLowerCase()] || "" } };
}

export function buildFubSubscribeEvent(sub) {
  const [firstName, ...rest] = (sub.name || "").split(/\s+/);
  const tags = ["Link in Bio", "Monthly News"];
  if (sub.via) tags.push(`Via ${sub.via}`);
  return {
    source: LEAD_SOURCE,
    system: "Listing DM Bot",
    type: "General Inquiry",
    message: "Signed up for monthly news",
    description: `Monthly news sign-up from the link page.${sub.via ? ` Came from: ${sub.via}` : ""}`,
    person: { firstName: firstName || "Newsletter", lastName: rest.join(" ") || "Subscriber", emails: [{ value: sub.email }], tags },
  };
}

export function leadSummary(lead) {
  return [
    `Name: ${lead.name}`,
    `Email: ${lead.email}`,
    `Phone: ${lead.phone}`,
    `I am: ${lead.role}`,
    `Timeframe: ${lead.timeframe}`,
    ...(lead.budget ? [`Budget: ${lead.budget}`] : []),
    ...(lead.lender ? [`Financing: ${lead.lender}`] : []),
    `Question: ${lead.question}${lead.question === "Something else" && lead.question_other ? ` (${lead.question_other})` : ""}`,
    ...(lead.move ? [`Interested in: ${MOVES[lead.move].area}`] : []),
    ...(lead.note ? [`Note: ${lead.note}`] : []),
    `Guide: ${lead.guide ? lead.guide.title : "(none, general question)"}`,
    ...(lead.via ? [`Came from: ${lead.via}`] : []),
    ...(lead.returning ? ["Returning visitor: yes (has signed up on this page before)"] : []),
  ].join("\n");
}

export function buildFubLeadEvent(lead) {
  const [firstName, ...rest] = lead.name.split(/\s+/);
  const tags = ["Link in Bio", `Timeframe: ${lead.timeframe}`, lead.role];
  if (lead.guide) tags.push(`Guide: ${lead.guide.area}`);
  if (lead.budget) tags.push(`Budget: ${lead.budget}`);
  if (lead.lender === "I'd like a lender recommendation" || lead.lender === "Not sure yet") tags.push("Needs Lender");
  if (/new construction|custom home/i.test(lead.role) || lead.guide?.category === "newbuild") tags.push("New Construction");
  // Same Buyer / Seller / Buyer/Seller tags your existing FUB nurture automations use.
  if (lead.role === "Moving out of Colorado" || /out of colorado/i.test(lead.guide?.area || "")) tags.push("Relocation", "Moving Out of Colorado", "Referral");
  else if (lead.role === "Relocating to Colorado" || lead.guide?.category === "relocation") tags.push("Relocation", "Moving to Colorado");
  if (lead.role !== "Moving out of Colorado")
    tags.push(lead.role === "Selling" ? "Seller" : lead.role === "Buying & selling" ? "Buyer/Seller" : lead.role === "Just curious" ? "Just Curious" : "Buyer");
  if (lead.via) tags.push(`Via ${lead.via}`);
  if (lead.returning) tags.push("Returning Visitor");
  if (lead.move) tags.push(MOVES[lead.move].tag);
  return {
    source: LEAD_SOURCE,
    system: "Listing DM Bot",
    type: lead.role === "Selling" ? "Seller Inquiry" : "Registration",
    message: (lead.question === "Something else" && lead.question_other ? lead.question_other : lead.question) + (lead.move ? ` · ${MOVES[lead.move].area}` : "") + (lead.note ? ` · Note: ${lead.note}` : ""),
    description: leadSummary(lead),
    person: {
      firstName,
      lastName: rest.join(" "),
      emails: [{ value: lead.email }],
      phones: [{ value: lead.phone }],
      tags,
    },
  };
}

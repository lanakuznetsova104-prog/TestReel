// Link-in-bio page (served at "/") with gated local-guide downloads, and its
// registration handler (POST /lead) -> Follow Up Boss + email.

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const safeUrl = (u) => (/^https:\/\//i.test(String(u || "").trim()) ? String(u).trim() : "");
// Images may also be served from this worker (/img/...).
const imgUrl = (u) => (/^\/[a-z0-9/_.-]+$/i.test(String(u || "")) ? u : safeUrl(u));
export const mapEmbed = (q) => `https://www.google.com/maps?q=${encodeURIComponent(q)}&z=12&output=embed`;
export const mapLink = (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

export const ROLES = ["Buying", "Selling", "Buying & selling", "Just curious"];
export const TIMEFRAMES = ["Within 3 months", "3–6 months", "6–12 months", "12+ months", "Not sure yet"];
export const QUESTIONS = [
  "What are today's interest rates?",
  "How much home can I afford?",
  "How do I buy a house, step by step?",
  "What is my home worth?",
  "When is the best time to sell?",
  "Which neighborhood is right for me?",
  "What will closing costs be?",
  "How do I buy and sell at the same time?",
  "Something else",
];

export const DEFAULT_GUIDES = [
  { area: "Castle Rock", keywords: "castle rock", title: "Castle Rock Living Guide", blurb: "Neighborhoods, parks, trails, dining and market snapshot.", url: "" },
  { area: "Castle Pines", keywords: "castle pines", title: "Castle Pines Living Guide", blurb: "Golf, open space, communities and what homes cost.", url: "" },
  { area: "Greenwood Village", keywords: "greenwood village, greenwood", title: "Greenwood Village Living Guide", blurb: "Commute, amenities, neighborhoods and market snapshot.", url: "" },
];

const SHOWN_STATUSES = new Set(["active", "coming soon", "coming_soon", "open house", "new", ""]);

export function renderLinkPage(cfg, listings) {
  const guides = (cfg.guides && cfg.guides.length ? cfg.guides : DEFAULT_GUIDES).map((g, i) => ({ ...g, id: i }));
  const featured = listings.filter(
    (l) => SHOWN_STATUSES.has((l.status || "").toLowerCase()) && (l.show_on_link_page || "yes").toLowerCase() !== "no"
  );

  const link = (href, label, sub = "", primary = false) =>
    safeUrl(href)
      ? `<a class="link${primary ? " primary" : ""}" href="${esc(safeUrl(href))}" target="_blank" rel="noopener">
           <span class="link-label">${esc(label)}</span>${sub ? `<span class="link-sub">${esc(sub)}</span>` : ""}</a>`
      : "";

  const guideCards = guides
    .map(
      (g) => `<article class="guide">
        <p class="eyebrow">${esc(g.area)}</p>
        <h3>${esc(g.title)}</h3>
        <p>${esc(g.blurb || "")}</p>
        <div class="map"><iframe title="Map of ${esc(g.area)}" src="${esc(mapEmbed(g.map || `${g.area}, CO`))}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div>
        <a class="maplink" href="${esc(mapLink(g.map || `${g.area}, CO`))}" target="_blank" rel="noopener">Open ${esc(g.area)} in Google Maps</a>
        <button type="button" class="ghost" data-guide="${g.id}">Download the free guide</button>
      </article>`
    )
    .join("");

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
  const guideMeta = guides.map((g) => ({ id: g.id, title: g.title, area: g.area }));

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(cfg.agentName)}${cfg.brokerage ? ` · ${esc(cfg.brokerage)}` : ""}</title>
<meta name="description" content="${esc(cfg.tagline || `South Denver real estate with ${cfg.agentName}`)}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
  :root {
    --ivory:#faf8f4; --paper:#ffffff; --ink:#22211f; --muted:#6f6a62; --line:#e7e1d7;
    --accent:${/^#[0-9a-f]{3,8}$/i.test(cfg.brandColor || "") ? cfg.brandColor : "#9a7b4f"};
    --serif:"Cormorant Garamond", Georgia, "Times New Roman", serif;
    --sans:Inter, -apple-system, "Segoe UI", Roboto, sans-serif;
  }
  * { box-sizing:border-box; }
  html { -webkit-text-size-adjust:100%; }
  body { margin:0; background:var(--ivory); color:var(--ink); font:400 17px/1.6 var(--sans); }
  main { max-width:560px; margin:0 auto; padding:44px 22px 64px; }
  header { text-align:center; margin-bottom:32px; }
  .avatar { width:112px; height:112px; border-radius:50%; object-fit:cover; border:1px solid var(--line); padding:4px; background:var(--paper); }
  h1 { font:600 2.3rem/1.1 var(--serif); letter-spacing:.01em; margin:16px 0 6px; }
  .tagline { color:var(--muted); margin:0; font-size:.98rem; }
  .rule { width:48px; height:1px; background:var(--accent); margin:20px auto 0; border:0; }
  h2 { font:600 1.65rem/1.2 var(--serif); margin:44px 0 6px; text-align:center; }
  .section-sub { text-align:center; color:var(--muted); margin:0 0 20px; font-size:.95rem; }
  .eyebrow { font:600 .72rem/1 var(--sans); letter-spacing:.16em; text-transform:uppercase; color:var(--accent); margin:0 0 8px; }
  .link { display:block; text-align:center; padding:17px 18px; margin:12px 0; background:var(--paper); border:1px solid var(--line);
          border-radius:4px; color:var(--ink); text-decoration:none; transition:border-color .2s, transform .2s; }
  .link:hover { border-color:var(--accent); transform:translateY(-1px); }
  .link.primary { background:var(--ink); border-color:var(--ink); color:#fff; }
  .link-label { display:block; font:500 1rem var(--sans); letter-spacing:.02em; }
  .link-sub { display:block; font-size:.82rem; color:var(--muted); margin-top:2px; }
  .link.primary .link-sub { color:#cfc8bc; }
  .guide { background:var(--paper); border:1px solid var(--line); border-radius:4px; padding:24px 22px; margin:14px 0; text-align:center; }
  .guide h3, .listing h3 { font:600 1.35rem/1.25 var(--serif); margin:0 0 6px; }
  .guide p { color:var(--muted); margin:0 0 16px; font-size:.95rem; }
  button { font:600 .95rem var(--sans); letter-spacing:.03em; cursor:pointer; border-radius:4px; }
  .ghost { background:transparent; border:1px solid var(--ink); color:var(--ink); padding:12px 20px; }
  .ghost:hover { background:var(--ink); color:#fff; }
  .solid { width:100%; background:var(--ink); color:#fff; border:0; padding:16px; margin-top:22px; }
  .solid:disabled { opacity:.6; }
  .listing { display:block; background:var(--paper); border:1px solid var(--line); border-radius:4px; overflow:hidden; margin:14px 0; color:inherit; text-decoration:none; }
  .listing img { width:100%; aspect-ratio:3/2; object-fit:cover; display:block; }
  .listing div { padding:18px 20px; }
  .listing p { margin:0; color:var(--muted); font-size:.93rem; }
  .listing .accent { color:var(--accent); font-weight:600; margin-top:6px; }
  .center { text-align:center; margin-top:18px; }
  .signature { display:block; width:min(250px, 68%); height:auto; margin:14px auto 0; }
  .brand { font:600 .78rem/1 var(--sans); letter-spacing:.24em; text-transform:uppercase; margin:14px 0 6px; }
  .hero { display:block; position:relative; border-radius:4px; overflow:hidden; margin:0 0 18px; color:#fff; text-decoration:none; }
  .hero img { width:100%; aspect-ratio:4/5; object-fit:cover; object-position:70% 30%; display:block; transition:transform .6s; }
  .hero:hover img { transform:scale(1.02); }
  .hero-cap { position:absolute; inset:auto 0 0 0; padding:60px 22px 22px; background:linear-gradient(to top, rgba(20,18,16,.78), rgba(20,18,16,0)); display:flex; flex-direction:column; gap:6px; }
  .eyebrow.light { color:#e9dcc6; margin:0; }
  .hero-title { font:600 1.7rem/1.15 var(--serif); }
  .hero-cta { font-size:.9rem; color:#f1ebe2; }
  .about { background:var(--paper); border:1px solid var(--line); border-radius:4px; overflow:hidden; margin:40px 0 0; }
  .about img { width:100%; aspect-ratio:1/1; object-fit:cover; object-position:50% 40%; display:block; }
  .about div { padding:22px; text-align:center; }
  .about h2 { margin:0 0 8px; }
  .about p { color:var(--muted); margin:0 0 12px; font-size:.95rem; }
  .text-link, .row-links a, .maplink { color:var(--ink); font-weight:600; font-size:.9rem; text-decoration:none; border-bottom:1px solid var(--accent); padding-bottom:1px; }
  .map { margin:4px 0 10px; border:1px solid var(--line); border-radius:4px; overflow:hidden; }
  .map iframe { width:100%; height:200px; border:0; display:block; filter:grayscale(.35) contrast(1.05); }
  .maplink { display:inline-block; margin:0 0 18px; }
  .listing h3 a { color:inherit; text-decoration:none; }
  .row-links { display:flex; gap:18px; margin-top:10px !important; }
  footer { text-align:center; color:var(--muted); font-size:.78rem; margin-top:52px; line-height:1.7; }

  dialog { width:min(560px, 100%); max-height:100dvh; border:0; padding:0; border-radius:6px; background:var(--paper); color:var(--ink); }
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
    width:100%; padding:13px 14px; border:1px solid var(--line); border-radius:4px; background:var(--ivory); font:400 1rem var(--sans); color:var(--ink); }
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
  .err { color:#a33; font-size:.9rem; margin-top:10px; min-height:1em; }
  @media (max-width:420px) { .row { grid-template-columns:1fr; } h1 { font-size:2rem; } }
</style>
</head>
<body>
<main>
  <header>
    ${imgUrl(cfg.photoUrl) ? `<img class="avatar" src="${esc(imgUrl(cfg.photoUrl))}" alt="${esc(cfg.agentName)}">` : ""}
    ${imgUrl(cfg.logoUrl) ? `<img class="signature" src="${esc(imgUrl(cfg.logoUrl))}" alt="${esc(cfg.agentName)}">` : `<h1>${esc(cfg.agentName)}</h1>`}
    <p class="brand">${esc(cfg.brandName || "")}</p>
    <p class="tagline">${esc(cfg.tagline || "South Denver Real Estate")}</p>
    <hr class="rule">
  </header>

  ${imgUrl(cfg.heroImage) && safeUrl(cfg.websiteUrl) ? `<a class="hero" href="${esc(safeUrl(cfg.websiteUrl))}" target="_blank" rel="noopener">
    <img src="${esc(imgUrl(cfg.heroImage))}" alt="${esc(cfg.agentName)}, ${esc(cfg.brandName || "")}">
    <span class="hero-cap"><span class="eyebrow light">${esc(cfg.brandName || "Website")}</span><span class="hero-title">Explore homes and neighborhoods</span><span class="hero-cta">Visit ${esc(cfg.websiteUrl.replace(/^https:\/\//, "").replace(/\/$/, ""))} &rarr;</span></span>
  </a>` : ""}

  <nav aria-label="Links">
    ${link(cfg.websiteUrl, "Visit My Website", (cfg.websiteUrl || "").replace(/^https:\/\//, "").replace(/\/$/, ""), true)}
    ${link(cfg.blogUrl, "The Homeowner Blog", "Tips, market updates and home advice")}
    ${link(cfg.lifeUrl, cfg.lifeLabel || "Lana Life", cfg.lifeSub || "Lana Life Design")}
    ${link(cfg.bookingUrl, "Book a Call or Showing")}
    ${link(cfg.homeValueUrl, "What Is My Home Worth?")}
  </nav>

  ${imgUrl(cfg.aboutImage) ? `<section class="about">
    <a href="${esc(safeUrl(cfg.aboutUrl) || safeUrl(cfg.websiteUrl))}" target="_blank" rel="noopener"><img src="${esc(imgUrl(cfg.aboutImage))}" alt="Meet ${esc(cfg.agentName)}" loading="lazy"></a>
    <div>
      <p class="eyebrow">Meet ${esc(cfg.firstName || cfg.agentName)}</p>
      <h2>${esc(cfg.aboutTitle || "Your South Denver home, curated")}</h2>
      <p>${esc(cfg.aboutText || "Helping buyers and sellers across Castle Rock, Castle Pines and the south metro with design-minded guidance and local know-how.")}</p>
      <a class="text-link" href="${esc(safeUrl(cfg.aboutUrl) || safeUrl(cfg.websiteUrl))}" target="_blank" rel="noopener">More about me &rarr;</a>
    </div>
  </section>` : ""}

  <section aria-labelledby="guides">
    <h2 id="guides">Local Guides</h2>
    <p class="section-sub">Living south of Denver: free guides to each community</p>
    ${guideCards}
  </section>

  ${listingCards ? `<section aria-labelledby="listings"><h2 id="listings">Featured Homes</h2>${listingCards}</section>` : ""}

  <section aria-labelledby="ask">
    <h2 id="ask">Have a Question?</h2>
    <p class="section-sub">Rates, budget, buying or selling: ask me directly.</p>
    <div class="center"><button type="button" class="ghost" data-guide="">Ask a question</button></div>
  </section>

  <footer>
    ${esc(cfg.agentName)}${cfg.brokerage ? `<br>${esc(cfg.brokerage)}` : ""}${cfg.license ? `<br>License ${esc(cfg.license)}` : ""}<br>Equal Housing Opportunity
  </footer>
</main>

<dialog id="reg" aria-labelledby="reg-title">
  <div class="dlg">
    <button type="button" class="close" aria-label="Close" data-close>&times;</button>
    <form id="lead" novalidate>
      <p class="eyebrow" id="reg-area"></p>
      <h2 id="reg-title">Get the guide</h2>
      <p class="section-sub">Tell me a little about you and the guide is yours.</p>
      <input type="hidden" name="guide">
      <div class="row">
        <div class="field"><label class="lbl" for="f-name">Name</label><input type="text" id="f-name" name="name" required maxlength="80" autocomplete="name"></div>
        <div class="field"><label class="lbl" for="f-phone">Phone</label><input type="tel" id="f-phone" name="phone" required maxlength="30" autocomplete="tel"></div>
      </div>
      <div class="field"><label class="lbl" for="f-email">Email</label><input type="email" id="f-email" name="email" required maxlength="120" autocomplete="email"></div>
      <fieldset><legend>I am</legend><div class="choices">${radios("role", ROLES)}</div></fieldset>
      <div class="field"><label class="lbl" for="f-time">When would you like to make a move?</label>
        <select id="f-time" name="timeframe" required><option value="" disabled selected>Choose a timeframe</option>${opts(TIMEFRAMES)}</select></div>
      <div class="field"><label class="lbl" for="f-q">The one question you'd most like answered</label>
        <select id="f-q" name="question" required><option value="" disabled selected>Choose a question</option>${opts(QUESTIONS)}</select></div>
      <div class="field" id="other-wrap" hidden><label class="lbl" for="f-other">Your question</label><textarea id="f-other" name="question_other" maxlength="500" rows="3"></textarea></div>
      <input class="hp" name="company" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button type="submit" class="solid">Register</button>
      <p class="err" id="err" role="alert"></p>
      <p class="fine">By registering you agree to be contacted by ${esc(cfg.agentName)} by phone, text or email. No spam. Unsubscribe anytime.</p>
    </form>
    <div id="done" class="done" hidden>
      <p class="eyebrow">Thank you</p>
      <h2>You're registered</h2>
      <p class="section-sub" id="done-msg">I'll be in touch shortly.</p>
      <div id="done-link"></div>
    </div>
  </div>
</dialog>

<script>
  const GUIDES = ${JSON.stringify(guideMeta).replace(/</g, "\\u003c")};
  const dlg = document.getElementById("reg"), form = document.getElementById("lead");
  const q = form.elements.question, otherWrap = document.getElementById("other-wrap");
  q.addEventListener("change", () => { otherWrap.hidden = q.value !== "Something else"; });
  document.querySelectorAll("[data-guide]").forEach((b) => b.addEventListener("click", () => {
    const g = GUIDES.find((x) => String(x.id) === b.dataset.guide);
    form.elements.guide.value = g ? g.id : "";
    document.getElementById("reg-area").textContent = g ? g.area : "";
    document.getElementById("reg-title").textContent = g ? g.title : "Ask me anything";
    dlg.showModal();
  }));
  const pre = new URLSearchParams(location.search).get("guide");
  if (pre !== null) { const b = document.querySelector('[data-guide="' + CSS.escape(pre) + '"]'); if (b) b.click(); }
  document.querySelector("[data-close]").addEventListener("click", () => dlg.close());
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = document.getElementById("err"); err.textContent = "";
    if (!form.checkValidity()) { err.textContent = "Please fill in every field so I can send your guide."; form.reportValidity(); return; }
    const btn = form.querySelector("button[type=submit]"); btn.disabled = true; btn.textContent = "Sending…";
    try {
      const r = await fetch("/lead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "error");
      form.hidden = true; document.getElementById("done").hidden = false;
      if (data.download_url) {
        document.getElementById("done-msg").textContent = "Your guide is ready. I'll also follow up with an answer to your question.";
        const a = document.createElement("a"); a.className = "link primary"; a.href = data.download_url; a.target = "_blank"; a.rel = "noopener";
        a.innerHTML = '<span class="link-label">Download your guide</span>';
        document.getElementById("done-link").appendChild(a);
      }
    } catch (x) {
      err.textContent = "Something went wrong. Please check your details and try again.";
      btn.disabled = false; btn.textContent = "Register";
    }
  });
</script>
</body>
</html>`;
}

// Validates a registration. Returns { lead } or { error }.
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
    question: clip(data.question, 120),
    question_other: clip(data.question_other, 500),
    guide: null,
  };
  if (!lead.name) return { error: "name required" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email)) return { error: "valid email required" };
  if (lead.phone.replace(/\D/g, "").length < 7) return { error: "valid phone required" };
  if (!ROLES.includes(lead.role)) return { error: "choose buyer/seller" };
  if (!TIMEFRAMES.includes(lead.timeframe)) return { error: "choose timeframe" };
  if (!QUESTIONS.includes(lead.question)) return { error: "choose a question" };
  if (data.guide !== undefined && data.guide !== "") {
    const g = guides[Number(data.guide)];
    if (g) lead.guide = g;
  }
  return { lead };
}

export function leadSummary(lead) {
  return [
    `Name: ${lead.name}`,
    `Email: ${lead.email}`,
    `Phone: ${lead.phone}`,
    `I am: ${lead.role}`,
    `Timeframe: ${lead.timeframe}`,
    `Question: ${lead.question}${lead.question === "Something else" && lead.question_other ? ` (${lead.question_other})` : ""}`,
    `Guide: ${lead.guide ? lead.guide.title : "(none, general question)"}`,
  ].join("\n");
}

export function buildFubLeadEvent(lead) {
  const [firstName, ...rest] = lead.name.split(/\s+/);
  const tags = ["Link in Bio", `Timeframe: ${lead.timeframe}`, lead.role];
  if (lead.guide) tags.push(`Guide: ${lead.guide.area}`);
  return {
    source: "Instagram Link in Bio",
    system: "Listing DM Bot",
    type: lead.role === "Selling" ? "Seller Inquiry" : "Registration",
    message: lead.question === "Something else" && lead.question_other ? lead.question_other : lead.question,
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

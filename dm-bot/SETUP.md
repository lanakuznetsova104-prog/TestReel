# The Lana Collection: Links + DM Bot: Setup

One small server (a Cloudflare Worker) that does three things:

1. **Link-in-bio page** (`/`): Website, Homeowner Blog, Lana Life Design, booking, home value, South Denver local guides, featured listings.
2. **Guide registration**: guides are gated. Visitors give name, email, phone, buyer/seller/just curious, timeframe and their main question. Each registration goes to **Follow Up Boss** and to **your email**, then they get the download.
3. **Instagram + Facebook auto-replies**:
   - Comment or DM **"CASTLE ROCK"** (or any guide keyword): instant DM with that guide's registration link, plus a public "Sent! Check your DMs 📩".
   - Comment on a listing post, or DM about a listing: Claude replies with that listing's facts from your sheet and its thelanacollection.com link.
   - Any other DM: Claude answers from your listing data and offers booking or guides. Hot leads go to Follow Up Boss and trigger an email alert.
   - When you reply yourself from the Instagram/Meta inbox, the bot pauses for that person for 12 hours.

Fair Housing guardrails, no rate or lending advice, and "I'll have Lana follow up" for anything not in your data are built into the reply rules (`src/core.js`, `buildSystemPrompt`).

---

## What you need (accounts and keys)

| Item | Where | Cost |
|---|---|---|
| Cloudflare account | dash.cloudflare.com | Free tier is enough |
| Anthropic API key | console.anthropic.com | Pay per use; cents per conversation |
| Meta developer app | developers.facebook.com | Free; needs App Review |
| Instagram **Business** account linked to a **Facebook Page** | Instagram settings / Meta Business Suite | Free |
| Follow Up Boss API key | FUB → Admin → API | Included |
| Resend account (email alerts) | resend.com | Free tier |
| Google Sheet for listings | Copy `listings-template.csv` into a sheet | Free |
| Guide PDFs | Upload anywhere with an https link (Google Drive "anyone with link", your website, Dropbox) | — |

## Step 1: Listings sheet
1. Import `listings-template.csv` into a new Google Sheet. Keep the header row.
2. One row per listing. `keyword` is the word people comment (e.g. `OAK`). `listing_url` is the page on thelanacollection.com. `post_ids` holds the Instagram/Facebook post IDs for that listing (optional; lets any comment on that post count, with no keyword needed). `status`: Active / Coming Soon / Pending / Sold. Only Active and Coming Soon show on the link page.
3. File → Share → **Publish to web** → that sheet → **CSV** → copy the link into `LISTINGS_CSV_URL`.
4. Edit the sheet any time. The bot picks up changes within 5 minutes.

## Step 2: Deploy the worker
```bash
cd dm-bot
npm install
npx wrangler login
npx wrangler kv namespace create BOT_KV      # paste the id into wrangler.toml
# fill in the [vars] block in wrangler.toml (names, links, GUIDES urls, ALERT_EMAIL)
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler secret put FUB_API_KEY
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put META_VERIFY_TOKEN    # any random phrase you make up
npx wrangler secret put ADMIN_PASSWORD       # password for your page editor (/admin), 12+ characters
npx wrangler deploy
```
Put the deployed URL into `PUBLIC_URL` and deploy again. Optional: attach a custom domain such as `links.thelanacollection.com` (Cloudflare → Workers → your worker → Domains).

**Put `PUBLIC_URL` in your Instagram bio.** That is your link-in-bio.

## Step 3: Meta app (Instagram + Facebook)
1. developers.facebook.com → Create app → type **Business**. Add the **Messenger** and **Instagram** (API setup with Facebook Login) products.
2. Connect your Facebook Page (which has your Instagram Business account linked). Generate a **Page access token**, make it long-lived, then `npx wrangler secret put META_PAGE_TOKEN`.
3. App settings → Basic → **App secret**: `npx wrangler secret put META_APP_SECRET`. Copy the **App ID** into `META_APP_ID`.
4. Put your Page ID into `META_PAGE_ID` and your Instagram business account ID into `META_IG_USER_ID`.
5. Webhooks: callback URL `PUBLIC_URL/webhook`, verify token = your `META_VERIFY_TOKEN`.
   - Instagram: subscribe to `messages`, `messaging_echoes` (lets the bot pause when you reply), `comments`.
   - Page: subscribe to `messages`, `message_echoes`, `feed`.
6. In the Instagram app: Settings → Messages and story replies → Connected tools → **Allow access to messages**.
7. Permissions to request in **App Review**: `instagram_basic`, `instagram_manage_messages`, `instagram_manage_comments`, `pages_messaging`, `pages_manage_metadata`, `pages_read_engagement`, `pages_manage_engagement`, `pages_show_list`. Complete **Business Verification**. Review usually takes 1–3 weeks. Until then the bot only answers people with a role on the app (you), which is how you test it.

## Step 4: Email alerts
Resend → API key → secret `RESEND_API_KEY`; set `ALERT_EMAIL`. With no domain set up, Resend only sends to the email that owns the Resend account. To send from `alerts@thelanacollection.com`, verify the domain in Resend and set `ALERT_FROM`.

## Step 5: Test
- Open `PUBLIC_URL`, register for a guide, and check that the lead appears in Follow Up Boss and your inbox.
- From a second Instagram account added as a tester on the app: comment "Castle Rock" on a post and DM a listing question.
- Emergency stop: set `BOT_PAUSED = "true"` and deploy. The link page keeps working; auto-replies stop.

## Meta's rules (built in, but know them)
- DMs can only be answered within 24 hours of the person's last message.
- One private DM per comment, within 7 days of the comment.
- The bot never cold-messages anyone.
- About 200 automated DMs per hour per account.

## Editing your page (no code)
Open `PUBLIC_URL/admin` on your phone or computer and sign in with `ADMIN_PASSWORD`.
- **Photos**: tap the Headshot, Featured photo or Logo frame and pick a photo. It is resized for you.
- **Name & About**: tagline, bio, brokerage, license.
- **Social icons**: paste a link or an @handle (Instagram, Facebook, YouTube, TikTok, Pinterest, LinkedIn, X, Zillow, email, phone). Blank = hidden.
- **Link buttons**: add, rename, reorder (↑ ↓), delete; "Highlight" makes a button navy.
- **Luxury home gallery**: up to 12 photos with a caption and optional link.
- **Videos**: paste YouTube (incl. Shorts) or Vimeo links and they play on the page; Instagram/TikTok links show as a button.
- **Tagline + catchy line**: under your signature (Name & About). Use " · " between phrases.
- **Moving To or From Colorado?**: two relocation guides side by side (guides with "Show in" = Moving to / from Colorado). Leads are tagged `Relocation` + `Moving to Colorado` or `Moving Out of Colorado` + `Referral`.
- **Monthly news**: small sign-up near the bottom; sign-ups go to FUB tagged `Monthly News`. Add a "See a sample issue" link in the Monthly News card.
- **Reviews** ("See What Others Are Saying"): gold-star review cards near the bottom, swipeable. Pre-filled with excerpts of real Google reviews; paste full text, add new ones, reorder or delete. Word for word only, never invented.
- **Brand + brokerage logo**: The Lana Collection | LIV Sotheby's lockup shown above the footer.
- **Local guides (carousel)**: one slide per area: cover photo, title, description, comment words (e.g. "castle rock"), "Learn about the neighborhood" link to your website, and the PDF link (revealed only after someone registers). Each guide is set to show in either the Local Guides or the New Construction & Custom Homes carousel. Comment words you save here are what the DM bot listens for.
- **Colors**: presets (Navy & Champagne is the default) or your own.
- **Sections**: show/hide About, Gallery, Guides, Listings, Question.

Tap **Save & publish**. The live page updates within a minute. Replaced photos are deleted automatically.
After 10 wrong passwords the editor locks for 15 minutes.

## Follow Up Boss: lead source and follow-up

Every link-page registration arrives in FUB with **Lead Source = "Link in Bio"** and these tags:
`Link in Bio`, `Buyer` / `Seller` / `Buyer/Seller` / `Just Curious`, the exact role, `Timeframe: …`, `Guide: <area>`,
`Budget: …`, `Needs Lender`, `New Construction`, and `Via Instagram` / `Via Facebook` / `Via TikTok`… (where they came from).
Use `?src=facebook` (or tiktok, youtube, linkedin, email, qr, text) on the link where you post it if you want the channel exact.

DM-bot leads arrive as source "Instagram DM" / "Facebook Messenger" with tag `Social DM Bot`.

To start follow-up automatically, in FUB go to **Admin → Lead Flow → Add source "Link in Bio"** and pick the action plan
(suggested: `*KTS New Buyer Lead - general` for buyers). Sellers can be routed with an automation on tag `Seller` →
`*KTS New Seller Lead`; `Needs Lender` → `Lender / New Buyer Inquiry`.

## Changing things
- Guides: edit them in `/admin`. `GUIDES` in `wrangler.toml` is only the starting set.
- Form choices (timeframes, questions): top of `src/linkpage.js`.
- Tone and rules: `buildSystemPrompt` in `src/core.js`.
- Tests: `npm test`.

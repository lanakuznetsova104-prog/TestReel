// Meta (Instagram + Facebook) webhook parsing and Graph API sending.
// Uses one Facebook Page access token: the Instagram professional account must be
// linked to the Facebook Page, and the app needs instagram_manage_messages,
// instagram_manage_comments, pages_messaging, pages_manage_engagement,
// pages_read_engagement, instagram_basic, pages_manage_metadata.

export async function verifySignature(appSecret, rawBody, header) {
  if (!appSecret || !header || !header.startsWith("sha256=")) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(appSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody));
  const expected = [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return timingSafeEqual(expected, header.slice(7));
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Normalizes a webhook body into a list of events:
//   { kind: "dm", platform, user_id, text, mid }
//   { kind: "comment", platform, user_id, username, name, text, comment_id, media_id }
//   { kind: "echo", platform, user_id, app_id }   (a message the Page itself sent)
export function parseWebhook(body, ownIds = []) {
  const events = [];
  const platform = body.object === "instagram" ? "instagram" : body.object === "page" ? "facebook" : null;
  if (!platform) return events;
  const own = new Set(ownIds.filter(Boolean).map(String));

  for (const entry of body.entry || []) {
    for (const m of entry.messaging || []) {
      if (m.message?.is_echo) {
        events.push({ kind: "echo", platform, user_id: String(m.recipient?.id), app_id: m.message.app_id ? String(m.message.app_id) : "" });
        continue;
      }
      if (!m.message || m.message.is_deleted || m.message.is_unsupported) continue;
      const text = m.message.text || (m.message.attachments?.length ? "[sent an attachment]" : "");
      if (!text) continue;
      const user = String(m.sender?.id);
      if (own.has(user)) continue;
      events.push({ kind: "dm", platform, user_id: user, text, mid: m.message.mid || "" });
    }

    for (const ch of entry.changes || []) {
      const v = ch.value || {};
      if (platform === "instagram" && ch.field === "comments") {
        const user = String(v.from?.id || "");
        if (!user || own.has(user) || v.parent_id) continue; // skip own comments and replies-to-replies
        events.push({
          kind: "comment",
          platform,
          user_id: user,
          username: v.from?.username || "",
          name: "",
          text: v.text || "",
          comment_id: String(v.id),
          media_id: String(v.media?.id || ""),
        });
      }
      if (platform === "facebook" && ch.field === "feed" && v.item === "comment" && v.verb === "add") {
        const user = String(v.from?.id || "");
        if (!user || own.has(user)) continue;
        if (v.parent_id && v.parent_id !== v.post_id) continue; // only top-level comments
        events.push({
          kind: "comment",
          platform,
          user_id: user,
          username: "",
          name: v.from?.name || "",
          text: v.message || "",
          comment_id: String(v.comment_id),
          media_id: String(v.post_id || ""),
        });
      }
    }
  }
  return events;
}

export function graphClient({ fetchFn, token, pageId, version = "v23.0" }) {
  const base = `https://graph.facebook.com/${version}`;
  async function call(path, { method = "POST", body, query = {} } = {}) {
    const qs = new URLSearchParams({ ...query, access_token: token }).toString();
    const res = await fetchFn(`${base}/${path}?${qs}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Graph ${path} ${res.status}: ${JSON.stringify(data.error || data)}`);
    return data;
  }
  return {
    // DM reply (Instagram or Messenger) within the 24-hour window.
    sendDm: (userId, text) =>
      call(`${pageId}/messages`, { body: { recipient: { id: userId }, messaging_type: "RESPONSE", message: { text } } }),
    // One private DM to a commenter (allowed once per comment, within 7 days).
    privateReply: (commentId, text) =>
      call(`${pageId}/messages`, { body: { recipient: { comment_id: commentId }, message: { text } } }),
    // Public reply under the comment.
    publicReply: (platform, commentId, text) =>
      platform === "instagram"
        ? call(`${commentId}/replies`, { body: { message: text } })
        : call(`${commentId}/comments`, { body: { message: text } }),
    // Best-effort profile lookup for a DM sender.
    profile: (userId, platform) =>
      call(userId, {
        method: "GET",
        query: { fields: platform === "instagram" ? "name,username" : "first_name,last_name" },
      }).catch(() => ({})),
  };
}

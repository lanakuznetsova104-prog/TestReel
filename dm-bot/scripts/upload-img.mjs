// Uploads public/img/* into BOT_KV as "asset:img/<file>" (served by the worker at /img/<file>).
import { readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
for (const f of readdirSync("public/img").filter((x) => /\.(jpe?g|png|webp|svg)$/i.test(x))) {
  execFileSync("npx", ["wrangler", "kv", "key", "put", `asset:img/${f}`, "--path", `public/img/${f}`, "--binding", "BOT_KV", "--remote"], { stdio: "inherit" });
}

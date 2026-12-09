// Creates .env from .env.example and fills every empty value with a fresh random secret.
// Usage: npm run env:init            (refuses to overwrite an existing .env)
//        npm run env:init -- --force (replace it, e.g. to rotate every secret)
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const force = process.argv.includes("--force");
if (existsSync(".env") && !force) {
  console.error(".env already exists. Use `npm run env:init -- --force` to replace it.");
  process.exit(1);
}

const generated = [];
const env = readFileSync(".env.example", "utf8").replace(/^([A-Z0-9_]+)=$/gm, (_line, key) => {
  generated.push(key);
  return `${key}=${randomBytes(32).toString("base64url")}`;
});

writeFileSync(".env", env, { mode: 0o600 });
console.log(`Wrote .env with new values for: ${generated.join(", ") || "(none)"}`);

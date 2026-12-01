// Moves the site to its own domain: node tools/set-domain.mjs gorynych.com.ua
// Run it only after the domain's DNS points to GitHub Pages (see README, «Власний домен»):
// the CNAME file it writes makes the old github.io address redirect to the new one.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const root = path.resolve(import.meta.dirname, "..");
const domain = String(process.argv[2] || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/+$/, "");
if (!/^(?=.{4,253}$)([a-z0-9-]{1,63}\.)+[a-z]{2,63}$/.test(domain) || /(^|\.)-|-(\.|$)/.test(domain)) {
  console.error("Usage: node tools/set-domain.mjs gorynych.com.ua");
  process.exit(1);
}

const { SITE_URL: oldUrl } = createRequire(import.meta.url)(path.join(root, "static-menu.js"));
const newUrl = `https://${domain}/`;
if (oldUrl === newUrl) {
  console.log(`Already set to ${newUrl}`);
  process.exit(0);
}

const files = ["index.html", "sitemap.xml", "robots.txt", "static-menu.js", "README.md"];
for (const file of files) {
  const full = path.join(root, file);
  const text = fs.readFileSync(full, "utf8");
  const count = text.split(oldUrl).length - 1;
  fs.writeFileSync(full, text.split(oldUrl).join(newUrl));
  console.log(`${file}: ${count} address(es) updated`);
}
fs.writeFileSync(path.join(root, "CNAME"), `${domain}\n`);
console.log(`CNAME: ${domain}\nThe site address is now ${newUrl}`);

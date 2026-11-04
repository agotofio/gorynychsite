// Refreshes the static menu and Schema.org menu in index.html from data/menu.json.
// Run after editing menu.json by hand: node tools/build-static-menu.mjs
// (the admin panel does the same thing automatically when it publishes).
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const root = path.resolve(import.meta.dirname, "..");
const { applyToIndex } = createRequire(import.meta.url)(path.join(root, "static-menu.js"));

const indexPath = path.join(root, "index.html");
const menu = JSON.parse(fs.readFileSync(path.join(root, "data", "menu.json"), "utf8"));
const updated = applyToIndex(fs.readFileSync(indexPath, "utf8"), menu);
if (updated === null) throw new Error("index.html has no static-menu markers");
fs.writeFileSync(indexPath, updated);
console.log("index.html updated");

"use strict";

/**
 * Builds the plain HTML menu and the Schema.org menu inside index.html, so search
 * engines and visitors without JavaScript can read it. Used by tools/build-static-menu.mjs
 * and by the admin panel, which refreshes both blocks in every publish commit.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.GorynychStaticMenu = api;
})(typeof globalThis !== "undefined" ? globalThis : this, () => {
  // The public address of the site. tools/set-domain.mjs changes it everywhere at once.
  const SITE_URL = "https://agotofio.github.io/gorynychsite/";
  const HTML_START = "<!-- static-menu:start -->";
  const HTML_END = "<!-- static-menu:end -->";
  const LD_START = "<!-- static-menu-ld:start -->";
  const LD_END = "<!-- static-menu-ld:end -->";

  function esc(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /** Only what the public menu shows: no hidden items and no list awaiting confirmation. */
  function publicCategories(menu) {
    return (menu.categories || [])
      .filter((category) => category && category.id !== "unknown" && category.available !== false && Array.isArray(category.items))
      .map((category) => ({
        ...category,
        items: category.items.filter((item) => item && String(item.name ?? "").trim() && !item.pending && item.available !== false),
      }))
      .filter((category) => category.items.length > 0);
  }

  function renderHtml(menu) {
    return publicCategories(menu)
      .map((category) => {
        const items = category.items
          .map((item) => {
            const price = String(item.price ?? "").trim();
            const isAmount = /\d/.test(price);
            return [
              '<article class="menu-item no-photo"><div class="item-body"><div class="item-top">',
              `<h3 class="item-name">${esc(item.name)}</h3>`,
              `<span class="item-price${isAmount ? "" : " no-currency"}">${esc(price || "уточнюйте")}</span>`,
              "</div>",
              item.description ? `<p class="item-desc">${esc(item.description)}</p>` : "",
              item.weight ? `<p class="item-meta">${esc(item.weight)}</p>` : "",
              "</div></article>",
            ].join("");
          })
          .join("\n");
        return [
          `<section class="menu-section" id="${esc(category.id)}" aria-labelledby="${esc(category.id)}-heading">`,
          `<div class="section-head"><h2 id="${esc(category.id)}-heading">${esc(category.name)}</h2>${category.note ? `<p>${esc(category.note)}</p>` : ""}</div>`,
          `<div class="items-grid">\n${items}\n</div>`,
          "</section>",
        ].join("\n");
      })
      .join("\n");
  }

  function offersFor(item) {
    const prices = String(item.price ?? "").split("/").map((part) => part.trim().replace(",", ".")).filter((part) => /^\d+(\.\d+)?$/.test(part));
    const offers = prices.map((price) => ({ "@type": "Offer", price, priceCurrency: "UAH" }));
    if (!offers.length) return undefined;
    return offers.length === 1 ? offers[0] : offers;
  }

  function renderJsonLd(menu, siteUrl = SITE_URL) {
    const data = {
      "@context": "https://schema.org",
      "@type": "Menu",
      "@id": `${siteUrl}#menu`,
      name: `${menu.meta?.venue || "Art-Pub Gorynych"} — Меню`,
      url: siteUrl,
      inLanguage: "uk",
      hasMenuSection: publicCategories(menu).map((category) => ({
        "@type": "MenuSection",
        name: category.name,
        hasMenuItem: category.items.map((item) => {
          const entry = { "@type": "MenuItem", name: item.name };
          if (item.description) entry.description = item.description;
          const offers = offersFor(item);
          if (offers) entry.offers = offers;
          return entry;
        }),
      })),
    };
    // "<" can't appear raw: a dish name must never be able to close the script tag.
    return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
  }

  function replaceBetween(text, start, end, content) {
    const from = text.indexOf(start);
    const to = text.indexOf(end);
    if (from < 0 || to < from) return null;
    return `${text.slice(0, from + start.length)}\n${content}\n${text.slice(to)}`;
  }

  /** Returns index.html with both blocks refreshed, or null if its markers are missing. */
  function applyToIndex(indexHtml, menu, siteUrl = SITE_URL) {
    const withHtml = replaceBetween(indexHtml, HTML_START, HTML_END, renderHtml(menu));
    if (withHtml === null) return null;
    return replaceBetween(withHtml, LD_START, LD_END, renderJsonLd(menu, siteUrl));
  }

  return { applyToIndex, renderHtml, renderJsonLd, publicCategories, SITE_URL };
});

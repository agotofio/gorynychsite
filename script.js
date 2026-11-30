"use strict";

/**
 * Art-Pub Gorynych — digital menu
 * Loads structured menu data from data/menu.json, renders categories/items,
 * and wires up search, filters, category navigation and the quick-view modal.
 */

const MENU_DATA_URL = "data/menu.json";
const TRANSLATIONS_URL = "data/menu.en.json";
const SIGNATURE_CATEGORY_ID = "gorynych-dishes";
// Phones last updated before 2023 only know the capital's previous spelling.
const VENUE_TIME_ZONES = ["Europe/Kyiv", "Europe/Kiev"];
const LANG_KEY = "gorynych-lang";
const ORDER_KEY = "gorynych-order";
const MAX_ORDER_QTY = 99;
const SIDEBAR_BREAKPOINT = 1100;
// Draft preview: admin.html opens the site as index.html?preview=1.
const IS_PREVIEW = new URLSearchParams(location.search).has("preview");
const ADMIN_DRAFT_KEY = "gorynych-admin-draft";
const ADMIN_IMAGE_DB = "gorynych-admin";
const previewImages = new Map();

/** In preview, photos not published yet come from the admin panel's local storage. */
function assetUrl(path) {
  return previewImages.get(path) || path;
}

/** Photos uploaded through the admin panel have no AVIF copy (browsers can't encode it). */
function hasAvif(image) {
  return !image.startsWith("upload-");
}

/* ---------------------------------------------------------------------- */
/* Language                                                               */
/* ---------------------------------------------------------------------- */

const I18N = {
  uk: {
    metaTitle: "Art-Pub Gorynych | Меню — Чернігів, просп. Перемоги, 104",
    metaDescription: "Меню Art-Pub Gorynych у Чернігові: страви з мангалу, закуски, салати, дошки на компанію, пиво, вина, коктейлі та фірмові наливки. Перегляньте ціни онлайн.",
    skipLink: "Перейти до меню",
    homeLabel: "Art-Pub Gorynych — на початок меню",
    contactsLabel: "Контакти",
    instagramLabel: "Instagram Art-Pub Gorynych (відкриється в новій вкладці)",
    switchLang: "Switch to English",
    eyebrow: "Меню ресторану",
    pricesShort: "ціни у грн",
    bookTable: "Забронювати стіл",
    route: "Маршрут",
    review: "Відгук у Google",
    photosLabel: "Фото страв",
    altBurger: "Фірмовий бургер «Горинич»",
    altBoard: "Дошка на компанію",
    altSeafood: "Морські скарби",
    altLamb: "Каре ягняти",
    controlsLabel: "Пошук і фільтри меню",
    searchLabel: "Пошук у меню",
    searchPlaceholder: "Пошук: страва, інгредієнт",
    clearSearch: "Очистити пошук",
    filtersLabel: "Фільтри меню",
    filterAll: "Все меню",
    filterFood: "Страви",
    filterDrinks: "Бар",
    filterPhoto: "З фото",
    filterUnder200: "До 200 ₴",
    filterCompany: "На компанію",
    filterBeer: "До пива",
    filterCocktails: "Коктейлі",
    filterDesserts: "Десерти",
    resetFilters: "Скинути",
    categoriesLabel: "Категорії меню",
    itemsLabel: "Позиції меню",
    pricesNote: "Ціни у гривнях.",
    backToTop: "Повернутися нагору",
    callAria: "Зателефонувати",
    openUntil: "Відчинено до {time}",
    closedUntil: "Зачинено · відкриємось о {time}",
    signature: "Фірмове",
    found: "Знайдено",
    nothingFound: "Нічого не знайдено",
    emptyHint: "Спробуйте інший запит або очистіть пошук.",
    emptyReset: "Очистити пошук та фільтри",
    portionNote: "Об’єм порцій уточнюється.",
    pendingPrice: "Уточнюється",
    askPrice: "уточнюйте",
    priceFor: "{price} гривень за {unit}",
    close: "Закрити",
    ingredients: "Склад",
    askIngredients: "Склад уточнюйте у персоналу.",
    photosOfItem: "Фотографії позиції",
    photoN: "Фото {n}",
    itemDetails: "Деталі позиції меню",
    menuUnavailable: "Меню тимчасово недоступне",
    retry: "Спробувати ще раз",
    errorCorrupt: "Дані меню пошкоджені. Спробуйте оновити сторінку.",
    errorEmpty: "У файлі меню немає доступних позицій.",
    errorNetwork: "Перевірте з'єднання з інтернетом і спробуйте ще раз.",
    menuUpdated: "Меню оновлено {date}",
    myOrder: "Моє замовлення",
    orderAdd: "Додати до замовлення",
    orderLess: "Прибрати одну",
    orderMore: "Додати ще одну",
    orderChoose: "Обрати порцію",
    orderTotal: "Разом",
    orderNote: "Це не онлайн-замовлення. Покажіть список офіціанту. Сума орієнтовна.",
    orderClear: "Очистити список",
    orderClearConfirm: "Точно очистити?",
  },
  en: {
    metaTitle: "Art-Pub Gorynych | Menu — Chernihiv, 104 Peremohy Ave",
    metaDescription: "Art-Pub Gorynych menu in Chernihiv: charcoal grill, starters, salads, boards to share, beer, wine, cocktails and house infusions. See prices online.",
    skipLink: "Skip to menu",
    homeLabel: "Art-Pub Gorynych — back to the top of the menu",
    contactsLabel: "Contacts",
    instagramLabel: "Art-Pub Gorynych on Instagram (opens in a new tab)",
    switchLang: "Перейти на українську",
    eyebrow: "Restaurant menu",
    pricesShort: "prices in UAH",
    bookTable: "Book a table",
    route: "Directions",
    review: "Google review",
    photosLabel: "Dish photos",
    altBurger: "Gorynych signature burger",
    altBoard: "Board to share",
    altSeafood: "Sea Treasures platter",
    altLamb: "Rack of lamb",
    controlsLabel: "Menu search and filters",
    searchLabel: "Search the menu",
    searchPlaceholder: "Search: dish, ingredient",
    clearSearch: "Clear search",
    filtersLabel: "Menu filters",
    filterAll: "Full menu",
    filterFood: "Food",
    filterDrinks: "Bar",
    filterPhoto: "With photo",
    filterUnder200: "Under 200 ₴",
    filterCompany: "To share",
    filterBeer: "With beer",
    filterCocktails: "Cocktails",
    filterDesserts: "Desserts",
    resetFilters: "Reset",
    categoriesLabel: "Menu sections",
    itemsLabel: "Menu items",
    pricesNote: "Prices in Ukrainian hryvnias (UAH).",
    backToTop: "Back to top",
    callAria: "Call",
    openUntil: "Open until {time}",
    closedUntil: "Closed · opens at {time}",
    signature: "Signature",
    found: "Found",
    nothingFound: "Nothing found",
    emptyHint: "Try another search or clear it.",
    emptyReset: "Clear search and filters",
    portionNote: "Please ask about portion sizes.",
    pendingPrice: "To be confirmed",
    askPrice: "ask staff",
    priceFor: "{price} hryvnias for {unit}",
    close: "Close",
    ingredients: "Ingredients",
    askIngredients: "Please ask staff about ingredients.",
    photosOfItem: "Item photos",
    photoN: "Photo {n}",
    itemDetails: "Menu item details",
    menuUnavailable: "The menu is temporarily unavailable",
    retry: "Try again",
    errorCorrupt: "The menu data is damaged. Please reload the page.",
    errorEmpty: "The menu has no available items.",
    errorNetwork: "Check your internet connection and try again.",
    menuUpdated: "Menu updated {date}",
    myOrder: "My order",
    orderAdd: "Add to order",
    orderLess: "Remove one",
    orderMore: "Add one more",
    orderChoose: "Choose a portion",
    orderTotal: "Total",
    orderNote: "This is not an online order. Show this list to your server. The total is approximate.",
    orderClear: "Clear the list",
    orderClearConfirm: "Clear it for sure?",
  },
};

const EN_UNITS = { "г": "g", "кг": "kg", "мл": "ml", "л": "l", "пляшка": "bottle" };

function readStored(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // private mode or blocked storage: the menu still works
  }
}

function writeStored(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Same as above: the choice just won't survive a reload.
  }
}

function readLanguage() {
  const fromUrl = new URLSearchParams(location.search).get("lang");
  if (fromUrl === "en" || fromUrl === "uk") return fromUrl;
  return readStored(LANG_KEY) === "en" ? "en" : "uk";
}

let lang = readLanguage();
let translations = null;

function t(key, values = {}) {
  const text = I18N[lang][key] ?? I18N.uk[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (match, name) => values[name] ?? match);
}

/** Translations are keyed by the exact Ukrainian text, so edited text simply stays Ukrainian until translated. */
function tr(text) {
  return lang === "en" && translations && text ? translations[text] ?? text : text;
}

/** "0,3 л" becomes "0.3 l" in English. */
function localizeUnit(value = "") {
  if (lang !== "en") return value;
  return String(value)
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(/(^|[\s\d/])(пляшка|мл|кг|л|г)(?=$|[\s/])/g, (match, before, unit) => before + EN_UNITS[unit]);
}

function applyStaticText() {
  document.documentElement.lang = lang;
  document.title = t("metaTitle");
  document.querySelector('meta[name="description"]')?.setAttribute("content", t("metaDescription"));
  const canonical = document.querySelector('link[rel="canonical"]');
  if (canonical) canonical.href = canonical.href.split("?")[0] + (lang === "en" ? "?lang=en" : "");
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll("[data-i18n-label]").forEach((el) => el.setAttribute("aria-label", t(el.dataset.i18nLabel)));
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  document.querySelectorAll("[data-i18n-alt]").forEach((el) => { el.alt = t(el.dataset.i18nAlt); });
  const langSwitch = document.getElementById("langSwitch");
  langSwitch.textContent = lang === "en" ? "UK" : "EN";
  langSwitch.lang = lang === "en" ? "uk" : "en";
  langSwitch.setAttribute("aria-label", t("switchLang"));
}

/** A failed download leaves the visitor with the Ukrainian menu rather than an error. */
async function loadTranslations() {
  if (lang !== "en" || translations) return;
  try {
    const response = await fetch(TRANSLATIONS_URL, { cache: "no-cache" });
    if (!response.ok) throw new Error(String(response.status));
    translations = await response.json();
  } catch (error) {
    console.warn("English menu is unavailable:", error);
    lang = "uk";
    applyStaticText();
  }
}

function localizeMenu(source) {
  if (lang !== "en") return source;
  return {
    ...source,
    categories: source.categories.map((category) => ({
      ...category,
      name: tr(category.name),
      note: localizeUnit(tr(category.note)),
      group: tr(category.group),
      items: category.items.map((item) => ({
        ...item,
        name: tr(item.name),
        description: tr(item.description),
        ingredients: tr(item.ingredients),
        menuGroup: tr(item.menuGroup),
        // Guests may search by the Ukrainian name they saw on the printed menu.
        aliases: [...(item.aliases || []), item.name],
      })),
    })),
  };
}

const els = {
  menuGrid: document.getElementById("menuGrid"),
  sectionNav: document.getElementById("sectionNav"),
  stats: document.getElementById("menuStats"),
  search: document.getElementById("menuSearch"),
  searchClear: document.getElementById("searchClear"),
  searchStatus: document.getElementById("searchStatus"),
  menuUpdated: document.getElementById("menuUpdated"),
  resetFilters: document.getElementById("resetFilters"),
  backToTop: document.getElementById("backToTop"),
  brand: document.querySelector(".brand"),
  quickTabs: [...document.querySelectorAll(".quick-tabs button[data-filter]")],
  modal: document.getElementById("itemModal"),
  modalDialog: document.getElementById("itemModalDialog"),
  openStatus: document.getElementById("openStatus"),
  orderBar: document.getElementById("orderBar"),
  langSwitch: document.getElementById("langSwitch"),
};

let rawMenu = null;
let menu = null;
let modalMode = null;
let modalItemId = null;
let order = readOrder();
let activeFilter = location.hash === "#unknown" ? "unknown" : "all";
let searchTerm = "";
let debounceHandle = null;
let lastFocusedBeforeModal = null;
let initialHashPending = true;

/* ---------------------------------------------------------------------- */
/* Text normalisation & search                                            */
/* ---------------------------------------------------------------------- */

/**
 * Normalises text for forgiving matching: case, diacritics and quotes are
 * ignored, and Ukrainian/Russian spellings of a word match each other
 * ("коктейли" finds "Коктейлі").
 */
function normalize(value = "") {
  return value
    .toString()
    .toLocaleLowerCase("uk-UA")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[«»"'`’‘ʼ]/g, "")
    .replace(/[іы]/g, "и")
    .replace(/[єэ]/g, "е")
    .replace(/ґ/g, "г")
    .replace(/\s+/g, " ")
    .trim();
}

function debounce(fn, delay) {
  return (...args) => {
    clearTimeout(debounceHandle);
    debounceHandle = setTimeout(() => fn(...args), delay);
  };
}

function itemMatchesSearch(category, item, term) {
  if (!term) return true;
  const haystack = normalize(
    [
      category.group,
      category.name,
      item.name,
      ...(item.aliases || []),
      item.description,
      item.ingredients,
      item.weight,
      String(item.price ?? ""),
    ]
      .filter(Boolean)
      .join(" ")
  );
  // Every word must match, in any order.
  return term.split(" ").every((word) => haystack.includes(word));
}

function itemMatchesFilter(category, item) {
  return itemMatchesFilterValue(activeFilter, category, item);
}

function itemMatchesFilterValue(filter, category, item) {
  if (filter === "unknown") return category.id === "unknown";
  if (item.pending || category.id === "unknown") return false;
  if (filter === "all") return true;
  if (filter === "food") return category.type === "food";
  if (filter === "drinks") return category.type === "drinks";
  if (filter === "photo") return Boolean(item.image);
  if (filter === "under-200") return getPriceNumbers(item.price).some((price) => price <= 200);
  if (filter === "for-company") return (item.tags || []).includes("for-company");
  if (filter === "beer") return category.type === "food" && (item.tags || []).includes("beer-snack");
  if (filter === "cocktails") return (item.tags || []).includes("cocktail");
  if (filter === "desserts") return category.id === "desserts";
  return true;
}

function getPriceNumbers(price) {
  return String(price ?? "")
    .split("/")
    .map((part) => Number.parseFloat(part.replace(",", ".").replace(/[^\d.]/g, "")))
    .filter((value) => Number.isFinite(value));
}

function getVisibleCategories() {
  const term = normalize(searchTerm);
  return menu.categories
    .map((category) => ({
      ...category,
      items: category.items.filter(
        (item) => itemMatchesFilter(category, item) && itemMatchesSearch(category, item, term)
      ),
    }))
    .filter((category) => category.items.length > 0);
}

/* ---------------------------------------------------------------------- */
/* Rendering                                                              */
/* ---------------------------------------------------------------------- */

function escapeHtml(value = "") {
  return value
    .toString()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* Sections that follow each other with the same `group` ("Міцний алкоголь") form one
   group in the navigation and get a shared heading in the menu. */

let navCategories = [];
let navActiveId = "";
let navCompact = null;

function groupCategories(categories) {
  const groups = [];
  categories.forEach((category) => {
    const last = groups[groups.length - 1];
    if (category.group && last?.name === category.group) last.categories.push(category);
    else groups.push({ name: category.group || "", categories: [category] });
  });
  return groups.map((group) => ({
    ...group,
    // A group with one section left (for example after a filter) shows just that section.
    isGroup: Boolean(group.name) && group.categories.length > 1,
    anchorId: `group-${group.categories[0].id}`,
    count: group.categories.reduce((sum, category) => sum + category.items.length, 0),
  }));
}

function groupKey(categoryId) {
  const category = navCategories.find((c) => c.id === categoryId);
  return category?.group ? `group:${category.group}` : `section:${categoryId}`;
}

function isCompactNav() {
  return window.innerWidth <= SIDEBAR_BREAKPOINT;
}

function countLabel(name, count) {
  return escapeHtml(`${name}, ${count} ${pluralizeResults(count)}`);
}

function navSectionButton(category, extraClass = "") {
  const isActive = category.id === navActiveId;
  return `
    <button type="button" class="${extraClass} ${isActive ? "active" : ""}"
      data-target="${escapeHtml(category.id)}"
      aria-label="${countLabel(category.name, category.items.length)}"
      aria-current="${isActive ? "true" : "false"}">
      <span>${escapeHtml(category.name)}</span>
      <span class="nav-count" aria-hidden="true">${category.items.length}</span>
    </button>`;
}

function navGroupButton(group) {
  return `
    <button type="button" class="nav-group"
      data-target="${escapeHtml(group.categories[0].id)}" data-anchor="${escapeHtml(group.anchorId)}"
      aria-label="${countLabel(group.name, group.count)}">
      <span>${escapeHtml(group.name)}</span>
      <span class="nav-count" aria-hidden="true">${group.count}</span>
    </button>`;
}

function renderNav(categories = navCategories) {
  navCategories = categories;
  if (!categories.some((category) => category.id === navActiveId)) navActiveId = categories[0]?.id || "";
  navCompact = isCompactNav();
  els.sectionNav.innerHTML = groupCategories(categories)
    .map((group) => {
      if (!group.isGroup) return navSectionButton(group.categories[0]);
      const isOpen = group.categories.some((category) => category.id === navActiveId);
      // The one-line bar on phones and tablets lists sections only for the open group.
      if (navCompact && !isOpen) return navGroupButton(group);
      return `
        <div class="nav-group-block ${isOpen ? "open" : ""}" role="group" aria-label="${escapeHtml(group.name)}">
          ${navGroupButton(group)}
          ${group.categories.map((category) => navSectionButton(category, "nav-sub")).join("")}
        </div>`;
    })
    .join("");
}

els.sectionNav.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-target]");
  if (!button) return;
  // A group button scrolls to the group heading and opens its first section.
  const target = document.getElementById(button.dataset.anchor || button.dataset.target)
    || document.getElementById(button.dataset.target);
  jumpToSection(button.dataset.target, target, prefersReducedMotion() ? "instant" : "smooth");
  history.replaceState(null, "", `#${button.dataset.target}`);
});

function setActiveNavButton(targetId) {
  if (!navCategories.some((category) => category.id === targetId)) return;
  const previousId = navActiveId;
  navActiveId = targetId;
  if (navCompact && groupKey(previousId) !== groupKey(targetId)) renderNav();

  let activeButton = null;
  els.sectionNav.querySelectorAll("button[data-target]:not(.nav-group)").forEach((el) => {
    const isActive = el.dataset.target === targetId;
    el.classList.toggle("active", isActive);
    el.setAttribute("aria-current", isActive ? "true" : "false");
    if (isActive) activeButton = el;
  });
  els.sectionNav.querySelectorAll(".nav-group-block").forEach((block) => {
    block.classList.toggle("open", block.contains(activeButton));
  });
  if (!activeButton) return;
  // Scroll only the category list. scrollIntoView would also move the page and
  // could cancel a long menu jump when the observer highlights a new section.
  if (navCompact) {
    const scroller = els.sectionNav;
    const bounds = scroller.getBoundingClientRect();
    const block = activeButton.closest(".nav-group-block");
    // A group that fits on the screen is shown whole, its name included.
    const fits = block && block.getBoundingClientRect().width <= bounds.width;
    const rect = (fits ? block : activeButton).getBoundingClientRect();
    scroller.scrollLeft += rect.left - bounds.left - (bounds.width - rect.width) / 2;
  } else {
    const scroller = els.sectionNav.closest(".section-nav");
    const bounds = scroller.getBoundingClientRect();
    const rect = activeButton.getBoundingClientRect();
    if (rect.top < bounds.top + 8) scroller.scrollTop += rect.top - bounds.top - 8;
    else if (rect.bottom > bounds.bottom - 8) scroller.scrollTop += rect.bottom - bounds.bottom + 8;
  }
}

/** Splits "120 / 160" + "0,3 / 0,5 л" into pairs, or returns null if they don't line up. */
function getPriceBreakdown(item) {
  const priceParts = String(item.price ?? "").trim().split(/\s*\/\s*/).filter(Boolean);
  const unitParts = String(item.weight ?? "").split(/\s*\/\s*/).filter(Boolean);
  if (priceParts.length < 2 || priceParts.length !== unitParts.length) return null;
  const sharedUnit = unitParts[unitParts.length - 1]?.match(/\s(мл|л|кг|г)$/)?.[1];
  return priceParts.map((price, index) => ({
    price,
    unit: sharedUnit && /^\d+(?:[.,]\d+)?$/.test(unitParts[index])
      ? `${unitParts[index]} ${sharedUnit}`
      : unitParts[index],
  }));
}

/** "Шотландія, бленди." under the heading "Шотландія, бленди" says the same thing twice. */
function cardDescription(item) {
  const strip = (text) => normalize(text).replace(/[.\s]+$/, "");
  return item.description && strip(item.description) !== strip(item.menuGroup) ? item.description : "";
}

/** Asking staff about the recipe makes sense for dishes and cocktails, not for a bottle of gin or a coffee. */
function needsIngredientHint(category, item) {
  return category.type === "food" || (item.tags || []).includes("cocktail");
}

function renderItem(item, level = 2) {
  const hasImage = Boolean(item.image);
  const headingTag = `h${item.menuGroup ? level + 2 : level + 1}`;
  const photo = hasImage
    ? `<picture class="item-photo-wrap">
        ${hasAvif(item.image) ? `<source srcset="assets/dishes/thumbs/${item.image}.avif" type="image/avif">` : ""}
        <source srcset="${assetUrl(`assets/dishes/thumbs/${item.image}.webp`)}" type="image/webp">
        <img class="item-photo" src="${assetUrl(`assets/dishes/${item.image}.jpg`)}" alt=""
          loading="lazy" decoding="async"
          onerror="this.closest('.item-photo-wrap')?.classList.add('img-broken')"
          width="${item.imgW || 400}" height="${item.imgH || 400}">
      </picture>`
    : "";
  // When the price already lists its portions, repeating them below is noise.
  const showWeight = item.weight && !getPriceBreakdown(item);
  const orderMarkup = orderControl(item);

  return `
    <article class="menu-item ${hasImage ? "" : "no-photo"}" data-item-id="${escapeHtml(item.id)}">
      ${photo}
      <div class="item-body">
        <div class="item-top">
          <${headingTag} class="item-name"><button type="button" class="item-open" aria-haspopup="dialog">${escapeHtml(item.name)}</button></${headingTag}>
          ${priceMarkup(item)}
        </div>
        ${cardDescription(item) ? `<p class="item-desc">${escapeHtml(cardDescription(item))}</p>` : ""}
        ${item.portionNote ? `<p class="item-desc">${escapeHtml(t("portionNote"))}</p>` : ""}
        ${showWeight || orderMarkup
          ? `<div class="item-foot">
              ${showWeight ? `<p class="item-meta">${escapeHtml(localizeUnit(item.weight))}</p>` : "<span></span>"}
              ${orderMarkup ? `<div class="item-order">${orderMarkup}</div>` : ""}
            </div>`
          : ""}
      </div>
    </article>
  `;
}

function renderCategoryItems(category, level = 2) {
  let previousGroup = "";
  return category.items.map((item) => {
    const group = item.menuGroup || "";
    const heading = group && group !== previousGroup
      ? `<h${level + 1} class="menu-group-heading">${escapeHtml(group)}</h${level + 1}>`
      : "";
    previousGroup = group;
    return heading + renderItem(item, level);
  }).join("");
}

function priceMarkup(item) {
  if (item.pending) return `<span class="item-price no-currency">${escapeHtml(t("pendingPrice"))}</span>`;

  const breakdown = getPriceBreakdown(item);
  if (breakdown) {
    const ariaLabel = breakdown.map(({ price, unit }) => t("priceFor", { price, unit: localizeUnit(unit) })).join("; ");
    return `
      <span class="item-price price-breakdown" role="img" aria-label="${escapeHtml(ariaLabel)}">
        ${breakdown
          .map(({ price, unit }) => `
              <span class="price-part">
                <b>${escapeHtml(price)}</b>
                <small>${escapeHtml(localizeUnit(unit))}</small>
              </span>`)
          .join("")}
      </span>`;
  }

  const storedPrice = String(item.price ?? "").trim();
  const rawPrice = !storedPrice || storedPrice === "уточнюйте" ? t("askPrice") : storedPrice;
  // Only real amounts get the ₴ sign ("уточнюйте ₴" would be nonsense).
  const isAmount = /\d/.test(rawPrice);
  return `<span class="item-price ${isAmount ? "" : "no-currency"}">${escapeHtml(rawPrice)}</span>`;
}

function renderStats(categories) {
  // Counts help only after narrowing the menu by a filter.
  if (activeFilter === "all" || searchTerm.trim()) {
    els.stats.textContent = "";
    return;
  }
  const itemCount = categories.reduce((sum, c) => sum + c.items.length, 0);
  els.stats.textContent = itemCount
    ? `${itemCount} ${pluralizeResults(itemCount)} · ${categories.length} ${lang === "en" ? (categories.length === 1 ? "section" : "sections") : pluralizeWords(categories.length, "розділ", "розділи", "розділів")}`
    : "";
}

function renderSearchStatus(term, resultCount) {
  const hasTerm = Boolean(term.trim());
  els.searchClear.hidden = !term;
  if (!hasTerm) {
    els.searchStatus.textContent = "";
    return;
  }
  els.searchStatus.textContent =
    resultCount > 0
      ? `${t("found")}: ${resultCount} ${pluralizeResults(resultCount)}`
      : t("nothingFound");
}

function pluralizeResults(n) {
  if (lang === "en") return n === 1 ? "item" : "items";
  return pluralizeWords(n, "позиція", "позиції", "позицій");
}

function pluralizeWords(n, one, few, many) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if ([2, 3, 4].includes(mod10) && ![12, 13, 14].includes(mod100)) return few;
  return many;
}

function updateFilterAvailability() {
  const term = normalize(searchTerm);
  let activeFilterAvailable = activeFilter === "all";
  els.quickTabs.forEach((button) => {
    const filter = button.dataset.filter;
    if (filter === "all") {
      button.disabled = false;
      return;
    }
    const hasMatch = menu.categories.some((category) =>
      category.items.some(
        (item) => itemMatchesFilterValue(filter, category, item) && itemMatchesSearch(category, item, term)
      )
    );
    if (filter === activeFilter) activeFilterAvailable = hasMatch;
    button.disabled = !hasMatch;
  });

  // A search can make the currently selected filter empty. Returning to
  // "all" keeps the visitor from being stranded on a disabled active tab.
  if (!activeFilterAvailable) {
    activeFilter = "all";
    syncQuickTabs();
  }
  els.resetFilters.hidden = !searchTerm.trim() && activeFilter === "all";
}

function sectionMarkup(category, level) {
  const heading = `h${level}`;
  return `
    <section class="menu-section ${level === 3 ? "in-group" : ""} ${category.id === SIGNATURE_CATEGORY_ID ? "is-signature" : ""}" id="${escapeHtml(category.id)}" aria-labelledby="${escapeHtml(category.id)}-heading">
      <div class="section-head">
        ${category.id === SIGNATURE_CATEGORY_ID ? `<p class="section-eyebrow">${escapeHtml(t("signature"))}</p>` : ""}
        <${heading} id="${escapeHtml(category.id)}-heading">${escapeHtml(category.name)}</${heading}>
        <p>${escapeHtml(category.note || "")}</p>
      </div>
      <div class="items-grid">
        ${renderCategoryItems(category, level)}
      </div>
    </section>`;
}

function renderSections() {
  updateFilterAvailability();
  const categories = getVisibleCategories();
  const itemCount = categories.reduce((sum, c) => sum + c.items.length, 0);

  renderStats(categories);
  renderSearchStatus(searchTerm, itemCount);

  if (!categories.length) {
    els.sectionNav.innerHTML = "";
    els.sectionNav.closest(".section-nav").hidden = true;
    els.menuGrid.innerHTML = `
      <div class="empty">
        <p class="empty-title">${escapeHtml(t("nothingFound"))}</p>
        <p class="empty-hint">${escapeHtml(t("emptyHint"))}</p>
        <button type="button" class="empty-reset" id="emptyResetBtn">${escapeHtml(t("emptyReset"))}</button>
      </div>`;
    document.getElementById("emptyResetBtn")?.addEventListener("click", () => resetMenuView());
    return;
  }

  els.sectionNav.closest(".section-nav").hidden = false;
  navActiveId = "";
  renderNav(categories);
  els.menuGrid.innerHTML = groupCategories(categories)
    .map((group) => {
      const level = group.isGroup ? 3 : 2;
      const sections = group.categories.map((category) => sectionMarkup(category, level)).join("");
      return group.isGroup
        ? `<h2 class="menu-supergroup" id="${escapeHtml(group.anchorId)}" data-first="${escapeHtml(group.categories[0].id)}">${escapeHtml(group.name)}</h2>${sections}`
        : sections;
    })
    .join("");

  setupNavHighlightObserver();
  if (initialHashPending) {
    initialHashPending = false;
    applyHashOnRender(categories);
  }
}

/* ---------------------------------------------------------------------- */
/* Scrolling                                                              */
/* ---------------------------------------------------------------------- */

function prefersReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

function isSticky(element) {
  return element && getComputedStyle(element).position === "sticky";
}

/** Height covered at the top of the screen by bars that stay in place. */
function stickyInset({ includeCategoryBar = true } = {}) {
  const selectors = [".topbar", ".controls"];
  if (includeCategoryBar && window.innerWidth <= SIDEBAR_BREAKPOINT) selectors.push(".section-nav");
  return selectors.reduce((sum, selector) => {
    const element = document.querySelector(selector);
    return isSticky(element) ? sum + element.getBoundingClientRect().height : sum;
  }, 0);
}

function scrollToMenuSection(target, behavior = "instant") {
  if (!target) return;
  updateHeaderHeight();
  target.style.scrollMarginTop = `${stickyInset() + 12}px`;
  target.scrollIntoView({ block: "start", behavior });
}

/** After the list changes, return to its start instead of landing mid-menu. */
function scrollToMenuStart() {
  const layout = document.querySelector(".menu-layout");
  const top = layout.getBoundingClientRect().top + window.scrollY - stickyInset({ includeCategoryBar: false });
  if (window.scrollY > top) window.scrollTo({ top, behavior: "instant" });
}

/* The highlighted section is the last one whose top has passed a line just under the
   sticky bars. Working from positions (not from sections crossing the line) keeps it right
   after a jump that lands in the gap between sections or on a group heading. */

let navScanFrame = 0;
let navPinnedId = null; // a section the guest chose: kept while the page scrolls to it
let navPinTimer = null;

function sectionLine() {
  return Math.min(Math.ceil(stickyInset()) + 16, Math.floor(window.innerHeight * 0.6));
}

function updateActiveSection() {
  navScanFrame = 0;
  if (navPinnedId) return;
  const markers = [...els.menuGrid.querySelectorAll(".menu-section, .menu-supergroup")];
  if (!markers.length) return;
  const line = sectionLine();
  let current = markers[0];
  for (const marker of markers) {
    if (marker.getBoundingClientRect().top > line + 1) break;
    current = marker;
  }
  // The last sections are too short to reach the line: at the very bottom, the last one is current.
  const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
  if (atBottom) current = markers[markers.length - 1];
  const id = current.dataset.first || current.id;
  if (id !== navActiveId) setActiveNavButton(id);
}

function setupNavHighlightObserver() {
  cancelAnimationFrame(navScanFrame);
  navScanFrame = requestAnimationFrame(updateActiveSection);
}

/** Scrolls to a section the guest picked and keeps it highlighted until the scroll settles. */
function jumpToSection(sectionId, anchor, behavior) {
  navPinnedId = sectionId;
  clearTimeout(navPinTimer);
  navPinTimer = setTimeout(() => { navPinnedId = null; }, 1200);
  setActiveNavButton(sectionId);
  scrollToMenuSection(anchor, behavior);
}

window.addEventListener("scroll", () => {
  if (navPinnedId) {
    // Released once the scroll has been quiet for a moment.
    clearTimeout(navPinTimer);
    navPinTimer = setTimeout(() => { navPinnedId = null; }, 150);
    return;
  }
  if (!navScanFrame && menu) navScanFrame = requestAnimationFrame(updateActiveSection);
}, { passive: true });

// The guest taking over the scroll ends the pin at once.
["wheel", "touchstart", "keydown"].forEach((type) => {
  window.addEventListener(type, () => { navPinnedId = null; }, { passive: true });
});

/* ---------------------------------------------------------------------- */
/* Hash navigation (deep links like /#grill)                              */
/* ---------------------------------------------------------------------- */

function applyHashOnRender(categories) {
  const hash = getHashId();
  if (!hash) return;
  const target = document.getElementById(hash);
  if (target && categories.some((c) => c.id === hash)) {
    requestAnimationFrame(() => jumpToSection(hash, target, "instant"));
  }
}

window.addEventListener("hashchange", () => {
  const hash = getHashId();
  if (hash === "unknown" && activeFilter !== "unknown" && menu) {
    activeFilter = "unknown";
    syncQuickTabs();
    renderSections();
  }
  const target = hash && document.getElementById(hash);
  if (target?.classList.contains("menu-section")) {
    jumpToSection(hash, target, prefersReducedMotion() ? "instant" : "smooth");
  }
});

function getHashId() {
  const rawHash = location.hash.slice(1);
  if (!rawHash) return "";
  try {
    return decodeURIComponent(rawHash);
  } catch {
    return "";
  }
}

function clearCategoryHash() {
  if (location.hash && activeFilter !== "unknown") {
    history.replaceState(history.state, "", `${location.pathname}${location.search}`);
  }
}

/* ---------------------------------------------------------------------- */
/* Quick view modal                                                       */
/* ---------------------------------------------------------------------- */

function findItemById(id) {
  for (const category of menu.categories) {
    const item = category.items.find((it) => it.id === id);
    if (item) return { category, item };
  }
  return null;
}

function openModal(id) {
  const found = findItemById(id);
  if (!found) return;
  const { category, item } = found;
  const ingredientText = item.ingredients;
  const photos = item.photos?.length ? item.photos : item.image ? [{ image: item.image, width: item.imgW, height: item.imgH }] : [];

  const photo = item.image
    ? `<div class="modal-photo">
        <picture class="item-photo-wrap">
          <source srcset="${assetUrl(`assets/dishes/${item.image}.webp`)}" type="image/webp">
          <img src="${assetUrl(`assets/dishes/${item.image}.jpg`)}" alt="${escapeHtml(item.name)}"
            onerror="this.closest('.item-photo-wrap')?.classList.add('img-broken')"
            width="${item.imgW || 800}" height="${item.imgH || 800}">
        </picture>
      </div>`
    : "";

  els.modalDialog.classList.toggle("has-photo", Boolean(item.image));
  els.modalDialog.classList.toggle("no-photo", !item.image);
  els.modalDialog.innerHTML = `
    <button type="button" class="modal-close" id="itemModalClose" aria-label="${escapeHtml(t("close"))}">✕</button>
    <div class="modal-scroll" tabindex="-1">
      ${photo}
      <div class="modal-body">
        <p class="modal-category">${escapeHtml(category.name)}</p>
        <div class="modal-top">
          <h2 id="itemModalTitle">${escapeHtml(item.name)}</h2>
          ${priceMarkup(item)}
        </div>
        ${
          cardDescription(item) && item.description !== ingredientText
            ? `<p class="modal-desc">${escapeHtml(item.description)}</p>`
            : ""
        }
        ${
          ingredientText
            ? `<p class="modal-ingredients"><strong>${escapeHtml(t("ingredients"))}:</strong> ${escapeHtml(ingredientText)}</p>`
            : needsIngredientHint(category, item)
              ? `<p class="modal-ingredients">${escapeHtml(t("askIngredients"))}</p>`
              : ""
        }
        ${item.weight ? `<p class="modal-weight">${escapeHtml(localizeUnit(item.weight))}</p>` : ""}
        ${item.portionNote ? `<p class="modal-weight">${escapeHtml(t("portionNote"))}</p>` : ""}
        ${getPortions(item).length ? `<div class="modal-order">${modalOrderMarkup(item)}</div>` : ""}
        ${photos.length > 1 ? `<div class="photo-gallery" role="group" aria-label="${escapeHtml(t("photosOfItem"))}">${photos.map((entry, index) => `<button type="button" class="gallery-thumb ${index === 0 ? "selected" : ""}" data-photo-index="${index}" aria-pressed="${index === 0}" aria-label="${escapeHtml(t("photoN", { n: index + 1 }))}"><img src="${assetUrl(`assets/dishes/thumbs/${entry.image}.webp`)}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}
      </div>
    </div>
  `;

  modalMode = "item";
  modalItemId = id;
  showModal();
  els.modalDialog.querySelectorAll("[data-photo-index]").forEach((button) => button.addEventListener("click", () => {
    const entry = photos[Number(button.dataset.photoIndex)];
    const picture = els.modalDialog.querySelector(".modal-photo picture");
    if (!picture) return;
    picture.querySelector("source").srcset = assetUrl(`assets/dishes/${entry.image}.webp`);
    const img = picture.querySelector("img");
    img.src = assetUrl(`assets/dishes/${entry.image}.jpg`);
    img.width = entry.width || 800;
    img.height = entry.height || 800;
    picture.classList.remove("img-broken");
    els.modalDialog.querySelectorAll("[data-photo-index]").forEach((thumb) => {
      thumb.classList.toggle("selected", thumb === button);
      thumb.setAttribute("aria-pressed", String(thumb === button));
    });
  }));
}

function showModal() {
  lastFocusedBeforeModal = document.activeElement;
  els.modal.hidden = false;
  els.modal.removeAttribute("aria-label");
  els.modal.setAttribute("aria-labelledby", "itemModalTitle");
  document.body.classList.add("modal-open");
  // An extra history entry lets the phone's Back button close the card
  // instead of leaving the site.
  history.pushState({ gorynychModal: true }, "");
  document.getElementById("itemModalClose").addEventListener("click", closeModal);
  els.modalDialog.querySelector(".modal-close")?.focus();
}

function hideModal() {
  modalMode = null;
  modalItemId = null;
  els.modal.hidden = true;
  els.modal.removeAttribute("aria-labelledby");
  els.modal.setAttribute("aria-label", t("itemDetails"));
  document.body.classList.remove("modal-open");
  els.modalDialog.innerHTML = "";
  lastFocusedBeforeModal?.focus?.({ preventScroll: true });
}

function closeModal() {
  if (els.modal.hidden) return;
  if (history.state?.gorynychModal) history.back(); // popstate hides it
  else hideModal();
}

window.addEventListener("popstate", () => {
  if (!els.modal.hidden) hideModal();
});

els.modal.addEventListener("click", (event) => {
  if (event.target === els.modal) closeModal();
});

document.addEventListener("keydown", (event) => {
  if (els.modal.hidden) return;
  if (event.key === "Escape") closeModal();
  if (event.key === "Tab") trapFocus(event);
});

function trapFocus(event) {
  const focusable = els.modalDialog.querySelectorAll("button, [href], input");
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

// Native <button>s inside the cards handle Enter/Space through this click too.
els.menuGrid.addEventListener("click", (event) => {
  if (event.target.closest(".item-order")) return; // has its own buttons
  const card = event.target.closest(".menu-item");
  if (card) openModal(card.dataset.itemId);
});

/* ---------------------------------------------------------------------- */
/* "My order": a personal list to show the server; nothing is sent anywhere */
/* ---------------------------------------------------------------------- */

function readOrder() {
  try {
    const saved = JSON.parse(readStored(ORDER_KEY));
    return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}

function saveOrder() {
  writeStored(ORDER_KEY, Object.keys(order).length ? JSON.stringify(order) : null);
}

/** What can be ordered: one entry per portion. Items without a clear price can't be added. */
function getPortions(item) {
  if (item.pending) return [];
  const breakdown = getPriceBreakdown(item);
  if (breakdown) {
    const portions = breakdown.map(({ price, unit }) => ({ unit, price: getPriceNumbers(price)[0] }));
    return portions.every((portion) => Number.isFinite(portion.price)) ? portions : [];
  }
  const prices = getPriceNumbers(item.price);
  return prices.length === 1 ? [{ unit: "", price: prices[0] }] : [];
}

function orderQty(key) {
  const qty = Number(order[key]);
  return Number.isInteger(qty) && qty > 0 ? qty : 0;
}

function stepperMarkup(key, name) {
  const label = escapeHtml(name);
  return `<span class="order-stepper">
      <button type="button" class="order-step" data-order-dec="${escapeHtml(key)}" aria-label="${escapeHtml(t("orderLess"))}: ${label}">−</button>
      <b aria-live="polite">${orderQty(key)}</b>
      <button type="button" class="order-step" data-order-inc="${escapeHtml(key)}" aria-label="${escapeHtml(t("orderMore"))}: ${label}">+</button>
    </span>`;
}

function addButtonMarkup(key, name) {
  return `<button type="button" class="order-add" data-order-inc="${escapeHtml(key)}" aria-label="${escapeHtml(t("orderAdd"))}: ${escapeHtml(name)}">+</button>`;
}

/** The control on a menu card. Items with several portions choose one in the quick view. */
function orderControl(item) {
  const portions = getPortions(item);
  if (!portions.length) return "";
  if (portions.length > 1) {
    const total = portions.reduce((sum, portion, index) => sum + orderQty(`${item.id}#${index}`), 0);
    return `<button type="button" class="order-add ${total ? "has-qty" : ""}" data-order-open="${escapeHtml(item.id)}" aria-haspopup="dialog" aria-label="${escapeHtml(t("orderChoose"))}: ${escapeHtml(item.name)}">${total || "+"}</button>`;
  }
  const key = `${item.id}#0`;
  return orderQty(key) ? stepperMarkup(key, item.name) : addButtonMarkup(key, item.name);
}

function modalOrderMarkup(item) {
  return getPortions(item)
    .map((portion, index) => {
      const key = `${item.id}#${index}`;
      const name = portion.unit ? `${item.name}, ${localizeUnit(portion.unit)}` : item.name;
      return `<div class="order-row">
          <span class="order-row-label">${escapeHtml(portion.unit ? localizeUnit(portion.unit) : t("orderAdd"))} · <b>${portion.price}\u00A0₴</b></span>
          ${orderQty(key) ? stepperMarkup(key, name) : addButtonMarkup(key, name)}
        </div>`;
    })
    .join("");
}

/** Current lines, always priced from the live menu. Items no longer on the menu are skipped. */
function getOrderLines() {
  return Object.keys(order)
    .map((key) => {
      const [id, index] = key.split("#");
      const item = menu && findItemById(id)?.item;
      const portion = item && getPortions(item)[Number(index)];
      const qty = orderQty(key);
      return portion && qty ? { key, item, portion, qty, sum: portion.price * qty } : null;
    })
    .filter(Boolean);
}

function renderOrderBar() {
  const lines = getOrderLines();
  const count = lines.reduce((sum, line) => sum + line.qty, 0);
  const total = lines.reduce((sum, line) => sum + line.sum, 0);
  els.orderBar.hidden = count === 0;
  document.body.classList.toggle("has-order-bar", count > 0);
  els.orderBar.innerHTML = count
    ? `<span>${escapeHtml(t("myOrder"))}</span><b class="order-bar-count">${count}</b><b>${total}\u00A0₴</b>`
    : "";
}

function orderSheetMarkup() {
  const lines = getOrderLines();
  const total = lines.reduce((sum, line) => sum + line.sum, 0);
  return `
    <h2 id="itemModalTitle">${escapeHtml(t("myOrder"))}</h2>
    <ul class="order-list">
      ${lines.map(({ key, item, portion, sum }) => `
        <li class="order-line">
          <div class="order-line-name">
            ${escapeHtml(item.name)}
            ${portion.unit ? `<small>${escapeHtml(localizeUnit(portion.unit))}</small>` : ""}
          </div>
          ${stepperMarkup(key, item.name)}
          <b class="order-line-sum">${sum}\u00A0₴</b>
        </li>`).join("")}
    </ul>
    <p class="order-total"><span>${escapeHtml(t("orderTotal"))}</span><b>${total}\u00A0₴</b></p>
    <p class="order-note">${escapeHtml(t("orderNote"))}</p>
    <button type="button" class="order-clear" data-order-clear>${escapeHtml(t("orderClear"))}</button>`;
}

function openOrderSheet() {
  modalMode = "order";
  els.modalDialog.classList.remove("has-photo");
  els.modalDialog.classList.add("no-photo");
  els.modalDialog.innerHTML = `
    <button type="button" class="modal-close" id="itemModalClose" aria-label="${escapeHtml(t("close"))}">✕</button>
    <div class="modal-scroll" tabindex="-1"><div class="modal-body order-sheet" id="orderSheet">${orderSheetMarkup()}</div></div>`;
  showModal();
}

/** Redraws only what shows this item, so the page doesn't jump while tapping + and −. */
function refreshOrderViews(itemId) {
  const item = findItemById(itemId)?.item;
  if (item) {
    document.querySelectorAll(`[data-item-id="${CSS.escape(itemId)}"] .item-order`).forEach((el) => { el.innerHTML = orderControl(item); });
  }
  renderOrderBar();
  if (modalMode === "item" && modalItemId === itemId && item) {
    els.modalDialog.querySelector(".modal-order").innerHTML = modalOrderMarkup(item);
  }
  if (modalMode === "order") {
    if (getOrderLines().length) document.getElementById("orderSheet").innerHTML = orderSheetMarkup();
    else closeModal();
  }
}

function changeOrder(key, delta) {
  const qty = Math.min(orderQty(key) + delta, MAX_ORDER_QTY);
  if (qty > 0) order[key] = qty;
  else delete order[key];
  saveOrder();
  refreshOrderViews(key.split("#")[0]);
}

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-order-inc], [data-order-dec], [data-order-open], [data-order-clear]");
  if (!button) return;

  if (button.dataset.orderOpen) {
    openModal(button.dataset.orderOpen);
    return;
  }

  if ("orderClear" in button.dataset) {
    // Two taps: a whole list shouldn't vanish on one stray touch.
    if (button.dataset.armed) {
      order = {};
      saveOrder();
      document.querySelectorAll(".item-order").forEach((el) => {
        const item = findItemById(el.closest("[data-item-id]").dataset.itemId)?.item;
        if (item) el.innerHTML = orderControl(item);
      });
      renderOrderBar();
      closeModal();
    } else {
      button.dataset.armed = "1";
      button.textContent = t("orderClearConfirm");
    }
    return;
  }

  // Redrawing removes the pressed button, so focus returns to its replacement.
  const scope = button.closest(".modal-dialog") || button.closest(".menu-item");
  const key = button.dataset.orderInc || button.dataset.orderDec;
  const attr = button.dataset.orderInc ? "inc" : "dec";
  changeOrder(key, attr === "inc" ? 1 : -1);
  if (scope?.isConnected) {
    const escaped = CSS.escape(key);
    (scope.querySelector(`[data-order-${attr}="${escaped}"]`) || scope.querySelector(`[data-order-inc="${escaped}"]`) || scope.querySelector(".modal-close"))?.focus({ preventScroll: true });
  }
});

els.orderBar.addEventListener("click", openOrderSheet);

/* ---------------------------------------------------------------------- */
/* Open / closed status                                                   */
/* ---------------------------------------------------------------------- */

function parseHours(hours) {
  const match = String(hours ?? "").match(/^\s*(\d{1,2}):(\d{2})\s*[-–—]\s*(\d{1,2}):(\d{2})\s*$/);
  if (!match) return null;
  return { opens: Number(match[1]) * 60 + Number(match[2]), closes: Number(match[3]) * 60 + Number(match[4]), opensText: `${match[1]}:${match[2]}`, closesText: `${match[3]}:${match[4]}` };
}

/** The venue's clock, not the visitor's: someone abroad still sees Chernihiv hours. */
function venueClock() {
  for (const timeZone of VENUE_TIME_ZONES) {
    try {
      return new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    } catch {
      // This device doesn't know the zone under this name: try the next one.
    }
  }
  throw new RangeError("Venue time zone is not supported");
}

function venueMinutes(now) {
  const parts = venueClock().formatToParts(now);
  const value = (type) => Number(parts.find((part) => part.type === type).value);
  return value("hour") * 60 + value("minute");
}

function getOpenStatus(hours, now = new Date()) {
  const parsed = parseHours(hours);
  if (!parsed || parsed.opens === parsed.closes) return null;
  const minutes = venueMinutes(now);
  const isOpen = parsed.opens < parsed.closes
    ? minutes >= parsed.opens && minutes < parsed.closes
    : minutes >= parsed.opens || minutes < parsed.closes; // past midnight
  return { isOpen, time: isOpen ? parsed.closesText : parsed.opensText };
}

function renderOpenStatus() {
  let status = null;
  try {
    status = getOpenStatus(menu?.meta?.hours);
  } catch {
    // Without time zone support the plain hours are still on the page.
  }
  els.openStatus.hidden = !status;
  if (!status) return;
  els.openStatus.classList.toggle("is-open", status.isOpen);
  els.openStatus.textContent = t(status.isOpen ? "openUntil" : "closedUntil", { time: status.time });
}

/* ---------------------------------------------------------------------- */
/* Controls: search & filters                                             */
/* ---------------------------------------------------------------------- */

function syncQuickTabs() {
  els.quickTabs.forEach((tab) => {
    const isActive = tab.dataset.filter === activeFilter;
    tab.classList.toggle("active", isActive);
    tab.setAttribute("aria-pressed", String(isActive));
    // The service list stays out of the public filters unless opened by its link.
    if (tab.dataset.filter === "unknown") tab.hidden = !isActive;
  });
}

function resetMenuView() {
  clearTimeout(debounceHandle);
  searchTerm = "";
  els.search.value = "";
  activeFilter = "all";
  syncQuickTabs();
  renderSections();
  history.replaceState(history.state, "", `${location.pathname}${location.search}`);
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "instant" : "smooth" });
}

const debouncedSearchRender = debounce(() => {
  renderSections();
  clearCategoryHash();
  scrollToMenuStart();
}, 180);

els.search.addEventListener("input", (event) => {
  searchTerm = event.target.value;
  els.searchClear.hidden = !searchTerm;
  debouncedSearchRender();
});

els.search.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    event.target.blur(); // hides the phone keyboard so results are visible
  }
});

// Clears only the text: the chosen filter stays and the page doesn't jump.
els.searchClear.addEventListener("click", () => {
  clearTimeout(debounceHandle);
  searchTerm = "";
  els.search.value = "";
  renderSections();
  els.search.focus();
});

els.resetFilters.addEventListener("click", () => resetMenuView());
els.brand.addEventListener("click", (event) => {
  event.preventDefault();
  resetMenuView();
});

els.quickTabs.forEach((button) => {
  button.addEventListener("click", () => {
    if (button.disabled) return;
    activeFilter = button.dataset.filter;
    syncQuickTabs();
    renderSections();
    clearCategoryHash();
    scrollToMenuStart();
  });
});

/* ---------------------------------------------------------------------- */
/* Data loading & bootstrap                                               */
/* ---------------------------------------------------------------------- */

function renderLoading() {
  els.sectionNav.innerHTML = "";
  els.stats.textContent = "";
  els.menuGrid.innerHTML = `
    <div class="loading-state" aria-hidden="true">
      ${Array.from({ length: 3 })
        .map(
          () => `
        <div>
          <div class="skeleton-line skeleton-title"></div>
          <div class="skeleton-grid">
            ${Array.from({ length: 4 }).map(() => `<div class="skeleton-card"></div>`).join("")}
          </div>
        </div>`
        )
        .join("")}
    </div>`;
}

function renderError(message) {
  els.sectionNav.innerHTML = "";
  els.stats.textContent = "";
  els.menuGrid.innerHTML = `
    <div class="empty error-state">
      <p class="empty-title">${escapeHtml(t("menuUnavailable"))}</p>
      <p class="empty-hint">${escapeHtml(message)}</p>
      <button type="button" class="empty-reset" id="retryLoadBtn">${escapeHtml(t("retry"))}</button>
    </div>`;
  document.getElementById("retryLoadBtn")?.addEventListener("click", init);
}

function validateMenuData(data) {
  if (!data || !Array.isArray(data.categories)) {
    throw new Error("Некоректний формат даних меню.");
  }
  const usedCategoryIds = new Set();
  const usedItemIds = new Set();

  data.categories = data.categories
    .filter((category) => category && Array.isArray(category.items) && category.available !== false)
    .map((category, categoryIndex) => {
      const rawCategoryId = String(category.id ?? "").trim();
      const baseCategoryId = /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(rawCategoryId)
        ? rawCategoryId
        : `category-${categoryIndex + 1}`;
      let categoryId = baseCategoryId;
      let categorySuffix = 2;
      while (usedCategoryIds.has(categoryId)) {
        categoryId = `${baseCategoryId}-${categorySuffix}`;
        categorySuffix += 1;
      }
      usedCategoryIds.add(categoryId);

      const normalizedCategory = {
        ...category,
        id: categoryId,
        name: String(category.name ?? "").trim() || `Розділ ${categoryIndex + 1}`,
        note: String(category.note ?? "").trim(),
        group: String(category.group ?? "").trim(),
        type: category.type === "drinks" ? "drinks" : "food",
      };

      normalizedCategory.items = category.items
        .filter((item) => item && String(item.name ?? "").trim())
        .map((item, itemIndex) => {
          const rawItemId = String(item.id ?? "").trim();
          const baseItemId = /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(rawItemId)
            ? rawItemId
            : `${categoryId}-item-${itemIndex + 1}`;
          let itemId = baseItemId;
          let itemSuffix = 2;
          while (usedItemIds.has(itemId)) {
            itemId = `${baseItemId}-${itemSuffix}`;
            itemSuffix += 1;
          }
          usedItemIds.add(itemId);

          const width = Number(item.imgW);
          const height = Number(item.imgH);
          const description = String(item.description ?? "").trim();
          const ingredients = String(item.ingredients ?? "").trim();
          return {
            ...item,
            id: itemId,
            available: item.available !== false,
            name: String(item.name).trim(),
            description,
            ingredients,
            weight: String(item.weight ?? "").trim(),
            image:
              typeof item.image === "string" && /^[A-Za-z0-9_-]+$/.test(item.image.trim())
                ? item.image.trim()
                : "",
            price:
              item.price === undefined || item.price === null || String(item.price).trim() === ""
                ? "уточнюйте"
                : String(item.price).trim(),
            imgW: Number.isFinite(width) && width > 0 ? Math.min(Math.round(width), 4000) : 400,
            imgH: Number.isFinite(height) && height > 0 ? Math.min(Math.round(height), 4000) : 400,
          };
        })
        .filter((item) => item.available);

      return normalizedCategory;
    })
    .filter((category) => category.items.length > 0);

  if (!data.categories.length) throw new Error("Меню порожнє.");
  return data;
}

function loadPreviewImages() {
  return new Promise((resolve) => {
    const open = indexedDB.open(ADMIN_IMAGE_DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore("images");
    open.onerror = () => resolve();
    open.onsuccess = () => {
      const store = open.result.transaction("images").objectStore("images");
      const cursor = store.openCursor();
      cursor.onerror = () => resolve();
      cursor.onsuccess = () => {
        const entry = cursor.result;
        if (!entry) return resolve();
        previewImages.set(entry.key, URL.createObjectURL(entry.value));
        entry.continue();
      };
    };
  });
}

async function loadPreviewDraft() {
  const raw = localStorage.getItem(ADMIN_DRAFT_KEY);
  if (!raw) return null;
  await loadPreviewImages();
  const banner = document.createElement("div");
  banner.className = "preview-banner";
  banner.textContent = "Попередній перегляд чернетки — відвідувачі цього не бачать";
  document.body.prepend(banner);
  return JSON.parse(raw).menu;
}

async function loadMenu() {
  if (IS_PREVIEW) {
    const draft = await loadPreviewDraft();
    if (draft) return validateMenuData(draft);
  }
  const response = await fetch(MENU_DATA_URL, { cache: "no-cache" });
  if (!response.ok) {
    throw new Error(`Не вдалося завантажити меню (${response.status}).`);
  }
  const data = await response.json();
  return validateMenuData(data);
}

function formatPhone(phone) {
  const ua = phone.match(/^\+380(\d{2})(\d{3})(\d{4})$/);
  return ua ? `+380 ${ua[1]} ${ua[2]} ${ua[3]}` : phone;
}

/** Contacts edited in the admin panel: menu.json meta is the single source of truth. */
function applyVenueInfo(meta = {}) {
  const setText = (name, value) => {
    if (!value) return;
    document.querySelectorAll(`[data-venue="${name}"]`).forEach((el) => { el.textContent = value; });
  };
  const hours = String(meta.hours || "").trim().replace(/\s*-\s*/, "–");
  const address = String(meta.address || "").trim();
  const city = String(meta.city || "").trim();
  const phone = String(meta.phone || "").replace(/[^\d+]/g, "");
  const instagram = String(meta.instagram || "").trim();

  setText("hours", hours);
  setText("address", tr(address));
  setText("city", tr(city));
  if (phone) {
    setText("phone", formatPhone(phone));
    document.querySelectorAll('a[href^="tel:"]').forEach((link) => {
      link.href = `tel:${phone}`;
      if (link.hasAttribute("aria-label")) link.setAttribute("aria-label", `${t("callAria")}: ${formatPhone(phone)}`);
    });
  }
  if (/^https:\/\//.test(instagram)) {
    document.querySelectorAll('[data-venue-link="instagram"]').forEach((link) => { link.href = instagram; });
  }
  if (address) {
    const query = encodeURIComponent(`${meta.venue || "Art-Pub Gorynych"}, ${address}, ${city}`);
    document.querySelectorAll('[data-venue-link="map"], [data-venue-link="review"]').forEach((link) => {
      link.href = `https://www.google.com/maps/search/?api=1&query=${query}`;
    });
  }
  // Optional direct links from the admin panel replace the defaults.
  const externalLink = (name, url) => {
    if (!/^https:\/\//.test(String(url || "").trim())) return;
    document.querySelectorAll(`[data-venue-link="${name}"]`).forEach((link) => {
      link.href = String(url).trim();
      link.target = "_blank";
      link.rel = "noreferrer";
    });
  };
  externalLink("review", meta.reviewUrl);
  externalLink("booking", meta.bookingUrl);

  // Keep the search-engine card in step with the visible contacts.
  const ld = document.querySelector('script[type="application/ld+json"]');
  if (ld) {
    try {
      const data = JSON.parse(ld.textContent);
      if (phone) data.telephone = phone;
      if (address) data.address.streetAddress = address;
      if (city) data.address.addressLocality = city;
      if (/^https:\/\//.test(instagram)) data.sameAs = [instagram];
      const [opens, closes] = hours.split("–");
      if (opens && closes) Object.assign(data.openingHoursSpecification, { opens, closes });
      ld.textContent = JSON.stringify(data);
    } catch {
      // A malformed card must never break the menu.
    }
  }
}

function renderMenuUpdatedDate() {
  const updated = menu?.meta?.updated;
  if (!els.menuUpdated || !updated) return;

  const date = new Date(`${updated}T00:00:00`);
  if (Number.isNaN(date.getTime())) return;

  els.menuUpdated.textContent = t("menuUpdated", {
    date: new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "uk-UA", { day: "numeric", month: "long", year: "numeric" }).format(date),
  }); // uk-UA dates already end with "р."
}

// Shown only while the guest scrolls back up: reading down the list, it would
// sit on top of the prices and "+" buttons of the cards.
let lastScrollY = window.scrollY;
function updateBackToTop() {
  const y = window.scrollY;
  if (y < 520) els.backToTop.hidden = true;
  else if (y < lastScrollY - 4) els.backToTop.hidden = false;
  else if (y > lastScrollY + 4) els.backToTop.hidden = true;
  if (Math.abs(y - lastScrollY) > 4) lastScrollY = y;
}

function registerOfflineCache() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch((error) => {
    console.warn("Offline cache is unavailable:", error);
  });
}

async function init() {
  renderLoading();
  try {
    rawMenu = await loadMenu();
    await loadTranslations();
    menu = localizeMenu(rawMenu);
    syncQuickTabs();
    renderMenuInterface();
    if (!IS_PREVIEW) registerOfflineCache();
  } catch (error) {
    console.error("Menu load failed:", error);
    renderError(
      error instanceof SyntaxError
        ? t("errorCorrupt")
        : error.message === "Меню порожнє."
        ? t("errorEmpty")
        : t("errorNetwork")
    );
  }
}

function renderMenuInterface() {
  applyVenueInfo(menu.meta);
  renderMenuUpdatedDate();
  renderOpenStatus();
  renderSections();
  renderOrderBar();
}

async function setLanguage(next) {
  lang = next;
  writeStored(LANG_KEY, next);
  const url = new URL(location.href);
  if (next === "en") url.searchParams.set("lang", "en");
  else url.searchParams.delete("lang");
  history.replaceState(history.state, "", url);
  applyStaticText();
  if (!rawMenu) return;
  await loadTranslations();
  menu = localizeMenu(rawMenu);
  renderMenuInterface();
}

els.langSwitch.addEventListener("click", () => setLanguage(lang === "en" ? "uk" : "en"));

// Keeps the status right on a phone left open across opening or closing time.
setInterval(() => { if (menu) renderOpenStatus(); }, 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && menu) renderOpenStatus(); });

els.backToTop.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "instant" : "smooth" });
});
window.addEventListener("scroll", updateBackToTop, { passive: true });
updateBackToTop();

function updateHeaderHeight() {
  const header = document.querySelector(".topbar");
  const controls = document.querySelector(".controls");
  const headerHeight = isSticky(header) ? Math.ceil(header.getBoundingClientRect().height) : 0;
  const controlsHeight = isSticky(controls) ? Math.ceil(controls.getBoundingClientRect().height) : 0;
  document.documentElement.style.setProperty("--topbar-height", `${headerHeight}px`);
  document.documentElement.style.setProperty("--menu-sticky-offset", `${headerHeight + controlsHeight + 14}px`);
}
updateHeaderHeight();

let resizeHandle = null;
window.addEventListener("resize", () => {
  updateHeaderHeight();
  // Crossing the sidebar breakpoint switches between the full list and the one-line bar.
  if (navCategories.length && isCompactNav() !== navCompact) renderNav();
  // Phone address bars fire resize constantly while scrolling.
  clearTimeout(resizeHandle);
  resizeHandle = setTimeout(setupNavHighlightObserver, 150);
});
if ("ResizeObserver" in window) {
  const layoutObserver = new ResizeObserver(updateHeaderHeight);
  layoutObserver.observe(document.querySelector(".topbar"));
  layoutObserver.observe(document.querySelector(".controls"));
}

applyStaticText();
init();

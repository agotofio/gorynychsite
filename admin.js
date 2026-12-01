"use strict";

/**
 * Art-Pub Gorynych — admin panel.
 *
 * GitHub Pages has no server, so the panel talks to the GitHub API directly:
 *   draft  — every edit is kept in this browser (localStorage + IndexedDB for photos);
 *   publish — menu.json and new photos go into one commit; Pages then rebuilds the site.
 * The site reads the same draft via index.html?preview=1.
 */
(() => {
  const DRAFT_KEY = "gorynych-admin-draft"; // also read by script.js in preview mode
  const SESSION_KEY = "gorynych-admin-session";
  const IMAGE_DB = "gorynych-admin"; // also read by script.js in preview mode
  const REPO = "agotofio/gorynychsite";
  const MENU_PATH = "data/menu.json";
  const API = "https://api.github.com";
  const UNKNOWN_ID = "unknown";
  const HISTORY_LIMIT = 60;
  const PAGES_POLL_MS = 8000;
  const PAGES_POLL_LIMIT_MS = 5 * 60 * 1000;
  const FULL_SIZE = 1200;
  const THUMB_SIZE = 480;
  const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
  const PRICE_RE = /^\d+(?:[.,]\d+)?(?:\s*\/\s*\d+(?:[.,]\d+)?)*$/;
  const SERVICE_TEXT_RE = /^(Потрібне уточнення|Немає на наданих)/;
  const TAGS = [
    ["for-company", "На компанию"],
    ["beer-snack", "К пиву"],
    ["cocktail", "Коктейль"],
  ];
  const FILTERS = [
    ["all", "Все"],
    ["off", "Скрытые"],
    ["nophoto", "Без фото"],
    ["nodesc", "Без описания"],
    ["pending", "На уточнении"],
  ];
  const ICONS = {
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.9 2.9l-.1-.1a1.7 1.7 0 0 0-2.8 1.2V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 7 19.4l-.1.1A2 2 0 1 1 4 16.6l.1-.1a1.7 1.7 0 0 0-1.2-2.8H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 7l-.1-.1A2 2 0 1 1 7.4 4l.1.1a1.7 1.7 0 0 0 1.8.3H9.5a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.8 1.2l.1-.1a2 2 0 1 1 2.9 2.9l-.1.1a1.7 1.7 0 0 0-.3 1.8v.2a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
    upload: '<path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 20h16"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5"/>',
    grip: '<circle cx="9" cy="6" r="1.4" fill="currentColor"/><circle cx="15" cy="6" r="1.4" fill="currentColor"/><circle cx="9" cy="12" r="1.4" fill="currentColor"/><circle cx="15" cy="12" r="1.4" fill="currentColor"/><circle cx="9" cy="18" r="1.4" fill="currentColor"/><circle cx="15" cy="18" r="1.4" fill="currentColor"/>',
    photo: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 16-5-5-8 9"/>',
    pen: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/>',
  };

  const $ = (id) => document.getElementById(id);
  const icon = (name) => `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
  const esc = (value = "") => String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clone = (value) => JSON.parse(JSON.stringify(value));

  const state = {
    session: null,
    menu: null,
    baseText: "",
    baseMenu: null,
    baseSha: null,
    undo: [],
    redo: [],
    selected: "all",
    query: "",
    filter: "all",
    images: new Map(), // path -> object URL for photos not published yet
    changes: [],
  };

  /* -------------------------------------------------------------------- */
  /* Text helpers                                                         */
  /* -------------------------------------------------------------------- */

  const TRANSLIT = { а: "a", б: "b", в: "v", г: "h", ґ: "g", д: "d", е: "e", є: "ie", ё: "e", ж: "zh", з: "z", и: "y", і: "i", ї: "i", й: "i", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ъ: "", ы: "y", ь: "", э: "e", ю: "iu", я: "ia" };

  function slugify(text) {
    const slug = String(text).toLowerCase().replace(/[а-яёіїєґ]/g, (c) => TRANSLIT[c] ?? "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    return slug.slice(0, 48).replace(/-+$/, "");
  }

  function uniqueId(base, taken) {
    let id = base;
    for (let n = 2; taken.has(id); n += 1) id = `${base}-${n}`;
    return id;
  }

  function normalizeSearch(text) {
    return String(text ?? "").toLocaleLowerCase("uk-UA").normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[«»"'`’‘ʼ]/g, "").replace(/[іы]/g, "и").replace(/[єэ]/g, "е").replace(/ґ/g, "г").replace(/\s+/g, " ").trim();
  }

  function normalizePrice(price) {
    return String(price).trim().split(/\s*\/\s*/).join(" / ");
  }

  /* -------------------------------------------------------------------- */
  /* Photo storage (IndexedDB)                                            */
  /* -------------------------------------------------------------------- */

  function withImageStore(mode, run) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open(IMAGE_DB, 1);
      open.onupgradeneeded = () => open.result.createObjectStore("images");
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction("images", mode);
        const result = run(tx.objectStore("images"));
        tx.oncomplete = () => resolve(result?.result ?? result);
        tx.onerror = () => reject(tx.error);
      };
    });
  }

  const putImage = (path, blob) => withImageStore("readwrite", (store) => store.put(blob, path));
  const getImage = (path) => withImageStore("readonly", (store) => store.get(path));
  const clearImages = () => withImageStore("readwrite", (store) => store.clear());

  function loadStoredImages() {
    return new Promise((resolve) => {
      const open = indexedDB.open(IMAGE_DB, 1);
      open.onupgradeneeded = () => open.result.createObjectStore("images");
      open.onerror = () => resolve();
      open.onsuccess = () => {
        const cursor = open.result.transaction("images").objectStore("images").openCursor();
        cursor.onerror = () => resolve();
        cursor.onsuccess = () => {
          const entry = cursor.result;
          if (!entry) return resolve();
          state.images.set(entry.key, URL.createObjectURL(entry.value));
          entry.continue();
        };
      };
    });
  }

  function canvasToBlob(canvas, type, quality) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("encode"))), type, quality);
    });
  }

  function drawScaled(bitmap, maxSide) {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = "#100e0b"; // transparent PNGs must not turn black-on-JPEG unpredictably
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  /** Produces the same three files the site expects for every photo. */
  async function addPhotoFile(file, itemName) {
    if (!file.type.startsWith("image/")) throw new Error("Это не изображение.");
    if (file.size > MAX_UPLOAD_BYTES) throw new Error("Файл больше 25 МБ. Выберите фото поменьше.");
    let bitmap;
    try {
      bitmap = await createImageBitmap(file);
    } catch {
      throw new Error("Браузер не смог открыть этот файл. Сохраните фото как JPG или PNG и попробуйте снова.");
    }
    const name = `upload-${slugify(itemName) || "photo"}-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
    const full = drawScaled(bitmap, FULL_SIZE);
    const thumb = drawScaled(bitmap, THUMB_SIZE);
    bitmap.close?.();
    const files = {
      [`assets/dishes/${name}.jpg`]: await canvasToBlob(full, "image/jpeg", 0.86),
      [`assets/dishes/${name}.webp`]: await canvasToBlob(full, "image/webp", 0.84),
      [`assets/dishes/thumbs/${name}.webp`]: await canvasToBlob(thumb, "image/webp", 0.8),
    };
    for (const [path, blob] of Object.entries(files)) {
      await putImage(path, blob);
      state.images.set(path, URL.createObjectURL(blob));
    }
    return { image: name, width: full.width, height: full.height, source: file.name };
  }

  function photoUrl(image, thumb = true) {
    const path = thumb ? `assets/dishes/thumbs/${image}.webp` : `assets/dishes/${image}.webp`;
    return state.images.get(path) || path;
  }

  // A photo published moments ago may not be on the site yet: fall back to the repo copy.
  document.addEventListener("error", (event) => {
    const img = event.target;
    if (!(img instanceof HTMLImageElement) || img.dataset.triedRaw) return;
    const path = img.getAttribute("src") || "";
    if (!path.startsWith("assets/dishes/") || !path.includes("upload-")) return;
    img.dataset.triedRaw = "1";
    const repo = state.session?.repo || REPO;
    const branch = state.session?.branch || "main";
    img.src = `https://raw.githubusercontent.com/${repo}/${branch}/${path}`;
  }, true);

  /* -------------------------------------------------------------------- */
  /* GitHub API                                                           */
  /* -------------------------------------------------------------------- */

  class ApiError extends Error {
    constructor(status, message) {
      super(message);
      this.status = status;
    }
  }

  function apiMessage(status, serverMessage = "") {
    if (status === 401) return "GitHub не принял ключ доступа: он неверный или срок его действия истёк.";
    if (status === 403 && /rate limit/i.test(serverMessage)) return "GitHub временно ограничил запросы. Подождите несколько минут.";
    if (status === 403) return "У ключа нет права на запись. На GitHub для Contents должно быть выбрано Read and write.";
    if (status === 404) return "Репозиторий не найден. Проверьте, что ключу открыт доступ к gorynychsite.";
    return `GitHub ответил ошибкой ${status}. ${serverMessage}`.trim();
  }

  async function api(path, { method = "GET", body, token = state.session?.token } = {}) {
    let response;
    try {
      response = await fetch(`${API}${path}`, {
        method,
        cache: "no-store",
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${token}`,
          "X-GitHub-Api-Version": "2022-11-28",
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new ApiError(0, "Нет связи с GitHub. Проверьте интернет: все изменения сохранены в черновике.");
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new ApiError(response.status, apiMessage(response.status, data.message));
    return data;
  }

  function decodeBase64Utf8(base64) {
    const bytes = Uint8Array.from(atob(base64.replace(/\s/g, "")), (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1]);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  async function fetchRemoteMenu() {
    const { repo, branch } = state.session;
    const meta = await api(`/repos/${repo}/contents/${MENU_PATH}?ref=${encodeURIComponent(branch)}`);
    // Files over 1 MB come without content in this endpoint.
    const encoded = meta.content || (await api(`/repos/${repo}/git/blobs/${meta.sha}`)).content;
    return { sha: meta.sha, text: decodeBase64Utf8(encoded) };
  }

  /* -------------------------------------------------------------------- */
  /* Session and draft                                                    */
  /* -------------------------------------------------------------------- */

  function readSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveSession(session, remember) {
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(SESSION_KEY);
    (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify(session));
  }

  function readDraft() {
    try {
      return JSON.parse(localStorage.getItem(DRAFT_KEY));
    } catch {
      return null;
    }
  }

  let persistHandle = null;
  function persistNow() {
    clearTimeout(persistHandle);
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ menu: state.menu, baseText: state.baseText, baseSha: state.baseSha, savedAt: Date.now() }));
    } catch {
      toast("Браузер не смог сохранить черновик: закончилось место. Опубликуйте изменения.", { error: true });
    }
  }
  function persistSoon() {
    clearTimeout(persistHandle);
    persistHandle = setTimeout(persistNow, 250);
  }

  function adopt(text, sha, draftMenu) {
    state.baseText = text;
    state.baseMenu = JSON.parse(text);
    state.baseSha = sha;
    state.menu = draftMenu || JSON.parse(text);
    state.undo = [];
    state.redo = [];
    persistNow();
  }

  /* -------------------------------------------------------------------- */
  /* Menu lookups and changes                                             */
  /* -------------------------------------------------------------------- */

  const allIds = () => new Set(state.menu.categories.flatMap((c) => [c.id, ...c.items.map((i) => i.id)]));
  const getCategory = (id) => state.menu.categories.find((c) => c.id === id);

  function findItem(id) {
    for (const category of state.menu.categories) {
      const index = category.items.findIndex((i) => i.id === id);
      if (index >= 0) return { category, item: category.items[index], index };
    }
    return null;
  }

  function isOff(item) {
    return item.available === false;
  }

  /** The site shows sections in file order; the first real section decides what guests see first. */
  function foodFirst() {
    return state.menu.categories.find((c) => c.id !== UNKNOWN_ID)?.type !== "drinks";
  }

  function setFoodFirst(wantFood) {
    const cats = state.menu.categories;
    const pick = (test) => cats.filter((c) => c.id !== UNKNOWN_ID && test(c));
    const food = pick((c) => c.type !== "drinks");
    const drinks = pick((c) => c.type === "drinks");
    const rest = cats.filter((c) => c.id === UNKNOWN_ID);
    state.menu.categories = [...(wantFood ? [...food, ...drinks] : [...drinks, ...food]), ...rest];
  }

  /** Human-readable list of what publishing would change. */
  function computeChanges(base, next) {
    const list = [];
    const index = (menu) => {
      const map = new Map();
      menu.categories.forEach((c) => c.items.forEach((item) => map.set(item.id, { item, category: c })));
      return map;
    };
    const before = index(base);
    const after = index(next);
    const baseCats = new Map(base.categories.map((c) => [c.id, c]));
    const nextCats = new Map(next.categories.map((c) => [c.id, c]));
    const value = (v) => esc(v === undefined || v === "" ? "—" : v);

    next.categories.forEach((c) => {
      const old = baseCats.get(c.id);
      if (!old) return list.push(`Новый раздел: <b>${esc(c.name)}</b>`);
      if (old.name !== c.name) list.push(`Раздел переименован: <em>${esc(old.name)}</em> → <b>${esc(c.name)}</b>`);
      if ((old.available !== false) !== (c.available !== false)) list.push(`Раздел <b>${esc(c.name)}</b>: ${c.available === false ? "скрыт" : "снова показан"}`);
      if ((old.note || "") !== (c.note || "")) list.push(`Раздел <b>${esc(c.name)}</b>: подпись изменена`);
      if ((old.group || "") !== (c.group || "")) list.push(`Раздел <b>${esc(c.name)}</b>: группа ${c.group ? `«${esc(c.group)}»` : "убрана"}`);
      if (old.type !== c.type) list.push(`Раздел <b>${esc(c.name)}</b>: тип изменён`);
    });
    base.categories.forEach((c) => {
      if (!nextCats.has(c.id)) list.push(`Удалён раздел: <em>${esc(c.name)}</em>`);
    });
    const keptBase = base.categories.map((c) => c.id).filter((id) => nextCats.has(id));
    const keptNext = next.categories.map((c) => c.id).filter((id) => baseCats.has(id));
    if (keptBase.join() !== keptNext.join()) list.push("Изменён порядок разделов");

    after.forEach(({ item, category }, id) => {
      const old = before.get(id);
      if (!old) return list.push(`Новая позиция: <b>${esc(item.name)}</b> <em>(${esc(category.name)})</em>`);
      const parts = [];
      if (old.item.name !== item.name) parts.push(`название: <em>${esc(old.item.name)}</em> → ${esc(item.name)}`);
      if ((old.item.price ?? "") !== (item.price ?? "")) parts.push(`цена: <em>${value(old.item.price)}</em> → ${value(item.price)}`);
      if ((old.item.weight ?? "") !== (item.weight ?? "")) parts.push(`порция: <em>${value(old.item.weight)}</em> → ${value(item.weight)}`);
      if ((old.item.description ?? "") !== (item.description ?? "")) parts.push("описание");
      if ((old.item.ingredients ?? "") !== (item.ingredients ?? "")) parts.push("состав");
      if (JSON.stringify(old.item.tags || []) !== JSON.stringify(item.tags || [])) parts.push("метки");
      if ((old.item.menuGroup ?? "") !== (item.menuGroup ?? "")) parts.push("подгруппа");
      if ((old.item.image ?? "") !== (item.image ?? "") || JSON.stringify(old.item.photos || []) !== JSON.stringify(item.photos || [])) parts.push("фото");
      if (isOff(old.item) !== isOff(item)) parts.push(isOff(item) ? "скрыта" : "снова показана");
      if (old.category.id !== category.id) parts.push(`перенесена в «${esc(category.name)}»`);
      if (Boolean(old.item.pending) && !item.pending) parts.push("подтверждена");
      if (parts.length) list.push(`<b>${esc(item.name)}</b>: ${parts.join(", ")}`);
    });
    before.forEach(({ item }, id) => {
      if (!after.has(id)) list.push(`Удалена позиция: <em>${esc(item.name)}</em>`);
    });

    const metaLabels = { address: "адрес", city: "город", phone: "телефон", hours: "часы работы", instagram: "Instagram", bookingUrl: "ссылка на бронь", reviewUrl: "ссылка на отзывы" };
    Object.entries(metaLabels).forEach(([key, label]) => {
      if ((base.meta?.[key] ?? "") !== (next.meta?.[key] ?? "")) list.push(`Контакты, ${label}: <em>${value(base.meta?.[key])}</em> → <b>${value(next.meta?.[key])}</b>`);
    });

    // Reordering inside a section is real but needs no per-item noise.
    next.categories.forEach((c) => {
      const old = baseCats.get(c.id);
      if (!old) return;
      const a = old.items.map((i) => i.id).filter((id) => c.items.some((x) => x.id === id));
      const b = c.items.map((i) => i.id).filter((id) => old.items.some((x) => x.id === id));
      if (a.join() !== b.join()) list.push(`Изменён порядок в разделе <b>${esc(c.name)}</b>`);
    });
    return list;
  }

  function refreshChanges() {
    state.changes = computeChanges(state.baseMenu, state.menu);
  }

  /** Every edit goes through here: it snapshots for undo and autosaves the draft. */
  function commit(mutate) {
    const snapshot = JSON.stringify(state.menu);
    mutate();
    if (JSON.stringify(state.menu) === snapshot) return false;
    state.undo.push(snapshot);
    if (state.undo.length > HISTORY_LIMIT) state.undo.shift();
    state.redo = [];
    persistSoon();
    refreshChanges();
    renderTop();
    renderSidebar();
    return true;
  }

  function stepHistory(from, to) {
    if (!from.length) return;
    to.push(JSON.stringify(state.menu));
    state.menu = JSON.parse(from.pop());
    if (state.selected !== "all" && !getCategory(state.selected)) state.selected = "all";
    persistSoon();
    renderAll();
  }
  const undo = () => stepHistory(state.undo, state.redo);
  const redo = () => stepHistory(state.redo, state.undo);

  /* -------------------------------------------------------------------- */
  /* Rendering                                                            */
  /* -------------------------------------------------------------------- */

  function renderAll() {
    refreshChanges();
    renderTop();
    renderSidebar();
    renderList();
  }

  function renderTop() {
    const count = state.changes.length;
    const status = $("status");
    const demo = state.session?.demo;
    status.className = `status ${demo ? "demo" : count ? "dirty" : ""}`;
    const text = demo
      ? "Без входа: опубликовать нельзя"
      : count
        ? `Черновик: изменений ${count}. На сайте пока старая версия`
        : "Всё опубликовано";
    status.innerHTML = `<span>${esc(text)}</span>`;
    $("undoBtn").disabled = !state.undo.length;
    $("redoBtn").disabled = !state.redo.length;
    const publish = $("publishBtn");
    publish.innerHTML = `<span class="long">Опубликовать</span><span class="short">${icon("upload")}</span>${count ? `<span class="badge">${count}</span>` : ""}`;
    publish.disabled = !count && !demo;
  }

  function renderSidebar() {
    const cats = state.menu.categories;
    const visibleItems = cats.filter((c) => c.id !== UNKNOWN_ID).reduce((sum, c) => sum + c.items.length, 0);
    const section = (title, list) => (list.length ? `<p class="side-group">${title}</p>${list.map(categoryRow).join("")}` : "");
    const food = cats.filter((c) => c.id !== UNKNOWN_ID && c.type !== "drinks");
    const drinks = cats.filter((c) => c.id !== UNKNOWN_ID && c.type === "drinks");
    const unknown = cats.filter((c) => c.id === UNKNOWN_ID);
    const groups = [section("Бар", drinks), section("Кухня", food)];
    if (foodFirst()) groups.reverse();
    $("catList").innerHTML = `
      <div class="cat ${state.selected === "all" ? "active" : ""}">
        <button class="cat-open" type="button" data-select="all"><span class="cat-name">Все позиции</span><span class="cat-count">${visibleItems}</span></button>
      </div>
      ${groups.join("")}
      ${section("Нужно проверить", unknown)}`;
    $("catList").querySelector(".cat.active")?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }

  function categoryRow(category) {
    const isUnknown = category.id === UNKNOWN_ID;
    return `
      <div class="cat ${state.selected === category.id ? "active" : ""} ${category.available === false ? "off" : ""} ${isUnknown && category.items.length ? "attention" : ""}" data-cat="${esc(category.id)}">
        ${isUnknown ? "" : `<button class="handle" type="button" data-handle="cat" aria-label="Переместить раздел ${esc(category.name)}. Стрелки вверх и вниз меняют порядок" title="Перетащите, чтобы изменить порядок">${icon("grip")}</button>`}
        <button class="cat-open" type="button" data-select="${esc(category.id)}">
          <span class="cat-name">${esc(isUnknown ? "На уточнении" : category.name)}</span>
          <span class="cat-count">${category.items.length}</span>
        </button>
      </div>`;
  }

  function listEntries() {
    const term = normalizeSearch(state.query);
    const words = term ? term.split(" ") : [];
    const entries = [];
    state.menu.categories.forEach((category) => {
      if (state.selected !== "all" && category.id !== state.selected) return;
      // Unconfirmed items stay out of "all" unless the filter asks for them.
      if (state.selected === "all" && category.id === UNKNOWN_ID && state.filter !== "pending") return;
      category.items.forEach((item) => {
        if (state.filter === "off" && !isOff(item)) return;
        if (state.filter === "nophoto" && item.image) return;
        if (state.filter === "nodesc" && item.description) return;
        if (state.filter === "pending" && !item.pending) return;
        if (words.length) {
          const haystack = normalizeSearch([item.name, category.name, item.description, item.ingredients, item.price, item.weight, ...(item.aliases || [])].filter(Boolean).join(" "));
          if (!words.every((word) => haystack.includes(word))) return;
        }
        entries.push({ category, item });
      });
    });
    return entries;
  }

  function renderList() {
    const category = state.selected === "all" ? null : getCategory(state.selected);
    $("listTitle").textContent = category ? (category.id === UNKNOWN_ID ? "На уточнении" : category.name) : "Все позиции";
    $("editCatBtn").hidden = !category || category.id === UNKNOWN_ID;
    $("addItemBtn").hidden = category?.id === UNKNOWN_ID;

    const pool = state.menu.categories.filter((c) => state.selected === "all" ? c.id !== UNKNOWN_ID : c.id === state.selected).flatMap((c) => c.items);
    const counts = {
      all: pool.length,
      off: pool.filter(isOff).length,
      nophoto: pool.filter((i) => !i.image).length,
      nodesc: pool.filter((i) => !i.description).length,
      pending: (state.selected === "all" ? (getCategory(UNKNOWN_ID)?.items || []) : pool).filter((i) => i.pending).length,
    };
    $("filterChips").innerHTML = FILTERS
      .filter(([key]) => key === "all" || counts[key] > 0 || state.filter === key)
      .map(([key, label]) => `<button class="chip ${state.filter === key ? "active" : ""}" type="button" data-filter="${key}" aria-pressed="${state.filter === key}">${label}<b>${counts[key]}</b></button>`)
      .join("");

    const entries = listEntries();
    const sortable = Boolean(category) && !state.query.trim() && state.filter === "all";
    if (!entries.length) {
      $("rows").innerHTML = `
        <div class="empty">
          <strong>${state.query.trim() || state.filter !== "all" ? "Ничего не найдено" : "В этом разделе пока пусто"}</strong>
          <span>${state.query.trim() || state.filter !== "all" ? "Попробуйте другой запрос или сбросьте фильтр." : "Добавьте первую позицию."}</span>
        </div>`;
      return;
    }
    $("rows").innerHTML = entries.map((entry) => rowMarkup(entry, sortable, !category)).join("");
  }

  function rowMarkup({ category, item }, sortable, showCategory) {
    const off = isOff(item);
    const tags = [
      showCategory ? `<span class="tag">${esc(category.name)}</span>` : "",
      item.pending ? '<span class="tag warn">Не подтверждена</span>' : "",
      off ? '<span class="tag off">Скрыта на сайте</span>' : "",
      item.menuGroup ? `<span class="tag">${esc(item.menuGroup)}</span>` : "",
    ].join("");
    const sub = [item.weight, item.description].filter(Boolean).join(" · ");
    return `
      <article class="row ${sortable ? "" : "no-sort"} ${off ? "off" : ""}" data-item="${esc(item.id)}">
        ${sortable ? `<button class="handle" type="button" data-handle="item" aria-label="Переместить ${esc(item.name)}. Стрелки вверх и вниз меняют порядок" title="Перетащите, чтобы изменить порядок">${icon("grip")}</button>` : ""}
        <button class="row-thumb" type="button" data-edit tabindex="-1" aria-hidden="true">${item.image ? `<img src="${esc(photoUrl(item.image))}" alt="" loading="lazy">` : icon("photo")}</button>
        <button class="row-main" type="button" data-edit>
          <span class="row-name">${esc(item.name)}</span>
          ${sub ? `<span class="row-sub">${esc(sub)}</span>` : ""}
          ${tags.trim() ? `<span class="row-tags">${tags}</span>` : ""}
        </button>
        <input class="row-price" type="text" inputmode="decimal" value="${esc(item.price ?? "")}" placeholder="Цена" aria-label="Цена: ${esc(item.name)}" data-price>
        <label class="switch row-switch" title="${off ? "Скрыта на сайте" : "Показана на сайте"}">
          <input type="checkbox" ${off ? "" : "checked"} data-available aria-label="Показывать на сайте: ${esc(item.name)}"><i></i>
        </label>
        <button class="icon-btn" type="button" data-duplicate title="Создать копию" aria-label="Создать копию: ${esc(item.name)}">${icon("copy")}</button>
        <button class="icon-btn danger" type="button" data-delete title="Удалить" aria-label="Удалить: ${esc(item.name)}">${icon("trash")}</button>
      </article>`;
  }

  /* -------------------------------------------------------------------- */
  /* Toasts and dialogs                                                   */
  /* -------------------------------------------------------------------- */

  function toast(message, { error = false, action, onAction, duration = 5000 } = {}) {
    const el = document.createElement("div");
    el.className = `toast ${error ? "err" : ""}`;
    el.setAttribute("role", error ? "alert" : "status");
    const text = document.createElement("span");
    text.textContent = message;
    el.append(text);
    if (action) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = action;
      button.addEventListener("click", () => { el.remove(); onAction(); });
      el.append(button);
    }
    // Inside an open <dialog> only top-layer content is visible.
    const host = document.querySelector("dialog[open]") || document.body;
    let wrap = host === document.body ? $("toasts") : host.querySelector(":scope > .toast-wrap");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.className = "toast-wrap";
      host.append(wrap);
    }
    wrap.append(el);
    setTimeout(() => el.remove(), duration);
  }

  /** Small modal returning the chosen button's value (null if dismissed). */
  function ask({ title, text = "", html = "", buttons }) {
    const modal = $("modal");
    modal.innerHTML = `
      <div class="modal-wrap">
        <div class="modal-body">
          <h2>${esc(title)}</h2>
          ${text ? `<p>${esc(text)}</p>` : ""}
          ${html}
        </div>
        <div class="modal-foot">
          ${buttons.map((b, i) => `<button class="btn ${b.style || "btn-ghost"}" type="button" data-answer="${i}">${esc(b.label)}</button>`).join("")}
        </div>
      </div>`;
    return new Promise((resolve) => {
      const finish = (value) => { modal.close(); resolve(value); };
      modal.querySelectorAll("[data-answer]").forEach((button) => {
        button.addEventListener("click", () => finish(buttons[Number(button.dataset.answer)].value));
      });
      modal.oncancel = (event) => { event.preventDefault(); finish(null); };
      modal.showModal();
    });
  }

  const confirmDelete = (title, text) => ask({
    title,
    text,
    buttons: [{ label: "Отмена", value: false }, { label: "Удалить", value: true, style: "btn-danger" }],
  });

  /* -------------------------------------------------------------------- */
  /* Item editor                                                          */
  /* -------------------------------------------------------------------- */

  let editorState = null;

  function openEditor(itemId, categoryId) {
    const found = itemId ? findItem(itemId) : null;
    const item = found ? clone(found.item) : { name: "", price: "" };
    const category = found ? found.category : getCategory(categoryId) || state.menu.categories.find((c) => c.id !== UNKNOWN_ID);
    let photos = item.photos?.length ? clone(item.photos) : item.image ? [{ image: item.image, width: item.imgW, height: item.imgH }] : [];
    if (item.image && photos[0]?.image !== item.image) {
      photos = [...photos.filter((p) => p.image === item.image), ...photos.filter((p) => p.image !== item.image)];
    }
    editorState = { id: itemId || null, original: found ? clone(found.item) : null, categoryId: category.id, photos, startSnapshot: "" };
    renderEditor(item);
    const dialog = $("editor");
    dialog.showModal();
    editorState.startSnapshot = editorSnapshot();
    if (!itemId) $("edName").focus();
  }

  function renderEditor(item) {
    const pending = Boolean(item.pending);
    const isOffNow = isOff(item);
    const categories = state.menu.categories
      .filter((c) => c.id !== UNKNOWN_ID || editorState.categoryId === UNKNOWN_ID)
      .map((c) => `<option value="${esc(c.id)}" ${c.id === editorState.categoryId ? "selected" : ""}>${esc(c.id === UNKNOWN_ID ? "На уточнении" : c.name)}</option>`)
      .join("");
    const tags = new Set(item.tags || []);
    $("editor").innerHTML = `
      <form id="editorForm" novalidate>
        <div class="sheet-head">
          <h2 id="editorTitle">${item.name ? esc(item.name) : "Новая позиция"}</h2>
          <button class="icon-btn" type="button" id="editorClose" aria-label="Закрыть">${icon("x")}</button>
        </div>
        <div class="sheet-body">
          ${pending ? '<p class="notice">Эта позиция не подтверждена и на сайте не показывается. Чтобы она появилась в меню, выберите раздел и укажите цену.</p>' : ""}

          <label class="field"><span>Название</span>
            <input id="edName" type="text" value="${esc(item.name)}" required maxlength="120">
            <small class="err" id="edNameErr" hidden>Введите название</small>
          </label>

          <div class="two">
            <label class="field"><span>Цена, ₴</span>
              <input id="edPrice" type="text" inputmode="decimal" value="${esc(item.price ?? "")}" placeholder="320">
              <small id="edPriceHint">Несколько порций: 120 / 160</small>
            </label>
            <label class="field"><span>Порция</span>
              <input id="edWeight" type="text" value="${esc(item.weight ?? "")}" placeholder="250 г">
              <small>Несколько порций: 0,3 / 0,5 л</small>
            </label>
          </div>

          <label class="field"><span>Раздел</span>
            <select id="edCategory">${categories}</select>
          </label>

          <label class="field"><span>Описание</span>
            <textarea id="edDescription" rows="3" maxlength="600">${esc(item.description ?? "")}</textarea>
          </label>

          <label class="field"><span>Состав</span>
            <textarea id="edIngredients" rows="2" maxlength="600">${esc(item.ingredients ?? "")}</textarea>
            <small>Гости видят его в карточке блюда. Пишите только то, в чём уверены: важно для аллергиков.</small>
          </label>

          <div class="field"><span>Фото</span>
            <div class="photos" id="edPhotos"></div>
          </div>

          <div class="field"><span>Попадает в фильтры на сайте</span>
            <div class="tag-picks">
              ${TAGS.map(([key, label]) => `<label class="tag-pick"><input type="checkbox" data-tag="${key}" ${tags.has(key) ? "checked" : ""}><span>${label}</span></label>`).join("")}
            </div>
          </div>

          <label class="field"><span>Подгруппа внутри раздела</span>
            <input id="edGroup" type="text" value="${esc(item.menuGroup ?? "")}" placeholder="Например: Шотландія, бленди">
          </label>

          <div class="toggle-row">
            <div><b>Показывать на сайте</b><small>Выключите, если блюда временно нет</small></div>
            <label class="switch"><input id="edAvailable" type="checkbox" ${isOffNow ? "" : "checked"} aria-label="Показывать на сайте"><i></i></label>
          </div>
        </div>
        <div class="sheet-foot">
          <button class="btn btn-ghost" type="button" id="editorCancel">Отмена</button>
          <button class="btn btn-primary" type="submit">Сохранить в черновик</button>
        </div>
      </form>`;
    renderEditorPhotos();
    updatePriceHint();

    $("editorForm").addEventListener("submit", (event) => { event.preventDefault(); saveEditor(); });
    $("editorClose").addEventListener("click", closeEditor);
    $("editorCancel").addEventListener("click", closeEditor);
    $("edPrice").addEventListener("input", updatePriceHint);
    $("edWeight").addEventListener("input", updatePriceHint);
    $("edCategory").addEventListener("change", () => {
      // Moving out of the review list: the service note must not reach guests.
      const description = $("edDescription");
      if (editorState.original?.pending && SERVICE_TEXT_RE.test(description.value)) description.value = "";
    });
  }

  function updatePriceHint() {
    const priceEl = $("edPrice");
    const hint = $("edPriceHint");
    const price = priceEl.value.trim();
    const validFormat = !price || PRICE_RE.test(price);
    priceEl.classList.toggle("invalid", !validFormat);
    hint.className = "";
    hint.textContent = "Несколько порций: 120 / 160";
    if (!validFormat) {
      hint.className = "err";
      hint.textContent = "Только цифры, порции через «/»: 120 / 160";
      return;
    }
    const prices = price ? price.split("/").length : 0;
    const portions = $("edWeight").value.trim() ? $("edWeight").value.split("/").length : 0;
    if (prices > 1 && portions !== prices) {
      hint.className = "warn";
      hint.textContent = `Цен: ${prices}, порций: ${portions}. На сайте они не разобьются по порциям`;
    }
  }

  function renderEditorPhotos() {
    const { photos } = editorState;
    const grid = $("edPhotos");
    grid.innerHTML = `
      ${photos.map((photo, index) => `
        <div class="photo ${index === 0 ? "main" : ""}">
          <img src="${esc(photoUrl(photo.image))}" alt="Фото ${index + 1}">
          ${index === 0 ? '<span class="photo-label">Главное</span>' : `<button class="photo-make" type="button" data-photo-main="${index}">Сделать главным</button>`}
          <button class="photo-del" type="button" data-photo-del="${index}" aria-label="Удалить фото ${index + 1}">${icon("x")}</button>
        </div>`).join("")}
      <label class="photo-add" id="edPhotoAdd">
        <input type="file" id="edPhotoInput" accept="image/*" multiple>
        ${icon("plus")}
        <span>Добавить фото</span>
      </label>`;
    grid.querySelectorAll("[data-photo-del]").forEach((button) => button.addEventListener("click", () => {
      photos.splice(Number(button.dataset.photoDel), 1);
      renderEditorPhotos();
    }));
    grid.querySelectorAll("[data-photo-main]").forEach((button) => button.addEventListener("click", () => {
      const [picked] = photos.splice(Number(button.dataset.photoMain), 1);
      photos.unshift(picked);
      renderEditorPhotos();
    }));
    const add = $("edPhotoAdd");
    $("edPhotoInput").addEventListener("change", (event) => addEditorPhotos(event.target.files));
    add.addEventListener("dragover", (event) => { event.preventDefault(); add.classList.add("drag"); });
    add.addEventListener("dragleave", () => add.classList.remove("drag"));
    add.addEventListener("drop", (event) => {
      event.preventDefault();
      add.classList.remove("drag");
      addEditorPhotos(event.dataTransfer.files);
    });
  }

  async function addEditorPhotos(files) {
    const name = $("edName").value || "photo";
    const add = $("edPhotoAdd");
    const label = add.querySelector("span");
    label.textContent = "Обработка...";
    for (const file of files) {
      try {
        editorState.photos.push(await addPhotoFile(file, name));
      } catch (error) {
        toast(error.message, { error: true, duration: 7000 });
      }
    }
    renderEditorPhotos();
  }

  function editorSnapshot() {
    return JSON.stringify([
      ...["edName", "edPrice", "edWeight", "edCategory", "edDescription", "edIngredients", "edGroup"].map((id) => $(id).value),
      $("edAvailable").checked,
      [...$("editor").querySelectorAll("[data-tag]")].map((el) => el.checked),
      editorState.photos.map((p) => p.image),
    ]);
  }

  async function closeEditor() {
    if (editorState && editorSnapshot() !== editorState.startSnapshot) {
      const discard = await ask({
        title: "Закрыть без сохранения?",
        text: "Изменения в этой позиции не сохранятся.",
        buttons: [{ label: "Продолжить правку", value: false }, { label: "Не сохранять", value: true, style: "btn-danger" }],
      });
      if (!discard) return;
    }
    $("editor").close();
    editorState = null;
  }

  /** Writes a field without adding empty keys the item never had (keeps diffs clean). */
  function setField(target, key, value) {
    if (value || key in target) target[key] = value;
  }

  function saveEditor() {
    const name = $("edName").value.trim();
    const priceRaw = $("edPrice").value.trim();
    const targetId = $("edCategory").value;
    const target = getCategory(targetId);
    const confirming = editorState.original?.pending && targetId !== UNKNOWN_ID;

    $("edNameErr").hidden = Boolean(name);
    $("edName").classList.toggle("invalid", !name);
    if (!name) return $("edName").focus();
    if (priceRaw && !PRICE_RE.test(priceRaw)) return $("edPrice").focus();
    if (confirming && !priceRaw) {
      $("edPrice").classList.add("invalid");
      const hint = $("edPriceHint");
      hint.className = "err";
      hint.textContent = "Чтобы показать позицию в меню, укажите цену";
      return $("edPrice").focus();
    }

    const { id, original, photos } = editorState;
    const isNew = !id;
    const item = original ? clone(original) : {};
    if (isNew) item.id = uniqueId(`${targetId}-${slugify(name) || "item"}`, allIds());
    item.name = name;
    setField(item, "description", $("edDescription").value.trim());
    setField(item, "weight", $("edWeight").value.trim());
    setField(item, "price", priceRaw ? normalizePrice(priceRaw) : "");
    setField(item, "ingredients", $("edIngredients").value.trim());
    setField(item, "menuGroup", $("edGroup").value.trim());
    if (item.menuGroup === "" && !(original && "menuGroup" in original)) delete item.menuGroup;
    if (target.type) item.type = targetId === UNKNOWN_ID ? item.type : target.type;

    const known = new Set(TAGS.map(([key]) => key));
    const tags = [...(item.tags || []).filter((tag) => !known.has(tag))];
    $("editor").querySelectorAll("[data-tag]").forEach((el) => { if (el.checked) tags.push(el.dataset.tag); });
    const originalTags = JSON.stringify(item.tags || []);
    const sortedSame = JSON.stringify([...(item.tags || [])].sort()) === JSON.stringify([...tags].sort());
    if (!sortedSame) {
      if (tags.length) item.tags = tags;
      else delete item.tags;
    } else if (originalTags === "[]") {
      delete item.tags;
    }

    if ($("edAvailable").checked) delete item.available;
    else item.available = false;
    if (confirming) delete item.pending;

    const main = photos[0];
    if (main) {
      item.image = main.image;
      item.imgW = main.width || item.imgW;
      item.imgH = main.height || item.imgH;
      const keepList = photos.length > 1 || original?.photos;
      if (keepList) item.photos = photos;
    } else if (original?.image || original?.photos?.length) {
      delete item.image;
      delete item.imgW;
      delete item.imgH;
      delete item.photos;
    }

    const committed = commit(() => {
      if (isNew) {
        target.items.push(item);
        return;
      }
      const found = findItem(id);
      if (found.category.id === targetId) {
        found.category.items[found.index] = item;
      } else {
        found.category.items.splice(found.index, 1);
        target.items.push(item);
      }
    });
    $("editor").close();
    editorState = null;
    renderList();
    if (committed) toast(isNew ? "Позиция добавлена в черновик" : "Сохранено в черновик");
  }

  /* -------------------------------------------------------------------- */
  /* Sections                                                             */
  /* -------------------------------------------------------------------- */

  function openCategoryDialog(categoryId) {
    const category = categoryId ? getCategory(categoryId) : null;
    const modal = $("modal");
    modal.innerHTML = `
      <form id="catForm" novalidate>
        <div class="modal-body">
          <h2>${category ? "Настройки раздела" : "Новый раздел"}</h2>
          <label class="field"><span>Название</span>
            <input id="catName" type="text" value="${esc(category?.name ?? "")}" maxlength="80" required>
            <small class="err" id="catNameErr" hidden>Введите название</small>
          </label>
          <label class="field"><span>Группа (необязательно)</span>
            <input id="catGroup" type="text" value="${esc(category?.group ?? "")}" maxlength="60" list="catGroupList" placeholder="Например: Міцний алкоголь" autocomplete="off">
            <datalist id="catGroupList">${[...new Set(state.menu.categories.map((c) => c.group).filter(Boolean))].map((g) => `<option value="${esc(g)}"></option>`).join("")}</datalist>
            <small>Разделы одной группы стоят рядом и на сайте идут под общим заголовком</small>
          </label>
          <label class="field"><span>Куда относится</span>
            <select id="catType">
              <option value="food" ${category?.type !== "drinks" ? "selected" : ""}>Кухня</option>
              <option value="drinks" ${category?.type === "drinks" ? "selected" : ""}>Бар</option>
            </select>
            <small>Определяет фильтры «Страви» и «Бар» на сайте</small>
          </label>
          <label class="field"><span>Подпись</span>
            <input id="catNote" type="text" value="${esc(category?.note ?? "")}" maxlength="80" placeholder="Например: 50 мл">
          </label>
          ${category ? `
          <div class="toggle-row">
            <div><b>Показывать на сайте</b><small>Позиции раздела сохранятся</small></div>
            <label class="switch"><input id="catAvailable" type="checkbox" ${category.available === false ? "" : "checked"} aria-label="Показывать раздел на сайте"><i></i></label>
          </div>
          <div class="toggle-row">
            <div><b>Порядок в меню</b><small>Раздел переместится сразу</small></div>
            <div class="move-btns">
              <button class="btn btn-ghost" type="button" id="catUp">Выше</button>
              <button class="btn btn-ghost" type="button" id="catDown">Ниже</button>
            </div>
          </div>` : ""}
        </div>
        <div class="modal-foot">
          ${category ? '<button class="btn btn-text btn-danger-text" type="button" id="catDelete">Удалить раздел</button>' : ""}
          <button class="btn btn-ghost" type="button" id="catCancel">Отмена</button>
          <button class="btn btn-primary" type="submit">${category ? "Сохранить" : "Создать"}</button>
        </div>
      </form>`;
    modal.oncancel = null;
    $("catCancel").addEventListener("click", () => modal.close());
    const moveFromDialog = (delta) => {
      if (moveCategory(category.id, delta)) toast(delta < 0 ? "Раздел перемещён выше" : "Раздел перемещён ниже");
      else toast(delta < 0 ? "Раздел уже первый в группе" : "Раздел уже последний в группе");
    };
    $("catUp")?.addEventListener("click", () => moveFromDialog(-1));
    $("catDown")?.addEventListener("click", () => moveFromDialog(1));
    $("catDelete")?.addEventListener("click", async () => {
      modal.close();
      await deleteCategory(category.id);
    });
    $("catForm").addEventListener("submit", (event) => {
      event.preventDefault();
      const name = $("catName").value.trim();
      $("catNameErr").hidden = Boolean(name);
      if (!name) return $("catName").focus();
      const type = $("catType").value;
      const note = $("catNote").value.trim();
      const group = $("catGroup").value.trim();
      modal.close();
      if (category) {
        commit(() => {
          const target = getCategory(category.id);
          target.name = name;
          target.type = type;
          target.note = note;
          setGroup(target, group);
          if ($("catAvailable").checked) delete target.available;
          else target.available = false;
          target.items.forEach((item) => { if (!item.pending) item.type = type; });
        });
        renderList();
      } else {
        const id = uniqueId(slugify(name) || "section", allIds());
        commit(() => {
          // New sections go before the review list, which always stays last.
          const at = state.menu.categories.findIndex((c) => c.id === UNKNOWN_ID);
          const created = { id, name, note, type, items: [] };
          state.menu.categories.splice(at >= 0 ? at : state.menu.categories.length, 0, created);
          setGroup(created, group);
        });
        state.selected = id;
        state.filter = "all";
        renderSidebar();
        renderList();
        toast("Раздел создан. Теперь добавьте в него позиции");
      }
    });
    modal.showModal();
    $("catName").focus();
  }

  /** A group only works as one block: a section joining it moves right after the group's last section. */
  function setGroup(category, group) {
    if (group) category.group = group;
    else delete category.group;
    if (!group) return;
    const cats = state.menu.categories;
    const members = cats.filter((c) => c !== category && c.group === group);
    if (!members.length) return;
    const from = cats.indexOf(category);
    const last = cats.indexOf(members[members.length - 1]);
    const first = cats.indexOf(members[0]);
    if (from >= first - 1 && from <= last + 1) return; // already next to the group
    cats.splice(from, 1);
    cats.splice(cats.indexOf(members[members.length - 1]) + 1, 0, category);
  }

  async function deleteCategory(id) {
    const category = getCategory(id);
    const count = category.items.length;
    const ok = await confirmDelete(`Удалить раздел «${category.name}»?`, count ? `Вместе с ним удалятся позиции: ${count}. До публикации это можно отменить.` : "Раздел пуст.");
    if (!ok) return;
    commit(() => { state.menu.categories = state.menu.categories.filter((c) => c.id !== id); });
    state.selected = "all";
    renderSidebar();
    renderList();
    toast("Раздел удалён", { action: "Отменить", onAction: undo });
  }

  /* -------------------------------------------------------------------- */
  /* Drag to reorder (mouse, touch and keyboard)                          */
  /* -------------------------------------------------------------------- */

  function moveCategory(id, delta) {
    const cats = state.menu.categories;
    const from = cats.findIndex((c) => c.id === id);
    const sameType = cats.map((c, i) => [c, i]).filter(([c]) => c.id !== UNKNOWN_ID && (c.type === "drinks") === (cats[from].type === "drinks"));
    const position = sameType.findIndex(([, i]) => i === from);
    const neighbour = sameType[position + delta];
    if (!neighbour) return false;
    commit(() => {
      const [moved] = cats.splice(from, 1);
      cats.splice(neighbour[1], 0, moved);
    });
    return true;
  }

  function moveItem(id, delta) {
    const { category, index } = findItem(id);
    const to = index + delta;
    if (to < 0 || to >= category.items.length) return false;
    commit(() => {
      const [moved] = category.items.splice(index, 1);
      category.items.splice(to, 0, moved);
    });
    return true;
  }

  function startDrag(event, handle) {
    const isCat = handle.dataset.handle === "cat";
    const element = handle.closest(isCat ? ".cat" : ".row");
    const scroller = isCat ? $("catList") : $("rows");
    const selector = isCat ? `.cat[data-cat]:not([data-cat="${UNKNOWN_ID}"])` : ".row";
    const sameGroup = (el) => !isCat || (getCategory(el.dataset.cat).type === "drinks") === (getCategory(element.dataset.cat).type === "drinks");
    event.preventDefault();
    handle.setPointerCapture(event.pointerId);
    element.classList.add("dragging");
    let moved = false;

    const onMove = (moveEvent) => {
      const y = moveEvent.clientY;
      const bounds = scroller.getBoundingClientRect();
      if (y < bounds.top + 40) scroller.scrollTop -= 12;
      else if (y > bounds.bottom - 40) scroller.scrollTop += 12;
      // Neighbours move around the dragged element: moving the element itself
      // would drop its pointer capture and end the drag on the first swap.
      const siblings = [...scroller.querySelectorAll(selector)].filter((el) => el !== element && sameGroup(el));
      for (const sibling of siblings) {
        const rect = sibling.getBoundingClientRect();
        const middle = rect.top + rect.height / 2;
        const isBelow = Boolean(element.compareDocumentPosition(sibling) & Node.DOCUMENT_POSITION_FOLLOWING);
        if (isBelow && y > middle) {
          element.parentNode.insertBefore(sibling, element);
          moved = true;
        } else if (!isBelow && y < middle) {
          element.parentNode.insertBefore(sibling, element.nextSibling);
          moved = true;
        }
      }
    };

    const onUp = () => {
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onUp);
      handle.removeEventListener("pointercancel", onUp);
      element.classList.remove("dragging");
      if (!moved) return;
      if (isCat) {
        const order = [...scroller.querySelectorAll(".cat[data-cat]")].map((el) => el.dataset.cat);
        commit(() => {
          state.menu.categories = order.map((id) => getCategory(id));
        });
      } else {
        const category = getCategory(state.selected);
        const order = [...scroller.querySelectorAll(".row")].map((el) => el.dataset.item);
        commit(() => {
          category.items = order.map((id) => category.items.find((item) => item.id === id));
        });
      }
    };

    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onUp);
    handle.addEventListener("pointercancel", onUp);
  }

  /* -------------------------------------------------------------------- */
  /* Settings                                                             */
  /* -------------------------------------------------------------------- */

  function openSettings() {
    const meta = state.menu.meta || {};
    const { session } = state;
    const modal = $("modal");
    modal.innerHTML = `
      <form id="setForm" novalidate>
        <div class="modal-body">
          <h2>Контакты заведения</h2>
          <p>Обновятся в шапке, футере и кнопках сайта.</p>
          <div class="two">
            <label class="field"><span>Город</span><input id="setCity" type="text" value="${esc(meta.city ?? "")}"></label>
            <label class="field"><span>Адрес</span><input id="setAddress" type="text" value="${esc(meta.address ?? "")}"></label>
            <label class="field"><span>Телефон</span><input id="setPhone" type="tel" value="${esc(meta.phone ?? "")}" placeholder="+380990639544">
              <small class="err" id="setPhoneErr" hidden>Формат: +380990639544</small></label>
            <label class="field"><span>Часы работы</span><input id="setHours" type="text" value="${esc(meta.hours ?? "")}" placeholder="11:00-23:00">
              <small class="err" id="setHoursErr" hidden>Формат: 11:00-23:00</small></label>
          </div>
          <label class="field"><span>Instagram</span><input id="setInstagram" type="url" value="${esc(meta.instagram ?? "")}">
            <small class="err" id="setInstagramErr" hidden>Ссылка должна начинаться с https://</small></label>
          <label class="field"><span>Ссылка на бронь (необязательно)</span><input id="setBooking" type="url" value="${esc(meta.bookingUrl ?? "")}" placeholder="Пусто: кнопка звонит по телефону">
            <small class="err" id="setBookingErr" hidden>Ссылка должна начинаться с https://</small></label>
          <label class="field"><span>Ссылка на отзывы Google (необязательно)</span><input id="setReview" type="url" value="${esc(meta.reviewUrl ?? "")}" placeholder="Пусто: кнопка открывает заведение на карте">
            <small class="err" id="setReviewErr" hidden>Ссылка должна начинаться с https://</small></label>
          <label class="field"><span>Что показывать первым в меню</span>
            <select id="setOrder">
              <option value="food" ${foodFirst() ? "selected" : ""}>Сначала кухня, потом бар</option>
              <option value="drinks" ${foodFirst() ? "" : "selected"}>Сначала бар, потом кухня</option>
            </select>
          </label>
          <div class="toggle-row">
            <div><b>${session.demo ? "Режим без входа" : `Подключено: ${esc(session.repo)}`}</b><small>${session.demo ? "Чтобы публиковать, войдите с ключом" : `Ветка ${esc(session.branch)}`}</small></div>
            <button class="btn btn-ghost" type="button" id="setLogout">${session.demo ? "Войти" : "Выйти"}</button>
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-ghost" type="button" id="setCancel">Отмена</button>
          <button class="btn btn-primary" type="submit">Сохранить в черновик</button>
        </div>
      </form>`;
    modal.oncancel = null;
    $("setCancel").addEventListener("click", () => modal.close());
    $("setLogout").addEventListener("click", () => {
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(SESSION_KEY);
      persistNow();
      location.reload();
    });
    $("setForm").addEventListener("submit", (event) => {
      event.preventDefault();
      const phone = $("setPhone").value.replace(/[\s()-]/g, "");
      const hours = $("setHours").value.trim().replace(/\s*[-–—]\s*/, "-");
      const instagram = $("setInstagram").value.trim();
      const phoneOk = /^\+?\d{9,15}$/.test(phone);
      const hoursOk = /^\d{1,2}:\d{2}-\d{1,2}:\d{2}$/.test(hours);
      const instagramOk = !instagram || /^https:\/\//.test(instagram);
      const bookingUrl = $("setBooking").value.trim();
      const reviewUrl = $("setReview").value.trim();
      const bookingOk = !bookingUrl || /^https:\/\//.test(bookingUrl);
      const reviewOk = !reviewUrl || /^https:\/\//.test(reviewUrl);
      $("setPhoneErr").hidden = phoneOk;
      $("setHoursErr").hidden = hoursOk;
      $("setInstagramErr").hidden = instagramOk;
      $("setBookingErr").hidden = bookingOk;
      $("setReviewErr").hidden = reviewOk;
      if (!phoneOk || !hoursOk || !instagramOk || !bookingOk || !reviewOk) return;
      const city = $("setCity").value.trim();
      const address = $("setAddress").value.trim();
      const wantFood = $("setOrder").value === "food";
      modal.close();
      const changed = commit(() => {
        // Empty optional links stay out of the file, so saving settings is not a false change.
        const links = {};
        if (bookingUrl) links.bookingUrl = bookingUrl;
        if (reviewUrl) links.reviewUrl = reviewUrl;
        const { bookingUrl: oldBooking, reviewUrl: oldReview, ...metaRest } = state.menu.meta;
        state.menu.meta = { ...metaRest, city, address, phone, hours, instagram, ...links };
        if (wantFood !== foodFirst()) setFoodFirst(wantFood);
      });
      if (changed) toast("Настройки сохранены в черновик");
    });
    modal.showModal();
  }

  /* -------------------------------------------------------------------- */
  /* Preview                                                              */
  /* -------------------------------------------------------------------- */

  function setPreviewWidth(width) {
    $("previewFrame").style.maxWidth = width ? `${width}px` : "100%";
    $("deviceChips").querySelectorAll(".chip").forEach((chip) => {
      chip.classList.toggle("active", chip.dataset.width === width);
    });
  }

  function openPreview() {
    persistNow();
    const dialog = $("preview");
    $("previewFrame").src = `index.html?preview=1&t=${Date.now()}`;
    if (!dialog.open) dialog.showModal();
    setPreviewWidth(window.innerWidth < 500 ? "" : $("deviceChips").querySelector(".chip.active").dataset.width);
  }

  /* -------------------------------------------------------------------- */
  /* Publish                                                              */
  /* -------------------------------------------------------------------- */

  function referencedImages(menu) {
    const names = new Set();
    menu.categories.forEach((c) => c.items.forEach((item) => {
      if (item.image) names.add(item.image);
      (item.photos || []).forEach((photo) => names.add(photo.image));
    }));
    return names;
  }

  function serializeMenu(menu) {
    return `${JSON.stringify(menu, null, 2)}\n`;
  }

  function kyivDate() {
    // Browsers last updated before 2023 only know the capital's previous spelling.
    for (const timeZone of ["Europe/Kyiv", "Europe/Kiev"]) {
      try {
        return new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
      } catch {
        // Unknown zone name here: try the next one.
      }
    }
    return new Date().toISOString().slice(0, 10);
  }

  async function openPublish() {
    if (state.session.demo) {
      const login = await ask({
        title: "Нужен вход",
        text: "Сейчас вы в режиме без входа. Войдите с ключом доступа GitHub: черновик сохранится.",
        buttons: [{ label: "Позже", value: false }, { label: "Войти", value: true, style: "btn-primary" }],
      });
      if (login) {
        persistNow();
        sessionStorage.removeItem(SESSION_KEY);
        localStorage.removeItem(SESSION_KEY);
        location.reload();
      }
      return;
    }
    refreshChanges();
    if (!state.changes.length) return;
    const go = await ask({
      title: `Опубликовать изменения: ${state.changes.length}`,
      text: "Сайт обновится примерно за минуту.",
      html: `<ul class="changes">${state.changes.map((c) => `<li>${c}</li>`).join("")}</ul>`,
      buttons: [{ label: "Отмена", value: false }, { label: "Опубликовать", value: true, style: "btn-primary" }],
    });
    if (go) await publish();
  }

  function showSteps(steps) {
    const modal = $("modal");
    modal.innerHTML = `
      <div class="modal-wrap">
        <div class="modal-body">
          <h2 id="pubTitle">Публикация</h2>
          <ol class="steps" id="pubSteps">${steps.map((step) => `<li>${esc(step)}</li>`).join("")}</ol>
          <div id="pubResult"></div>
        </div>
        <div class="modal-foot" id="pubFoot"></div>
      </div>`;
    modal.oncancel = (event) => event.preventDefault();
    if (!modal.open) modal.showModal();
    const items = [...$("pubSteps").children];
    return (index, status = "doing") => {
      items.forEach((li, i) => {
        li.className = i < index ? "done" : i === index ? status : "";
      });
    };
  }

  function finishPublishDialog(buttonsHtml) {
    const modal = $("modal");
    $("pubFoot").innerHTML = buttonsHtml;
    modal.oncancel = null;
    $("pubFoot").querySelector("[data-close]")?.addEventListener("click", () => modal.close());
  }

  async function publish({ overwrite = false } = {}) {
    const { repo, branch } = state.session;
    const setStep = showSteps(["Проверяю версию на GitHub", "Загружаю новые фото", "Сохраняю меню", "Обновляю сайт"]);
    let step = 0;
    try {
      setStep(0);
      const remote = await api(`/repos/${repo}/contents/${MENU_PATH}?ref=${encodeURIComponent(branch)}`);
      if (remote.sha !== state.baseSha && !overwrite) {
        $("modal").close();
        return resolveConflict();
      }

      step = 1;
      setStep(1);
      const revision = `${Date.now()}`;
      const toPublish = clone(state.menu);
      toPublish.meta = { ...toPublish.meta, updated: kyivDate(), revision };
      const menuText = serializeMenu(toPublish);

      const used = referencedImages(toPublish);
      const tree = [];
      for (const path of state.images.keys()) {
        const name = path.split("/").pop().replace(/\.[a-z]+$/, "");
        if (!used.has(name)) continue;
        const blob = await getImage(path);
        if (!blob) continue;
        const uploaded = await api(`/repos/${repo}/git/blobs`, { method: "POST", body: { content: await blobToBase64(blob), encoding: "base64" } });
        tree.push({ path, mode: "100644", type: "blob", sha: uploaded.sha });
      }

      step = 2;
      setStep(2);
      const menuBlob = await api(`/repos/${repo}/git/blobs`, { method: "POST", body: { content: menuText, encoding: "utf-8" } });
      tree.push({ path: MENU_PATH, mode: "100644", type: "blob", sha: menuBlob.sha });

      // The static copy for search engines goes in the same commit as the menu.
      const staticIndex = await buildStaticIndex(toPublish);
      if (staticIndex) {
        const indexBlob = await api(`/repos/${repo}/git/blobs`, { method: "POST", body: { content: staticIndex, encoding: "utf-8" } });
        tree.push({ path: "index.html", mode: "100644", type: "blob", sha: indexBlob.sha });
      }

      // One commit for everything: the site never sees a menu without its photos.
      const ref = await api(`/repos/${repo}/git/ref/heads/${encodeURIComponent(branch)}`);
      const head = await api(`/repos/${repo}/git/commits/${ref.object.sha}`);
      const newTree = await api(`/repos/${repo}/git/trees`, { method: "POST", body: { base_tree: head.tree.sha, tree } });
      const count = state.changes.length;
      const newCommit = await api(`/repos/${repo}/git/commits`, { method: "POST", body: { message: `Меню: зміни через панель (${count})`, tree: newTree.sha, parents: [ref.object.sha] } });
      await api(`/repos/${repo}/git/refs/heads/${encodeURIComponent(branch)}`, { method: "PATCH", body: { sha: newCommit.sha } });

      // Published: this version becomes the new baseline. Object URLs stay for this session.
      state.baseText = menuText;
      state.baseMenu = JSON.parse(menuText);
      state.baseSha = menuBlob.sha;
      state.menu = JSON.parse(menuText);
      state.undo = [];
      state.redo = [];
      persistNow();
      await clearImages();
      renderAll();

      step = 3;
      setStep(3);
      await waitForSite(revision);
    } catch (error) {
      setStep(step, "failed");
      $("pubTitle").textContent = "Не удалось опубликовать";
      $("pubResult").innerHTML = `<p class="form-error">${esc(error.message)} Черновик не потерян.</p>`;
      finishPublishDialog('<button class="btn btn-primary" type="button" data-close>Понятно</button>');
    }
  }

  /** index.html with a fresh static menu, or null if it can't be built. A stale copy must never block publishing. */
  async function buildStaticIndex(menu) {
    const { repo, branch } = state.session;
    try {
      const meta = await api(`/repos/${repo}/contents/index.html?ref=${encodeURIComponent(branch)}`);
      const encoded = meta.content || (await api(`/repos/${repo}/git/blobs/${meta.sha}`)).content;
      return window.GorynychStaticMenu.applyToIndex(decodeBase64Utf8(encoded), menu, siteUrl());
    } catch (error) {
      console.warn("Static menu was not refreshed:", error);
      return null;
    }
  }

  /** The public address: the own domain once set (static-menu.js), else the GitHub Pages one. */
  function siteUrl() {
    if (window.GorynychStaticMenu?.SITE_URL) return window.GorynychStaticMenu.SITE_URL;
    const [owner, name] = state.session.repo.split("/");
    return `https://${owner}.github.io/${name}/`;
  }

  async function waitForSite(revision) {
    const started = Date.now();
    const url = siteUrl();
    while (Date.now() - started < PAGES_POLL_LIMIT_MS) {
      try {
        const response = await fetch(`${url}${MENU_PATH}?t=${Date.now()}`, { cache: "no-store" });
        if (response.ok && (await response.json()).meta?.revision === revision) {
          [...$("pubSteps").children].forEach((li) => { li.className = "done"; });
          $("pubTitle").textContent = "Сайт обновлён";
          finishPublishDialog(`<a class="btn btn-ghost" href="${esc(url)}" target="_blank" rel="noreferrer">Открыть сайт</a><button class="btn btn-primary" type="button" data-close>Готово</button>`);
          return;
        }
      } catch {
        // The site may be mid-rebuild; keep waiting.
      }
      await new Promise((resolve) => setTimeout(resolve, PAGES_POLL_MS));
    }
    $("pubTitle").textContent = "Изменения сохранены на GitHub";
    $("pubResult").innerHTML = '<p class="notice">Сайт пока не показал новую версию. Обычно это занимает пару минут: загляните позже. Если не появится, проверьте вкладку Actions в репозитории.</p>';
    finishPublishDialog(`<a class="btn btn-ghost" href="${esc(url)}" target="_blank" rel="noreferrer">Открыть сайт</a><button class="btn btn-primary" type="button" data-close>Закрыть</button>`);
  }

  async function resolveConflict() {
    const choice = await ask({
      title: "Меню на GitHub изменилось",
      text: "После того как вы начали работу, меню изменили с другого устройства или напрямую на GitHub. Что сделать?",
      buttons: [
        { label: "Отмена", value: null },
        { label: "Взять версию с GitHub", value: "remote", style: "btn-danger" },
        { label: "Заменить моей версией", value: "mine", style: "btn-primary" },
      ],
    });
    if (choice === "mine") return publish({ overwrite: true });
    if (choice === "remote") {
      const fresh = await fetchRemoteMenu();
      adopt(fresh.text, fresh.sha);
      await clearImages();
      state.images.clear();
      renderAll();
      toast("Загружена версия с GitHub");
    }
    return undefined;
  }

  /* -------------------------------------------------------------------- */
  /* Events                                                               */
  /* -------------------------------------------------------------------- */

  function wireEvents() {
    $("undoBtn").innerHTML = icon("undo");
    $("redoBtn").innerHTML = icon("redo");
    $("settingsBtn").innerHTML = icon("gear");
    $("previewBtn").innerHTML = `${icon("eye")}<span>Предпросмотр</span>`;
    $("addCatBtn").innerHTML = `${icon("plus")}<span>Добавить раздел</span>`;
    $("addItemBtn").innerHTML = `${icon("plus")}<span>Добавить позицию</span>`;
    $("editCatBtn").innerHTML = icon("pen");
    $("previewClose").innerHTML = icon("x");

    $("undoBtn").addEventListener("click", undo);
    $("redoBtn").addEventListener("click", redo);
    $("settingsBtn").addEventListener("click", openSettings);
    $("previewBtn").addEventListener("click", openPreview);
    $("publishBtn").addEventListener("click", openPublish);
    $("addCatBtn").addEventListener("click", () => openCategoryDialog());
    $("editCatBtn").addEventListener("click", () => openCategoryDialog(state.selected));
    $("addItemBtn").addEventListener("click", () => openEditor(null, state.selected));
    $("previewClose").addEventListener("click", () => {
      $("preview").close();
      $("previewFrame").src = "about:blank";
    });
    $("deviceChips").addEventListener("click", (event) => {
      const chip = event.target.closest(".chip");
      if (chip) setPreviewWidth(chip.dataset.width);
    });

    let searchHandle = null;
    $("searchInput").addEventListener("input", (event) => {
      state.query = event.target.value;
      clearTimeout(searchHandle);
      searchHandle = setTimeout(renderList, 120);
    });

    $("filterChips").addEventListener("click", (event) => {
      const chip = event.target.closest("[data-filter]");
      if (!chip) return;
      state.filter = chip.dataset.filter;
      renderList();
    });

    $("catList").addEventListener("click", (event) => {
      const open = event.target.closest("[data-select]");
      if (!open) return;
      state.selected = open.dataset.select;
      state.filter = "all";
      renderSidebar();
      renderList();
      $("rows").scrollTop = 0;
    });

    const rows = $("rows");
    rows.addEventListener("click", async (event) => {
      const row = event.target.closest(".row");
      if (!row) return;
      const id = row.dataset.item;
      if (event.target.closest("[data-edit]")) return openEditor(id);
      if (event.target.closest("[data-duplicate]")) {
        const { category, index, item } = findItem(id);
        const copy = clone(item);
        copy.id = uniqueId(`${item.id}-copy`, allIds());
        copy.name = `${item.name} (копия)`;
        commit(() => { category.items.splice(index + 1, 0, copy); });
        renderList();
        return toast("Копия создана");
      }
      if (event.target.closest("[data-delete]")) {
        const { item } = findItem(id);
        const ok = await confirmDelete(`Удалить «${item.name}»?`, "До публикации удаление можно отменить.");
        if (!ok) return undefined;
        commit(() => {
          const found = findItem(id);
          found.category.items.splice(found.index, 1);
        });
        renderList();
        return toast("Позиция удалена", { action: "Отменить", onAction: undo });
      }
      return undefined;
    });

    rows.addEventListener("change", (event) => {
      const row = event.target.closest(".row");
      if (!row) return;
      const id = row.dataset.item;
      if (event.target.matches("[data-price]")) {
        const raw = event.target.value.trim();
        if (raw && !PRICE_RE.test(raw)) {
          event.target.classList.add("invalid");
          toast("Цена: только цифры, порции через «/», например 120 / 160", { error: true });
          return;
        }
        event.target.classList.remove("invalid");
        const value = raw ? normalizePrice(raw) : "";
        event.target.value = value;
        commit(() => { findItem(id).item.price = value; });
      } else if (event.target.matches("[data-available]")) {
        const on = event.target.checked;
        commit(() => {
          const { item } = findItem(id);
          if (on) delete item.available;
          else item.available = false;
        });
        renderList();
      }
    });

    rows.addEventListener("keydown", (event) => {
      if (event.target.matches("[data-price]") && event.key === "Enter") event.target.blur();
    });

    document.addEventListener("pointerdown", (event) => {
      const handle = event.target.closest?.("[data-handle]");
      if (handle && event.button === 0) startDrag(event, handle);
    });

    document.addEventListener("keydown", (event) => {
      const handle = event.target.closest?.("[data-handle]");
      if (handle && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
        event.preventDefault();
        const delta = event.key === "ArrowUp" ? -1 : 1;
        const isCat = handle.dataset.handle === "cat";
        const id = isCat ? handle.closest(".cat").dataset.cat : handle.closest(".row").dataset.item;
        const moved = isCat ? moveCategory(id, delta) : moveItem(id, delta);
        if (moved) {
          if (isCat) renderSidebar();
          else renderList();
          (isCat ? document.querySelector(`.cat[data-cat="${CSS.escape(id)}"] [data-handle]`) : document.querySelector(`.row[data-item="${CSS.escape(id)}"] [data-handle]`))?.focus();
        }
        return;
      }
      if (document.querySelector("dialog[open]")) return;
      const typing = event.target.matches?.("input, textarea, select");
      if ((event.ctrlKey || event.metaKey) && !typing) {
        const key = event.key.toLowerCase();
        if (key === "z" && !event.shiftKey) { event.preventDefault(); undo(); }
        if (key === "y" || (key === "z" && event.shiftKey)) { event.preventDefault(); redo(); }
      }
    });

    $("editor").addEventListener("cancel", (event) => {
      event.preventDefault();
      closeEditor();
    });
    $("preview").addEventListener("close", () => { $("previewFrame").src = "about:blank"; });
  }

  /* -------------------------------------------------------------------- */
  /* Start                                                                */
  /* -------------------------------------------------------------------- */

  function showLogin(message = "") {
    $("app").hidden = true;
    $("login").hidden = false;
    $("loginError").hidden = !message;
    $("loginError").textContent = message;
    $("loginToken").focus();
  }

  async function verifyAndSession(token) {
    const repoInfo = await api(`/repos/${REPO}`, { token });
    if (repoInfo.permissions && repoInfo.permissions.push === false) {
      throw new ApiError(403, "У этого аккаунта нет права менять репозиторий gorynychsite.");
    }
    return { token, repo: REPO, branch: repoInfo.default_branch || "main" };
  }

  async function startApp() {
    $("login").hidden = true;
    $("app").hidden = false;
    await loadStoredImages();
    const draft = readDraft();

    if (state.session.demo) {
      if (draft?.menu) {
        state.baseText = draft.baseText;
        state.baseMenu = JSON.parse(draft.baseText);
        state.baseSha = draft.baseSha;
        state.menu = draft.menu;
      } else {
        const response = await fetch(`${MENU_PATH}?t=${Date.now()}`, { cache: "no-store" });
        if (!response.ok) throw new Error("Не удалось загрузить меню сайта.");
        adopt(await response.text(), null);
      }
      renderAll();
      return;
    }

    const remote = await fetchRemoteMenu();
    if (!draft?.menu) {
      adopt(remote.text, remote.sha);
    } else if (draft.baseSha === remote.sha || draft.baseText === remote.text) {
      adopt(remote.text, remote.sha, draft.menu);
    } else {
      // Draft was based on another version: show it first, ask only if it holds work.
      const draftChanges = computeChanges(JSON.parse(draft.baseText), draft.menu);
      if (!draftChanges.length) {
        adopt(remote.text, remote.sha);
      } else {
        const keep = await ask({
          title: "Меню на GitHub обновилось",
          text: `У вас есть неопубликованный черновик (изменений: ${draftChanges.length}), но меню на GitHub с тех пор изменилось. Если продолжить черновик, при публикации нужно будет выбрать, какую версию оставить.`,
          buttons: [
            { label: "Удалить черновик", value: false, style: "btn-danger" },
            { label: "Продолжить черновик", value: true, style: "btn-primary" },
          ],
        });
        if (keep) {
          state.baseText = draft.baseText;
          state.baseMenu = JSON.parse(draft.baseText);
          state.baseSha = draft.baseSha;
          state.menu = draft.menu;
          persistNow();
        } else {
          adopt(remote.text, remote.sha);
          await clearImages();
          state.images.clear();
        }
      }
    }
    renderAll();
  }

  async function start() {
    wireEvents();
    $("loginForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      const token = $("loginToken").value.trim();
      const submit = $("loginSubmit");
      $("loginError").hidden = true;
      submit.disabled = true;
      submit.textContent = "Проверяю ключ...";
      try {
        const session = await verifyAndSession(token);
        saveSession(session, $("loginRemember").checked);
        state.session = session;
        await startApp();
      } catch (error) {
        showLogin(error.message);
      } finally {
        submit.disabled = false;
        submit.textContent = "Войти";
      }
    });
    $("loginDemo").addEventListener("click", async () => {
      state.session = { demo: true, repo: REPO, branch: "main" };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(state.session));
      try {
        await startApp();
      } catch (error) {
        showLogin(error.message);
      }
    });

    state.session = readSession();
    if (!state.session) return showLogin();
    try {
      await startApp();
    } catch (error) {
      if (error.status === 401) {
        sessionStorage.removeItem(SESSION_KEY);
        localStorage.removeItem(SESSION_KEY);
      }
      showLogin(error.message);
    }
    return undefined;
  }

  start();
})();

"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => McpVaultSearchBridgePlugin,
  isPathAllowed: () => isPathAllowed,
  normalizeFolderPath: () => normalizeFolderPath,
  parseAllowedFolders: () => parseAllowedFolders,
  searchDocs: () => searchDocs,
  validateAllowedFolders: () => validateAllowedFolders
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");

// src/core.ts
function normalizeFolderPath(p) {
  const raw = (p || "").replace(/\\/g, "/").trim();
  const stack = [];
  for (const seg of raw.split("/")) {
    if (!seg || seg === ".") continue;
    if (seg === "..") {
      if (stack.length > 0) stack.pop();
      else return "..";
      continue;
    }
    stack.push(seg);
  }
  return stack.join("/");
}
function parseAllowedFolders(raw) {
  if (typeof raw !== "string" || !raw.trim()) return [];
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const part of raw.split(/[,\n]+/)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const normalized = normalizeFolderPath(trimmed);
    if (!normalized || normalized === ".." || seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
  }
  return result;
}
function validateAllowedFolders(raw) {
  if (typeof raw !== "string" || !raw.trim()) return { valid: [], rejected: [] };
  const valid = [];
  const rejected = [];
  const seen = /* @__PURE__ */ new Set();
  for (const part of raw.split(/[,\n]+/)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const normalized = normalizeFolderPath(trimmed);
    if (normalized === "..") {
      rejected.push(trimmed);
      continue;
    }
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    valid.push(normalized);
  }
  return { valid, rejected };
}
function isPathAllowed(docPath, allowFolders) {
  if (typeof docPath !== "string" || !docPath.trim()) return false;
  const normDoc = normalizeFolderPath(docPath);
  if (normDoc === "..") return false;
  if (!Array.isArray(allowFolders) || allowFolders.length === 0) return true;
  return allowFolders.some((f) => {
    if (typeof f !== "string") return false;
    const nf = normalizeFolderPath(f);
    if (nf === "..") return false;
    return nf === "" || normDoc === nf || normDoc.startsWith(`${nf}/`);
  });
}
function parseQueryTokens(query) {
  const phrases = [];
  const tagFilters = [];
  const terms = [];
  const stripped = query.replace(/"([^"]+)"/g, (_m, phrase) => {
    const clean = phrase.trim().toLowerCase();
    if (clean) phrases.push(clean);
    return " ";
  });
  for (const raw of stripped.split(/\s+/).filter(Boolean)) {
    if (raw.startsWith("#") && raw.length > 1) {
      tagFilters.push(raw.slice(1).toLowerCase());
    } else {
      terms.push(raw.toLowerCase());
    }
  }
  return { phrases, tagFilters, terms };
}
function stringifyFrontmatter(frontmatter) {
  if (!frontmatter || typeof frontmatter !== "object") return "";
  const parts = [];
  for (const [k, v] of Object.entries(frontmatter)) {
    if (v === null || v === void 0) continue;
    const text = Array.isArray(v) ? v.map((item) => String(item ?? "")).join(" ") : String(v);
    parts.push(`${k} ${text}`);
  }
  return parts.join(" ").toLowerCase();
}
function searchDocs(docs, query, allowFolders = [], limit = 20) {
  const q = (query || "").replace(/^\ufeff/, "").trim();
  if (!q || !Array.isArray(docs)) return [];
  const { phrases, tagFilters, terms } = parseQueryTokens(q);
  if (phrases.length === 0 && tagFilters.length === 0 && terms.length === 0) return [];
  const hits = [];
  for (const doc of docs) {
    if (!doc || typeof doc !== "object" || typeof doc.path !== "string") continue;
    if (!isPathAllowed(doc.path, allowFolders)) continue;
    const hayTitle = typeof doc.title === "string" ? doc.title.toLowerCase() : "";
    const bodyText = typeof doc.body === "string" ? doc.body : "";
    const hayBody = bodyText.toLowerCase();
    const normTags = Array.isArray(doc.tags) ? doc.tags.filter((t) => t !== null && t !== void 0).map((t) => String(t).replace(/^#/, "").toLowerCase()) : [];
    const hayTags = normTags.join(" ");
    const hayFm = stringifyFrontmatter(doc.frontmatter);
    if (tagFilters.length > 0 && !tagFilters.every((tf) => normTags.some((nt) => nt === tf || nt.startsWith(`${tf}/`)))) {
      continue;
    }
    let score = tagFilters.length * 4;
    for (const p of phrases) {
      if (hayTitle.includes(p)) score += 8;
      if (hayBody.includes(p)) score += 4;
      if (hayFm.includes(p)) score += 3;
    }
    for (const t of terms) {
      if (hayTitle.includes(t)) score += 5;
      if (hayTags.includes(t)) score += 3;
      if (hayFm.includes(t)) score += 2;
      if (hayBody.includes(t)) score += 1;
    }
    if (score > 0) {
      const snippetNeedles = [...phrases, ...terms];
      let bestIdx = -1;
      for (const needle of snippetNeedles) {
        const found = hayBody.indexOf(needle);
        if (found !== -1 && (bestIdx === -1 || found < bestIdx)) {
          bestIdx = found;
        }
      }
      const start = bestIdx === -1 ? 0 : Math.max(0, bestIdx - 30);
      const snippet = bodyText.slice(start, start + 140).replace(/\s+/g, " ").trim();
      hits.push({ path: doc.path, title: typeof doc.title === "string" && doc.title ? doc.title : doc.path, score, snippet });
    }
  }
  hits.sort((a, b) => b.score - a.score || a.path.localeCompare(b.path));
  return hits.slice(0, Math.max(1, Math.min(Number(limit) || 20, 100)));
}

// src/license/pro-value-card.ts
var TIER2_CUTOFF_MS = Date.parse("2026-12-04T00:00:00Z");
var PRO_VALUE_HEADLINE = "One $29 payment unlocks lifetime Pro across 278+ NoteMods plugins";
var PRO_VALUE_CTA_TEXT = "Unlock lifetime Pro ($29 once)";
var PRO_MONTHLY_CTA_TEXT = "Monthly Pro ($9/mo, cancel anytime)";
var PRO_VALUE_PRICE_LOCK = "Current price is $29 once (next tier $49, final $79) or $9/mo (cancel anytime).";
var PRO_SPONSOR_CHECKOUT_URL = "https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690565&frequency=one-time";
var PRO_MONTHLY_CHECKOUT_URL = "https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690564&frequency=recurring";
var PRO_BRAT_CTA_TEXT = "Install 123+ Bases and MCP plugins via BRAT";
var PRO_BRAT_INSTALL_URL = "https://notemods.com/install-now/";
var PRO_TOOLS_URL = "https://notemods.com/tools/";
var PRO_STARTER_VAULT_URL = "https://notemods.com/starter-vault/";
var PRO_GO_BASE_URL = "https://notemods.com/pro/go";
function proValueCardUrl(pluginId, surface = "settings") {
  const p = pluginId.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 60) || "site";
  const s = surface.toLowerCase().replace(/[^a-z0-9_-]/g, "-").slice(0, 32) || "settings";
  return `${PRO_GO_BASE_URL}?p=${p}&s=${s}`;
}
function renderProValueCard(containerEl, options) {
  const card = containerEl.createDiv({
    cls: "pf-pro-value-card",
    attr: { role: "region", "aria-label": "NoteMods Pro upgrade options" }
  });
  card.createEl("p", { text: PRO_VALUE_HEADLINE, cls: "pf-pro-value-card-headline" });
  if (options.proFeatures && options.proFeatures.length > 0) {
    const ul = card.createEl("ul", { cls: "pf-pro-value-card-features" });
    for (const feat of options.proFeatures) {
      ul.createEl("li", { text: feat });
    }
  }
  card.createEl("p", { text: PRO_VALUE_PRICE_LOCK, cls: "pf-pro-value-card-price-lock" });
  const ctaRow = card.createDiv({ cls: "pf-pro-value-card-actions" });
  ctaRow.createEl("a", {
    text: PRO_VALUE_CTA_TEXT,
    cls: "pf-pro-value-card-cta-primary",
    href: PRO_SPONSOR_CHECKOUT_URL,
    attr: { target: "_blank", rel: "noopener noreferrer" }
  });
  ctaRow.createEl("a", {
    text: PRO_MONTHLY_CTA_TEXT,
    cls: "pf-pro-value-card-cta-secondary",
    href: PRO_MONTHLY_CHECKOUT_URL,
    attr: { target: "_blank", rel: "noopener noreferrer" }
  });
  ctaRow.createEl("a", {
    text: "Compare all 278+ Pro plugins",
    cls: "pf-pro-value-card-cta",
    href: proValueCardUrl(options.pluginId, options.surface ?? "settings"),
    attr: { target: "_blank", rel: "noopener noreferrer" }
  });
  card.createEl("p", {
    text: "Activate instantly with GitHub sign-in below after sponsoring. No license keys to copy.",
    cls: "pf-pro-value-card-activate"
  });
  card.createEl("a", {
    text: PRO_BRAT_CTA_TEXT,
    cls: "pf-pro-value-card-brat",
    href: PRO_BRAT_INSTALL_URL,
    attr: { target: "_blank", rel: "noopener noreferrer" }
  });
  return card;
}

// src/main.ts
var DEFAULT_SETTINGS = { enabled: true, allowedFolders: "" };
function extractFileTags(app, file) {
  const cache = app.metadataCache?.getFileCache(file);
  const tags = [];
  if (cache?.tags && Array.isArray(cache.tags)) {
    for (const t of cache.tags) {
      if (t && typeof t.tag === "string") {
        tags.push(t.tag);
      }
    }
  }
  const fmTags = cache?.frontmatter?.tags;
  if (typeof fmTags === "string") {
    for (const part of fmTags.split(/[,\s]+/)) {
      if (part.trim()) tags.push(part.trim());
    }
  } else if (Array.isArray(fmTags)) {
    for (const item of fmTags) {
      if (typeof item === "string" && item.trim()) {
        tags.push(item.trim());
      }
    }
  }
  return tags;
}
var VaultSearchModal = class extends import_obsidian.Modal {
  constructor(app, plugin, onDispose) {
    super(app);
    this.queryInputEl = null;
    this.statusEl = null;
    this.resultsEl = null;
    this.currentHits = [];
    this.selectedIndex = -1;
    this.searchGeneration = 0;
    this.plugin = plugin;
    this.onDispose = onDispose;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("mcp-vsb-modal");
    contentEl.createEl("h2", { text: "MCP Vault Search Bridge" });
    const form = contentEl.createEl("form", {
      cls: "mcp-vsb-search-form",
      attr: { role: "search", "aria-label": "Search vault notes" }
    });
    this.queryInputEl = form.createEl("input", {
      type: "search",
      cls: "mcp-vsb-search-input",
      attr: {
        placeholder: 'Search text, "exact phrase", #tag, or frontmatter...',
        "aria-label": "Search query for vault notes",
        autocomplete: "off"
      }
    });
    const submitBtn = form.createEl("button", {
      type: "submit",
      text: "Search",
      cls: "mod-cta mcp-vsb-search-btn",
      attr: { "aria-label": "Run vault search" }
    });
    submitBtn.disabled = false;
    this.statusEl = contentEl.createDiv({
      cls: "mcp-vsb-status",
      attr: { role: "status", "aria-live": "polite" }
    });
    const allowFolders = parseAllowedFolders(this.plugin.settings.allowedFolders);
    const scopeText = allowFolders.length > 0 ? `Scoped to ${allowFolders.length} allowed folder${allowFolders.length === 1 ? "" : "s"}.` : "Searching all vault folders.";
    this.statusEl.setText(`${scopeText} Press Enter to search.`);
    this.resultsEl = contentEl.createDiv({
      cls: "mcp-vsb-results",
      attr: { role: "listbox", "aria-label": "Matching vault notes" }
    });
    form.addEventListener("submit", (evt) => {
      evt.preventDefault();
      void this.runSearch();
    });
    this.queryInputEl.addEventListener("keydown", (evt) => {
      if (evt.key === "ArrowDown" && this.currentHits.length > 0) {
        evt.preventDefault();
        this.moveSelection(1);
      } else if (evt.key === "ArrowUp" && this.currentHits.length > 0) {
        evt.preventDefault();
        this.moveSelection(-1);
      } else if (evt.key === "Enter" && this.selectedIndex >= 0 && this.currentHits[this.selectedIndex]) {
        evt.preventDefault();
        void this.openHit(this.currentHits[this.selectedIndex]);
      }
    });
    this.queryInputEl.focus();
  }
  moveSelection(delta) {
    if (this.currentHits.length === 0) return;
    const next = this.selectedIndex < 0 ? delta > 0 ? 0 : this.currentHits.length - 1 : (this.selectedIndex + delta + this.currentHits.length) % this.currentHits.length;
    this.selectedIndex = next;
    this.updateSelectionHighlight();
  }
  updateSelectionHighlight() {
    if (!this.resultsEl) return;
    const items = Array.from(this.resultsEl.querySelectorAll('[role="option"]'));
    items.forEach((el, idx) => {
      const isSelected = idx === this.selectedIndex;
      el.toggleClass("is-selected", isSelected);
      el.setAttr("aria-selected", isSelected ? "true" : "false");
      if (isSelected) {
        el.scrollIntoView({ block: "nearest" });
      }
    });
  }
  async runSearch() {
    const query = (this.queryInputEl?.value ?? "").trim();
    const gen = ++this.searchGeneration;
    this.currentHits = [];
    this.selectedIndex = -1;
    this.resultsEl?.empty();
    if (!query) {
      this.statusEl?.setText("Enter a search term, quoted phrase, or #tag.");
      return;
    }
    this.statusEl?.setText("Searching vault notes...");
    const allowFolders = parseAllowedFolders(this.plugin.settings.allowedFolders);
    const files = this.app.vault?.getMarkdownFiles?.() ?? [];
    const docs = [];
    let skippedCount = 0;
    for (const file of files) {
      if (!file || typeof file.path !== "string") continue;
      try {
        const body = await this.app.vault.cachedRead(file);
        const cache = this.app.metadataCache?.getFileCache(file);
        const frontmatter = cache?.frontmatter && typeof cache.frontmatter === "object" ? cache.frontmatter : void 0;
        docs.push({
          path: file.path,
          title: file.basename || file.path,
          tags: extractFileTags(this.app, file),
          body: typeof body === "string" ? body : "",
          frontmatter
        });
      } catch {
        skippedCount += 1;
      }
    }
    if (gen !== this.searchGeneration || !this.resultsEl || !this.statusEl) {
      return;
    }
    const hits = searchDocs(docs, query, allowFolders, 25);
    this.currentHits = hits;
    const skippedSuffix = skippedCount > 0 ? ` (${skippedCount} unreadable file${skippedCount === 1 ? "" : "s"} skipped)` : "";
    if (hits.length === 0) {
      this.statusEl.setText(`No matching notes found for "${query}"${skippedSuffix}.`);
      return;
    }
    this.statusEl.setText(
      `Found ${hits.length} matching note${hits.length === 1 ? "" : "s"}${skippedSuffix}. Use Arrow keys and Enter to open.`
    );
    hits.forEach((hit, idx) => {
      const row = this.resultsEl.createEl("button", {
        type: "button",
        cls: "mcp-vsb-result-item",
        attr: {
          role: "option",
          "aria-selected": "false",
          "aria-label": `Open ${hit.title} (${hit.path})`
        }
      });
      const header = row.createDiv({ cls: "mcp-vsb-result-header" });
      header.createSpan({ text: hit.title, cls: "mcp-vsb-result-title" });
      header.createSpan({ text: `Score ${hit.score}`, cls: "mcp-vsb-result-score" });
      row.createDiv({ text: hit.path, cls: "mcp-vsb-result-path" });
      if (hit.snippet) {
        row.createDiv({ text: hit.snippet, cls: "mcp-vsb-result-snippet" });
      }
      row.addEventListener("click", () => {
        void this.openHit(hit);
      });
      row.addEventListener("focus", () => {
        this.selectedIndex = idx;
        this.updateSelectionHighlight();
      });
    });
  }
  async openHit(hit) {
    try {
      await this.app.workspace.openLinkText(hit.path, "", false);
      this.close();
    } catch {
      new import_obsidian.Notice(`Could not open ${hit.path}.`);
    }
  }
  onClose() {
    this.searchGeneration += 1;
    this.currentHits = [];
    this.selectedIndex = -1;
    this.queryInputEl = null;
    this.statusEl = null;
    this.resultsEl = null;
    this.contentEl.empty();
    this.onDispose();
  }
};
var McpVaultSearchBridgePlugin = class extends import_obsidian.Plugin {
  constructor() {
    super(...arguments);
    this.settings = { ...DEFAULT_SETTINGS };
    this.activeModal = null;
  }
  async onload() {
    const loaded = await this.loadData();
    this.settings = Object.assign({}, DEFAULT_SETTINGS, loaded && typeof loaded === "object" ? loaded : {});
    this.addCommand({
      id: "run-mcp-vault-search-bridge",
      name: "Open MCP Vault Search Bridge",
      callback: () => {
        this.openSearchModal();
      }
    });
    this.addSettingTab(new SettingsTab(this.app, this));
  }
  openSearchModal() {
    if (this.activeModal) {
      this.activeModal.close();
    }
    this.activeModal = new VaultSearchModal(this.app, this, () => {
      this.activeModal = null;
    });
    this.activeModal.open();
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
  onunload() {
    if (this.activeModal) {
      this.activeModal.close();
      this.activeModal = null;
    }
    this.settings = { ...DEFAULT_SETTINGS };
  }
};
var SettingsTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "MCP Vault Search Bridge" });
    const folderStatusEl = containerEl.createDiv({
      cls: "mcp-vsb-settings-status",
      attr: { role: "status", "aria-live": "polite" }
    });
    const updateFolderStatus = (raw) => {
      const { valid, rejected } = validateAllowedFolders(raw);
      if (rejected.length > 0) {
        folderStatusEl.setText(
          `Ignored ${rejected.length} invalid traversal path${rejected.length === 1 ? "" : "s"} (${rejected.join(", ")}). Active allowlist folders: ${valid.length}.`
        );
      } else if (valid.length === 0) {
        folderStatusEl.setText("All vault folders are currently searchable.");
      } else {
        folderStatusEl.setText(
          `Allowlist active for ${valid.length} folder${valid.length === 1 ? "" : "s"}: ${valid.join(", ")}.`
        );
      }
    };
    new import_obsidian.Setting(containerEl).setName("Allowed folders").setDesc("Optional comma-separated folder allowlist for MCP search requests. Leave blank to allow all folders.").addText((text) => {
      text.inputEl.setAttr("aria-label", "Allowed folders for MCP vault search");
      return text.setPlaceholder("Projects, Notes/Public").setValue(this.plugin.settings.allowedFolders).onChange(async (value) => {
        this.plugin.settings.allowedFolders = value.trim();
        updateFolderStatus(this.plugin.settings.allowedFolders);
        await this.plugin.saveSettings();
      });
    });
    containerEl.appendChild(folderStatusEl);
    updateFolderStatus(this.plugin.settings.allowedFolders);
    renderProValueCard(containerEl, {
      pluginId: "mcp-vault-search-bridge",
      surface: "settings",
      proFeatures: [
        "Filter MCP search results by folder allowlists and tags",
        "Generate one-click Claude Desktop and Cursor MCP configs",
        "Audit every local MCP search request in a vault log"
      ]
    });
    const links = containerEl.createDiv({ cls: "pf-notemods-links" });
    links.createEl("a", {
      text: "Free Obsidian web tools",
      href: PRO_TOOLS_URL,
      attr: { target: "_blank", rel: "noopener noreferrer" }
    });
    links.createEl("span", { text: " | " });
    links.createEl("a", {
      text: "Starter vaults",
      href: PRO_STARTER_VAULT_URL,
      attr: { target: "_blank", rel: "noopener noreferrer" }
    });
    links.createEl("span", { text: " | " });
    links.createEl("a", {
      text: "Monthly option ($9/mo, cancel anytime)",
      href: PRO_MONTHLY_CHECKOUT_URL,
      attr: { target: "_blank", rel: "noopener noreferrer" }
    });
  }
};

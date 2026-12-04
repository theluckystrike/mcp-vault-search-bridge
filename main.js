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
  searchDocs: () => searchDocs
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");

// src/license/pro-value-card.ts
var TIER2_CUTOFF_MS = Date.parse("2026-12-04T00:00:00Z");
var PRO_VALUE_HEADLINE = "One $29 payment unlocks lifetime Pro across 260+ NoteMods plugins";
var PRO_VALUE_CTA_TEXT = "Unlock lifetime Pro ($29 once)";
var PRO_VALUE_PRICE_LOCK = "Current price is $29 once (next tier $49, final $79) or $9 a month.";
var PRO_SPONSOR_CHECKOUT_URL = "https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690565";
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
  const card = containerEl.createDiv({ cls: "pf-pro-value-card" });
  card.createEl("p", { text: PRO_VALUE_HEADLINE, cls: "pf-pro-value-card-headline" });
  if (options.proFeatures && options.proFeatures.length > 0) {
    const ul = card.createEl("ul", { cls: "pf-pro-value-card-features" });
    for (const feat of options.proFeatures) {
      ul.createEl("li", { text: feat });
    }
  }
  card.createEl("p", { text: PRO_VALUE_PRICE_LOCK, cls: "pf-pro-value-card-price-lock" });
  card.createEl("a", {
    text: PRO_VALUE_CTA_TEXT,
    cls: "pf-pro-value-card-cta-primary",
    href: PRO_SPONSOR_CHECKOUT_URL,
    attr: { target: "_blank", rel: "noopener noreferrer" }
  });
  card.createEl("a", {
    text: "Compare all 260+ Pro plugins",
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

// src/core.ts
function normalizeFolderPath(p) {
  return (p || "").replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
}
function isPathAllowed(docPath, allowFolders) {
  if (!Array.isArray(allowFolders) || allowFolders.length === 0) return true;
  const normDoc = normalizeFolderPath(docPath);
  return allowFolders.some((f) => {
    const nf = normalizeFolderPath(f);
    return nf === "" || normDoc === nf || normDoc.startsWith(`${nf}/`);
  });
}
function searchDocs(docs, query, allowFolders = [], limit = 20) {
  const q = (query || "").replace(/^\ufeff/, "").trim().toLowerCase();
  if (!q || !Array.isArray(docs)) return [];
  const terms = q.split(/\s+/).filter(Boolean);
  const hits = [];
  for (const doc of docs) {
    if (!isPathAllowed(doc.path, allowFolders)) continue;
    const hayTitle = (doc.title || "").toLowerCase();
    const hayBody = (doc.body || "").toLowerCase();
    const hayTags = (doc.tags || []).join(" ").toLowerCase();
    let score = 0;
    for (const t of terms) {
      if (hayTitle.includes(t)) score += 5;
      if (hayTags.includes(t)) score += 3;
      if (hayBody.includes(t)) score += 1;
    }
    if (score > 0) {
      const idx = hayBody.indexOf(terms[0]);
      const start = Math.max(0, idx - 30);
      const snippet = (doc.body || "").slice(start, start + 140).replace(/\s+/g, " ").trim();
      hits.push({ path: doc.path, title: doc.title, score, snippet });
    }
  }
  hits.sort((a, b) => b.score - a.score || a.path.localeCompare(b.path));
  return hits.slice(0, Math.max(1, Math.min(limit, 100)));
}

// src/main.ts
var DEFAULT_SETTINGS = { enabled: true };
var McpVaultSearchBridgePlugin = class extends import_obsidian.Plugin {
  constructor() {
    super(...arguments);
    this.settings = { ...DEFAULT_SETTINGS };
  }
  async onload() {
    const loaded = await this.loadData();
    this.settings = Object.assign({}, DEFAULT_SETTINGS, loaded && typeof loaded === "object" ? loaded : {});
    this.addCommand({
      id: "run-mcp-vault-search-bridge",
      name: "Open MCP Vault Search Bridge",
      callback: () => {
        new import_obsidian.Notice("MCP Vault Search Bridge is ready in your vault.");
      }
    });
    this.addSettingTab(new SettingsTab(this.app, this));
  }
  onunload() {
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
    renderProValueCard(containerEl, {
      pluginId: "mcp-vault-search-bridge",
      surface: "settings",
      proFeatures: ["Filter MCP search results by folder allowlists and tags", "Generate one-click Claude Desktop and Cursor MCP configs", "Audit every local MCP search request in a vault log"]
    });
    const links = containerEl.createDiv({ cls: "pf-notemods-links" });
    links.createEl("a", { text: "Free Obsidian web tools", href: PRO_TOOLS_URL });
    links.createEl("span", { text: " | " });
    links.createEl("a", { text: "Starter vaults", href: PRO_STARTER_VAULT_URL });
    links.createEl("span", { text: " | " });
    links.createEl("a", { text: "Monthly option ($9)", href: PRO_MONTHLY_CHECKOUT_URL });
  }
};

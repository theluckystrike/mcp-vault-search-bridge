import { App, Modal, Notice, Plugin, PluginSettingTab, Setting, TFile } from 'obsidian';
import {
	parseAllowedFolders,
	searchDocs,
	SearchDoc,
	SearchHit,
	validateAllowedFolders,
} from './core';
import {
	renderProValueCard,
	PRO_TOOLS_URL,
	PRO_STARTER_VAULT_URL,
	PRO_MONTHLY_CHECKOUT_URL,
} from './license/pro-value-card';
export * from './core';

interface PluginSettings {
	enabled: boolean;
	allowedFolders: string;
}

const DEFAULT_SETTINGS: PluginSettings = { enabled: true, allowedFolders: '' };

function extractFileTags(app: App, file: TFile): string[] {
	const cache = app.metadataCache?.getFileCache(file);
	const tags: string[] = [];
	if (cache?.tags && Array.isArray(cache.tags)) {
		for (const t of cache.tags) {
			if (t && typeof t.tag === 'string') {
				tags.push(t.tag);
			}
		}
	}
	const fmTags = cache?.frontmatter?.tags;
	if (typeof fmTags === 'string') {
		for (const part of fmTags.split(/[,\s]+/)) {
			if (part.trim()) tags.push(part.trim());
		}
	} else if (Array.isArray(fmTags)) {
		for (const item of fmTags) {
			if (typeof item === 'string' && item.trim()) {
				tags.push(item.trim());
			}
		}
	}
	return tags;
}

class VaultSearchModal extends Modal {
	private plugin: McpVaultSearchBridgePlugin;
	private onDispose: () => void;
	private queryInputEl: HTMLInputElement | null = null;
	private statusEl: HTMLElement | null = null;
	private resultsEl: HTMLElement | null = null;
	private currentHits: SearchHit[] = [];
	private selectedIndex = -1;
	private searchGeneration = 0;

	constructor(app: App, plugin: McpVaultSearchBridgePlugin, onDispose: () => void) {
		super(app);
		this.plugin = plugin;
		this.onDispose = onDispose;
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('mcp-vsb-modal');

		contentEl.createEl('h2', { text: 'MCP Vault Search Bridge' });

		const form = contentEl.createEl('form', {
			cls: 'mcp-vsb-search-form',
			attr: { role: 'search', 'aria-label': 'Search vault notes' },
		});

		this.queryInputEl = form.createEl('input', {
			type: 'search',
			cls: 'mcp-vsb-search-input',
			attr: {
				placeholder: 'Search text, "exact phrase", #tag, or frontmatter...',
				'aria-label': 'Search query for vault notes',
				autocomplete: 'off',
			},
		});

		const submitBtn = form.createEl('button', {
			type: 'submit',
			text: 'Search',
			cls: 'mod-cta mcp-vsb-search-btn',
			attr: { 'aria-label': 'Run vault search' },
		});
		submitBtn.disabled = false;

		this.statusEl = contentEl.createDiv({
			cls: 'mcp-vsb-status',
			attr: { role: 'status', 'aria-live': 'polite' },
		});

		const allowFolders = parseAllowedFolders(this.plugin.settings.allowedFolders);
		const scopeText =
			allowFolders.length > 0
				? `Scoped to ${allowFolders.length} allowed folder${allowFolders.length === 1 ? '' : 's'}.`
				: 'Searching all vault folders.';
		this.statusEl.setText(`${scopeText} Press Enter to search.`);

		this.resultsEl = contentEl.createDiv({
			cls: 'mcp-vsb-results',
			attr: { role: 'listbox', 'aria-label': 'Matching vault notes' },
		});

		form.addEventListener('submit', (evt) => {
			evt.preventDefault();
			void this.runSearch();
		});

		this.queryInputEl.addEventListener('keydown', (evt) => {
			if (evt.key === 'ArrowDown' && this.currentHits.length > 0) {
				evt.preventDefault();
				this.moveSelection(1);
			} else if (evt.key === 'ArrowUp' && this.currentHits.length > 0) {
				evt.preventDefault();
				this.moveSelection(-1);
			} else if (evt.key === 'Enter' && this.selectedIndex >= 0 && this.currentHits[this.selectedIndex]) {
				evt.preventDefault();
				void this.openHit(this.currentHits[this.selectedIndex]);
			}
		});

		this.queryInputEl.focus();
	}

	private moveSelection(delta: number): void {
		if (this.currentHits.length === 0) return;
		const next =
			this.selectedIndex < 0
				? delta > 0
					? 0
					: this.currentHits.length - 1
				: (this.selectedIndex + delta + this.currentHits.length) % this.currentHits.length;
		this.selectedIndex = next;
		this.updateSelectionHighlight();
	}

	private updateSelectionHighlight(): void {
		if (!this.resultsEl) return;
		const items = Array.from(this.resultsEl.querySelectorAll<HTMLElement>('[role="option"]'));
		items.forEach((el, idx) => {
			const isSelected = idx === this.selectedIndex;
			el.toggleClass('is-selected', isSelected);
			el.setAttr('aria-selected', isSelected ? 'true' : 'false');
			if (isSelected) {
				el.scrollIntoView({ block: 'nearest' });
			}
		});
	}

	private async runSearch(): Promise<void> {
		const query = (this.queryInputEl?.value ?? '').trim();
		const gen = ++this.searchGeneration;
		this.currentHits = [];
		this.selectedIndex = -1;
		this.resultsEl?.empty();

		if (!query) {
			this.statusEl?.setText('Enter a search term, quoted phrase, or #tag.');
			return;
		}

		this.statusEl?.setText('Searching vault notes...');

		const allowFolders = parseAllowedFolders(this.plugin.settings.allowedFolders);
		const files = this.app.vault?.getMarkdownFiles?.() ?? [];
		const docs: SearchDoc[] = [];
		let skippedCount = 0;

		for (const file of files) {
			if (!file || typeof file.path !== 'string') continue;
			try {
				const body = await this.app.vault.cachedRead(file);
				const cache = this.app.metadataCache?.getFileCache(file);
				const frontmatter =
					cache?.frontmatter && typeof cache.frontmatter === 'object'
						? (cache.frontmatter as Record<string, unknown>)
						: undefined;
				docs.push({
					path: file.path,
					title: file.basename || file.path,
					tags: extractFileTags(this.app, file),
					body: typeof body === 'string' ? body : '',
					frontmatter,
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

		const skippedSuffix = skippedCount > 0 ? ` (${skippedCount} unreadable file${skippedCount === 1 ? '' : 's'} skipped)` : '';
		if (hits.length === 0) {
			this.statusEl.setText(`No matching notes found for "${query}"${skippedSuffix}.`);
			return;
		}

		this.statusEl.setText(
			`Found ${hits.length} matching note${hits.length === 1 ? '' : 's'}${skippedSuffix}. Use Arrow keys and Enter to open.`
		);

		hits.forEach((hit, idx) => {
			const row = this.resultsEl!.createEl('button', {
				type: 'button',
				cls: 'mcp-vsb-result-item',
				attr: {
					role: 'option',
					'aria-selected': 'false',
					'aria-label': `Open ${hit.title} (${hit.path})`,
				},
			});
			const header = row.createDiv({ cls: 'mcp-vsb-result-header' });
			header.createSpan({ text: hit.title, cls: 'mcp-vsb-result-title' });
			header.createSpan({ text: `Score ${hit.score}`, cls: 'mcp-vsb-result-score' });
			row.createDiv({ text: hit.path, cls: 'mcp-vsb-result-path' });
			if (hit.snippet) {
				row.createDiv({ text: hit.snippet, cls: 'mcp-vsb-result-snippet' });
			}
			row.addEventListener('click', () => {
				void this.openHit(hit);
			});
			row.addEventListener('focus', () => {
				this.selectedIndex = idx;
				this.updateSelectionHighlight();
			});
		});
	}

	private async openHit(hit: SearchHit): Promise<void> {
		try {
			await this.app.workspace.openLinkText(hit.path, '', false);
			this.close();
		} catch {
			new Notice(`Could not open ${hit.path}.`);
		}
	}

	onClose(): void {
		this.searchGeneration += 1;
		this.currentHits = [];
		this.selectedIndex = -1;
		this.queryInputEl = null;
		this.statusEl = null;
		this.resultsEl = null;
		this.contentEl.empty();
		this.onDispose();
	}
}

export default class McpVaultSearchBridgePlugin extends Plugin {
	settings: PluginSettings = { ...DEFAULT_SETTINGS };
	private activeModal: VaultSearchModal | null = null;

	async onload(): Promise<void> {
		const loaded = await this.loadData();
		this.settings = Object.assign({}, DEFAULT_SETTINGS, loaded && typeof loaded === 'object' ? loaded : {});
		this.addCommand({
			id: 'run-mcp-vault-search-bridge',
			name: 'Open MCP Vault Search Bridge',
			callback: () => {
				this.openSearchModal();
			},
		});
		this.addSettingTab(new SettingsTab(this.app, this));
	}

	private openSearchModal(): void {
		if (this.activeModal) {
			this.activeModal.close();
		}
		this.activeModal = new VaultSearchModal(this.app, this, () => {
			this.activeModal = null;
		});
		this.activeModal.open();
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}

	onunload(): void {
		if (this.activeModal) {
			this.activeModal.close();
			this.activeModal = null;
		}
		this.settings = { ...DEFAULT_SETTINGS };
	}
}

class SettingsTab extends PluginSettingTab {
	plugin: McpVaultSearchBridgePlugin;

	constructor(app: App, plugin: McpVaultSearchBridgePlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();
		containerEl.createEl('h2', { text: 'MCP Vault Search Bridge' });

		const folderStatusEl = containerEl.createDiv({
			cls: 'mcp-vsb-settings-status',
			attr: { role: 'status', 'aria-live': 'polite' },
		});

		const updateFolderStatus = (raw: string): void => {
			const { valid, rejected } = validateAllowedFolders(raw);
			if (rejected.length > 0) {
				folderStatusEl.setText(
					`Ignored ${rejected.length} invalid traversal path${rejected.length === 1 ? '' : 's'} (${rejected.join(', ')}). Active allowlist folders: ${valid.length}.`
				);
			} else if (valid.length === 0) {
				folderStatusEl.setText('All vault folders are currently searchable.');
			} else {
				folderStatusEl.setText(
					`Allowlist active for ${valid.length} folder${valid.length === 1 ? '' : 's'}: ${valid.join(', ')}.`
				);
			}
		};

		new Setting(containerEl)
			.setName('Allowed folders')
			.setDesc('Optional comma-separated folder allowlist for MCP search requests. Leave blank to allow all folders.')
			.addText((text) => {
				text.inputEl.setAttr('aria-label', 'Allowed folders for MCP vault search');
				return text
					.setPlaceholder('Projects, Notes/Public')
					.setValue(this.plugin.settings.allowedFolders)
					.onChange(async (value) => {
						this.plugin.settings.allowedFolders = value.trim();
						updateFolderStatus(this.plugin.settings.allowedFolders);
						await this.plugin.saveSettings();
					});
			});

		containerEl.appendChild(folderStatusEl);
		updateFolderStatus(this.plugin.settings.allowedFolders);

		renderProValueCard(containerEl, {
			pluginId: 'mcp-vault-search-bridge',
			surface: 'settings',
			proFeatures: [
				'Filter MCP search results by folder allowlists and tags',
				'Generate one-click Claude Desktop and Cursor MCP configs',
				'Audit every local MCP search request in a vault log',
			],
		});
		const links = containerEl.createDiv({ cls: 'pf-notemods-links' });
		links.createEl('a', {
			text: 'Free Obsidian web tools',
			href: PRO_TOOLS_URL,
			attr: { target: '_blank', rel: 'noopener noreferrer' },
		});
		links.createEl('span', { text: ' | ' });
		links.createEl('a', {
			text: 'Starter vaults',
			href: PRO_STARTER_VAULT_URL,
			attr: { target: '_blank', rel: 'noopener noreferrer' },
		});
		links.createEl('span', { text: ' | ' });
		links.createEl('a', {
			text: 'Monthly option ($9/mo, cancel anytime)',
			href: PRO_MONTHLY_CHECKOUT_URL,
			attr: { target: '_blank', rel: 'noopener noreferrer' },
		});
	}
}

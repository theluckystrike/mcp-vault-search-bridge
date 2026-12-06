import { App, Notice, Plugin, PluginSettingTab, Setting } from 'obsidian';
import { renderProValueCard, PRO_TOOLS_URL, PRO_STARTER_VAULT_URL, PRO_MONTHLY_CHECKOUT_URL } from './license/pro-value-card';
export * from './core';

interface PluginSettings {
	enabled: boolean;
	allowedFolders: string;
}

const DEFAULT_SETTINGS: PluginSettings = { enabled: true, allowedFolders: '' };

export default class McpVaultSearchBridgePlugin extends Plugin {
	settings: PluginSettings = { ...DEFAULT_SETTINGS };

	async onload(): Promise<void> {
		const loaded = await this.loadData();
		this.settings = Object.assign({}, DEFAULT_SETTINGS, loaded && typeof loaded === 'object' ? loaded : {});
		this.addCommand({
			id: 'run-mcp-vault-search-bridge',
			name: 'Open MCP Vault Search Bridge',
			callback: () => {
				new Notice('MCP Vault Search Bridge is ready in your vault.');
			},
		});
		this.addSettingTab(new SettingsTab(this.app, this));
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}

	onunload(): void {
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
		new Setting(containerEl)
			.setName('Allowed folders')
			.setDesc('Optional comma-separated folder allowlist for MCP search requests. Leave blank to allow all folders.')
			.addText((text) =>
				text
					.setPlaceholder('Projects, Notes/Public')
					.setValue(this.plugin.settings.allowedFolders)
					.onChange(async (value) => {
						this.plugin.settings.allowedFolders = value.trim();
						await this.plugin.saveSettings();
					})
			);
		renderProValueCard(containerEl, {
			pluginId: 'mcp-vault-search-bridge',
			surface: 'settings',
			proFeatures: ['Filter MCP search results by folder allowlists and tags', 'Generate one-click Claude Desktop and Cursor MCP configs', 'Audit every local MCP search request in a vault log'],
		});
		const links = containerEl.createDiv({ cls: 'pf-notemods-links' });
		links.createEl('a', { text: 'Free Obsidian web tools', href: PRO_TOOLS_URL });
		links.createEl('span', { text: ' | ' });
		links.createEl('a', { text: 'Starter vaults', href: PRO_STARTER_VAULT_URL });
		links.createEl('span', { text: ' | ' });
		links.createEl('a', { text: 'Monthly option ($9)', href: PRO_MONTHLY_CHECKOUT_URL });
	}
}

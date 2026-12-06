export const TIER2_CUTOFF_MS = Date.parse('2026-12-04T00:00:00Z');
export const PRO_VALUE_HEADLINE = 'One $29 payment unlocks lifetime Pro across 278+ NoteMods plugins';
export const PRO_VALUE_CTA_TEXT = 'Unlock lifetime Pro ($29 once)';
export const PRO_MONTHLY_CTA_TEXT = 'Monthly Pro ($9/mo, cancel anytime)';
export const PRO_VALUE_PRICE_LOCK =
	'Current price is $29 once (next tier $49, final $79) or $9/mo (cancel anytime).';
export const PRO_SPONSOR_CHECKOUT_URL = 'https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690565&frequency=one-time';
export const PRO_MONTHLY_CHECKOUT_URL = 'https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690564&frequency=recurring';
export const PRO_BRAT_CTA_TEXT = 'Install 123+ Bases and MCP plugins via BRAT';
export const PRO_BRAT_INSTALL_URL = 'https://notemods.com/install-now/';
export const PRO_TOOLS_URL = 'https://notemods.com/tools/';
export const PRO_STARTER_VAULT_URL = 'https://notemods.com/starter-vault/';
export const PRO_GO_BASE_URL = 'https://notemods.com/pro/go';

export interface ProValueCardOptions {
	pluginId: string;
	surface?: string;
	proFeatures?: string[];
}

export function proValueCardUrl(pluginId: string, surface = 'settings'): string {
	const p = pluginId.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 60) || 'site';
	const s = surface.toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 32) || 'settings';
	return `${PRO_GO_BASE_URL}?p=${p}&s=${s}`;
}

export function isTier2ThresholdMet(amountUsd: number, isOneTime: boolean, createdAtMs: number): boolean {
	if (createdAtMs < TIER2_CUTOFF_MS) {
		return isOneTime ? amountUsd >= 15 : amountUsd >= 5;
	}
	return isOneTime ? amountUsd >= 29 : amountUsd >= 9;
}

export function renderProValueCard(containerEl: HTMLElement, options: ProValueCardOptions): HTMLElement {
	const card = containerEl.createDiv({
		cls: 'pf-pro-value-card',
		attr: { role: 'region', 'aria-label': 'NoteMods Pro upgrade options' },
	});
	card.createEl('p', { text: PRO_VALUE_HEADLINE, cls: 'pf-pro-value-card-headline' });
	if (options.proFeatures && options.proFeatures.length > 0) {
		const ul = card.createEl('ul', { cls: 'pf-pro-value-card-features' });
		for (const feat of options.proFeatures) {
			ul.createEl('li', { text: feat });
		}
	}
	card.createEl('p', { text: PRO_VALUE_PRICE_LOCK, cls: 'pf-pro-value-card-price-lock' });
	const ctaRow = card.createDiv({ cls: 'pf-pro-value-card-actions' });
	ctaRow.createEl('a', {
		text: PRO_VALUE_CTA_TEXT,
		cls: 'pf-pro-value-card-cta-primary',
		href: PRO_SPONSOR_CHECKOUT_URL,
		attr: { target: '_blank', rel: 'noopener noreferrer' },
	});
	ctaRow.createEl('a', {
		text: PRO_MONTHLY_CTA_TEXT,
		cls: 'pf-pro-value-card-cta-secondary',
		href: PRO_MONTHLY_CHECKOUT_URL,
		attr: { target: '_blank', rel: 'noopener noreferrer' },
	});
	ctaRow.createEl('a', {
		text: 'Compare all 278+ Pro plugins',
		cls: 'pf-pro-value-card-cta',
		href: proValueCardUrl(options.pluginId, options.surface ?? 'settings'),
		attr: { target: '_blank', rel: 'noopener noreferrer' },
	});
	card.createEl('p', {
		text: 'Activate instantly with GitHub sign-in below after sponsoring. No license keys to copy.',
		cls: 'pf-pro-value-card-activate',
	});
	card.createEl('a', {
		text: PRO_BRAT_CTA_TEXT,
		cls: 'pf-pro-value-card-brat',
		href: PRO_BRAT_INSTALL_URL,
		attr: { target: '_blank', rel: 'noopener noreferrer' },
	});
	return card;
}

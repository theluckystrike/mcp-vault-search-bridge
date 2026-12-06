import { describe, it, expect } from 'vitest';
import {
	isPathAllowed,
	parseAllowedFolders,
	searchDocs,
	validateAllowedFolders,
} from '../src/core';
import {
	isTier2ThresholdMet,
	PRO_MONTHLY_CHECKOUT_URL,
	PRO_SPONSOR_CHECKOUT_URL,
	PRO_VALUE_HEADLINE,
	TIER2_CUTOFF_MS,
} from '../src/license/pro-value-card';

describe('mcp-vault-search-bridge core', () => {
	it('enforces folder allowlists with Windows path normalization and blocks traversal', () => {
		expect(isPathAllowed('Projects\\Alpha.md', ['Projects'])).toBe(true);
		expect(isPathAllowed('Private/Secret.md', ['Projects'])).toBe(false);
		expect(isPathAllowed('Projects/../Private/Secret.md', ['Projects'])).toBe(false);
		expect(isPathAllowed('../../etc/passwd', [])).toBe(false);
	});

	it('ranks title matches above body matches', () => {
		const docs = [
			{ path: 'a.md', title: 'Random Note', tags: [], body: 'Mentioning obsidian bases here.' },
			{ path: 'b.md', title: 'Obsidian Bases Guide', tags: ['bases'], body: 'Reference doc.' },
		];
		const hits = searchDocs(docs, 'obsidian bases');
		expect(hits[0].path).toBe('b.md');
		expect(hits.length).toBe(2);
	});

	it('supports quoted phrase queries, tag filters, frontmatter search, and accurate snippet anchoring', () => {
		const docs = [
			{
				path: 'Projects/Arch.md',
				title: 'Architecture Notes',
				tags: ['mcp', 'engineering/backend'],
				body: `${'Intro filler text. '.repeat(12)}Exact match for token budget here.`,
				frontmatter: { owner: 'Alice', status: 'active' },
			},
			{
				path: 'Projects/Other.md',
				title: 'Other Notes',
				tags: ['personal'],
				body: 'Exact match for token budget here.',
			},
		];
		const hits = searchDocs(docs, '#engineering "token budget" alice', ['Projects']);
		expect(hits).toHaveLength(1);
		expect(hits[0].path).toBe('Projects/Arch.md');
		expect(hits[0].snippet).toContain('token budget');
	});

	it('parses and validates allowed folders while rejecting traversal paths', () => {
		expect(parseAllowedFolders('Projects, Notes\\Public, ../Secret, Projects')).toEqual([
			'Projects',
			'Notes/Public',
		]);
		const validated = validateAllowedFolders('Projects, ../Escape, Notes/Public');
		expect(validated.valid).toEqual(['Projects', 'Notes/Public']);
		expect(validated.rejected).toEqual(['../Escape']);
	});

	it('safely ignores malformed or null documents during search', () => {
		const dirtyDocs = [
			null,
			undefined,
			{ path: 'Valid.md', title: '', tags: null, body: 'Safe fallback search term' },
		] as unknown as Parameters<typeof searchDocs>[0];
		const hits = searchDocs(dirtyDocs, 'fallback');
		expect(hits).toHaveLength(1);
		expect(hits[0].path).toBe('Valid.md');
		expect(hits[0].title).toBe('Valid.md');
	});

	it('exposes both lifetime and monthly Pro checkout URLs with TIER2_CUTOFF_MS intact', () => {
		expect(PRO_SPONSOR_CHECKOUT_URL).toContain('tier_id=690565&frequency=one-time');
		expect(PRO_MONTHLY_CHECKOUT_URL).toContain('tier_id=690564&frequency=recurring');
		expect(PRO_VALUE_HEADLINE).toContain('278+');
		expect(TIER2_CUTOFF_MS).toBe(Date.parse('2026-12-04T00:00:00Z'));
		expect(isTier2ThresholdMet(29, true, TIER2_CUTOFF_MS)).toBe(true);
		expect(isTier2ThresholdMet(9, false, TIER2_CUTOFF_MS)).toBe(true);
		expect(isTier2ThresholdMet(15, true, TIER2_CUTOFF_MS - 1)).toBe(true);
	});
});

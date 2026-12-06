import { describe, it, expect } from 'vitest';
import { isPathAllowed, searchDocs } from '../src/core';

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
});

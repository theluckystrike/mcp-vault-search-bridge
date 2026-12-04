import { describe, it, expect } from 'vitest';
import { isPathAllowed, searchDocs } from '../src/core';

describe('mcp-vault-search-bridge core', () => {
	it('enforces folder allowlists with Windows path normalization', () => {
		expect(isPathAllowed('Projects\\Alpha.md', ['Projects'])).toBe(true);
		expect(isPathAllowed('Private/Secret.md', ['Projects'])).toBe(false);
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
});

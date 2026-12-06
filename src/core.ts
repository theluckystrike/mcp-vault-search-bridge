export interface SearchDoc {
	path: string;
	title: string;
	tags: string[];
	body: string;
	frontmatter?: Record<string, unknown>;
}

export interface SearchHit {
	path: string;
	title: string;
	score: number;
	snippet: string;
}

export function normalizeFolderPath(p: string): string {
	const raw = (p || '').replace(/\\/g, '/').trim();
	const stack: string[] = [];
	for (const seg of raw.split('/')) {
		if (!seg || seg === '.') continue;
		if (seg === '..') {
			if (stack.length > 0) stack.pop();
			else return '..';
			continue;
		}
		stack.push(seg);
	}
	return stack.join('/');
}

export function isPathAllowed(docPath: string, allowFolders: string[]): boolean {
	const normDoc = normalizeFolderPath(docPath);
	if (normDoc === '..') return false;
	if (!Array.isArray(allowFolders) || allowFolders.length === 0) return true;
	return allowFolders.some((f) => {
		const nf = normalizeFolderPath(f);
		if (nf === '..') return false;
		return nf === '' || normDoc === nf || normDoc.startsWith(`${nf}/`);
	});
}

function parseQueryTokens(query: string): { phrases: string[]; tagFilters: string[]; terms: string[] } {
	const phrases: string[] = [];
	const tagFilters: string[] = [];
	const terms: string[] = [];
	const stripped = query.replace(/"([^"]+)"/g, (_m, phrase: string) => {
		const clean = phrase.trim().toLowerCase();
		if (clean) phrases.push(clean);
		return ' ';
	});
	for (const raw of stripped.split(/\s+/).filter(Boolean)) {
		if (raw.startsWith('#') && raw.length > 1) {
			tagFilters.push(raw.slice(1).toLowerCase());
		} else {
			terms.push(raw.toLowerCase());
		}
	}
	return { phrases, tagFilters, terms };
}

function stringifyFrontmatter(frontmatter?: Record<string, unknown>): string {
	if (!frontmatter || typeof frontmatter !== 'object') return '';
	const parts: string[] = [];
	for (const [k, v] of Object.entries(frontmatter)) {
		if (v === null || v === undefined) continue;
		const text = Array.isArray(v) ? v.map((item) => String(item ?? '')).join(' ') : String(v);
		parts.push(`${k} ${text}`);
	}
	return parts.join(' ').toLowerCase();
}

export function searchDocs(docs: SearchDoc[], query: string, allowFolders: string[] = [], limit = 20): SearchHit[] {
	const q = (query || '').replace(/^\ufeff/, '').trim();
	if (!q || !Array.isArray(docs)) return [];
	const { phrases, tagFilters, terms } = parseQueryTokens(q);
	if (phrases.length === 0 && tagFilters.length === 0 && terms.length === 0) return [];

	const hits: SearchHit[] = [];
	for (const doc of docs) {
		if (!isPathAllowed(doc.path, allowFolders)) continue;
		const hayTitle = (doc.title || '').toLowerCase();
		const hayBody = (doc.body || '').toLowerCase();
		const normTags = (doc.tags || []).map((t) => String(t).replace(/^#/, '').toLowerCase());
		const hayTags = normTags.join(' ');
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
			const snippet = (doc.body || '').slice(start, start + 140).replace(/\s+/g, ' ').trim();
			hits.push({ path: doc.path, title: doc.title, score, snippet });
		}
	}
	hits.sort((a, b) => b.score - a.score || a.path.localeCompare(b.path));
	return hits.slice(0, Math.max(1, Math.min(Number(limit) || 20, 100)));
}

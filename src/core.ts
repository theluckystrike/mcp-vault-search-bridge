export interface SearchDoc {
	path: string;
	title: string;
	tags: string[];
	body: string;
}

export interface SearchHit {
	path: string;
	title: string;
	score: number;
	snippet: string;
}

export function normalizeFolderPath(p: string): string {
	return (p || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
}

export function isPathAllowed(docPath: string, allowFolders: string[]): boolean {
	if (!Array.isArray(allowFolders) || allowFolders.length === 0) return true;
	const normDoc = normalizeFolderPath(docPath);
	return allowFolders.some((f) => {
		const nf = normalizeFolderPath(f);
		return nf === '' || normDoc === nf || normDoc.startsWith(`${nf}/`);
	});
}

export function searchDocs(docs: SearchDoc[], query: string, allowFolders: string[] = [], limit = 20): SearchHit[] {
	const q = (query || '').replace(/^\ufeff/, '').trim().toLowerCase();
	if (!q || !Array.isArray(docs)) return [];
	const terms = q.split(/\s+/).filter(Boolean);
	const hits: SearchHit[] = [];
	for (const doc of docs) {
		if (!isPathAllowed(doc.path, allowFolders)) continue;
		const hayTitle = (doc.title || '').toLowerCase();
		const hayBody = (doc.body || '').toLowerCase();
		const hayTags = (doc.tags || []).join(' ').toLowerCase();
		let score = 0;
		for (const t of terms) {
			if (hayTitle.includes(t)) score += 5;
			if (hayTags.includes(t)) score += 3;
			if (hayBody.includes(t)) score += 1;
		}
		if (score > 0) {
			const idx = hayBody.indexOf(terms[0]);
			const start = Math.max(0, idx - 30);
			const snippet = (doc.body || '').slice(start, start + 140).replace(/\s+/g, ' ').trim();
			hits.push({ path: doc.path, title: doc.title, score, snippet });
		}
	}
	hits.sort((a, b) => b.score - a.score || a.path.localeCompare(b.path));
	return hits.slice(0, Math.max(1, Math.min(limit, 100)));
}

export type Release = { version: string; date?: string; groups: { kind?: string; items: string[] }[] };

export function parseChangelog(md: string): Release[] {
    const releases: Release[] = [];
    for (const line of md.split("\n")) {
        const head = line.match(/^## \[([^\]]+)\](?: - (\S+))?/);
        if (head) {
            releases.push({ version: head[1], date: head[2], groups: [] });
            continue;
        }
        const release = releases.at(-1);
        if (!release) continue;
        const kind = line.match(/^### (.+)/);
        if (kind) release.groups.push({ kind: kind[1].trim(), items: [] });
        const item = line.match(/^- (.+)/);
        if (!item) continue;
        if (!release.groups.length) release.groups.push({ items: [] });
        release.groups.at(-1)!.items.push(item[1].trim());
    }
    return releases.filter((r) => r.groups.length);
}

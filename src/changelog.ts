export type Release = { version: string; date?: string; groups: { kind?: string; items: string[] }[] };

function parseReleaseHeader(line: string): { version: string; date?: string } | undefined {
    if (!line.startsWith("## [")) return undefined;
    const close = line.indexOf("]", 4);
    if (close <= 4) return undefined;
    const version = line.slice(4, close);
    const rest = line.slice(close + 1);
    if (!rest.startsWith(" - ")) return { version };
    const datePart = rest.slice(3).trimStart();
    const date = datePart.split(/\s/, 1)[0] || undefined;
    return { version, date };
}

export function parseChangelog(md: string): Release[] {
    const releases: Release[] = [];
    for (const line of md.split("\n")) {
        const head = parseReleaseHeader(line);
        if (head) {
            releases.push({ version: head.version, date: head.date, groups: [] });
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

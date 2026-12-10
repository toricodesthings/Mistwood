import { Icon } from "./Icon";

export function Notice({ id, vt, children }: { id?: string; vt?: string; children: string }) {
    return (
        <div id={id} class="notice" role="alert" style={vt ? ({ "--vt": vt } as Record<string, string>) : undefined}>
            <Icon name="alert" />
            <span>{children}</span>
        </div>
    );
}

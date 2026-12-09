import { Icon } from "./Icon";

export function Notice({ id, children }: { id?: string; children: string }) {
    return (
        <div id={id} class="notice" role="alert">
            <Icon name="alert" />
            <span>{children}</span>
        </div>
    );
}

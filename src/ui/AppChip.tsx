export function appColor(color: [night: string, dawn: string]): string {
    if (typeof CSS !== "undefined" && CSS.supports?.("color", "light-dark(white,black)")) {
        return `light-dark(${color[1]}, ${color[0]})`;
    }
    if (typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: light)").matches) {
        return color[1];
    }
    return color[0];
}

interface Props {
    app: { name: string; color: [night: string, dawn: string]; logo?: string };
    size?: "sm" | "lg";
}

export function AppChip({ app, size = "sm" }: Props) {
    if (app.logo) {
        return <img class={size === "lg" ? "app-logo lg" : "app-logo"} src={app.logo} alt="" width="52" height="52" />;
    }
    const initial = app.name.slice(0, 1).toUpperCase();
    return (
        <span
            class={size === "lg" ? "app-dot lg" : "app-dot"}
            style={{ "--app": appColor(app.color) }}
            aria-hidden="true"
        >
            {initial}
        </span>
    );
}

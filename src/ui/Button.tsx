import type { ComponentChildren } from "preact";

interface Props {
    variant?: "lit" | "quiet" | "danger";
    small?: boolean;
    wide?: boolean;
    type?: "button" | "submit";
    disabled?: boolean;
    onClick?: () => void;
    children: ComponentChildren;
}

export function Button({ variant, small, wide, type = "button", ...rest }: Props) {
    const className = ["btn", variant, small && "sm", wide && "wide"].filter(Boolean).join(" ");
    return <button type={type} class={className} {...rest} />;
}

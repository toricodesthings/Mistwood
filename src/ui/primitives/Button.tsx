import type { ComponentChildren } from "preact";
import { Icon, type IconName } from "../Icon";

interface Props {
    variant?: "lit" | "quiet" | "danger" | "lit danger" | "provider";
    icon?: IconName;
    small?: boolean;
    wide?: boolean;
    type?: "button" | "submit";
    disabled?: boolean;
    onClick?: () => void;
    children: ComponentChildren;
}

export function Button({ variant, icon, small, wide, type = "button", children, ...rest }: Props) {
    const className = ["btn", variant, small && "small", wide && "wide"].filter(Boolean).join(" ");
    return (
        <button type={type} class={className} {...rest}>
            {icon && <Icon name={icon} />}
            {children}
        </button>
    );
}

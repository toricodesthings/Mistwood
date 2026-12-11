import type { ComponentChildren, ComponentProps } from "preact";
import { Icon, type IconName } from "../Icon";
import { cx } from "./cx";

type Props = Omit<ComponentProps<"button">, "class" | "className" | "icon"> & {
    variant?: "lit" | "quiet" | "danger" | "lit danger" | "provider";
    icon?: IconName;
    wide?: boolean;
    unstyled?: boolean;
    class?: string;
    children: ComponentChildren;
};

export function Button({ variant, icon, wide, unstyled, class: extra, type = "button", children, ...rest }: Props) {
    const className = cx(!unstyled && "btn", variant, wide && "wide", extra);
    return (
        <button type={type} class={className} {...rest}>
            {icon && <Icon name={icon} />}
            {children}
        </button>
    );
}

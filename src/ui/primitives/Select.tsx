import type { ComponentProps } from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Icon } from "../Icon";
import { cx } from "./cx";

export const Root = SelectPrimitive.Root;
export const Value = SelectPrimitive.Value;

export const Trigger = ({ className, children, ...props }: ComponentProps<typeof SelectPrimitive.Trigger>) => (
    <SelectPrimitive.Trigger className={cx("select-trigger", className)} {...props}>
        {children}
        <SelectPrimitive.Icon asChild>
            <Icon name="chevron" />
        </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
);

export const Content = ({
    className,
    children,
    position = "popper",
    sideOffset = 6,
    ...props
}: ComponentProps<typeof SelectPrimitive.Content>) => (
    <SelectPrimitive.Portal>
        <SelectPrimitive.Content
            className={cx("menu", "select-content", className)}
            position={position}
            sideOffset={sideOffset}
            {...props}
        >
            <SelectPrimitive.Viewport>{children}</SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
);

export const Item = ({ className, children, ...props }: ComponentProps<typeof SelectPrimitive.Item>) => (
    <SelectPrimitive.Item className={cx("menu-item", className)} {...props}>
        <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
        <SelectPrimitive.ItemIndicator className="menu-check">
            <Icon name="check" />
        </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
);

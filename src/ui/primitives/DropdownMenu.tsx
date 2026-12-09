import type { ComponentProps } from "react";
import * as MenuPrimitive from "@radix-ui/react-dropdown-menu";
import { Icon, type IconName } from "../Icon";
import { Switch } from "./Switch";
import { cx } from "./cx";

export const Root = MenuPrimitive.Root;
export const Trigger = MenuPrimitive.Trigger;
export const RadioGroup = MenuPrimitive.RadioGroup;

export const Content = ({
    className,
    sideOffset = 6,
    collisionPadding = 8,
    ...props
}: ComponentProps<typeof MenuPrimitive.Content>) => (
    <MenuPrimitive.Portal>
        <MenuPrimitive.Content
            className={cx("menu", className)}
            sideOffset={sideOffset}
            collisionPadding={collisionPadding}
            {...props}
        />
    </MenuPrimitive.Portal>
);

export const Item = ({
    className,
    danger,
    ...props
}: ComponentProps<typeof MenuPrimitive.Item> & { danger?: boolean }) => (
    <MenuPrimitive.Item className={cx("menu-item", danger && "danger", className)} {...props} />
);

export const Separator = ({ className, ...props }: ComponentProps<typeof MenuPrimitive.Separator>) => (
    <MenuPrimitive.Separator className={cx("menu-separator", className)} {...props} />
);

export const Label = ({ className, ...props }: ComponentProps<typeof MenuPrimitive.Label>) => (
    <MenuPrimitive.Label className={cx("menu-label", className)} {...props} />
);

export const RadioItem = ({ className, children, ...props }: ComponentProps<typeof MenuPrimitive.RadioItem>) => (
    <MenuPrimitive.RadioItem className={cx("menu-item", className)} {...props}>
        {children}
        <MenuPrimitive.ItemIndicator className="menu-check">
            <Icon name="check" />
        </MenuPrimitive.ItemIndicator>
    </MenuPrimitive.RadioItem>
);

type RowProps = { icon?: IconName; label: string; checked: boolean };

export const SwitchItem = ({
    icon,
    label,
    checked,
    onCheckedChange,
}: RowProps & { onCheckedChange: (checked: boolean) => void }) => (
    <MenuPrimitive.CheckboxItem
        className="menu-item"
        checked={checked}
        onSelect={(event) => {
            event.preventDefault();
            onCheckedChange(!checked);
        }}
    >
        {icon && <Icon name={icon} />}
        <span className="grow">{label}</span>
        <Switch checked={checked} tabIndex={-1} aria-hidden="true" className="pointer" />
    </MenuPrimitive.CheckboxItem>
);

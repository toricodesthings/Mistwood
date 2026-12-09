import type { ComponentProps, ReactNode } from "react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { cx } from "./cx";

export const Provider = TooltipPrimitive.Provider;

export const Content = ({ className, sideOffset = 8, ...props }: ComponentProps<typeof TooltipPrimitive.Content>) => (
    <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content className={cx("tip", className)} sideOffset={sideOffset} {...props} />
    </TooltipPrimitive.Portal>
);

export const Tip = ({
    label,
    side,
    children,
}: {
    label: string;
    side?: ComponentProps<typeof TooltipPrimitive.Content>["side"];
    children: ReactNode;
}) => (
    <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
        <Content side={side}>{label}</Content>
    </TooltipPrimitive.Root>
);

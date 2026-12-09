import type { ComponentProps } from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cx } from "./cx";

export const Root = TabsPrimitive.Root;

export const List = ({ className, ...props }: ComponentProps<typeof TabsPrimitive.List>) => (
    <TabsPrimitive.List className={cx("tabs", className)} {...props} />
);

export const Trigger = ({ className, ...props }: ComponentProps<typeof TabsPrimitive.Trigger>) => (
    <TabsPrimitive.Trigger className={cx("tab", className)} {...props} />
);

export const Content = TabsPrimitive.Content;

import type { ComponentProps } from "react";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import { cx } from "./cx";

export const Switch = ({ className, ...props }: ComponentProps<typeof SwitchPrimitive.Root>) => (
    <SwitchPrimitive.Root className={cx("switch", className)} {...props}>
        <SwitchPrimitive.Thumb className="switch-thumb" />
    </SwitchPrimitive.Root>
);

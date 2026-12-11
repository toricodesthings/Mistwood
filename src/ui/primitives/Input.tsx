import type { ComponentProps } from "preact";
import { forwardRef } from "preact/compat";
import { cx } from "./cx";

type Props = ComponentProps<"input"> & {
    unstyled?: boolean;
    class?: string;
};

export const Input = forwardRef<HTMLInputElement, Props>(({ unstyled, class: extra, ...rest }, ref) => (
    <input ref={ref} {...(rest as ComponentProps<"input">)} class={cx(!unstyled && "input", extra)} />
));

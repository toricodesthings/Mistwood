import type { ComponentProps } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Icon } from "../Icon";
import { cx } from "./cx";

export const Root = DialogPrimitive.Root;
export const Trigger = DialogPrimitive.Trigger;
export const Close = DialogPrimitive.Close;

export const Content = ({
    className,
    children,
    hideCloseButton,
    ...props
}: ComponentProps<typeof DialogPrimitive.Content> & { hideCloseButton?: boolean }) => (
    <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="overlay" />
        <DialogPrimitive.Content className={cx("dialog", className)} aria-describedby={undefined} {...props}>
            {children}
            {!hideCloseButton && (
                <DialogPrimitive.Close className="dialog-x" aria-label="Close">
                    <Icon name="close" />
                </DialogPrimitive.Close>
            )}
        </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
);

export const Header = ({ className, ...props }: ComponentProps<"div">) => (
    <div className={cx("dialog-header", className)} {...props} />
);

export const Footer = ({ className, ...props }: ComponentProps<"div">) => (
    <div className={cx("dialog-footer", className)} {...props} />
);

export const Title = ({ className, ...props }: ComponentProps<typeof DialogPrimitive.Title>) => (
    <DialogPrimitive.Title className={cx("dialog-title", className)} {...props} />
);

export const Description = ({ className, ...props }: ComponentProps<typeof DialogPrimitive.Description>) => (
    <DialogPrimitive.Description className={cx("dialog-description", className)} {...props} />
);

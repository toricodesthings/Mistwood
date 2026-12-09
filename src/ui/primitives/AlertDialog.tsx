import type { ComponentProps } from "react";
import * as AlertDialogPrimitive from "@radix-ui/react-alert-dialog";
import { cx } from "./cx";

export const Root = AlertDialogPrimitive.Root;
export const Trigger = AlertDialogPrimitive.Trigger;
export const Cancel = AlertDialogPrimitive.Cancel;
export const Action = AlertDialogPrimitive.Action;
export { Header, Footer } from "./Dialog";

export const Content = ({ className, ...props }: ComponentProps<typeof AlertDialogPrimitive.Content>) => (
    <AlertDialogPrimitive.Portal>
        <AlertDialogPrimitive.Overlay className="overlay" />
        <AlertDialogPrimitive.Content className={cx("dialog", className)} {...props} />
    </AlertDialogPrimitive.Portal>
);

export const Title = ({ className, ...props }: ComponentProps<typeof AlertDialogPrimitive.Title>) => (
    <AlertDialogPrimitive.Title className={cx("dialog-title", className)} {...props} />
);

export const Description = ({ className, ...props }: ComponentProps<typeof AlertDialogPrimitive.Description>) => (
    <AlertDialogPrimitive.Description className={cx("dialog-description", className)} {...props} />
);

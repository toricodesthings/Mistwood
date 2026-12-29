import type { ComponentProps } from "react";
import * as AlertDialogPrimitive from "@radix-ui/react-alert-dialog";
import { DialogBackdrop, DialogOpen, useDialogState } from "./Dialog";
import { cx } from "./cx";

export const Root = ({
    open,
    defaultOpen,
    onOpenChange,
    ...props
}: ComponentProps<typeof AlertDialogPrimitive.Root>) => {
    const [current, change] = useDialogState(open, defaultOpen, onOpenChange);
    return (
        <DialogOpen.Provider value={current}>
            <AlertDialogPrimitive.Root open={current} onOpenChange={change} {...props} />
        </DialogOpen.Provider>
    );
};

export const Trigger = AlertDialogPrimitive.Trigger;
export const Cancel = AlertDialogPrimitive.Cancel;
export const Action = AlertDialogPrimitive.Action;
export { Header, Footer } from "./Dialog";

export const Content = ({ className, ...props }: ComponentProps<typeof AlertDialogPrimitive.Content>) => (
    <AlertDialogPrimitive.Portal>
        <DialogBackdrop />
        <AlertDialogPrimitive.Content className={cx("dialog", className)} {...props} />
    </AlertDialogPrimitive.Portal>
);

export const Title = ({ className, ...props }: ComponentProps<typeof AlertDialogPrimitive.Title>) => (
    <AlertDialogPrimitive.Title className={cx("dialog-title", className)} {...props} />
);

export const Description = ({ className, ...props }: ComponentProps<typeof AlertDialogPrimitive.Description>) => (
    <AlertDialogPrimitive.Description className={cx("dialog-description", className)} {...props} />
);

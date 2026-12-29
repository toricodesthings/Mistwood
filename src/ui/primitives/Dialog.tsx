import { createContext } from "preact";
import { forwardRef } from "preact/compat";
import { useContext, useRef, useState } from "preact/hooks";
import type { ComponentProps } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { setHold } from "../../steady";
import { Icon } from "../Icon";
import { cx } from "./cx";

export const DialogOpen = createContext(false);

let openDialogs = 0;

function lockModal(mounted: boolean) {
    if (mounted) {
        if (openDialogs++ === 0) {
            setHold("dialog", true);
            document.body.style.overflow = "hidden";
        }
        return;
    }
    if (openDialogs > 0 && --openDialogs === 0) {
        document.body.style.overflow = "";
        setHold("dialog", false);
    }
}

export function useDialogState(
    open: boolean | undefined,
    defaultOpen: boolean | undefined,
    onOpenChange: ((open: boolean) => void) | undefined,
) {
    const [local, setLocal] = useState(defaultOpen ?? false);
    const current = open ?? local;
    const change = (next: boolean) => {
        setLocal(next);
        onOpenChange?.(next);
    };
    return [current, change] as const;
}

// Plain backdrop instead of Radix Overlay, whose RemoveScroll injects a <style> tag into <head> and recalculates the whole wood.
export const DialogBackdrop = forwardRef<HTMLDivElement, ComponentProps<"div">>(function DialogBackdrop(
    { className, ...props },
    forwardedRef,
) {
    const open = useContext(DialogOpen);
    const locked = useRef(false);
    const ref = (el: HTMLDivElement | null) => {
        const next = Boolean(el);
        if (next !== locked.current) {
            locked.current = next;
            lockModal(next);
        }
        if (typeof forwardedRef === "function") forwardedRef(el);
        else if (forwardedRef) forwardedRef.current = el;
    };
    return (
        <div
            {...props}
            ref={ref}
            className={cx("overlay", className)}
            data-state={open ? "open" : "closed"}
            aria-hidden="true"
        />
    );
});

export const Root = ({ open, defaultOpen, onOpenChange, ...props }: ComponentProps<typeof DialogPrimitive.Root>) => {
    const [current, change] = useDialogState(open, defaultOpen, onOpenChange);
    return (
        <DialogOpen.Provider value={current}>
            <DialogPrimitive.Root open={current} onOpenChange={change} {...props} />
        </DialogOpen.Provider>
    );
};

export const Trigger = DialogPrimitive.Trigger;
export const Close = DialogPrimitive.Close;

export const Content = ({
    className,
    children,
    hideCloseButton,
    ...props
}: ComponentProps<typeof DialogPrimitive.Content> & { hideCloseButton?: boolean }) => (
    <DialogPrimitive.Portal>
        <DialogBackdrop />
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

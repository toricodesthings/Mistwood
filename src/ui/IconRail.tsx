import { useState } from "preact/hooks";
import { Icon, type IconName } from "./Icon";
import { Button } from "./primitives/Button";
import { Tip, Provider as TooltipProvider } from "./primitives/Tooltip";

export interface RailItem {
    href: string;
    icon: IconName;
    label: string;
    active?: boolean;
}

export function IconRail({ items, label }: { items: RailItem[]; label: string }) {
    const [open, setOpen] = useState(false);
    return (
        <TooltipProvider>
            <nav class="rail" data-open={open || undefined} aria-label={label}>
                <Button
                    unstyled
                    class="rail-link rail-toggle"
                    aria-expanded={open}
                    aria-label={open ? "Collapse menu" : "Expand menu"}
                    onClick={() => setOpen(!open)}
                >
                    <Icon name="chevron" />
                    {open && <span>Collapse</span>}
                </Button>
                {items.map(({ href, icon, label: name, active }) => {
                    const link = (
                        <a href={href} class="rail-link" aria-label={name} aria-current={active ? "page" : undefined}>
                            <Icon name={icon} />
                            {open && <span>{name}</span>}
                        </a>
                    );
                    return open ? (
                        <div key={href}>{link}</div>
                    ) : (
                        <Tip key={href} label={name} side="right">
                            {link}
                        </Tip>
                    );
                })}
            </nav>
        </TooltipProvider>
    );
}

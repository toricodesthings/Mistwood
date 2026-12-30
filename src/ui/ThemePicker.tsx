import type { ResolvedTheme, ThemeChoice } from "../settings";
import { Icon, type IconName } from "./Icon";
import { Button } from "./primitives/Button";

export interface ThemePickerProps {
    value: ThemeChoice;
    systemTheme: ResolvedTheme;
    onChange: (next: ThemeChoice, origin: Element) => void;
}

interface ThemeOption {
    readonly choice: ThemeChoice;
    readonly icon: IconName;
    readonly label: string;
}

export const THEME_OPTIONS = [
    { choice: "dark", icon: "moon", label: "Night" },
    { choice: "light", icon: "sun", label: "Daylight" },
    { choice: "system", icon: "monitor", label: "System" },
] as const satisfies readonly ThemeOption[];

export function themeOptionDescription(choice: ThemeChoice, currentSystem: ResolvedTheme): string {
    switch (choice) {
        case "dark":
            return "Dark, atmospheric";
        case "light":
            return "Light, airy";
        case "system":
            return `Match device · Currently ${currentSystem}`;
        default: {
            const _exhaustive: never = choice;
            return _exhaustive;
        }
    }
}

export function nextThemeChoice(current: ThemeChoice, key: string): ThemeChoice | null {
    const index = THEME_OPTIONS.findIndex((o) => o.choice === current);
    if (index < 0) return null;
    if (key === "ArrowRight" || key === "ArrowDown") {
        return THEME_OPTIONS[(index + 1) % THEME_OPTIONS.length].choice;
    }
    if (key === "ArrowLeft" || key === "ArrowUp") {
        return THEME_OPTIONS[(index - 1 + THEME_OPTIONS.length) % THEME_OPTIONS.length].choice;
    }
    if (key === "Home") return THEME_OPTIONS[0].choice;
    if (key === "End") return THEME_OPTIONS[THEME_OPTIONS.length - 1].choice;
    return null;
}

function MiniPreview({ choice }: { choice: ThemeChoice }) {
    if (choice === "system") {
        return (
            <div class="theme-preview theme-preview-system" aria-hidden="true">
                <Icon name="monitor" />
            </div>
        );
    }

    return (
        <div class={`theme-preview theme-preview-${choice}`} aria-hidden="true">
            <div class="theme-preview-bars">
                <span class="theme-preview-accent" />
                <span class="theme-preview-muted" />
            </div>
            <div class="theme-preview-cards">
                <span class="theme-preview-card" />
                <span class="theme-preview-card" />
            </div>
        </div>
    );
}

export function ThemePicker({ value, systemTheme, onChange }: ThemePickerProps) {
    const onKeyDown = (event: KeyboardEvent) => {
        const next = nextThemeChoice(value, event.key);
        if (!next) return;
        event.preventDefault();
        onChange(next, event.currentTarget as Element);
        const target = event.currentTarget;
        if (target instanceof HTMLElement && target.parentElement) {
            const nextIndex = THEME_OPTIONS.findIndex((o) => o.choice === next);
            const radios = target.parentElement.querySelectorAll<HTMLButtonElement>('[role="radio"]');
            if (nextIndex >= 0 && nextIndex < radios.length) radios.item(nextIndex).focus();
        }
    };

    return (
        <div class="theme-grid" role="radiogroup" aria-label="Theme">
            {THEME_OPTIONS.map((option) => {
                const selected = value === option.choice;
                return (
                    <Button
                        key={option.choice}
                        unstyled
                        role="radio"
                        aria-checked={selected}
                        tabIndex={selected ? 0 : -1}
                        class="theme-card"
                        data-selected={selected ? "" : undefined}
                        onClick={(event) => onChange(option.choice, event.currentTarget)}
                        onKeyDown={onKeyDown}
                    >
                        <MiniPreview choice={option.choice} />
                        <span class="theme-card-head">
                            <Icon name={option.icon} />
                            <span>{option.label}</span>
                        </span>
                        <span class="theme-card-desc">{themeOptionDescription(option.choice, systemTheme)}</span>
                    </Button>
                );
            })}
        </div>
    );
}

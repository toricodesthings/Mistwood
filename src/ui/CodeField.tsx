import { useState } from "preact/hooks";
import { Icon } from "./Icon";

const CELLS = [0, 1, 2, 3, 4, 5];

export function cleanCode(raw: string): string {
    return raw.replace(/\D/g, "").slice(0, 6);
}

interface Props {
    id: string;
    label: string;
    hideLabel?: boolean;
    value: string;
    onInput: (value: string) => void;
    autofocus?: boolean;
    error?: string;
}

export function CodeField({ id, label, hideLabel, value, onInput, autofocus, error }: Props) {
    const [focused, setFocused] = useState(Boolean(autofocus));
    const active = Math.min(value.length, 5);

    return (
        <div class="field">
            <label for={id} class={hideLabel ? "sr-only" : undefined}>
                {label}
            </label>
            <div class="code-wrap">
                <input
                    id={id}
                    type="text"
                    class="code-input"
                    value={value}
                    inputmode="numeric"
                    autocomplete="one-time-code"
                    maxLength={6}
                    required
                    autofocus={autofocus}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? `${id}-error` : undefined}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    onInput={(event) => onInput(cleanCode(event.currentTarget.value))}
                />
                <div class="code" aria-hidden="true">
                    {CELLS.map((i) => {
                        const digit = value[i];
                        const isCaret = focused && !error && i === active && value.length < 6;
                        const isFocused = focused && !error && i === active;
                        const cls = ["input", digit && "filled", isFocused && "focused", error && "invalid"]
                            .filter(Boolean)
                            .join(" ");
                        return (
                            <div key={i} class={cls}>
                                {digit ?? (isCaret ? <span class="caret" /> : null)}
                            </div>
                        );
                    })}
                </div>
            </div>
            {error && (
                <div id={`${id}-error`} class="notice" role="alert">
                    <Icon name="alert" />
                    <span>{error}</span>
                </div>
            )}
        </div>
    );
}

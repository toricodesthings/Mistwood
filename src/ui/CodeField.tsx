import { useState } from "preact/hooks";
import { Notice } from "./Notice";
import { Input } from "./primitives/Input";
import { cx } from "./primitives/cx";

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

function CodeCell({
    digit,
    isFocused,
    isCaret,
    invalid,
}: {
    digit?: string;
    isFocused: boolean;
    isCaret: boolean;
    invalid: boolean;
}) {
    return (
        <div class={cx("input", digit && "filled", isFocused && "focused", invalid && "invalid")}>
            {digit ?? (isCaret ? <span class="caret" /> : null)}
        </div>
    );
}

export function CodeField({ id, label, hideLabel, value, onInput, autofocus, error }: Props) {
    const [focused, setFocused] = useState(Boolean(autofocus));
    const active = Math.min(value.length, 5);
    const showActive = focused && !error;

    return (
        <div class="field">
            <label for={id} class={hideLabel ? "sr-only" : undefined}>
                {label}
            </label>
            <div class="code-wrap">
                <Input
                    unstyled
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
                    {CELLS.map((i) => (
                        <CodeCell
                            key={i}
                            digit={value[i]}
                            isFocused={showActive && i === active}
                            isCaret={showActive && i === active && value.length < 6}
                            invalid={Boolean(error)}
                        />
                    ))}
                </div>
            </div>
            {error && <Notice id={`${id}-error`}>{error}</Notice>}
        </div>
    );
}

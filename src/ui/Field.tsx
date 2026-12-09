import { Icon } from "./Icon";

interface Props {
    id: string;
    label: string;
    value: string;
    onInput: (value: string) => void;
    type?: "text" | "email";
    placeholder?: string;
    autocomplete?: string;
    inputmode?: "numeric";
    maxLength?: number;
    required?: boolean;
    autofocus?: boolean;
    error?: string;
}

export function Field({ id, label, error, onInput, type = "text", ...input }: Props) {
    return (
        <div class="field">
            <label for={id}>{label}</label>
            <input
                id={id}
                type={type as "text"}
                class="input"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${id}-error` : undefined}
                onInput={(event) => onInput(event.currentTarget.value)}
                {...input}
            />
            {error && (
                <div id={`${id}-error`} class="notice" role="alert">
                    <Icon name="alert" />
                    <span>{error}</span>
                </div>
            )}
        </div>
    );
}

import { Notice } from "./Notice";
import { Input } from "./primitives/Input";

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
            <Input
                id={id}
                type={type as "text"}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${id}-error` : undefined}
                onInput={(event) => onInput(event.currentTarget.value)}
                {...input}
            />
            {error && <Notice id={`${id}-error`}>{error}</Notice>}
        </div>
    );
}

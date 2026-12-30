import type { ComponentChildren } from "preact";
import { useRef, useState } from "preact/hooks";
import { MAX_FILE, MAX_ZOOM, cropSquare, toWebp } from "../avatar";
import { Icon } from "./Icon";
import { Button } from "./primitives/Button";
import * as Dialog from "./primitives/Dialog";
import { Input } from "./primitives/Input";

type Picked = { src: string; img: HTMLImageElement };

export function AvatarEditor({
    children,
    busy,
    onApply,
}: {
    children: ComponentChildren;
    busy: boolean;
    onApply: (webp: Blob) => void;
}) {
    const fileInput = useRef<HTMLInputElement>(null);
    const drag = useRef<{ x: number; y: number } | null>(null);
    const [pic, setPic] = useState<Picked | null>(null);
    const [open, setOpen] = useState(false);
    const [zoom, setZoom] = useState(1);
    const [center, setCenter] = useState({ x: 0, y: 0 });
    const [error, setError] = useState("");

    const w = pic?.img.naturalWidth ?? 1;
    const h = pic?.img.naturalHeight ?? 1;
    const crop = cropSquare(w, h, zoom, center.x, center.y);

    const moveBy = (dx: number, dy: number) =>
        setCenter({ x: crop.sx + crop.size / 2 + dx * crop.size, y: crop.sy + crop.size / 2 + dy * crop.size });

    const pick = (event: Event) => {
        const input = event.currentTarget as HTMLInputElement;
        const file = input.files?.[0];
        input.value = "";
        if (!file) return;
        const fail = () => setError("Couldn't open that picture. Try another one.");
        if (!file.type.startsWith("image/") || file.size > MAX_FILE) return fail();
        setError("");
        const reader = new FileReader();
        reader.onerror = fail;
        reader.onload = () => {
            const src = reader.result as string;
            const img = new Image();
            img.onerror = fail;
            img.onload = () => {
                if (!img.naturalWidth || !img.naturalHeight) return fail();
                setZoom(1);
                setCenter({ x: img.naturalWidth / 2, y: img.naturalHeight / 2 });
                setPic({ src, img });
                setOpen(true);
            };
            img.src = src;
        };
        reader.readAsDataURL(file);
    };

    const apply = async () => {
        if (!pic) return;
        try {
            const webp = await toWebp(pic.img, crop);
            setOpen(false);
            onApply(webp);
        } catch {
            setError("Couldn't prepare that picture. Try another one.");
        }
    };

    return (
        <>
            <Button
                unstyled
                class="avatar-edit"
                aria-label="Change profile picture"
                disabled={busy}
                onClick={() => fileInput.current?.click()}
            >
                {children}
                <span class="avatar-veil" aria-hidden="true">
                    <Icon name="camera" />
                </span>
            </Button>
            <Input unstyled ref={fileInput} type="file" accept="image/*" hidden onChange={pick} />
            {error && !open && <p class="muted">{error}</p>}
            <Dialog.Root open={open} onOpenChange={(next) => !next && setOpen(false)}>
                <Dialog.Content>
                    <Dialog.Header>
                        <Dialog.Title>Profile picture</Dialog.Title>
                        <Dialog.Description>Drag to move, and slide to zoom.</Dialog.Description>
                    </Dialog.Header>
                    {pic && (
                        // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- ARIA has no 2D pan role; application passes arrow keys to onKeyDown
                        <div
                            class="crop"
                            // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- focusable custom 2D crop widget
                            tabIndex={0}
                            role="application"
                            aria-label="Picture crop. Use the arrow keys to move."
                            onPointerDown={(event) => {
                                event.currentTarget.setPointerCapture(event.pointerId);
                                drag.current = { x: event.clientX, y: event.clientY };
                            }}
                            onPointerMove={(event) => {
                                if (!drag.current) return;
                                const side = event.currentTarget.getBoundingClientRect().width;
                                moveBy(
                                    (drag.current.x - event.clientX) / side,
                                    (drag.current.y - event.clientY) / side,
                                );
                                drag.current = { x: event.clientX, y: event.clientY };
                            }}
                            onPointerUp={() => (drag.current = null)}
                            onPointerCancel={() => (drag.current = null)}
                            onKeyDown={(event) => {
                                const step = {
                                    ArrowLeft: [-0.05, 0],
                                    ArrowRight: [0.05, 0],
                                    ArrowUp: [0, -0.05],
                                    ArrowDown: [0, 0.05],
                                }[event.key];
                                if (!step) return;
                                event.preventDefault();
                                moveBy(step[0], step[1]);
                            }}
                        >
                            <img
                                src={pic.src}
                                alt=""
                                draggable={false}
                                style={{
                                    width: `${(w / crop.size) * 100}%`,
                                    left: `${(-crop.sx / crop.size) * 100}%`,
                                    top: `${(-crop.sy / crop.size) * 100}%`,
                                }}
                            />
                        </div>
                    )}
                    <Input
                        unstyled
                        class="zoom"
                        type="range"
                        min="1"
                        max={MAX_ZOOM}
                        step="0.01"
                        value={zoom}
                        aria-label="Zoom"
                        onInput={(event) => setZoom(Number(event.currentTarget.value))}
                    />
                    {error && open && <p class="muted">{error}</p>}
                    <Dialog.Footer>
                        <Button onClick={() => setOpen(false)}>Cancel</Button>
                        <Button
                            variant="lit"
                            onClick={() => {
                                void apply();
                            }}
                        >
                            Apply
                        </Button>
                    </Dialog.Footer>
                </Dialog.Content>
            </Dialog.Root>
        </>
    );
}

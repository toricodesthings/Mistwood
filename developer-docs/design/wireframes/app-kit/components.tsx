import { render } from "preact";
import "/src/app.css";
import "./kit.css";
import { APPS } from "/src/apps";
import { AppChip } from "/src/ui/AppChip";
import { AvatarEditor } from "/src/ui/AvatarEditor";
import { CodeField } from "/src/ui/CodeField";
import { Field } from "/src/ui/Field";
import { Icon, Mark, type IconName } from "/src/ui/Icon";
import { IconRail } from "/src/ui/IconRail";
import { Notice } from "/src/ui/Notice";
import { ThemePicker } from "/src/ui/ThemePicker";
import { ThemeToggle } from "/src/ui/ThemeToggle";
import { Trail } from "/src/ui/Trail";
import * as AlertDialog from "/src/ui/primitives/AlertDialog";
import { Button } from "/src/ui/primitives/Button";
import * as Dialog from "/src/ui/primitives/Dialog";
import * as DropdownMenu from "/src/ui/primitives/DropdownMenu";
import { Input } from "/src/ui/primitives/Input";
import * as Select from "/src/ui/primitives/Select";
import { Switch } from "/src/ui/primitives/Switch";
import * as Tabs from "/src/ui/primitives/Tabs";
import { drive } from "./drive";
import type { Step } from "./screens";
import { frame } from "./mount";

// Typed against IconName and checked against Icon.tsx by tests/wireframe-kit.test.ts.
const ICONS: IconName[] = [
    "mail", "google", "github", "alert", "back", "check", "idcard", "refresh", "monitor", "phone", "close", "chevron", "user", "apps", "camera", "info", "help", "terms", "privacy", "compass", "signout", "sliders", "sun", "moon",
];
const RAIL = [
    { href: "#account", icon: "user", label: "Account", active: true },
    { href: "#apps", icon: "apps", label: "Apps" },
    { href: "#devices", icon: "monitor", label: "Devices" },
] as const;

function Sheet() {
    const cadence = APPS[1];
    return (
        <main class="page">
            <div class="door wf-sheet">
                <h1>Components</h1>
                <section class="section">
                    <h2>Button</h2>
                    <div class="wf-row">
                        <Button>Default</Button>
                        <Button variant="lit">Lit</Button>
                        <Button variant="quiet">Quiet</Button>
                        <Button variant="danger">Danger</Button>
                        <Button variant="lit danger">Lit danger</Button>
                        <Button icon="google">With icon</Button>
                        <Button disabled>Disabled</Button>
                    </div>
                </section>
                <section class="section">
                    <h2>Field and code</h2>
                    <Field id="f-email" label="Email" value="" onInput={() => {}} placeholder="you@example.com" />
                    <Field id="f-bad" label="Email" value="ada" onInput={() => {}} error="Enter a full email address." />
                    <CodeField id="f-code" label="Code" value="418" onInput={() => {}} />
                    <Notice>Couldn't send a code. Try again in a minute.</Notice>
                </section>
                <section class="section">
                    <h2>Avatar editor</h2>
                    <AvatarEditor busy={false} onApply={() => {}}>
                        <div class="avatar" aria-hidden="true">A</div>
                    </AvatarEditor>
                </section>
                <section class="section">
                    <h2>Theme picker</h2>
                    <ThemePicker value="dark" systemTheme="dark" onChange={() => {}} />
                </section>
                <section class="section">
                    <h2>Switch</h2>
                    <div class="wf-row">
                        <Switch aria-label="Off" />
                        <Switch aria-label="On" defaultChecked />
                        <Switch aria-label="Disabled" disabled />
                    </div>
                </section>
                <section class="section">
                    <h2>Tabs</h2>
                    <Tabs.Root defaultValue="one">
                        <Tabs.List>
                            <Tabs.Trigger value="one">One</Tabs.Trigger>
                            <Tabs.Trigger value="two">Two</Tabs.Trigger>
                            <Tabs.Trigger value="three">Three</Tabs.Trigger>
                        </Tabs.List>
                        <Tabs.Content value="one">First panel</Tabs.Content>
                        <Tabs.Content value="two">Second panel</Tabs.Content>
                        <Tabs.Content value="three">Third panel</Tabs.Content>
                    </Tabs.Root>
                </section>
                <section class="section">
                    <h2>Select</h2>
                    <Select.Root>
                        <Select.Trigger aria-label="Pick one">
                            <Select.Value placeholder="Pick one" />
                        </Select.Trigger>
                        <Select.Content>
                            <Select.Item value="a">Moonlit</Select.Item>
                            <Select.Item value="b">Hearth</Select.Item>
                        </Select.Content>
                    </Select.Root>
                </section>
                <section class="section">
                    <h2>Menu, dialog, alert dialog</h2>
                    <div class="wf-row">
                        <DropdownMenu.Root>
                            <DropdownMenu.Trigger asChild>
                                <Button>Menu</Button>
                            </DropdownMenu.Trigger>
                            <DropdownMenu.Content>
                                <DropdownMenu.Label>View</DropdownMenu.Label>
                                <DropdownMenu.Item>Account</DropdownMenu.Item>
                                <DropdownMenu.SwitchItem icon="refresh" label="Stay signed in" checked onCheckedChange={() => {}} />
                                <DropdownMenu.Separator />
                                <DropdownMenu.Item danger>Sign out</DropdownMenu.Item>
                            </DropdownMenu.Content>
                        </DropdownMenu.Root>
                        <Dialog.Root>
                            <Dialog.Trigger asChild>
                                <Button>Dialog</Button>
                            </Dialog.Trigger>
                            <Dialog.Content>
                                <Dialog.Header>
                                    <Dialog.Title>Rename device</Dialog.Title>
                                    <Dialog.Description>Only you see this name.</Dialog.Description>
                                </Dialog.Header>
                                <Field id="d-name" label="Name" value="Firefox on Windows" onInput={() => {}} />
                                <Dialog.Footer>
                                    <Button variant="lit">Save</Button>
                                </Dialog.Footer>
                            </Dialog.Content>
                        </Dialog.Root>
                        <AlertDialog.Root>
                            <AlertDialog.Trigger asChild>
                                <Button variant="danger">Alert dialog</Button>
                            </AlertDialog.Trigger>
                            <AlertDialog.Content>
                                <AlertDialog.Header>
                                    <AlertDialog.Title>Sign out everywhere?</AlertDialog.Title>
                                    <AlertDialog.Description>Every device will need a new code.</AlertDialog.Description>
                                </AlertDialog.Header>
                                <AlertDialog.Footer>
                                    <AlertDialog.Cancel asChild>
                                        <Button>Keep signed in</Button>
                                    </AlertDialog.Cancel>
                                    <AlertDialog.Action asChild>
                                        <Button variant="lit danger">Sign out</Button>
                                    </AlertDialog.Action>
                                </AlertDialog.Footer>
                            </AlertDialog.Content>
                        </AlertDialog.Root>
                    </div>
                </section>
                <section class="section">
                    <h2>Icon rail</h2>
                    <div class="wf-row" style="align-items:flex-start">
                        <IconRail label="Expanded" items={[...RAIL]} />
                        <IconRail label="Collapsed" items={[...RAIL]} />
                    </div>
                </section>
                <section class="section">
                    <h2>Marks</h2>
                    <div class="wf-row">
                        <Mark />
                        <AppChip app={cadence} />
                        <AppChip app={cadence} size="lg" />
                        <Trail app={cadence} />
                        <ThemeToggle />
                    </div>
                </section>
                <section class="section">
                    <h2>Icons</h2>
                    <div class="wf-icons">
                        {ICONS.map((name) => (
                            <figure key={name}>
                                <Icon name={name} />
                                {name}
                            </figure>
                        ))}
                    </div>
                </section>
            </div>
        </main>
    );
}

const root = frame({ name: "Components", caption: "Every primitive and shared component, imported from src/ui." }, "all");
render(<Sheet />, root);
// The first rail starts expanded; ?open=<button text> opens a menu or dialog for a screenshot.
const open = new URLSearchParams(location.search).get("open");
await drive([["click", "Expand menu"], ...(open ? [["click", open] as Step] : [])]);

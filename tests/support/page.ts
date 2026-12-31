import { vi } from "vitest";
import { ORIGIN, json, requestUrl } from "./worker";

// Just enough DOM for Preact to draw a page and for a test to read and use it.
class PageNode {
    childNodes: PageNode[] = [];
    parentNode: PageNode | null = null;
    constructor(public nodeType: number) {}
    get firstChild() {
        return this.childNodes[0] ?? null;
    }
    get nextSibling(): PageNode | null {
        const siblings = this.parentNode?.childNodes ?? [];
        return siblings[siblings.indexOf(this) + 1] ?? null;
    }
    insertBefore(node: PageNode, before: PageNode | null) {
        node.remove();
        this.childNodes.splice(before ? this.childNodes.indexOf(before) : this.childNodes.length, 0, node);
        node.parentNode = this;
        return node;
    }
    appendChild(node: PageNode) {
        return this.insertBefore(node, null);
    }
    removeChild(node: PageNode) {
        node.remove();
        return node;
    }
    remove() {
        if (this.parentNode) this.parentNode.childNodes = this.parentNode.childNodes.filter((n) => n !== this);
        this.parentNode = null;
    }
    get text(): string {
        return this.childNodes.map((node) => node.text).join("");
    }
}

class PageText extends PageNode {
    constructor(public data: string) {
        super(3);
    }
    override get text() {
        return String(this.data);
    }
}

export class PageElement extends PageNode {
    attributes = new Map<string, string>();
    dataset: Record<string, string> = {};
    style = { setProperty: vi.fn(), cssText: "" };
    listeners = new Map<string, (event: object) => void>();
    disabled = false;
    value = "";
    offsetWidth = 0;
    focus = vi.fn();
    constructor(public localName: string) {
        super(1);
    }
    get children() {
        return this.childNodes.filter((node): node is PageElement => node instanceof PageElement);
    }
    get parentElement() {
        return this.parentNode;
    }
    setAttribute(name: string, value: string) {
        this.attributes.set(name, String(value));
    }
    removeAttribute(name: string) {
        this.attributes.delete(name);
    }
    hasAttribute(name: string) {
        return this.attributes.has(name);
    }
    toggleAttribute(name: string, on: boolean) {
        if (on) this.attributes.set(name, "");
        else this.attributes.delete(name);
    }
    addEventListener(type: string, listener: (event: object) => void) {
        this.listeners.set(type, listener);
    }
    removeEventListener(type: string) {
        this.listeners.delete(type);
    }
    getBoundingClientRect() {
        return { left: 0, top: 0, width: 0, height: 0 };
    }
    animate() {
        return { finished: Promise.resolve() };
    }
    getAnimations() {
        return [];
    }
    querySelectorAll(): PageElement[] {
        return [];
    }
    closest(selector: string): PageElement | null {
        const classes = (this.attributes.get("class") ?? "").split(" ");
        if (classes.includes(selector.slice(1))) return this;
        return this.parentNode instanceof PageElement ? this.parentNode.closest(selector) : null;
    }
    all(): PageElement[] {
        return this.children.flatMap((child) => [child, ...child.all()]);
    }
    /** Runs the element's own listener, as the browser would for an event that starts here. */
    fire(type: string, init: object = {}) {
        const event = { type, target: this, currentTarget: this, button: 0, preventDefault() {}, stopPropagation() {} };
        this.listeners.get(type)?.call(this, { ...event, ...init });
    }
}

type Answer = Response | (() => Response | Promise<Response>);

/** Opens an address in the real app, with only the browser and the network stood in for. */
export async function openPage(address: string, answers: Record<string, Answer>) {
    const url = new URL(address, ORIGIN);
    const replies = new Map(Object.entries(answers));
    const root = new PageElement("div");
    const documentElement = new PageElement("html");
    const location = {
        href: url.href,
        origin: url.origin,
        pathname: url.pathname,
        search: url.search,
        hash: "",
        assign: vi.fn(),
        replace: vi.fn(),
    };
    const history = { state: null, replaceState: vi.fn(), pushState: vi.fn() };
    const logo = { tagName: "svg", attributes: [], children: [] };
    const calls: { path: string; body: unknown }[] = [];
    const globals = {
        location,
        history,
        document: {
            title: "",
            readyState: "complete",
            documentElement,
            getElementById: (id: string) =>
                id === "root" ? root : root.all().find((el) => el.attributes.get("id") === id),
            querySelector: () => null,
            createElementNS: (_: string, name: string) => new PageElement(name),
            createTextNode: (data: string) => new PageText(data),
        },
        localStorage: { getItem: () => null, setItem: vi.fn(), removeItem: vi.fn() },
        matchMedia: (query: string) => ({
            matches: query.includes("reduced-motion"),
            addEventListener() {},
            removeEventListener() {},
        }),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        DOMParser: class {
            parseFromString() {
                return { documentElement: logo };
            }
        },
        fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
            const path = requestUrl(input).replace(ORIGIN, "").replace("/api/", "");
            calls.push({ path, body: typeof init?.body === "string" ? JSON.parse(init.body) : init?.body });
            const answer = replies.get(path.split("?")[0]);
            if (!answer) return json(null, 404);
            return typeof answer === "function" ? answer() : answer.clone();
        },
    };
    for (const [name, value] of Object.entries(globals)) vi.stubGlobal(name, value);
    vi.stubGlobal("window", globalThis);
    vi.resetModules();
    await import("../../src/main");

    const element = (match: (el: PageElement) => boolean, what: string) => {
        const found = root.all().find(match);
        if (!found) throw new Error(`no ${what} in: ${root.text}`);
        return found;
    };
    const button = (name: string) =>
        element((el) => ["button", "a"].includes(el.localName) && el.text.trim() === name, `"${name}" button`);
    return {
        root,
        text: () => root.text,
        location,
        history,
        button,
        element,
        press: (name: string) => {
            if (!button(name).disabled) button(name).fire("click");
        },
        type: (id: string, value: string) => {
            const input = element((el) => el.attributes.get("id") === id, `"${id}" field`);
            input.value = value;
            input.fire("input");
        },
        submit: () => element((el) => el.localName === "form", "form").fire("submit"),
        sent: (path: string) => calls.filter((call) => call.path === path).map((call) => call.body),
    };
}

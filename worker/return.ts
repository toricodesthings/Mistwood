import { APPS } from "../src/apps";
import { NO_STORE, reply } from "./lib/http";

export const RETURN_PATH = "/api/return/";

const FORWARDED_PARAMS = ["code", "error", "state"] as const;

function parseLoopbackPort(state: string, allowed: number[]): number | undefined {
    const dot = state.indexOf(".");
    if (dot <= 0 || dot === state.length - 1) return undefined;
    const portRaw = state.slice(0, dot);
    if (!/^\d+$/.test(portRaw)) return undefined;
    const port = Number(portRaw);
    return String(port) === portRaw && allowed.includes(port) ? port : undefined;
}

export function returnToApp(url: URL): Response {
    const id = url.pathname.slice(RETURN_PATH.length);
    const app = APPS.find((candidate) => candidate.id === id);
    const state = url.searchParams.get("state");
    const port = app?.loopbackPorts?.length && state ? parseLoopbackPort(state, app.loopbackPorts) : undefined;
    if (port === undefined) return reply(400);

    const target = new URL(`http://127.0.0.1:${port}/callback`);
    for (const key of FORWARDED_PARAMS) {
        const value = url.searchParams.get(key);
        if (value !== null) target.searchParams.set(key, value);
    }
    return new Response(null, {
        status: 302,
        headers: { location: target.toString(), "referrer-policy": "no-referrer", ...NO_STORE },
    });
}

// Runs the full app flow against the dev branch as the "Mistwood check" client and prints the token claims.
// Usage: node --experimental-strip-types scripts/try-sign-in.ts   (with `pnpm dev` running)
import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { spawn } from "node:child_process";

const ISSUER =
    process.env.MISTWOOD_ISSUER ?? "https://ep-bold-unit-beztisnz.neonauth.c-9.us-east-2.aws.neon.tech/accounts/auth";
const CLIENT_ID = process.env.MISTWOOD_CLIENT_ID ?? "jTwQTnwFsIpjKhVoIxIfFliLVRxRFmbe";
const RESOURCE = "https://check.mistwood.app";
const REDIRECT = "http://127.0.0.1:61900/callback";

const writeLine = (line: string) => process.stdout.write(`${line.replace(/[\r\n]+/g, " ")}\n`);
const b64url = (buffer: Buffer) => buffer.toString("base64url");
const claims = (jwt: string) => JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString());

const meta = (await (await fetch(`${ISSUER}/.well-known/openid-configuration`)).json()) as {
    authorization_endpoint: string;
    token_endpoint: string;
};

const verifier = b64url(randomBytes(32));
const state = b64url(randomBytes(16));
const authorize = new URL(meta.authorization_endpoint);
authorize.search = new URLSearchParams({
    response_type: "code",
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT,
    scope: "openid profile email offline_access",
    resource: RESOURCE,
    state,
    code_challenge: b64url(createHash("sha256").update(verifier).digest()),
    code_challenge_method: "S256",
}).toString();

const code = await new Promise<string>((resolve, reject) => {
    const server = createServer((request, response) => {
        const url = new URL(request.url ?? "/", REDIRECT);
        if (url.pathname !== "/callback") return void response.writeHead(404).end();
        response.end("You can close this tab and go back to the terminal.");
        server.close();
        if (url.searchParams.get("state") !== state) return reject(new Error("state mismatch"));
        const got = url.searchParams.get("code");
        if (got) resolve(got);
        else reject(new Error(url.searchParams.get("error_description") ?? "no code returned"));
    }).listen(61900, "127.0.0.1", () => {
        writeLine(`Opening ${authorize.origin}${authorize.pathname} …`);
        spawn(process.platform === "darwin" ? "open" : "xdg-open", [authorize.href], { stdio: "ignore" }).on(
            "error",
            () => writeLine(`Open this URL yourself: ${authorize.href}`),
        );
    });
});

async function token(params: Record<string, string>) {
    const response = await fetch(meta.token_endpoint, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ client_id: CLIENT_ID, resource: RESOURCE, ...params }),
    });
    const body = (await response.json()) as {
        access_token?: string;
        refresh_token?: string;
        error_description?: string;
    };
    if (!response.ok || !body.access_token)
        throw new Error(body.error_description ?? `token endpoint ${response.status}`);
    return body;
}

const first = await token({ grant_type: "authorization_code", code, redirect_uri: REDIRECT, code_verifier: verifier });
const { iss, aud, sub, scope, exp } = claims(first.access_token!);
writeLine(JSON.stringify({ iss, aud, sub, scope, exp: new Date(exp * 1000).toISOString() }));

if (first.refresh_token) {
    const next = await token({ grant_type: "refresh_token", refresh_token: first.refresh_token });
    writeLine(`refreshed, new exp: ${new Date(claims(next.access_token!).exp * 1000).toISOString()}`);
}

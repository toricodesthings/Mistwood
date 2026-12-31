import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../../../worker/index";
import {
    COOKIE,
    DATABASE,
    DATABASE_URL,
    NEON,
    ORIGIN,
    dbResult,
    json,
    makeEnv,
    routeFetch,
    sent,
} from "../../support/worker";

const ID = "11111111-1111-4111-8111-111111111111";
const WEBP = Buffer.from("RIFF\0\0\0\0WEBPVP8 ");
const env = makeEnv({ DATABASE_URL });

afterEach(() => vi.unstubAllGlobals());

// Only the network is stubbed: Drizzle and Neon's driver write the SQL and read the answer.
describe("profile pictures in the database", () => {
    it("replaces a person's picture and moves its date, so the new URL is never a cached one", async () => {
        const mock = routeFetch({
            [`${NEON}/get-session`]: () => json({ user: { id: ID } }),
            [DATABASE]: () => dbResult({ updated_at: "2026-12-31 20:00:00+00" }),
        });
        const res = await worker.fetch(
            new Request(`${ORIGIN}/api/account/picture`, {
                method: "PUT",
                headers: {
                    origin: ORIGIN,
                    cookie: COOKIE,
                    "content-type": "image/webp",
                    "content-length": String(WEBP.byteLength),
                },
                body: WEBP,
            }),
            env,
        );
        expect(await res.json()).toEqual({
            url: `${ORIGIN}/api/picture/${ID}?v=${Date.parse("2026-12-31T20:00:00Z")}`,
        });
        const { query, params } = JSON.parse(sent(mock, 1).init.body as string);
        expect(query).toMatch(/^insert into "profile_picture" .* on conflict \("user_id"\) do update set .*now\(\)/);
        expect(params).toEqual([ID, `\\x${WEBP.toString("hex")}`, `\\x${WEBP.toString("hex")}`]);
    });

    it("reads back the bytes that were saved, for that person alone", async () => {
        const mock = routeFetch({ [DATABASE]: () => dbResult({ b64: WEBP.toString("base64") }) });
        const res = await worker.fetch(new Request(`${ORIGIN}/api/picture/${ID}`), env);
        expect(Buffer.from(await res.arrayBuffer())).toEqual(WEBP);
        const { query, params } = JSON.parse(sent(mock).init.body as string);
        expect(query).toContain(`where "profile_picture"."user_id" = $1`);
        expect(params).toEqual([ID]);
    });
});

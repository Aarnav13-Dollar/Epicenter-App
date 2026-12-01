import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { throwWhenUnreachable } from "./unreachable";

const db = (f: typeof fetch) => { const c = createClient("https://x.supabase.co", "k", { global: { fetch: f } }); throwWhenUnreachable(c); throwWhenUnreachable(c); return c; };
const dead = db((async () => { throw new TypeError("fetch failed"); }) as typeof fetch);
const says = (status: number, body: unknown) => db((async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })) as typeof fetch);

describe("throwWhenUnreachable", () => {
  it("a read that never reached the database throws", async () => { await expect((async () => await dead.from("tasks").select("id").retry(false))()).rejects.toThrow("could not be reached"); });
  it("so does a function call", async () => { await expect((async () => await dead.rpc("family_view"))()).rejects.toThrow("could not be reached"); });
  it("a write still returns its error, so forms keep their draft", async () => { expect((await dead.from("tasks").insert({ title: "x" })).error).toBeTruthy(); });
  it("a permission denial is returned, not thrown", async () => { expect((await says(403, { message: "denied", code: "42501" }).from("tasks").select("id")).error?.code).toBe("42501"); });
  it("an empty result stays empty", async () => { expect((await says(200, []).from("tasks").select("id")).data).toEqual([]); });
});

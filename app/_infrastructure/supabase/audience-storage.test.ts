import assert from "node:assert/strict";
import test from "node:test";
import { audienceStorageKey } from "./audience-storage.ts";

const LOCAL = "http://127.0.0.1:56321", REMOTE = "https://example.supabase.co";
const sessionFrom = (issuer: string) => JSON.stringify({ access_token: `h.${Buffer.from(JSON.stringify({ iss: `${issuer}/auth/v1` })).toString("base64url")}.s` });
const storageWith = (items: Record<string, string>) => ({ items, getItem: (key: string) => items[key] ?? null, setItem: (key: string, value: string) => { items[key] = value; } });

test("each Supabase project gets its own audience session key", () => {
  assert.equal(audienceStorageKey(LOCAL, storageWith({})), "pin-class-audience-auth-v1:127.0.0.1:56321");
  assert.equal(audienceStorageKey(REMOTE, storageWith({})), "pin-class-audience-auth-v1:example.supabase.co");
  assert.equal(audienceStorageKey(REMOTE, undefined), "pin-class-audience-auth-v1:example.supabase.co");
});

test("a session in the old key moves only to the project that issued it", () => {
  const own = storageWith({ "pin-class-audience-auth-v1": sessionFrom(REMOTE) });
  const key = audienceStorageKey(REMOTE, own);
  assert.equal(own.items[key], sessionFrom(REMOTE));
  assert.equal(own.items["pin-class-audience-auth-v1"], sessionFrom(REMOTE));

  const foreign = storageWith({ "pin-class-audience-auth-v1": sessionFrom(LOCAL) });
  assert.equal(foreign.items[audienceStorageKey(REMOTE, foreign)], undefined);
});

test("the old key never replaces a session the project already has, and unreadable data is ignored", () => {
  const key = "pin-class-audience-auth-v1:example.supabase.co";
  const kept = storageWith({ "pin-class-audience-auth-v1": sessionFrom(REMOTE), [key]: "current" });
  audienceStorageKey(REMOTE, kept);
  assert.equal(kept.items[key], "current");

  for (const broken of ["not json", "{}", JSON.stringify({ access_token: "one-part" })]) {
    const storage = storageWith({ "pin-class-audience-auth-v1": broken });
    assert.equal(storage.items[audienceStorageKey(REMOTE, storage)], undefined);
  }
  const throwing = { getItem: () => { throw new Error("blocked"); }, setItem: () => {} };
  assert.equal(audienceStorageKey(REMOTE, throwing), key);
});

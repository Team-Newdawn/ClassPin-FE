import assert from "node:assert/strict";
import { test } from "node:test";
import { qrJoinPath } from "./qr-join-path.ts";

test("a rescanned QR opens only a lecture entry route on this origin", () => {
  const origin = "https://example.org";
  assert.equal(qrJoinPath(origin + "/join/ABC123?tracking=1", origin), "/join/ABC123");
  for (const data of ["ABC123", "https://another.example/join/ABC123", origin + "/admin", origin + "/join/ABC123/final"]) {
    assert.equal(qrJoinPath(data, origin), null);
  }
});

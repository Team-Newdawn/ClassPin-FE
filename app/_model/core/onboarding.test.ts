import assert from "node:assert/strict";
import test from "node:test";
import { toggleChoice } from "./onboarding.ts";

test("복수 선택은 켜고 끄며, 'none'은 다른 선택지와 함께 남지 않는다", () => {
  assert.deepEqual(toggleChoice(["webinar"], "other"), ["webinar", "other"]);
  assert.deepEqual(toggleChoice(["webinar", "other"], "webinar"), ["other"]);
  assert.deepEqual(toggleChoice(["low_engagement", "other"], "none"), ["none"]);
  assert.deepEqual(toggleChoice(["none"], "other"), ["other"]);
  assert.deepEqual(toggleChoice(["none"], "none"), []);
});

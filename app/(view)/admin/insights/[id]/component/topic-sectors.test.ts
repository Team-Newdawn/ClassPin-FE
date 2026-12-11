import assert from "node:assert/strict";
import test from "node:test";
import { topicSectors } from "./topic-sectors.ts";

test("topic wedges use the lecture total and ties share their rank", () => {
  const sectors = topicSectors([4, 2, 2, 1].map((count) => ({ count })), 10);
  assert.deepEqual(sectors.map((topic) => topic.rank), [1, 2, 2, 4]);
  assert.ok(Math.abs(sectors[0].x - Math.sin(Math.PI * 0.4)) < 1e-10);
  const [whole] = topicSectors([{ count: 3 }], 3);
  assert.deepEqual([whole.x, whole.y], [0, 0]);
  const [partial] = topicSectors([{ count: 1 }], 4);
  assert.notEqual(partial.path, whole.path);
  assert.deepEqual(topicSectors([], 0), []);
});

test("all four label corners fit rotated 15% sectors", () => {
  for (let offset = 0; offset <= 85; offset++) {
    const [, sector] = topicSectors([{ count: offset }, { count: 15 }], 100);
    for (const dx of [-sector.labelWidth / 2, sector.labelWidth / 2]) {
      for (const dy of [-10, 10]) {
        const x = sector.x * sector.labelDistance + dx;
        const y = sector.y * sector.labelDistance + dy;
        const angle = (Math.atan2(x, -y) + 2 * Math.PI) % (2 * Math.PI);
        assert.ok(Math.hypot(x, y) < 50);
        assert.ok(angle > offset * Math.PI / 50 && angle < (offset + 15) * Math.PI / 50);
      }
    }
  }
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { isUpcomingSlot } from "./api";

test("isUpcomingSlot is false for startsAt at or before now", () => {
  const now = new Date("2026-07-20T13:37:00.000Z");
  assert.equal(isUpcomingSlot("2026-07-20T13:00:00.000Z", now), false);
  assert.equal(isUpcomingSlot("2026-07-20T13:37:00.000Z", now), false);
});

test("isUpcomingSlot is true for startsAt after now", () => {
  const now = new Date("2026-07-20T13:37:00.000Z");
  assert.equal(isUpcomingSlot("2026-07-20T14:00:00.000Z", now), true);
});

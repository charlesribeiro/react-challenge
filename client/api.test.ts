import assert from "node:assert/strict";
import { test } from "node:test";
import { formatSlot, isUpcomingSlot } from "./api";

test("isUpcomingSlot is false for startsAt at or before now", () => {
  const now = new Date("2026-07-20T13:37:00.000Z");
  assert.equal(isUpcomingSlot("2026-07-20T13:00:00.000Z", now), false);
  assert.equal(isUpcomingSlot("2026-07-20T13:37:00.000Z", now), false);
});

test("isUpcomingSlot is true for startsAt after now", () => {
  const now = new Date("2026-07-20T13:37:00.000Z");
  assert.equal(isUpcomingSlot("2026-07-20T14:00:00.000Z", now), true);
});

test("formatSlot renders a UTC instant in the viewer's local timezone", () => {
  const iso = "2026-07-20T14:00:00.000Z";
  const expected = new Date(iso).toLocaleString(undefined, { timeZoneName: "short" });
  assert.equal(formatSlot(iso), expected);
});

test("formatSlot does not treat a UTC ISO string as local wall time", () => {
  // Skipping when the host is already on UTC — sliced and correct parses would match
  if (new Date().getTimezoneOffset() === 0) return;

  const iso = "2026-07-20T14:00:00.000Z";
  const slicedAsLocal = new Date(iso.slice(0, 19)).toLocaleString(undefined, {
    timeZoneName: "short",
  });
  assert.notEqual(formatSlot(iso), slicedAsLocal);
});

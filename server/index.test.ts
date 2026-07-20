// Happy-path smoke tests for the booking server.
// These tests currently pass. That doesn't mean the service is correct.
//
// Run after `npm run dev:server` is up:
//   npm test
import assert from "node:assert/strict";
import { test } from "node:test";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";

type Slot = { id: string; taken: boolean };
type Booking = { id: string; slotId: string; customerEmail: string };

async function freeSlot(): Promise<Slot> {
  const slotsResp = await fetch(`${BASE}/api/slots`);
  const { slots } = await slotsResp.json() as { slots: Slot[] };
  const free = slots.find((s) => !s.taken);
  assert.ok(free, "expected at least one free slot to test against");
  return free;
}

function postBooking(slotId: string, customerEmail: string) {
  return fetch(`${BASE}/api/bookings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      slotId,
      customerName: "Test User",
      customerEmail,
      customerPhone: "+1 555 0100",
    }),
  });
}

test("GET /api/slots returns a list", async () => {
  const r = await fetch(`${BASE}/api/slots`);
  assert.equal(r.status, 200);
  const body = await r.json() as { slots: unknown[] };
  assert.ok(Array.isArray(body.slots));
});

test("GET /api/slots omits slots that have already started", async () => {
  const nowIso = new Date().toISOString();
  const r = await fetch(`${BASE}/api/slots`);
  assert.equal(r.status, 200);
  const { slots } = await r.json() as { slots: { id: string; startsAt: string }[] };

  assert.ok(slots.length > 0, "expected at least one upcoming slot");
  for (const slot of slots) {
    assert.ok(
      slot.startsAt > nowIso,
      `slot ${slot.id} starts in the past: ${slot.startsAt} <= ${nowIso}`,
    );
  }
});

test("POST /api/bookings rejects a slot that has already started", async () => {
  // s1 is always generated at today's 00:00 UTC — past for any request after midnight
  const r = await postBooking("s1", "past-slot@example.com");
  assert.equal(r.status, 400);
  const body = await r.json() as { error: string };
  assert.equal(body.error, "slot is in the past");
});

test("POST /api/bookings on a free slot returns 201", async () => {
  const free = await freeSlot();

  const r = await postBooking(free.id, "happy@example.com");
  assert.equal(r.status, 201);
  const booking = await r.json() as Booking;
  assert.ok(booking.id);
  assert.equal(booking.slotId, free.id);
});

test("concurrent POSTs for the same slot allow only one booking", async () => {
  const free = await freeSlot();

  const [a, b] = await Promise.all([
    postBooking(free.id, "racer-a@example.com"),
    postBooking(free.id, "racer-b@example.com"),
  ]);

  const statuses = [a.status, b.status].sort();
  assert.deepEqual(statuses, [201, 409], "exactly one request should win the slot");

  const winner = a.status === 201 ? a : b;
  const loser = a.status === 409 ? a : b;

  const booking = await winner.json() as Booking;
  assert.equal(booking.slotId, free.id);

  const conflict = await loser.json() as { error: string };
  assert.equal(conflict.error, "slot already booked");

  // Slot must show as taken, and a third attempt must still conflict
  const slotsResp = await fetch(`${BASE}/api/slots`);
  const { slots } = await slotsResp.json() as { slots: Slot[] };
  const slot = slots.find((s) => s.id === free.id);
  assert.ok(slot?.taken, "winning booking should mark the slot taken");

  const third = await postBooking(free.id, "racer-c@example.com");
  assert.equal(third.status, 409);
});

test("concurrent POSTs for different slots get unique booking IDs", async () => {
  const slotsResp = await fetch(`${BASE}/api/slots`);
  const { slots } = await slotsResp.json() as { slots: Slot[] };
  const free = slots.filter((s) => !s.taken).slice(0, 2);
  assert.equal(free.length, 2, "expected at least two free slots");

  const [a, b] = await Promise.all([
    postBooking(free[0]!.id, "id-a@example.com"),
    postBooking(free[1]!.id, "id-b@example.com"),
  ]);

  assert.equal(a.status, 201);
  assert.equal(b.status, 201);

  const bookingA = await a.json() as Booking;
  const bookingB = await b.json() as Booking;
  assert.notEqual(bookingA.id, bookingB.id, "booking IDs must be unique across concurrent creates");
  assert.deepEqual(
    [bookingA.slotId, bookingB.slotId].sort(),
    [free[0]!.id, free[1]!.id].sort(),
  );
});

test("POST /api/bookings rejects missing name and invalid email", async () => {
  const free = await freeSlot();

  const missingName = await fetch(`${BASE}/api/bookings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      slotId: free.id,
      customerName: "  ",
      customerEmail: "ok@example.com",
      customerPhone: "",
    }),
  });
  assert.equal(missingName.status, 400);
  assert.equal((await missingName.json() as { error: string }).error, "customerName is required");

  const badEmail = await fetch(`${BASE}/api/bookings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      slotId: free.id,
      customerName: "Test User",
      customerEmail: "not-an-email",
      customerPhone: "",
    }),
  });
  assert.equal(badEmail.status, 400);
  assert.equal((await badEmail.json() as { error: string }).error, "valid customerEmail is required");
});

test("POST /api/bookings responds without artificial delay", async () => {
  const free = await freeSlot();
  const started = Date.now();
  const r = await postBooking(free.id, `fast-${Date.now()}@example.com`);
  const elapsed = Date.now() - started;
  assert.equal(r.status, 201);
  assert.ok(elapsed < 150, `expected fast response, took ${elapsed}ms`);
});

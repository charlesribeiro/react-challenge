import express from "express";
import type { Request, Response } from "express";

// ============================================================
//  Booking service — tiny appointment scheduler
// ============================================================
//  GET  /api/slots                — list all slots (with availability)
//  POST /api/bookings             — book a slot
//  GET  /api/bookings/:id         — fetch a booking
// ============================================================

type Slot = {
  id: string;
  // ISO datetime (UTC) when the slot starts
  startsAt: string;
  durationMinutes: number;
};

type Booking = {
  id: string;
  slotId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  createdAt: string;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// In-memory data ---------------------------------------------------------

let slots: Slot[] = generateSlots();
let slotsDay = utcDayKey(new Date());
const bookings: Booking[] = [];
let nextBookingId = 1;

function utcDayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function generateSlots(): Slot[] {
  // 24 slots, one per hour starting today 00:00 UTC
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const out: Slot[] = [];
  for (let i = 0; i < 24; i++) {
    const dt = new Date(start.getTime() + i * 60 * 60 * 1000);
    out.push({
      id: "s" + (i + 1),
      startsAt: dt.toISOString(),
      durationMinutes: 60,
    });
  }
  return out;
}

/** Rebuild today's catalog after UTC midnight; clear stale same-id bookings. */
function ensureCurrentDaySlots(): void {
  const day = utcDayKey(new Date());
  if (day === slotsDay) return;
  slots = generateSlots();
  slotsDay = day;
  bookings.length = 0;
}

// Routes -----------------------------------------------------------------

const app = express();
app.use(express.json());

app.get("/api/slots", (_req: Request, res: Response) => {
  ensureCurrentDaySlots();
  const taken = new Set(bookings.map((b) => b.slotId));
  const nowIso = new Date().toISOString();
  const available = slots
    .filter((s) => s.startsAt > nowIso)
    .map((s) => ({ ...s, taken: taken.has(s.id) }));
  res.json({ slots: available });
});

app.post("/api/bookings", (req: Request, res: Response) => {
  ensureCurrentDaySlots();
  const { slotId, customerName, customerEmail, customerPhone } = req.body ?? {};

  console.log("[bookings] new booking request:", { slotId });

  if (typeof slotId !== "string" || !slotId) {
    return res.status(400).json({ error: "slotId and customerEmail are required" });
  }
  if (typeof customerName !== "string" || !customerName.trim()) {
    return res.status(400).json({ error: "customerName is required" });
  }
  if (typeof customerEmail !== "string" || !EMAIL_RE.test(customerEmail)) {
    return res.status(400).json({ error: "valid customerEmail is required" });
  }

  const slot = slots.find((s) => s.id === slotId);
  if (!slot) return res.status(404).json({ error: "slot not found" });
  if (slot.startsAt <= new Date().toISOString()) {
    return res.status(400).json({ error: "slot is in the past" });
  }

  // Reserve synchronously so concurrent requests can't both pass the check
  // before either write lands (check-then-act race with delayed push).
  const alreadyBooked = bookings.some((b) => b.slotId === slotId);
  if (alreadyBooked) {
    return res.status(409).json({ error: "slot already booked" });
  }

  const booking: Booking = {
    id: "b" + nextBookingId++,
    slotId,
    customerName: customerName.trim(),
    customerEmail,
    customerPhone: typeof customerPhone === "string" ? customerPhone : "",
    createdAt: new Date().toISOString(),
  };
  bookings.push(booking);
  res.status(201).json(booking);
});

app.get("/api/bookings/:id", (req: Request, res: Response) => {
  const b = bookings.find((x) => x.id === req.params.id);
  return b ? res.json(b) : res.status(404).json({ error: "booking not found" });
});

const PORT = 3000;
app.listen(PORT, () => console.log(`booking server listening on :${PORT}`));

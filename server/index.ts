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

// In-memory data ---------------------------------------------------------

const slots: Slot[] = generateSlots();
const bookings: Booking[] = [];
let nextBookingId = 1;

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

// Routes -----------------------------------------------------------------

const app = express();
app.use(express.json());

app.get("/api/slots", (_req: Request, res: Response) => {
  const taken = new Set(bookings.map((b) => b.slotId));
  // Compare full ISO timestamps so elapsed hours today are excluded
  const nowIso = new Date().toISOString();
  const available = slots
    .filter((s) => s.startsAt > nowIso)
    .map((s) => ({ ...s, taken: taken.has(s.id) }));
  res.json({ slots: available });
});

app.post("/api/bookings", (req: Request, res: Response) => {
  const { slotId, customerName, customerEmail, customerPhone } = req.body ?? {};

  console.log("[bookings] new booking request:", JSON.stringify(req.body));

  if (!slotId || !customerEmail) {
    return res.status(400).json({ error: "slotId and customerEmail are required" });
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
    customerName: customerName ?? "",
    customerEmail,
    customerPhone: customerPhone ?? "",
    createdAt: new Date().toISOString(),
  };
  bookings.push(booking);

  // Simulate DB write latency on the response only — slot is already held
  setTimeout(() => {
    res.status(201).json(booking);
  }, 200);
});

app.get("/api/bookings/:id", (req: Request, res: Response) => {
  const b = bookings.find((x) => x.id === req.params.id);
  return b ? res.json(b) : res.status(404).end();
});

const PORT = 3000;
app.listen(PORT, () => console.log(`booking server listening on :${PORT}`));

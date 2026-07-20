import type { Slot, Booking } from "./types";

/** True when the slot start is strictly after `now` (ISO-comparable UTC strings). */
export function isUpcomingSlot(startsAtIso: string, now: Date = new Date()): boolean {
  return startsAtIso > now.toISOString();
}

export async function fetchSlots(): Promise<Slot[]> {
  const r = await fetch("/api/slots");
  const data = await r.json();
  // Defense in depth if the API ever returns elapsed slots
  return (data.slots as Slot[]).filter((s) => isUpcomingSlot(s.startsAt));
}

export async function createBooking(input: {
  slotId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
}): Promise<Booking> {
  const r = await fetch("/api/bookings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!r.ok) {
    const err = await r.json().catch(() => ({}));
    throw new Error(err.error ?? "booking failed");
  }
  return r.json();
}

export function formatSlot(startsAtIso: string): string {
  // Parse the full ISO string (including Z) so UTC instants convert to local correctly
  const d = new Date(startsAtIso);
  return d.toLocaleString(undefined, { timeZoneName: "short" });
}

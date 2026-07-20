import type { Slot, Booking } from "./types";

/** True when the slot start is strictly after `now` (ISO-comparable UTC strings). */
export function isUpcomingSlot(startsAtIso: string, now: Date = new Date()): boolean {
  return startsAtIso > now.toISOString();
}

export async function fetchSlots(): Promise<Slot[]> {
  const r = await fetch("/api/slots");
  if (!r.ok) {
    throw new Error("failed to load slots");
  }
  const data: unknown = await r.json();
  const slots =
    typeof data === "object" &&
    data !== null &&
    "slots" in data &&
    Array.isArray((data as { slots: unknown }).slots)
      ? ((data as { slots: Slot[] }).slots)
      : [];
  // Defense in depth if the API ever returns elapsed slots
  return slots.filter((s) => isUpcomingSlot(s.startsAt));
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
    const err: unknown = await r.json().catch(() => ({}));
    const message =
      typeof err === "object" &&
      err !== null &&
      "error" in err &&
      typeof (err as { error: unknown }).error === "string"
        ? (err as { error: string }).error
        : "booking failed";
    throw new Error(message);
  }
  return r.json() as Promise<Booking>;
}

export function formatSlot(startsAtIso: string): string {
  // Parse the full ISO string (including Z) so UTC instants convert to local correctly
  const d = new Date(startsAtIso);
  return d.toLocaleString(undefined, { timeZoneName: "short" });
}

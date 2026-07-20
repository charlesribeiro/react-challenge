import { useEffect, useRef, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { fetchSlots, createBooking, formatSlot } from "./api";
import type { Slot } from "./types";

const POLL_MS = 30_000;

function App() {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selected, setSelected] = useState<Slot | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const selectedRef = useRef(selected);
  const submittingRef = useRef(submitting);

  useEffect(() => {
    selectedRef.current = selected;
    submittingRef.current = submitting;
  }, [selected, submitting]);

  function applySlots(next: Slot[]) {
    setSlots(next);
    const prev = selectedRef.current;
    if (!prev || submittingRef.current) return;
    const latest = next.find((s) => s.id === prev.id);
    if (!latest || latest.taken) {
      setSelected(null);
      if (latest?.taken) {
        setMessage({
          kind: "err",
          text: "That slot was just booked. Please pick another.",
        });
      }
    }
  }

  async function refresh() {
    const next = await fetchSlots();
    applySlots(next);
    setLoadError(null);
    return next;
  }

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const next = await fetchSlots();
        if (cancelled) return;
        applySlots(next);
        setLoadError(null);
      } catch (err) {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : "failed to load slots");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    const pollId = window.setInterval(() => {
      void load();
    }, POLL_MS);

    function onFocus() {
      void load();
    }
    function onVisibility() {
      if (document.visibilityState === "visible") void load();
    }

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      window.clearInterval(pollId);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selected || submitting) return;
    setSubmitting(true);
    setMessage(null);
    try {
      setSlots((prev) =>
        prev.map((s) => (s.id === selected.id ? { ...s, taken: true } : s)),
      );

      const b = await createBooking({
        slotId: selected.id,
        customerName: name,
        customerEmail: email,
        customerPhone: phone,
      });
      setMessage({
        kind: "ok",
        text: `Booked! Confirmation: ${b.id} at ${formatSlot(selected.startsAt)}`,
      });
      setSelected(null);
      setName("");
      setEmail("");
      setPhone("");
      await refresh();
    } catch (err) {
      try {
        await refresh();
      } catch {
        // keep prior slots if re-fetch fails; booking error still shown
      }
      setMessage({ kind: "err", text: err instanceof Error ? err.message : "booking failed" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <h1>Book a session</h1>

      {loading && <p role="status">Loading slots…</p>}

      {loadError && (
        <p className="err" role="alert">
          {loadError}{" "}
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setLoadError(null);
              void fetchSlots()
                .then((next) => {
                  applySlots(next);
                  setLoadError(null);
                })
                .catch((err: unknown) => {
                  setLoadError(err instanceof Error ? err.message : "failed to load slots");
                })
                .finally(() => setLoading(false));
            }}
          >
            Retry
          </button>
        </p>
      )}

      {!loading && !loadError && (
        <p>{slots.length} slots loaded</p>
      )}

      <div>
        {slots.map((s) => (
          <div key={s.id} className={"slot" + (s.taken ? " taken" : "")}>
            <span>{formatSlot(s.startsAt)} ({s.durationMinutes} min)</span>
            <button
              type="button"
              disabled={s.taken || submitting}
              onClick={() => {
                setSelected(s);
                setMessage(null);
              }}
            >
              {s.taken ? "Booked" : "Choose"}
            </button>
          </div>
        ))}
      </div>

      {selected && (
        <form onSubmit={onSubmit}>
          <h2>You picked {formatSlot(selected.startsAt)}</h2>
          <label htmlFor="customer-name">Name</label>
          <input
            id="customer-name"
            name="name"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <label htmlFor="customer-email">Email</label>
          <input
            id="customer-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <label htmlFor="customer-phone">Phone</label>
          <input
            id="customer-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <button type="submit" disabled={submitting}>
            {submitting ? "Booking…" : "Confirm booking"}
          </button>
        </form>
      )}

      <div aria-live="polite" aria-atomic="true">
        {message && (
          <p className={message.kind} role={message.kind === "err" ? "alert" : "status"}>
            {message.text}
          </p>
        )}
      </div>
    </div>
  );
}

const root = createRoot(document.getElementById("root")!);
root.render(<App />);

import { useEffect, useMemo, useState } from 'react';
import { Check, Clock, Timer, X } from 'lucide-react';
import { formatCountdown, formatSlotRange } from '../lib/format';
import Spinner from './Spinner.jsx';

/**
 * BookingModal — presentational.
 *
 * The hold lifecycle (create/extend/shrink/release/confirm) lives on the
 * DashboardPage. This component just renders the current `activeHold` and
 * emits callbacks for user intents. That means StrictMode's double-mount in
 * development can never trigger a double-hold (the fix for the "stuck loader"
 * / orphan-hold bug reported by QA).
 */
export default function BookingModal({
  room,
  activeHold,
  daySlots,
  error,
  busy = false,
  confirming = false,
  confirmed = false,
  onExtend,
  onShrink,
  onConfirm,
  onCancel,
}) {
  const primarySlot = activeHold?.primarySlot;
  const heldStarts = useMemo(
    () => new Set(activeHold?.slots.map((s) => s.slotStart) ?? []),
    [activeHold],
  );

  const extensionCandidates = useMemo(() => {
    if (!primarySlot || !daySlots) return [];
    const startIdx = daySlots.findIndex((s) => s.slotStart === primarySlot.slotStart);
    if (startIdx === -1) return [];
    const out = [];
    for (let i = startIdx + 1; i < daySlots.length; i += 1) {
      const s = daySlots[i];
      if (s.status === 'Available' || heldStarts.has(s.slotStart)) {
        out.push(s);
      } else {
        break;
      }
    }
    return out;
  }, [daySlots, primarySlot, heldStarts]);

  const heldUntilTs = activeHold ? new Date(activeHold.heldUntil).getTime() : null;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!heldUntilTs) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [heldUntilTs]);

  const msLeft = heldUntilTs ? Math.max(0, heldUntilTs - now) : 0;
  const expired = heldUntilTs !== null && msLeft === 0;

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape' && !confirming && !confirmed) onCancel();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel, confirming, confirmed]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget && !confirming && !confirmed) onCancel();
      }}
    >
      <div className="card w-full max-w-lg overflow-hidden">
        <header className="flex items-start justify-between border-b border-slate-100 px-6 py-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              New Booking
            </p>
            <h3 className="mt-1 text-lg font-semibold text-slate-900">{room.name}</h3>
            {room.location && <p className="text-sm text-slate-500">{room.location}</p>}
          </div>
          <button
            className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
            onClick={onCancel}
            disabled={confirming || confirmed}
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="space-y-5 px-6 py-5">
          {primarySlot && (
            <div className="flex items-center gap-3 rounded-xl bg-indigo-50 px-4 py-3">
              <Clock className="h-5 w-5 text-indigo-600" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-indigo-900">
                  {formatSlotRange(primarySlot.slotStart, primarySlot.slotEnd)}
                </p>
                <p className="text-xs text-indigo-700">Primary slot</p>
              </div>
              {heldUntilTs && !expired && (
                <div className="flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-indigo-700 shadow-sm">
                  <Timer className="h-3.5 w-3.5" />
                  {formatCountdown(msLeft)}
                </div>
              )}
            </div>
          )}

          {expired && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Your hold expired. Please close this dialog and try again.
            </div>
          )}

          {extensionCandidates.length > 0 && !expired && (
            <div>
              <p className="text-sm font-semibold text-slate-900">Extend booking</p>
              <p className="mt-0.5 text-xs text-slate-500">
                Add contiguous free slots to this session.
              </p>
              <ul className="mt-3 space-y-1.5">
                {extensionCandidates.map((slot) => {
                  const checked = heldStarts.has(slot.slotStart);
                  return (
                    <li key={slot.slotStart}>
                      <label
                        className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors ${
                          checked
                            ? 'border-indigo-200 bg-indigo-50'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          checked={checked}
                          disabled={busy}
                          onChange={(e) => {
                            if (e.target.checked) onExtend(slot);
                            else onShrink(slot);
                          }}
                        />
                        <span className="flex-1 text-sm font-medium text-slate-800">
                          {formatSlotRange(slot.slotStart, slot.slotEnd)}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          {confirmed && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              <Check className="h-4 w-4" /> Booking confirmed.
            </div>
          )}
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50 px-6 py-4">
          <button className="btn-ghost" onClick={onCancel} disabled={confirming || confirmed}>
            Cancel
          </button>
          <button
            className="btn-primary"
            onClick={onConfirm}
            disabled={!activeHold || expired || confirming || confirmed}
          >
            {confirming && <Spinner className="h-4 w-4" />}
            {confirmed
              ? 'Confirmed'
              : `Confirm (${activeHold?.slots.length || 0} slot${(activeHold?.slots.length || 0) === 1 ? '' : 's'})`}
          </button>
        </footer>
      </div>
    </div>
  );
}

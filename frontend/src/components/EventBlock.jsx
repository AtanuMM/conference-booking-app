import { formatSlotRange } from '../lib/format';

const STYLES = {
  Confirmed:
    'border-slate-300 bg-slate-100 text-slate-700',
  Mine: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  Held: 'border-amber-300 bg-amber-50 text-amber-900',
  HeldByMe: 'border-indigo-300 bg-indigo-50 text-indigo-900',
};

export default function EventBlock({ event, topPx, heightPx, onClick }) {
  const variant =
    event.status === 'Held'
      ? event.mine
        ? 'HeldByMe'
        : 'Held'
      : event.mine
        ? 'Mine'
        : 'Confirmed';
  const clickable = event.status === 'Confirmed' && Boolean(onClick);
  const bookedBy = event.bookedBy?.displayName;

  return (
    <button
      type="button"
      onClick={clickable ? () => onClick(event) : undefined}
      disabled={!clickable}
      style={{ top: topPx, height: heightPx }}
      className={`group absolute left-1 right-1 overflow-hidden rounded-lg border px-2 py-1.5 text-left shadow-sm transition-shadow ${STYLES[variant]} ${
        clickable ? 'cursor-pointer hover:shadow-md' : 'cursor-default'
      }`}
    >
      <div className="flex flex-col gap-0.5">
        <span className="truncate text-[11px] font-semibold uppercase tracking-wide opacity-75">
          {formatSlotRange(event.slotStart, event.slotEnd)}
        </span>
        <span className="truncate text-xs font-semibold">
          {variant === 'Held' && 'Pending hold'}
          {variant === 'HeldByMe' && 'Your pending hold'}
          {variant === 'Confirmed' && (bookedBy || 'Booked')}
          {variant === 'Mine' && (bookedBy ? `${bookedBy} (you)` : 'Your booking')}
        </span>
      </div>
    </button>
  );
}

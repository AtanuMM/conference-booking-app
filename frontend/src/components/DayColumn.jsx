import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { ROW_H, OPEN_HOUR, HOURS, slotHourOffset, mergeEvents } from './calendar-grid';
import { isSameIsoDate } from '../lib/format';
import EventBlock from './EventBlock.jsx';

/**
 * A single day's column: 12 stacked clickable hour cells and any event blocks
 * absolutely positioned on top. Used by both Day and Week views.
 */
export default function DayColumn({ dateStr, slots, onBookSlot, onOpenDetails, showNowLine = true }) {
  const events = mergeEvents(slots || []);

  return (
    <div
      className="relative border-l border-slate-200 bg-white"
      style={{ height: ROW_H * HOURS }}
    >
      {Array.from({ length: HOURS }).map((_, i) => {
        const slot = slots?.[i];
        const isAvailable = slot?.status === 'Available';
        return (
          <button
            key={i}
            type="button"
            disabled={!isAvailable}
            onClick={() => isAvailable && onBookSlot?.(slot)}
            className={`group flex w-full items-start justify-end border-b border-slate-100 px-2 py-1 text-[11px] transition-colors ${
              isAvailable
                ? 'cursor-pointer hover:bg-indigo-50'
                : 'cursor-default bg-slate-50/40'
            }`}
            style={{ height: ROW_H }}
          >
            {isAvailable && (
              <span className="invisible flex items-center gap-1 rounded bg-white/95 px-1.5 py-0.5 text-indigo-700 shadow-sm group-hover:visible">
                <Plus className="h-3 w-3" /> Book
              </span>
            )}
          </button>
        );
      })}

      {events.map((ev) => {
        const top = slotHourOffset(ev.slotStart) * ROW_H + 2;
        const height = ev.hours * ROW_H - 4;
        return (
          <EventBlock
            key={`${ev.groupId}-${ev.slotStart}`}
            event={ev}
            topPx={top}
            heightPx={height}
            onClick={onOpenDetails}
          />
        );
      })}

      {showNowLine && <NowLine dateStr={dateStr} />}
    </div>
  );
}

function NowLine({ dateStr }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  const iso = now.toISOString();
  if (!isSameIsoDate(iso, dateStr)) return null;
  const h = now.getHours() + now.getMinutes() / 60;
  if (h < OPEN_HOUR || h > OPEN_HOUR + HOURS) return null;
  const top = (h - OPEN_HOUR) * ROW_H;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute left-0 right-0"
      style={{ top }}
    >
      <div className="relative">
        <span className="absolute -left-1 -top-1.5 block h-3 w-3 rounded-full bg-rose-500" />
        <span className="block h-px w-full bg-rose-500" />
      </div>
    </div>
  );
}

import { useEffect, useRef } from 'react';
import TimeGutter from './TimeGutter.jsx';
import DayColumn from './DayColumn.jsx';
import { ROW_H } from './calendar-grid';
import { formatDayName, formatDayNumber } from '../lib/format';

export default function DayCalendar({ dateStr, slots, onBookSlot, onOpenDetails, loading }) {
  const scrollRef = useRef(null);
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [dateStr]);

  const isToday = isTodayLocal(dateStr);

  return (
    <div className="mx-auto w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex border-b border-slate-200 px-0">
        <div className="w-16 shrink-0" />
        <div className="flex-1 px-3 py-3 text-left">
          <div
            className={`text-xs font-semibold uppercase tracking-wide ${
              isToday ? 'text-indigo-600' : 'text-slate-500'
            }`}
          >
            {formatDayName(dateStr)}
          </div>
          <div
            className={`text-2xl font-semibold ${
              isToday ? 'text-indigo-700' : 'text-slate-900'
            }`}
          >
            {formatDayNumber(dateStr)}
          </div>
        </div>
      </div>
      <div
        ref={scrollRef}
        style={{ height: ROW_H * 8 }}
        className="relative flex overflow-y-auto"
      >
        <TimeGutter />
        <div className="flex-1">
          <DayColumn
            dateStr={dateStr}
            slots={slots}
            onBookSlot={onBookSlot}
            onOpenDetails={onOpenDetails}
          />
        </div>
        {loading && (
          <div className="pointer-events-none absolute inset-0 flex items-start justify-center bg-white/40 pt-6 text-xs text-slate-500">
            Refreshing…
          </div>
        )}
      </div>
    </div>
  );
}

function isTodayLocal(dateStr) {
  const n = new Date();
  const y = n.getFullYear();
  const m = String(n.getMonth() + 1).padStart(2, '0');
  const d = String(n.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}` === dateStr;
}

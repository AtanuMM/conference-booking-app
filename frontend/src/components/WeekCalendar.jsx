import TimeGutter from './TimeGutter.jsx';
import DayColumn from './DayColumn.jsx';
import { ROW_H } from './calendar-grid';
import { formatDayName, formatDayNumber } from '../lib/format';

export default function WeekCalendar({ days, onBookSlot, onOpenDetails, loading }) {
  return (
    <div className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex border-b border-slate-200">
        <div className="w-16 shrink-0" />
        {days.map((d) => {
          const isToday = isTodayLocal(d.date);
          return (
            <div
              key={d.date}
              className="flex-1 px-2 py-3 text-center"
            >
              <div
                className={`text-xs font-semibold uppercase tracking-wide ${
                  isToday ? 'text-indigo-600' : 'text-slate-500'
                }`}
              >
                {formatDayName(d.date)}
              </div>
              <div
                className={`mt-0.5 inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${
                  isToday ? 'bg-indigo-600 text-white' : 'text-slate-900'
                }`}
              >
                {formatDayNumber(d.date)}
              </div>
            </div>
          );
        })}
      </div>
      <div
        style={{ height: ROW_H * 8 }}
        className="relative flex overflow-y-auto"
      >
        <TimeGutter />
        <div className="flex flex-1">
          {days.map((d) => (
            <div key={d.date} className="flex-1 min-w-0">
              <DayColumn
                dateStr={d.date}
                slots={d.slots}
                onBookSlot={onBookSlot}
                onOpenDetails={onOpenDetails}
              />
            </div>
          ))}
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

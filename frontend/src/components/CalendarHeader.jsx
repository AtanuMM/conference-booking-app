import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react';
import { formatMonthYear } from '../lib/format';

export default function CalendarHeader({
  view,
  onViewChange,
  date,
  onDateChange,
  onToday,
  onPrev,
  onNext,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <div className="flex items-center gap-2">
        <button type="button" onClick={onToday} className="btn-ghost">
          Today
        </button>
        <div className="flex items-center">
          <button
            type="button"
            aria-label="Previous"
            onClick={onPrev}
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Next"
            onClick={onNext}
            className="ml-1 rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <div className="ml-1 text-base font-semibold text-slate-900">
          {formatMonthYear(date)}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <label className="relative flex items-center text-sm text-slate-600">
          <CalendarIcon className="pointer-events-none absolute left-2 h-4 w-4 text-slate-400" />
          <input
            type="date"
            value={date}
            onChange={(e) => onDateChange(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </label>

        <div className="inline-flex overflow-hidden rounded-lg border border-slate-200 bg-white p-0.5 text-sm">
          <ViewButton active={view === 'day'} onClick={() => onViewChange('day')}>
            Day
          </ViewButton>
          <ViewButton active={view === 'week'} onClick={() => onViewChange('week')}>
            Week
          </ViewButton>
        </div>
      </div>
    </div>
  );
}

function ViewButton({ active, children, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
        active ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-50'
      }`}
    >
      {children}
    </button>
  );
}

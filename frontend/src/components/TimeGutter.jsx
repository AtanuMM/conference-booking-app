import { ROW_H, OPEN_HOUR, HOURS } from './calendar-grid';

/** Right-aligned time gutter rendered once per calendar view. */
export default function TimeGutter() {
  return (
    <div className="w-16 shrink-0" style={{ height: ROW_H * HOURS }}>
      {Array.from({ length: HOURS + 1 }).map((_, i) => {
        const hour = OPEN_HOUR + i;
        const label = formatHour(hour);
        return (
          <div
            key={i}
            className="relative flex justify-end pr-2 text-[11px] font-medium text-slate-400"
            style={{ height: i === HOURS ? 0 : ROW_H }}
          >
            <span className="-translate-y-1.5">{label}</span>
          </div>
        );
      })}
    </div>
  );
}

function formatHour(h) {
  const d = new Date();
  d.setHours(h, 0, 0, 0);
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

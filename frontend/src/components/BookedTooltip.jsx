import { X } from 'lucide-react';
import { formatSlotRange } from '../lib/format';
import Avatar from './Avatar.jsx';

export default function BookedTooltip({ slot, onClose }) {
  if (!slot) return null;
  const user = slot.bookedBy;
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/30 p-4" onClick={onClose}>
      <div
        className="card w-full max-w-sm p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Slot</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {formatSlotRange(slot.slotStart, slot.slotEnd)}
            </p>
          </div>
          <button
            className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            onClick={onClose}
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-4 flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-3">
          <Avatar user={user} size={40} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">
              Booked by: {user?.displayName || 'Unknown'}
            </p>
            {user?.email && <p className="truncate text-xs text-slate-500">{user.email}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

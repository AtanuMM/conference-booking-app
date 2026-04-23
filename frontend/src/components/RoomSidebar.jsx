import { DoorOpen, MapPin, Users } from 'lucide-react';

export default function RoomSidebar({ rooms, activeRoomId, onSelect, loading }) {
  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-5 py-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Rooms</p>
        <h2 className="mt-1 text-base font-semibold text-slate-900">Available spaces</h2>
      </div>
      <div className="flex-1 overflow-y-auto p-3">
        {loading && (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        )}
        {!loading &&
          rooms?.map((room) => {
            const active = room.id === activeRoomId;
            return (
              <button
                key={room.id}
                onClick={() => onSelect(room.id)}
                className={`mb-2 flex w-full items-start gap-3 rounded-xl border px-3 py-3 text-left transition-colors ${
                  active
                    ? 'border-indigo-200 bg-indigo-50'
                    : 'border-transparent hover:border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div
                  className={`mt-0.5 flex h-9 w-9 items-center justify-center rounded-lg ${
                    active ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <DoorOpen className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900">{room.name}</p>
                  {room.location && (
                    <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-500">
                      <MapPin className="h-3 w-3" />
                      {room.location}
                    </p>
                  )}
                  <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                    <Users className="h-3 w-3" />
                    Seats {room.capacity}
                  </p>
                </div>
              </button>
            );
          })}
        {!loading && rooms?.length === 0 && (
          <p className="px-3 py-6 text-sm text-slate-500">No rooms configured yet.</p>
        )}
      </div>
    </aside>
  );
}

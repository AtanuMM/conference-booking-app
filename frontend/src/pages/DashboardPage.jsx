import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarClock, LogOut } from 'lucide-react';
import { useRooms } from '../hooks/useRooms';
import { useSlots } from '../hooks/useSlots';
import { useSlotsRange } from '../hooks/useSlotsRange';
import { useConfirm, useHold, useRelease } from '../hooks/useBookingMutations';
import { useAuth } from '../auth/AuthContext';
import {
  addDaysIsoDate,
  isoWeekStart,
  rangeDates,
  todayLocalIsoDate,
} from '../lib/format';
import { releaseBeacon } from '../api/client';
import RoomSidebar from '../components/RoomSidebar.jsx';
import BookingModal from '../components/BookingModal.jsx';
import BookedTooltip from '../components/BookedTooltip.jsx';
import Avatar from '../components/Avatar.jsx';
import CalendarHeader from '../components/CalendarHeader.jsx';
import DayCalendar from '../components/DayCalendar.jsx';
import WeekCalendar from '../components/WeekCalendar.jsx';

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const roomsQ = useRooms();
  const rooms = roomsQ.data;

  const [activeRoomId, setActiveRoomId] = useState(null);
  const [date, setDate] = useState(() => todayLocalIsoDate());
  const [view, setView] = useState('week');
  const [tooltipSlot, setTooltipSlot] = useState(null);
  const [activeHold, setActiveHold] = useState(null);
  const [holdError, setHoldError] = useState(null);
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    if (!activeRoomId && rooms?.length) setActiveRoomId(rooms[0].id);
  }, [rooms, activeRoomId]);

  const daySlotsQ = useSlots(activeRoomId, date);
  const daySlots = daySlotsQ.data?.slots ?? [];

  const weekStart = useMemo(() => isoWeekStart(date), [date]);
  const weekEnd = useMemo(() => addDaysIsoDate(weekStart, 6), [weekStart]);
  const weekQ = useSlotsRange(
    view === 'week' ? activeRoomId : null,
    view === 'week' ? weekStart : null,
    view === 'week' ? weekEnd : null,
  );

  // Ensure every day in the week view gets a row even before the API responds
  // or for dates with no bookings.
  const weekDays = useMemo(() => {
    const dates = rangeDates(weekStart, 7);
    const byDate = new Map((weekQ.data?.days ?? []).map((d) => [d.date, d.slots]));
    return dates.map((d) => ({ date: d, slots: byDate.get(d) ?? [] }));
  }, [weekStart, weekQ.data]);

  const activeRoom = useMemo(
    () => rooms?.find((r) => r.id === activeRoomId) ?? null,
    [rooms, activeRoomId],
  );

  const holdMut = useHold(activeRoomId);
  const confirmMut = useConfirm(activeRoomId);
  const releaseMut = useRelease(activeRoomId);

  // --- Hold lifecycle ----------------------------------------------------

  const handleBookSlot = useCallback(
    async (slot, slotsForDay) => {
      if (activeHold) return;
      setHoldError(null);
      setConfirmed(false);
      try {
        const data = await holdMut.mutateAsync({ slots: [slot.slotStart] });
        setActiveHold({
          groupId: data.groupId,
          heldUntil: data.heldUntil,
          slots: data.holds.map((h) => ({ slotStart: h.slotStart, slotEnd: h.slotEnd })),
          primarySlot: { slotStart: slot.slotStart, slotEnd: slot.slotEnd },
          // Freeze the day's slot grid at open-time so the modal's extension
          // candidates don't twitch if an adjacent slot is taken mid-hold.
          daySlots: slotsForDay || [],
        });
      } catch (err) {
        setHoldError(err.message || 'Could not hold this slot — it may have just been taken.');
        // Leave the modal closed; the error is shown inline as a toast below.
      }
    },
    [activeHold, holdMut],
  );

  const handleDayBookSlot = useCallback(
    (slot) => handleBookSlot(slot, daySlots),
    [handleBookSlot, daySlots],
  );

  const handleWeekBookSlot = useCallback(
    (slot) => {
      const dateStr = isoToLocalDateStr(slot.slotStart);
      const wd = weekDays.find((d) => d.date === dateStr);
      handleBookSlot(slot, wd?.slots ?? []);
    },
    [handleBookSlot, weekDays],
  );

  const handleExtendHold = useCallback(
    async (slot) => {
      if (!activeHold) return;
      setHoldError(null);
      try {
        const data = await holdMut.mutateAsync({
          groupId: activeHold.groupId,
          slots: [slot.slotStart],
        });
        setActiveHold((prev) =>
          prev && {
            ...prev,
            heldUntil: data.heldUntil,
            slots: data.holds.map((h) => ({ slotStart: h.slotStart, slotEnd: h.slotEnd })),
          },
        );
      } catch (err) {
        setHoldError(err.message || 'Could not extend — that slot may have just been taken.');
      }
    },
    [activeHold, holdMut],
  );

  const handleShrinkHold = useCallback(
    async (slot) => {
      if (!activeHold) return;
      setHoldError(null);
      try {
        await releaseMut.mutateAsync({
          groupId: activeHold.groupId,
          slots: [slot.slotStart],
        });
        setActiveHold((prev) =>
          prev && {
            ...prev,
            slots: prev.slots.filter((s) => s.slotStart !== slot.slotStart),
          },
        );
      } catch (err) {
        setHoldError(err.message || 'Could not drop that slot.');
      }
    },
    [activeHold, releaseMut],
  );

  const handleConfirm = useCallback(async () => {
    if (!activeHold) return;
    setHoldError(null);
    try {
      await confirmMut.mutateAsync({ groupId: activeHold.groupId });
      setConfirmed(true);
      setTimeout(() => {
        setActiveHold(null);
        setConfirmed(false);
      }, 800);
    } catch (err) {
      setHoldError(err.message || 'Could not confirm booking.');
    }
  }, [activeHold, confirmMut]);

  // One single `cancelHold` path for every close trigger: Cancel button, ESC,
  // backdrop click, route change, and `beforeunload`. Keeps holds from getting
  // stranded (the bug QA reported: closing the modal left the slot on hold
  // for every other user until the 5-minute TTL swept it).
  const cancelHold = useCallback(
    async (reason = 'user-cancel') => {
      if (!activeHold) return;
      const groupId = activeHold.groupId;
      setActiveHold(null);
      setHoldError(null);
      if (reason === 'unload') {
        releaseBeacon(groupId);
      } else {
        try {
          await releaseMut.mutateAsync({ groupId });
        } catch {
          /* best-effort; TTL backstop will clean up */
        }
      }
    },
    [activeHold, releaseMut],
  );

  // `beforeunload` → release via `keepalive` fetch so the server sees it even
  // if the tab is closing. We also release on unmount (e.g. logout/nav).
  const activeHoldRef = useRef(activeHold);
  activeHoldRef.current = activeHold;
  useEffect(() => {
    function onUnload() {
      if (activeHoldRef.current) {
        releaseBeacon(activeHoldRef.current.groupId);
      }
    }
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      if (activeHoldRef.current) {
        releaseBeacon(activeHoldRef.current.groupId);
      }
    };
  }, []);

  // Room switch while a hold is active → release it first.
  useEffect(() => {
    if (activeHold) cancelHold('room-switch');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRoomId]);

  // --- Header handlers ---------------------------------------------------

  const handlePrev = () => setDate((d) => addDaysIsoDate(d, view === 'day' ? -1 : -7));
  const handleNext = () => setDate((d) => addDaysIsoDate(d, view === 'day' ? 1 : 7));
  const handleToday = () => setDate(todayLocalIsoDate());

  const busy = holdMut.isPending || releaseMut.isPending;

  return (
    <div className="flex h-screen flex-col">
      <TopBar user={user} onLogout={logout} />

      <div className="flex min-h-0 flex-1">
        <RoomSidebar
          rooms={rooms}
          activeRoomId={activeRoomId}
          onSelect={setActiveRoomId}
          loading={roomsQ.isLoading}
        />

        <main className="min-w-0 flex-1 overflow-y-auto bg-slate-50">
          <div className="mx-auto max-w-6xl px-6 py-8">
            <div className="flex flex-wrap items-end justify-between gap-4 pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                  Availability
                </p>
                <h1 className="mt-1 text-2xl font-semibold text-slate-900">
                  {activeRoom ? activeRoom.name : 'Select a room'}
                </h1>
                {activeRoom?.location && (
                  <p className="text-sm text-slate-500">{activeRoom.location}</p>
                )}
                {daySlotsQ.data?.venueTimezone && (
                  <p className="mt-0.5 text-xs text-slate-400">
                    Times shown in your browser's timezone · Venue: {daySlotsQ.data.venueTimezone}
                  </p>
                )}
              </div>
            </div>

            <CalendarHeader
              view={view}
              onViewChange={setView}
              date={date}
              onDateChange={setDate}
              onPrev={handlePrev}
              onNext={handleNext}
              onToday={handleToday}
            />

            <div className="mt-4">
              {view === 'day' ? (
                <DayCalendar
                  dateStr={date}
                  slots={daySlots}
                  onBookSlot={handleDayBookSlot}
                  onOpenDetails={setTooltipSlot}
                  loading={daySlotsQ.isLoading || (daySlotsQ.isFetching && !daySlots.length)}
                />
              ) : (
                <WeekCalendar
                  days={weekDays}
                  onBookSlot={handleWeekBookSlot}
                  onOpenDetails={setTooltipSlot}
                  loading={weekQ.isLoading || (weekQ.isFetching && !weekQ.data)}
                />
              )}
            </div>

            {holdError && !activeHold && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {holdError}
              </div>
            )}

            <Legend />
          </div>
        </main>
      </div>

      {activeHold && activeRoom && (
        <BookingModal
          room={activeRoom}
          activeHold={activeHold}
          daySlots={activeHold.daySlots}
          busy={busy}
          confirming={confirmMut.isPending}
          confirmed={confirmed}
          error={holdError}
          onExtend={handleExtendHold}
          onShrink={handleShrinkHold}
          onConfirm={handleConfirm}
          onCancel={() => cancelHold('user-cancel')}
        />
      )}

      {tooltipSlot && <BookedTooltip slot={tooltipSlot} onClose={() => setTooltipSlot(null)} />}
    </div>
  );
}

function isoToLocalDateStr(iso) {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function TopBar({ user, onLogout }) {
  return (
    <header className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6 py-3">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
          <CalendarClock className="h-4 w-4" />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            MatrixMedia
          </p>
          <p className="text-sm font-semibold text-slate-900">Conference Rooms</p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Avatar user={user} size={32} />
        <div className="hidden text-right sm:block">
          <p className="text-sm font-semibold text-slate-900">{user?.displayName}</p>
          <p className="text-xs text-slate-500">{user?.email}</p>
        </div>
        <button className="btn-ghost" onClick={onLogout} title="Log out">
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">Log out</span>
        </button>
      </div>
    </header>
  );
}

function Legend() {
  const items = [
    { label: 'Available', dot: 'bg-indigo-500' },
    { label: 'On hold', dot: 'bg-amber-500' },
    { label: 'Booked', dot: 'bg-slate-400' },
    { label: 'Your booking', dot: 'bg-emerald-500' },
  ];
  return (
    <div className="mt-6 flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 shadow-sm">
      {items.map((i) => (
        <div key={i.label} className="flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${i.dot}`} />
          {i.label}
        </div>
      ))}
    </div>
  );
}

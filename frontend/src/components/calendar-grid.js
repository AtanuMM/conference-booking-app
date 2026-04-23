export const ROW_H = 64; // px per hour
export const OPEN_HOUR = 9;
export const CLOSE_HOUR = 21;
export const HOURS = CLOSE_HOUR - OPEN_HOUR; // 12 slots

/** Local-hour index of a slot inside the 09..20 window, as a fraction of hours. */
export function slotHourOffset(slotStartIso) {
  const d = new Date(slotStartIso);
  return d.getHours() - OPEN_HOUR + d.getMinutes() / 60;
}

/**
 * Collapse contiguous slots that share a `groupId` into single visual events.
 * A slot without a groupId (i.e. Available) is skipped. Returns an array of
 * `{ groupId, status, mine, bookedBy, startSlot, endSlot, hours }` where
 * `startSlot`/`endSlot` refer to the first and last slot of the merged run.
 */
export function mergeEvents(slots) {
  const events = [];
  let current = null;
  for (const s of slots) {
    if (s.status === 'Available') {
      if (current) {
        events.push(current);
        current = null;
      }
      continue;
    }
    if (current && current.groupId === s.groupId && current.endSlot.slotEnd === s.slotStart) {
      current.endSlot = s;
      current.hours += 1;
    } else {
      if (current) events.push(current);
      current = {
        groupId: s.groupId,
        status: s.status,
        mine: s.mine,
        bookedBy: s.bookedBy,
        startSlot: s,
        endSlot: s,
        hours: 1,
      };
    }
  }
  if (current) events.push(current);
  return events.map((e) => ({
    ...e,
    slotStart: e.startSlot.slotStart,
    slotEnd: e.endSlot.slotEnd,
  }));
}

import Room from '../models/Room.js';

const DESIRED_ROOMS = [
  {
    name: 'Conference Room 1',
    location: 'Stellaris Tower, 5th Floor, Matrix Media',
    capacity: 8,
  },
];

/**
 * Idempotent room reconciliation — runs on every boot.
 * Upserts each DESIRED_ROOMS entry and deactivates any other room that might
 * have been seeded previously (e.g. the original demo rooms). We deactivate
 * rather than delete so historical bookings that reference those rooms remain
 * valid; `listRooms` filters on `active: true` so the UI only shows the
 * current list.
 */
export async function seedRooms(logger) {
  for (const r of DESIRED_ROOMS) {
    await Room.updateOne(
      { name: r.name },
      { $set: { ...r, active: true } },
      { upsert: true },
    );
  }
  const desiredNames = DESIRED_ROOMS.map((r) => r.name);
  const deactivated = await Room.updateMany(
    { name: { $nin: desiredNames }, active: true },
    { $set: { active: false } },
  );
  logger.info(
    { kept: desiredNames, deactivated: deactivated.modifiedCount },
    'Rooms reconciled',
  );
}

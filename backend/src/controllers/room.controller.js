import Room from '../models/Room.js';
import { ok } from '../utils/response.js';

export async function listRooms(_request, reply) {
  const rooms = await Room.find({ active: true }).sort({ name: 1 });
  return reply.send(ok({ rooms: rooms.map((r) => r.toJSON()) }));
}

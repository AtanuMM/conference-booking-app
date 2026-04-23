import mongoose from 'mongoose';

export const BOOKING_STATUS = Object.freeze({
  HELD: 'Held',
  CONFIRMED: 'Confirmed',
});

const BookingSchema = new mongoose.Schema(
  {
    room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // A shared groupId ties together contiguous slots that belong to the same
    // "extended session" booking so confirm/release operate atomically.
    groupId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },

    slotStart: { type: Date, required: true },
    slotEnd: { type: Date, required: true },

    status: {
      type: String,
      enum: Object.values(BOOKING_STATUS),
      required: true,
    },

    // Populated only while Held. Null when Confirmed so the TTL index skips it.
    heldUntil: { type: Date, default: null },
  },
  { timestamps: true },
);

// Race-safe availability: only one active (Held or Confirmed) document can
// exist for a given (room, slotStart) pair. Concurrent inserts lose with
// E11000, which the service translates into a 409 SLOT_UNAVAILABLE response.
BookingSchema.index(
  { room: 1, slotStart: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: [BOOKING_STATUS.HELD, BOOKING_STATUS.CONFIRMED] },
    },
    name: 'uniq_active_room_slot',
  },
);

// TTL auto-release: Held documents set heldUntil=now+5m and MongoDB deletes
// them automatically once the timestamp is reached. Confirmed documents set
// heldUntil=null and are skipped by the TTL process.
BookingSchema.index(
  { heldUntil: 1 },
  { expireAfterSeconds: 0, name: 'ttl_held_until' },
);

BookingSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform(_doc, ret) {
    ret.id = ret._id.toString();
    delete ret._id;
  },
});

export default mongoose.models.Booking || mongoose.model('Booking', BookingSchema);

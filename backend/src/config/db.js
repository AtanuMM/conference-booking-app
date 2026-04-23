import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB(logger) {
  mongoose.set('strictQuery', true);

  mongoose.connection.on('error', (err) => {
    logger.error({ err }, 'MongoDB connection error');
  });
  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB disconnected');
  });

  await mongoose.connect(env.MONGO_URI, {
    serverSelectionTimeoutMS: 10_000,
  });
  logger.info({ uri: maskUri(env.MONGO_URI) }, 'MongoDB connected');

  // Ensure indexes (partial unique + TTL) match the model definitions.
  // Running this on boot keeps dev environments in sync with code.
  const { default: Booking } = await import('../models/Booking.js');
  const { default: User } = await import('../models/User.js');
  const { default: Room } = await import('../models/Room.js');
  await Promise.all([Booking.syncIndexes(), User.syncIndexes(), Room.syncIndexes()]);
  logger.info('Mongo indexes synced');
}

function maskUri(uri) {
  return uri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:***@');
}

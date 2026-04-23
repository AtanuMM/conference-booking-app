import mongoose from 'mongoose';
import { env } from '../config/env.js';

const UserSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      validate: {
        validator(v) {
          return v.endsWith('@' + env.ALLOWED_EMAIL_DOMAIN);
        },
        message: (props) => `Email must end with @${env.ALLOWED_EMAIL_DOMAIN}`,
      },
    },
    displayName: { type: String, required: true, trim: true },
    avatar: { type: String, default: '' },
  },
  { timestamps: true },
);

UserSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform(_doc, ret) {
    ret.id = ret._id.toString();
    delete ret._id;
  },
});

export default mongoose.models.User || mongoose.model('User', UserSchema);

import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    googleId: { type: String, unique: true, sparse: true },
    profilePicture: { type: String, default: '' },
    headline: { type: String, default: '', maxlength: 150 },
    bio: { type: String, default: '', maxlength: 1000 },
    authProvider: {
      type: String,
      enum: ['password', 'google', 'password+google'],
      required: true,
    },
    salt: { type: String, select: false },
    passwordHash: { type: String, select: false },
    role: { type: String, enum: ['reader', 'author', 'admin'], default: 'author' },
    status: { type: String, default: 'Active' },
    createdAt: { type: Date, default: Date.now },
    lastLoginDate: { type: Date, default: null },
  },
  {
    versionKey: false,
    id: false,
  }
);

export const User = mongoose.model('User', userSchema);

export function serializeUser(user) {
  const record = typeof user.toObject === 'function' ? user.toObject() : user;
  return {
    id: record.id,
    name: record.fullName,
    email: record.email,
    avatar: record.profilePicture || '',
    role: record.role,
    headline: record.headline || '',
    bio: record.bio || '',
    status: record.status,
    joinedDate: record.createdAt instanceof Date
      ? record.createdAt.toISOString()
      : record.createdAt,
  };
}

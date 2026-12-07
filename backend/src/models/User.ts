import bcrypt from 'bcryptjs';
import mongoose, { Document, Schema } from 'mongoose';
import { UserRole } from '../types/index.js';

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  googleId?: string;
  role: UserRole;
  department: string;
  status: 'active' | 'inactive';
  lastActiveAt: Date;
  comparePassword(candidate: string): Promise<boolean>;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    googleId: { type: String, unique: true, sparse: true },
    role: { type: String, enum: ['admin', 'agent', 'customer'], default: 'agent' },
    department: { type: String, default: 'Support' },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    lastActiveAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

userSchema.virtual('isActive').get(function () {
  return this.status === 'active';
});

userSchema.methods.comparePassword = function (candidate: string): Promise<boolean> {
  return bcrypt.compare(candidate, this.passwordHash);
};

userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.passwordHash;
  delete obj.googleId;
  return obj;
};

export const User = (mongoose.models.User as unknown as mongoose.Model<IUser>) ?? mongoose.model<IUser>('User', userSchema);

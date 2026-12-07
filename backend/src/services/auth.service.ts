import { randomBytes } from 'crypto';
import bcrypt from 'bcryptjs';
import { ApiError } from '../utils/ApiError.js';
import { User } from '../models/User.js';
import { publicUser } from '../utils/helpers.js';
import type { RegisterInput, LoginInput } from '../validators/auth.validator.js';
import { signToken, JwtPayload } from '../middleware/auth.js';
import { verifyGoogleIdToken } from './googleAuth.service.js';

const SALT_ROUNDS = 12;

export async function registerUser(input: RegisterInput) {
  // Admin accounts must be provisioned by an existing admin — never self-registered
  if (input.role === 'admin') {
    throw ApiError.forbidden('Admin accounts cannot be self-registered');
  }
  const existing = await User.findOne({ email: input.email.toLowerCase() });
  if (existing) {
    throw ApiError.conflict('An account with this email already exists');
  }
  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
  const user = await User.create({
    name: input.name,
    email: input.email.toLowerCase(),
    passwordHash,
    role: input.role,
    department: input.department,
  });
  return { user, token: issueToken(user) };
}

export async function loginUser(input: LoginInput) {
  const user = await User.findOne({ email: input.email.toLowerCase() }).select('+passwordHash');
  if (!user) {
    throw ApiError.unauthorized('Invalid email or password');
  }
  const ok = await user.comparePassword(input.password);
  if (!ok) {
    throw ApiError.unauthorized('Invalid email or password');
  }
  if (user.status !== 'active') {
    throw ApiError.forbidden('This account has been deactivated');
  }
  user.lastActiveAt = new Date();
  await user.save();
  return { user, token: issueToken(user) };
}

export async function loginWithGoogle(credential: string) {
  const profile = await verifyGoogleIdToken(credential);
  let user = await User.findOne({ $or: [{ googleId: profile.sub }, { email: profile.email }] }).select('+passwordHash');

  if (!user) {
    const passwordHash = await bcrypt.hash(randomBytes(32).toString('hex'), SALT_ROUNDS);
    user = await User.create({
      name: profile.name,
      email: profile.email,
      passwordHash,
      googleId: profile.sub,
      role: 'agent',
      department: 'Customer Support',
      lastActiveAt: new Date(),
    });
  } else {
    if (user.status !== 'active') {
      throw ApiError.forbidden('This account has been deactivated');
    }
    if (user.googleId && user.googleId !== profile.sub) {
      throw ApiError.conflict('This email is already linked to a different Google account');
    }
    if (!user.googleId) user.googleId = profile.sub;
    if (!user.name && profile.name) user.name = profile.name;
    user.lastActiveAt = new Date();
    await user.save();
  }

  return { user, token: issueToken(user) };
}

function issueToken(user: { _id: unknown; email: string; role: string; name: string }): string {
  const payload: JwtPayload = {
    id: String(user._id),
    email: user.email,
    role: user.role as JwtPayload['role'],
    name: user.name,
  };
  return signToken(payload);
}

export async function getMe(userId: string) {
  const user = await User.findById(userId);
  if (!user) throw ApiError.notFound('User not found');
  return publicUser(user.toObject());
}

export async function listUsers() {
  const users = await User.find().sort({ createdAt: -1 });
  return users.map((u) => publicUser(u.toObject()));
}

import type { Response } from 'express';

export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
}

export function getPagination(query: Record<string, unknown>, defaultLimit = 20, maxLimit = 100): PaginationParams {
  const page = Math.max(1, parseInt(String(query.page ?? '1'), 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(String(query.limit ?? defaultLimit), 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}

export function paginatedResponse<T>(items: T[], total: number, page: number, limit: number) {
  return {
    success: true,
    data: items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export function sendSuccess<T>(res: Response, data: T, statusCode = 200): void {
  res.status(statusCode).json({ success: true, data });
}

export function sendCreated<T>(res: Response, data: T): void {
  sendSuccess(res, data, 201);
}

export function sendNoContent(res: Response): void {
  res.status(204).end();
}

export function publicUser(user: {
  _id: unknown;
  name: string;
  email: string;
  role: string;
  department?: string;
  status?: string;
  lastActiveAt?: Date;
  createdAt?: Date;
}) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    department: user.department ?? '',
    status: user.status ?? 'active',
    lastActiveAt: user.lastActiveAt?.toISOString?.() ?? null,
    createdAt: user.createdAt?.toISOString?.() ?? null,
  };
}

export function isValidObjectId(id: string): boolean {
  return /^[0-9a-fA-F]{24}$/.test(id);
}

export function badIdError(): never {
  throw Object.assign(new Error('Invalid identifier format'), { name: 'CastError' });
}

export function sanitizeLike(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}


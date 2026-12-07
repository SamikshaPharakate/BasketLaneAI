import type { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/ApiError.js';
import { env } from '../config/env.js';
import { ZodError } from 'zod';

export function notFoundHandler(_req: Request, _res: Response, next: NextFunction): void {
  next(ApiError.notFound(`Route ${_req.method} ${_req.originalUrl} not found`));
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  let statusCode = 500;
  let message = 'Internal server error';
  let details: unknown;

  if (err instanceof ApiError) {
    statusCode = err.statusCode;
    message = err.message;
    details = err.details;
  } else if (err instanceof ZodError) {
    statusCode = 400;
    message = 'Validation failed';
    details = err.flatten().fieldErrors;
  } else if (err instanceof Error) {
    // Mongoose errors
    if (err.name === 'ValidationError') {
      statusCode = 400;
      message = 'Validation failed';
      details = (err as { errors?: unknown }).errors;
    } else if (err.name === 'CastError') {
      statusCode = 400;
      message = 'Invalid identifier format';
    } else if ((err as { code?: number }).code === 11000) {
      statusCode = 409;
      message = 'Duplicate key error';
    } else if (env.NODE_ENV !== 'production') {
      message = err.message;
    }
  }

  if (statusCode >= 500) {
    // eslint-disable-next-line no-console
    console.error(err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(details !== undefined ? { details } : {}),
  });
}

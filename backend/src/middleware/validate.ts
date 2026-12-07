import type { RequestHandler } from 'express';
import type { z } from 'zod';

export function validate(schema: z.ZodTypeAny, source: 'body' | 'query' | 'params' = 'body'): RequestHandler {
  return (req, _res, next) => {
    try {
      const data = schema.parse(req[source]);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (req as any)[source] = data;
      next();
    } catch (err) {
      next(err);
    }
  };
}

import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { sendError } from '../utils/response';

export const errorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
  console.error('Unhandled Error:', err);

  if (err instanceof ZodError) {
    return sendError(
      res,
      'Validation failed',
      400,
      'VALIDATION_ERROR',
      err.errors.map((e) => ({
        field: e.path.join('.'),
        message: e.message
      }))
    );
  }

  // Prisma Known Request Error
  if (err.code === 'P2002') {
    const target = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : 'field unik';
    return sendError(
      res,
      `Data dengan ${target} tersebut sudah ada`,
      409,
      'DUPLICATE_RESOURCE',
      err.meta
    );
  }

  if (err.code === 'P2003') {
    return sendError(
      res,
      'Data tidak dapat diproses karena masih direferensikan oleh data lain',
      409,
      'FOREIGN_KEY_CONSTRAINT',
      err.meta
    );
  }

  if (err.code === 'P2025') {
    return sendError(res, 'Data tidak ditemukan', 404, 'RECORD_NOT_FOUND', err.meta);
  }

  // Prisma validation error (e.g. wrong enum value or malformed query)
  if (err.name === 'PrismaClientValidationError') {
    return sendError(res, 'Data yang dikirim tidak valid untuk diproses', 400, 'INVALID_DATA');
  }

  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  return sendError(res, message, statusCode, err.code || 'INTERNAL_ERROR', err.details);
};

export const notFoundHandler = (req: Request, res: Response) => {
  return sendError(res, `Route not found: ${req.method} ${req.originalUrl}`, 404, 'ROUTE_NOT_FOUND');
};

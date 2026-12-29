import { ZodError } from 'zod';
import { config } from '../config.js';
import { AppError } from '../utils/errors.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.originalUrl} does not exist`,
  });
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    const fieldErrors = err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    return res.status(400).json({
      error: 'Validation Error',
      message: fieldErrors[0]?.message || 'Request validation failed',
      details: fieldErrors,
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.statusCode >= 500 ? 'Server Error' : 'Request Error',
      message: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Invalid JSON',
      message: 'Malformed JSON request body',
    });
  }

  console.error('[server error]', err);
  return res.status(500).json({
    error: 'Internal Server Error',
    message: config.isProd ? 'Something went wrong. Please try again.' : err?.message || 'Unexpected error',
  });
}

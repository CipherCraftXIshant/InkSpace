import { AppError } from '../utils/errors.js';

export function notFound(request, response, next) {
  const error = new AppError(404, 'Route not found');
  error.method = request.method;
  error.path = request.path;
  next(error);
}

export function errorHandler(error, request, response, next) {
  if (response.headersSent) return next(error);

  if (error.type === 'entity.parse.failed') {
    error = new AppError(400, 'Malformed JSON in request body.');
  } else if (error.type === 'entity.too.large') {
    error = new AppError(413, 'Request body exceeds the 1MB size limit.');
  }

  const statusCode = error instanceof AppError
    ? error.statusCode
    : Number.isInteger(error.statusCode) && error.statusCode >= 400 && error.statusCode < 500
      ? error.statusCode
      : 500;

  if (statusCode >= 500) {
    console.error(`[HTTP Error ${statusCode}] ${request.method} ${request.originalUrl}:`, error.message);
  }

  const body = {
    success: false,
    error: statusCode === 500 ? 'Internal Server Error' : error.message,
  };
  if (error.details) body.details = error.details;
  if (error.method && error.path) {
    body.method = error.method;
    body.path = error.path;
  }

  return response.status(statusCode).json(body);
}

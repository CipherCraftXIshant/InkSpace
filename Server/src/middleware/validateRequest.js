import { validationResult } from 'express-validator';
import { AppError } from '../utils/errors.js';

export function validateRequest(request, response, next) {
  const result = validationResult(request);
  if (result.isEmpty()) return next();

  const details = {};
  for (const error of result.array()) {
    details[error.path] = error.msg;
  }

  return next(new AppError(400, 'Validation failed', details));
}

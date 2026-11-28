import { config } from '../config/env.js';
import { AppError } from '../utils/errors.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function validateOrigin(request, response, next) {
  const origin = request.get('origin');
  if (
    origin &&
    !SAFE_METHODS.has(request.method) &&
    !config.frontendOrigins.includes(origin)
  ) {
    return next(new AppError(403, 'Request origin is not allowed.'));
  }
  return next();
}

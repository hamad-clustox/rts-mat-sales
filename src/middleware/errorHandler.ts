import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';

/**
 * Error response interface
 */
interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: any;
    retryable?: boolean;
    timestamp: string;
    requestId?: string;
  };
}

/**
 * Global error handler middleware
 * Catches all errors and formats them consistently
 */
export const errorHandler = (
  err: Error | AppError,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  // Generate request ID for tracking
  const requestId = req.headers['x-request-id'] as string || generateRequestId();

  // Determine if this is an operational error
  const isOperational = err instanceof AppError ? err.isOperational : false;

  // Get error details
  const statusCode = err instanceof AppError ? err.statusCode : 500;
  const code = err instanceof AppError ? err.code : 'INTERNAL_SERVER_ERROR';
  const details = err instanceof AppError ? err.details : undefined;

  // Log the error
  if (isOperational) {
    logger.warn('Operational error occurred', {
      requestId,
      code,
      message: err.message,
      statusCode,
      path: req.path,
      method: req.method,
      details,
    });
  } else {
    logger.error('Unexpected error occurred', {
      requestId,
      error: err.message,
      stack: err.stack,
      path: req.path,
      method: req.method,
    });
  }

  // Determine if error is retryable
  const retryable = isRetryableError(err);

  // Format error response
  const errorResponse: ErrorResponse = {
    error: {
      code,
      message: shouldExposeErrorMessage(err) ? err.message : 'An unexpected error occurred',
      timestamp: new Date().toISOString(),
      requestId,
      retryable,
    },
  };

  // Include details only in development or for operational errors
  if (details && (process.env.NODE_ENV === 'development' || isOperational)) {
    errorResponse.error.details = details;
  }

  // Ensure CORS headers are set on error responses
  // This is critical because error responses bypass normal CORS middleware
  const origin = req.headers.origin;
  const allowedOrigin = process.env.FRONTEND_URL || 'http://localhost:5173';
  if (origin === allowedOrigin || origin === 'http://localhost:5173') {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
    res.setHeader('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  }

  // Send error response
  res.status(statusCode).json(errorResponse);
};

/**
 * Async error wrapper for route handlers
 * Catches async errors and passes them to error handler
 */
export const asyncHandler = (
  fn: (req: Request, res: Response, next: NextFunction) => Promise<any>
) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

/**
 * Not found handler middleware
 */
export const notFoundHandler = (req: Request, res: Response): void => {
  const requestId = req.headers['x-request-id'] as string || generateRequestId();

  logger.warn('Route not found', {
    requestId,
    path: req.path,
    method: req.method,
  });

  // Ensure CORS headers are set on 404 responses
  const origin = req.headers.origin;
  const allowedOrigin = process.env.FRONTEND_URL || 'http://localhost:5173';
  if (origin === allowedOrigin || origin === 'http://localhost:5173') {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
    res.setHeader('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  }

  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.path} not found`,
      timestamp: new Date().toISOString(),
      requestId,
    },
  });
};

/**
 * Determine if error message should be exposed to client
 */
function shouldExposeErrorMessage(err: Error | AppError): boolean {
  // Always expose operational errors
  if (err instanceof AppError && err.isOperational) {
    return true;
  }

  // Expose in development
  if (process.env.NODE_ENV === 'development') {
    return true;
  }

  // Hide unexpected errors in production
  return false;
}

/**
 * Determine if error is retryable
 */
function isRetryableError(err: Error | AppError): boolean {
  if (!(err instanceof AppError)) {
    return false;
  }

  // Rate limit errors are retryable
  if (err.code === 'RATE_LIMIT_ERROR') {
    return true;
  }

  // Gmail API errors with 5xx status codes are retryable
  if (err.code === 'GMAIL_API_ERROR' && err.statusCode >= 500) {
    return true;
  }

  // LLM API errors with 5xx status codes are retryable
  if (err.code === 'LLM_API_ERROR' && err.statusCode >= 500) {
    return true;
  }

  // Database errors are retryable
  if (err.code === 'DATABASE_ERROR') {
    return true;
  }

  return false;
}

/**
 * Generate a unique request ID
 */
function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

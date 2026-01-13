import { Request, Response, NextFunction } from 'express';
import { logRequest } from '../utils/logger';

/**
 * Request logging middleware
 * Logs all incoming requests with timing information
 */
export const requestLogger = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const startTime = Date.now();

  // Generate request ID if not present
  if (!req.headers['x-request-id']) {
    req.headers['x-request-id'] = `req_${Date.now()}_${Math.random()
      .toString(36)
      .substr(2, 9)}`;
  }

  // Log when response finishes
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    const requestId = req.headers['x-request-id'] as string;

    logRequest(req.method, req.path, res.statusCode, duration, {
      requestId,
      userAgent: req.headers['user-agent'],
      ip: req.ip || req.socket.remoteAddress,
      query: Object.keys(req.query).length > 0 ? req.query : undefined,
    });
  });

  next();
};

/**
 * Performance monitoring middleware
 * Adds timing information to response headers
 */
export const performanceMonitor = (
  _req: Request,
  res: Response,
  next: NextFunction
): void => {
  const startTime = Date.now();

  // Override the end method to set header before response is sent
  const originalEnd = res.end.bind(res);
  
  res.end = function (chunk?: any, encoding?: any, callback?: any): Response {
    const duration = Date.now() - startTime;
    
    // Only set header if headers haven't been sent yet
    if (!res.headersSent) {
      res.setHeader('X-Response-Time', `${duration}ms`);
    }
    
    // Call the original end method with proper arguments
    if (typeof chunk === 'function') {
      return originalEnd(chunk);
    } else if (typeof encoding === 'function') {
      return originalEnd(chunk, encoding);
    } else {
      return originalEnd(chunk, encoding, callback);
    }
  } as any;

  next();
};

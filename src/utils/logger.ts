import winston from 'winston';
import path from 'path';

/**
 * Custom log levels
 */
const levels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4,
};

/**
 * Log level colors for console output
 */
const colors = {
  error: 'red',
  warn: 'yellow',
  info: 'green',
  http: 'magenta',
  debug: 'blue',
};

winston.addColors(colors);

/**
 * Determine log level based on environment
 */
const level = (): string => {
  const env = process.env.NODE_ENV || 'development';
  const isDevelopment = env === 'development';
  return isDevelopment ? 'debug' : 'info';
};

/**
 * Custom format for console output
 */
const consoleFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.colorize({ all: true }),
  winston.format.printf((info) => {
    const { timestamp, level, message, ...meta } = info;
    const metaString = Object.keys(meta).length ? JSON.stringify(meta, null, 2) : '';
    return `[${timestamp}] ${level}: ${message} ${metaString}`;
  })
);

/**
 * Custom format for file output (structured JSON)
 */
const fileFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

/**
 * Create logs directory if it doesn't exist
 */
const logsDir = path.join(process.cwd(), 'logs');

/**
 * Configure transports
 */
const transports: winston.transport[] = [
  // Console transport for all logs
  new winston.transports.Console({
    format: consoleFormat,
  }),

  // File transport for error logs
  new winston.transports.File({
    filename: path.join(logsDir, 'error.log'),
    level: 'error',
    format: fileFormat,
    maxsize: 5242880, // 5MB
    maxFiles: 5,
  }),

  // File transport for all logs
  new winston.transports.File({
    filename: path.join(logsDir, 'combined.log'),
    format: fileFormat,
    maxsize: 5242880, // 5MB
    maxFiles: 5,
  }),
];

/**
 * Create Winston logger instance
 */
export const logger = winston.createLogger({
  level: level(),
  levels,
  transports,
  exitOnError: false,
});

/**
 * Create a child logger with additional context
 */
export const createChildLogger = (context: Record<string, any>) => {
  return logger.child(context);
};

/**
 * Log API request
 */
export const logRequest = (
  method: string,
  path: string,
  statusCode: number,
  duration: number,
  metadata?: Record<string, any>
) => {
  logger.http('API Request', {
    method,
    path,
    statusCode,
    duration: `${duration}ms`,
    ...metadata,
  });
};

/**
 * Log API response
 */
export const logResponse = (
  method: string,
  path: string,
  statusCode: number,
  metadata?: Record<string, any>
) => {
  logger.http('API Response', {
    method,
    path,
    statusCode,
    ...metadata,
  });
};

/**
 * Log processing time
 */
export const logProcessingTime = (
  operation: string,
  duration: number,
  metadata?: Record<string, any>
) => {
  logger.info('Processing time', {
    operation,
    duration: `${duration}ms`,
    ...metadata,
  });
};

/**
 * Log Gmail API call
 */
export const logGmailAPI = (
  operation: string,
  success: boolean,
  duration: number,
  metadata?: Record<string, any>
) => {
  const level = success ? 'info' : 'error';
  logger.log(level, 'Gmail API call', {
    operation,
    success,
    duration: `${duration}ms`,
    ...metadata,
  });
};

/**
 * Log LLM API call
 */
export const logLLMAPI = (
  operation: string,
  model: string,
  tokens: number,
  duration: number,
  metadata?: Record<string, any>
) => {
  logger.info('LLM API call', {
    operation,
    model,
    tokens,
    duration: `${duration}ms`,
    ...metadata,
  });
};

/**
 * Log database query
 */
export const logDatabaseQuery = (
  query: string,
  duration: number,
  metadata?: Record<string, any>
) => {
  logger.debug('Database query', {
    query: query.substring(0, 100), // Truncate long queries
    duration: `${duration}ms`,
    ...metadata,
  });
};

/**
 * Stream for Morgan HTTP logger
 */
export const morganStream = {
  write: (message: string) => {
    logger.http(message.trim());
  },
};

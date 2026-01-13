import { logger } from './logger';
import { GmailAPIError, RateLimitError } from './errors';

/**
 * Retry configuration options
 */
export interface RetryOptions {
  maxAttempts?: number;
  initialDelayMs?: number;
  maxDelayMs?: number;
  backoffMultiplier?: number;
  retryableErrors?: string[];
  onRetry?: (attempt: number, error: Error) => void;
}

/**
 * Default retry options
 */
const DEFAULT_RETRY_OPTIONS: Required<RetryOptions> = {
  maxAttempts: 5,
  initialDelayMs: 1000,
  maxDelayMs: 32000,
  backoffMultiplier: 2,
  retryableErrors: [
    'RATE_LIMIT_ERROR',
    'GMAIL_API_ERROR',
    'LLM_API_ERROR',
    'DATABASE_ERROR',
    'ECONNRESET',
    'ETIMEDOUT',
    'ENOTFOUND',
  ],
  onRetry: () => {},
};

/**
 * Execute a function with retry logic and exponential backoff
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const config = { ...DEFAULT_RETRY_OPTIONS, ...options };
  let lastError: Error;

  for (let attempt = 1; attempt <= config.maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;

      // Check if error is retryable
      if (!isRetryableError(lastError, config.retryableErrors)) {
        throw lastError;
      }

      // Don't retry if this was the last attempt
      if (attempt === config.maxAttempts) {
        logger.error('Max retry attempts reached', {
          attempts: attempt,
          error: lastError.message,
        });
        throw lastError;
      }

      // Calculate delay with exponential backoff
      const delay = calculateDelay(attempt, config);

      // Log retry attempt
      logger.warn('Retrying operation', {
        attempt,
        maxAttempts: config.maxAttempts,
        delayMs: delay,
        error: lastError.message,
      });

      // Call onRetry callback
      config.onRetry(attempt, lastError);

      // Wait before retrying
      await sleep(delay);
    }
  }

  // This should never be reached, but TypeScript needs it
  throw lastError!;
}

/**
 * Retry wrapper specifically for Gmail API calls
 */
export async function withGmailRetry<T>(
  fn: () => Promise<T>,
  operationName: string = 'Gmail API call'
): Promise<T> {
  return withRetry(fn, {
    maxAttempts: 5,
    initialDelayMs: 1000,
    maxDelayMs: 32000,
    onRetry: (attempt, error) => {
      logger.info(`Retrying ${operationName}`, {
        attempt,
        error: error.message,
      });
    },
  });
}

/**
 * Retry wrapper for authentication token refresh
 */
export async function withAuthRetry<T>(
  fn: () => Promise<T>,
  refreshTokenFn?: () => Promise<void>
): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    const err = error as any;

    // Check if error is authentication-related
    if (isAuthError(err)) {
      logger.info('Authentication error detected, attempting token refresh');

      // Attempt to refresh token if function provided
      if (refreshTokenFn) {
        try {
          await refreshTokenFn();
          logger.info('Token refreshed successfully, retrying operation');
          return await fn();
        } catch (refreshError) {
          logger.error('Token refresh failed', {
            error: (refreshError as Error).message,
          });
          throw refreshError;
        }
      }
    }

    throw error;
  }
}

/**
 * Calculate delay with exponential backoff and jitter
 */
function calculateDelay(
  attempt: number,
  config: Required<RetryOptions>
): number {
  // Calculate exponential backoff: initialDelay * (multiplier ^ (attempt - 1))
  const exponentialDelay =
    config.initialDelayMs * Math.pow(config.backoffMultiplier, attempt - 1);

  // Cap at max delay
  const cappedDelay = Math.min(exponentialDelay, config.maxDelayMs);

  // Add jitter (random value between 0 and 20% of delay)
  const jitter = Math.random() * 0.2 * cappedDelay;

  return Math.floor(cappedDelay + jitter);
}

/**
 * Check if error is retryable
 */
function isRetryableError(error: Error, retryableErrors: string[]): boolean {
  // Check error code/name
  const errorCode = (error as any).code;
  if (errorCode && retryableErrors.includes(errorCode)) {
    return true;
  }

  // Check error message for retryable patterns
  const errorMessage = error.message.toLowerCase();
  if (
    errorMessage.includes('timeout') ||
    errorMessage.includes('econnreset') ||
    errorMessage.includes('rate limit') ||
    errorMessage.includes('quota exceeded')
  ) {
    return true;
  }

  // Check for Gmail API errors with 5xx status codes
  if (error instanceof GmailAPIError && error.statusCode >= 500) {
    return true;
  }

  // Check for rate limit errors
  if (error instanceof RateLimitError) {
    return true;
  }

  return false;
}

/**
 * Check if error is authentication-related
 */
function isAuthError(error: any): boolean {
  if (!error) return false;

  // Check status code
  if (error.statusCode === 401 || error.status === 401) {
    return true;
  }

  // Check error code
  if (error.code === 'AUTHENTICATION_ERROR' || error.code === 'invalid_grant') {
    return true;
  }

  // Check error message
  const message = error.message?.toLowerCase() || '';
  if (
    message.includes('unauthorized') ||
    message.includes('invalid credentials') ||
    message.includes('token expired') ||
    message.includes('invalid_grant')
  ) {
    return true;
  }

  return false;
}

/**
 * Sleep utility
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Rate limiter class for managing API call rates
 */
export class RateLimiter {
  private tokens: number;
  private lastRefill: number;
  private readonly maxTokens: number;
  private readonly refillRate: number; // tokens per second

  constructor(maxTokens: number, refillRate: number) {
    this.maxTokens = maxTokens;
    this.refillRate = refillRate;
    this.tokens = maxTokens;
    this.lastRefill = Date.now();
  }

  /**
   * Attempt to consume a token
   * Returns true if successful, false if rate limit exceeded
   */
  async consume(tokensNeeded: number = 1): Promise<boolean> {
    this.refill();

    if (this.tokens >= tokensNeeded) {
      this.tokens -= tokensNeeded;
      return true;
    }

    return false;
  }

  /**
   * Wait until tokens are available
   */
  async waitForToken(tokensNeeded: number = 1): Promise<void> {
    while (!(await this.consume(tokensNeeded))) {
      const waitTime = this.calculateWaitTime(tokensNeeded);
      await sleep(waitTime);
    }
  }

  /**
   * Refill tokens based on time elapsed
   */
  private refill(): void {
    const now = Date.now();
    const timePassed = (now - this.lastRefill) / 1000; // seconds
    const tokensToAdd = timePassed * this.refillRate;

    this.tokens = Math.min(this.maxTokens, this.tokens + tokensToAdd);
    this.lastRefill = now;
  }

  /**
   * Calculate wait time for tokens to be available
   */
  private calculateWaitTime(tokensNeeded: number): number {
    const tokensShort = tokensNeeded - this.tokens;
    const waitSeconds = tokensShort / this.refillRate;
    return Math.ceil(waitSeconds * 1000); // convert to milliseconds
  }
}

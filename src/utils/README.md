# Utilities

This directory contains utility modules for error handling, logging, and retry logic.

## Error Handling

### Custom Error Classes

Located in `errors.ts`, these provide structured error handling:

- **AppError**: Base error class with status code, error code, and operational flag
- **ValidationError**: 400 errors for invalid input
- **AuthenticationError**: 401 errors for authentication failures
- **AuthorizationError**: 403 errors for permission issues
- **NotFoundError**: 404 errors for missing resources
- **ConflictError**: 409 errors for conflicts
- **RateLimitError**: 429 errors for rate limiting
- **GmailAPIError**: Gmail API specific errors
- **LLMAPIError**: LLM API specific errors
- **DatabaseError**: Database operation errors
- **ProcessingError**: General processing errors

### Usage Example

```typescript
import { ValidationError, NotFoundError } from './utils/errors';

// Throw validation error
if (!email) {
  throw new ValidationError('Email is required');
}

// Throw not found error
if (!user) {
  throw new NotFoundError('User');
}
```

## Logging

### Winston Logger

Located in `logger.ts`, provides structured logging with multiple transports:

- **Console**: Colored output for development
- **File**: JSON logs for production (combined.log, error.log)
- **Log Rotation**: Automatic rotation at 5MB, keeps 5 files

### Log Levels

- **error**: Error messages
- **warn**: Warning messages
- **info**: Informational messages
- **http**: HTTP request/response logs
- **debug**: Debug messages (development only)

### Usage Example

```typescript
import { logger, logGmailAPI, logProcessingTime } from './utils/logger';

// Basic logging
logger.info('User logged in', { userId: '123' });
logger.error('Failed to process email', { error: err.message });

// Specialized logging
logGmailAPI('fetchEmails', true, 1234, { count: 10 });
logProcessingTime('categorizeEmail', 567, { emailId: 'abc' });
```

## Retry Logic

### Retry Utilities

Located in `retry.ts`, provides exponential backoff retry logic:

- **withRetry**: Generic retry wrapper with configurable options
- **withGmailRetry**: Specialized retry for Gmail API calls
- **withAuthRetry**: Retry with automatic token refresh
- **RateLimiter**: Token bucket rate limiter

### Usage Example

```typescript
import { withRetry, withGmailRetry, withAuthRetry } from './utils/retry';

// Generic retry
const result = await withRetry(
  async () => {
    return await someAPICall();
  },
  {
    maxAttempts: 5,
    initialDelayMs: 1000,
  }
);

// Gmail API retry
const emails = await withGmailRetry(
  async () => {
    return await gmail.users.messages.list({ userId: 'me' });
  },
  'fetchEmails'
);

// Auth retry with token refresh
const data = await withAuthRetry(
  async () => {
    return await authenticatedAPICall();
  },
  async () => {
    await refreshAccessToken();
  }
);
```

### Rate Limiter

```typescript
import { RateLimiter } from './utils/retry';

// Create rate limiter: 250 tokens, refill 10 per second
const limiter = new RateLimiter(250, 10);

// Wait for token before making API call
await limiter.waitForToken();
await makeAPICall();
```

## Middleware

### Error Handler

Located in `middleware/errorHandler.ts`:

- **errorHandler**: Global error handler that formats errors consistently
- **asyncHandler**: Wrapper for async route handlers
- **notFoundHandler**: 404 handler for undefined routes

### Request Logger

Located in `middleware/requestLogger.ts`:

- **requestLogger**: Logs all HTTP requests with timing
- **performanceMonitor**: Adds X-Response-Time header

### Usage in Routes

```typescript
import { asyncHandler } from './middleware/errorHandler';

// Wrap async route handlers
app.get('/api/users', asyncHandler(async (req, res) => {
  const users = await getUsersFromDB();
  res.json(users);
}));
```

## Configuration

### Environment Variables

- **NODE_ENV**: Set to 'development' for debug logs, 'production' for info logs
- Log files are stored in `logs/` directory (auto-created)

### Log Files

- `logs/combined.log`: All logs in JSON format
- `logs/error.log`: Error logs only
- Automatic rotation at 5MB, keeps 5 files

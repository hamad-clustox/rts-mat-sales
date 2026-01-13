# Database Setup

This directory contains the database connection configuration and migration scripts for the AI Email Automation Assistant.

## Prerequisites

- PostgreSQL 12 or higher installed and running
- Database credentials configured in `.env` file

## Environment Variables

Add the following to your `.env` file:

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=email_assistant
DB_USER=postgres
DB_PASSWORD=your_password
```

## Database Setup

### 1. Create Database

```bash
# Connect to PostgreSQL
psql -U postgres

# Create database
CREATE DATABASE email_assistant;

# Exit psql
\q
```

### 2. Run Migrations

```bash
# Run all pending migrations
npm run migrate

# Or using ts-node directly
ts-node src/database/migrations/migrate.ts
```

### 3. Rollback (if needed)

```bash
# Rollback last migration
npm run migrate:rollback
```

## Database Schema

The database consists of 5 main tables:

### emails
Stores all processed emails with categorization results.

**Key columns:**
- `id` - Gmail message ID (primary key)
- `thread_id` - Gmail thread ID for grouping related emails
- `category` - Email category (event_inquiry, booking_confirmation, etc.)
- `category_confidence` - Confidence score (0.00-1.00)
- `status` - Processing status

### draft_responses
Stores AI-generated draft responses awaiting approval or auto-sent.

**Key columns:**
- `id` - UUID (primary key)
- `email_id` - Foreign key to emails table
- `body` - Generated response text
- `status` - Draft status (pending_review, approved, rejected, etc.)
- `auto_sent` - Whether response was automatically sent

### response_templates
Stores reusable response templates with usage tracking.

**Key columns:**
- `id` - UUID (primary key)
- `category` - Email category this template applies to
- `template` - Template text with variable placeholders
- `variables` - JSONB array of variable names
- `approval_count` - Number of times template was approved

### feedback_history
Stores team feedback on draft responses for learning purposes.

**Key columns:**
- `id` - UUID (primary key)
- `draft_id` - Foreign key to draft_responses table
- `action` - Feedback action (approved, edited, rejected)
- `edit_distance` - Levenshtein distance for edited responses
- `processed_for_learning` - Whether feedback has been processed

### user_preferences
Stores user-specific settings and OAuth tokens.

**Key columns:**
- `user_id` - User identifier (primary key)
- `auto_send_categories` - JSONB array of categories enabled for auto-send
- `gmail_tokens` - JSONB object with OAuth tokens
- `notification_settings` - JSONB object with notification preferences

## Connection Pool

The application uses a PostgreSQL connection pool with the following configuration:

- **Max connections:** 20
- **Idle timeout:** 30 seconds
- **Connection timeout:** 2 seconds

## Testing Connection

The server automatically tests the database connection on startup. You can also test manually:

```typescript
import { testConnection } from './database/connection';

await testConnection();
```

## Repository Pattern

All database operations use the repository pattern for clean separation of concerns:

```typescript
import { emailRepository } from './models/repositories';

// Create an email
const email = await emailRepository.create({
  id: 'msg_123',
  threadId: 'thread_456',
  userId: 'user_789',
  fromAddress: 'sender@example.com',
  toAddress: 'rts@example.com',
  subject: 'Event Inquiry',
  body: 'I would like to book...',
  receivedAt: new Date(),
  status: 'received'
});

// Find by ID
const found = await emailRepository.findById('msg_123');

// Update
await emailRepository.update('msg_123', {
  status: 'categorized',
  category: 'event_inquiry',
  categoryConfidence: 0.95
});
```

## Troubleshooting

### Connection Refused

If you see "connection refused" errors:
1. Ensure PostgreSQL is running: `pg_isready`
2. Check your database credentials in `.env`
3. Verify PostgreSQL is listening on the correct port

### Migration Errors

If migrations fail:
1. Check the migration logs for specific errors
2. Verify database user has CREATE TABLE permissions
3. Manually rollback if needed and retry

### Performance Issues

If queries are slow:
1. Check that indexes are created (they're in the migration)
2. Monitor connection pool usage
3. Consider increasing `max` connections in pool config

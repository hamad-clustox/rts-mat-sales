# Data Models and Repositories

This directory contains all TypeScript interfaces, data models, and repository classes for the AI Email Automation Assistant.

## Structure

```
src/models/
├── interfaces.ts              # Core TypeScript interfaces
├── repositories/              # Repository pattern implementations
│   ├── BaseRepository.ts      # Base class with common operations
│   ├── EmailRepository.ts     # Email entity operations
│   ├── DraftResponseRepository.ts
│   ├── ResponseTemplateRepository.ts
│   ├── FeedbackHistoryRepository.ts
│   ├── UserPreferencesRepository.ts
│   └── index.ts              # Repository exports
└── index.ts                  # Main exports
```

## Interfaces

### Core Entities

- **Email** - Incoming email with categorization
- **DraftResponse** - AI-generated response draft
- **ResponseTemplate** - Reusable response template
- **FeedbackHistory** - Team feedback for learning
- **UserPreferences** - User settings and OAuth tokens

### Supporting Types

- **EmailCategoryType** - Email categories (event_inquiry, booking_confirmation, etc.)
- **EmailStatus** - Processing status (received, processing, categorized, etc.)
- **DraftStatus** - Draft status (pending_review, approved, rejected, etc.)
- **FeedbackAction** - Feedback type (approved, edited, rejected)

## Repository Pattern

All database operations use the repository pattern for clean separation of concerns and testability.

### Base Repository

All repositories extend `BaseRepository<T>` which provides:

- `findById(id)` - Find single record
- `findAll(limit, offset)` - Find all records with pagination
- `deleteById(id)` - Delete record
- `count()` - Count total records
- `exists(id)` - Check if record exists
- `query(sql, params)` - Execute raw SQL query

### Email Repository

```typescript
import { emailRepository } from './models/repositories';

// Create email
const email = await emailRepository.create({
  id: 'msg_123',
  threadId: 'thread_456',
  userId: 'user_789',
  fromAddress: 'sender@example.com',
  toAddress: 'rts@example.com',
  subject: 'Event Inquiry',
  body: 'Email body...',
  receivedAt: new Date(),
  status: 'received'
});

// Update email
await emailRepository.update('msg_123', {
  category: 'event_inquiry',
  categoryConfidence: 0.95,
  status: 'categorized'
});

// Find by user
const userEmails = await emailRepository.findByUserId('user_789');

// Find unprocessed
const unprocessed = await emailRepository.findUnprocessed(50);

// Get statistics
const stats = await emailRepository.getStatsByCategory();
```

### Draft Response Repository

```typescript
import { draftResponseRepository } from './models/repositories';

// Create draft
const draft = await draftResponseRepository.create({
  emailId: 'msg_123',
  subject: 'Re: Event Inquiry',
  body: 'Thank you for your inquiry...',
  status: 'pending_review',
  confidence: 0.92
});

// Find pending drafts
const pending = await draftResponseRepository.findPending(50);

// Update draft
await draftResponseRepository.update(draft.id, {
  status: 'approved',
  reviewedBy: 'user_789',
  reviewedAt: new Date(),
  sentMessageId: 'sent_456'
});

// Get statistics
const stats = await draftResponseRepository.getStats();

// Get approval rate
const rate = await draftResponseRepository.getApprovalRate(
  new Date('2024-01-01'),
  new Date('2024-12-31')
);
```

### Response Template Repository

```typescript
import { responseTemplateRepository } from './models/repositories';

// Create template
const template = await responseTemplateRepository.create({
  category: 'event_inquiry',
  template: 'Dear {{senderName}}, Thank you for your interest in {{eventType}}...',
  variables: ['senderName', 'eventType']
});

// Find by category
const templates = await responseTemplateRepository.findByCategory('event_inquiry');

// Get best template
const best = await responseTemplateRepository.getBestTemplateForCategory('event_inquiry');

// Increment usage
await responseTemplateRepository.incrementUsage(template.id);
await responseTemplateRepository.incrementApproval(template.id);

// Get statistics
const stats = await responseTemplateRepository.getStats();
```

### Feedback History Repository

```typescript
import { feedbackHistoryRepository } from './models/repositories';

// Create feedback
const feedback = await feedbackHistoryRepository.create({
  draftId: 'draft_123',
  action: 'edited',
  originalResponse: 'Original text...',
  finalResponse: 'Edited text...',
  editDistance: 15,
  reviewedBy: 'user_789',
  reviewedAt: new Date()
});

// Find unprocessed for learning
const unprocessed = await feedbackHistoryRepository.findUnprocessedForLearning(100);

// Mark as processed
await feedbackHistoryRepository.markAsProcessed(feedback.id);

// Get statistics
const stats = await feedbackHistoryRepository.getStats(
  new Date('2024-01-01'),
  new Date('2024-12-31')
);

// Get common rejection reasons
const reasons = await feedbackHistoryRepository.getCommonRejectionReasons(10);

// Get edit distance trend
const trend = await feedbackHistoryRepository.getEditDistanceTrend(30);
```

### User Preferences Repository

```typescript
import { userPreferencesRepository } from './models/repositories';

// Create or find preferences
const prefs = await userPreferencesRepository.findOrCreate('user_789');

// Update auto-send categories
await userPreferencesRepository.updateAutoSendCategories('user_789', [
  'booking_confirmation',
  'participant_query'
]);

// Add single category
await userPreferencesRepository.addAutoSendCategory('user_789', 'event_inquiry');

// Check if auto-send enabled
const isEnabled = await userPreferencesRepository.isAutoSendEnabled(
  'user_789',
  'booking_confirmation'
);

// Update Gmail tokens
await userPreferencesRepository.updateGmailTokens('user_789', {
  accessToken: 'token_123',
  refreshToken: 'refresh_456',
  expiresAt: new Date(),
  scope: ['gmail.readonly', 'gmail.send']
});
```

## Singleton Instances

For convenience, singleton instances are exported:

```typescript
import {
  emailRepository,
  draftResponseRepository,
  responseTemplateRepository,
  feedbackHistoryRepository,
  userPreferencesRepository
} from './models/repositories';
```

## Type Safety

All repositories are fully typed with TypeScript interfaces, providing:

- Compile-time type checking
- IntelliSense support in IDEs
- Clear API contracts
- Reduced runtime errors

## Database Mapping

Repositories handle the mapping between database column names (snake_case) and TypeScript property names (camelCase):

**Database:** `from_address`, `category_confidence`, `auto_sent`  
**TypeScript:** `fromAddress`, `categoryConfidence`, `autoSent`

## Error Handling

All repository methods throw errors on database failures. Wrap calls in try-catch blocks:

```typescript
try {
  const email = await emailRepository.findById('msg_123');
  if (!email) {
    console.log('Email not found');
  }
} catch (error) {
  console.error('Database error:', error);
}
```

## Testing

Repositories can be easily mocked for unit testing:

```typescript
jest.mock('./models/repositories', () => ({
  emailRepository: {
    findById: jest.fn(),
    create: jest.fn(),
    update: jest.fn()
  }
}));
```

# Services

This directory contains all service layer implementations for the AI Email Automation Assistant.

## Available Services

### GmailAuthService
Handles OAuth 2.0 authentication with Gmail API.

### GmailIntegrationService
Wrapper for Gmail API with rate limiting, retry logic, and error handling.

### GmailPushNotificationService
Manages Gmail push notifications via Cloud Pub/Sub.

### EmailProcessorService
Orchestrates email fetching, parsing, categorization, and processing queue management.

**Features:**
- Fetches emails from Gmail and stores in database
- Manages Bull queue for asynchronous email processing
- Integrates categorization and labeling services
- Tracks processing metrics (time, confidence)
- Handles errors and retries

**Usage Example:**
```typescript
import { 
  GmailAuthService, 
  GmailIntegrationService, 
  EmailCategorizationService,
  GmailLabelService,
  EmailProcessorService 
} from './services';
import { EmailRepository } from './models/repositories';

// Initialize services
const authService = new GmailAuthService();
const gmailService = new GmailIntegrationService(authService);
const categorizationService = new EmailCategorizationService();
const labelService = new GmailLabelService(gmailService);
const emailRepository = new EmailRepository();

const emailProcessor = new EmailProcessorService(
  gmailService,
  categorizationService,
  labelService,
  emailRepository
);

// Initialize labels for user
await labelService.initializeLabels('user123');

// Fetch and process new emails
const emails = await emailProcessor.fetchNewEmails({
  userId: 'user123',
  maxResults: 50,
});

console.log(`Fetched ${emails.length} new emails`);

// Check queue stats
const stats = await emailProcessor.getQueueStats();
console.log('Queue stats:', stats);

// Get processing metrics
const avgMetrics = emailProcessor.getAverageMetrics();
console.log('Average processing time:', avgMetrics.avgProcessingTimeMs, 'ms');
console.log('Average confidence:', (avgMetrics.avgConfidence * 100).toFixed(1), '%');
```

### EmailCategorizationService
Uses OpenAI LLM to classify emails into categories with confidence scores.

**Features:**
- LLM-based email classification
- Confidence threshold handling (default 80%)
- Few-shot prompting with category examples
- Automatic fallback to manual review for low confidence
- Batch categorization support

**Categories:**
- `event_inquiry` - Questions about hosting events, venue availability
- `booking_confirmation` - Booking status inquiries
- `technical_question` - Technical issues, equipment questions
- `participant_query` - Questions from event participants
- `vendor_communication` - Communications from vendors/suppliers
- `manual_review` - Low confidence or unclear emails

**Usage Example:**
```typescript
import { EmailCategorizationService } from './services';

const categorizationService = new EmailCategorizationService({
  openaiApiKey: process.env.OPENAI_API_KEY,
  model: 'gpt-4',
  confidenceThreshold: 0.8,
});

const category = await categorizationService.categorizeEmail(email);

console.log(`Category: ${category.category}`);
console.log(`Confidence: ${(category.confidence * 100).toFixed(1)}%`);
console.log(`Reasoning: ${category.reasoning}`);
```

### GmailLabelService
Manages Gmail labels for email categorization.

**Features:**
- Automatic label creation for all categories
- Label caching for performance
- Batch label operations
- Label removal support

**Usage Example:**
```typescript
import { GmailLabelService } from './services';

const labelService = new GmailLabelService(gmailService);

// Initialize all category labels
await labelService.initializeLabels('user123');

// Apply category label to email
await labelService.applyCategoryLabel('user123', 'messageId123', 'event_inquiry');

// Apply multiple labels
await labelService.applyMultipleLabels('user123', 'messageId123', [
  'event_inquiry',
  'manual_review'
]);

// Remove label
await labelService.removeCategoryLabel('user123', 'messageId123', 'manual_review');
```

## Processing Queue

The EmailProcessorService uses Bull (Redis-backed queue) for asynchronous email processing:

- **Concurrency:** 5 jobs by default (configurable)
- **Retry Logic:** 3 attempts with exponential backoff
- **Timeout:** 60 seconds per job
- **Event Handlers:** Completed, failed, and error events

## Metrics Tracking

The EmailProcessorService tracks processing metrics:

- Total processing time
- Categorization time
- Labeling time
- Category and confidence
- Average metrics calculation

Metrics are kept in memory (last 1000 entries) for performance monitoring.

## Error Handling

All services implement comprehensive error handling:

- Gmail API errors (rate limits, auth failures, network issues)
- LLM API errors (rate limits, timeouts, invalid responses)
- Database errors
- Queue processing errors

Failed emails are marked with status `failed` in the database for manual review.

## Requirements Mapping

This implementation satisfies the following requirements:

- **Requirement 1.1:** Email categorization within 30 seconds
- **Requirement 1.2:** Apply category labels to emails
- **Requirement 1.3:** Confidence threshold logic (80%)
- **Requirement 1.4:** Process 100+ emails per hour
- **Requirement 1.5:** Preserve email metadata and thread history

## Next Steps

The next task (Task 5) will implement the response generation service that uses these categorized emails to generate draft responses.

### ResponseGeneratorService
Generates draft responses using LLM with context from historical responses and templates.

**Features:**
- LLM-based response generation with OpenAI
- Historical response retrieval for context
- Template matching and variable substitution
- Event detail extraction and personalization
- Thread history context
- Response quality validation

**Usage Example:**
```typescript
import { ResponseGeneratorService } from './services';

const responseGenerator = new ResponseGeneratorService();

// Generate draft response
const email = await emailRepository.findById('email123');
const category = { category: 'event_inquiry', confidence: 0.9 };

const result = await responseGenerator.generateDraft(email, category, {
  includeHistory: true,
  maxHistoricalResponses: 3,
  useTemplate: true
});

console.log('Draft ID:', result.draft.id);
console.log('Template used:', result.templateUsed?.id);
console.log('Historical responses:', result.historicalResponsesUsed);
```

### ResponseTemplateService
Manages CRUD operations for response templates with usage tracking.

**Features:**
- Create, read, update, delete templates
- Track template usage and approval rates
- Variable extraction and substitution
- Template validation
- Category-based template retrieval
- Clone templates

**Usage Example:**
```typescript
import { ResponseTemplateService } from './services';

const templateService = new ResponseTemplateService();

// Create template
const template = await templateService.createTemplate({
  category: 'event_inquiry',
  template: 'Hi {{senderName}},\n\nThank you for your inquiry about {{eventType}}...',
  variables: ['senderName', 'eventType']
});

// Get best template for category
const bestTemplate = await templateService.getBestTemplate('event_inquiry');

// Substitute variables
const response = templateService.substituteVariables(
  template.template,
  { senderName: 'John', eventType: 'conference' }
);

// Track usage
await templateService.recordUsage(template.id);
await templateService.recordApproval(template.id);

// Get statistics
const stats = await templateService.getTemplateStats(template.id);
console.log('Approval rate:', (stats.approvalRate * 100).toFixed(1), '%');
```

### AutoSendService
Handles automatic sending of responses for qualified email categories.

**Features:**
- Auto-send eligibility checking
- Approval rate and sample size validation
- Automatic response sending via Gmail
- Failure handling and team notifications
- Auto-send statistics tracking

**Usage Example:**
```typescript
import { AutoSendService } from './services';

const autoSendService = new AutoSendService(
  gmailService,
  responseGenerator,
  undefined, // use default repositories
  undefined,
  undefined,
  {
    enabled: true,
    minimumApprovalRate: 0.95,
    minimumSampleSize: 50
  }
);

// Check eligibility
const eligibility = await autoSendService.checkEligibility(email, category);
console.log('Eligible:', eligibility.eligible);
console.log('Reason:', eligibility.reason);

// Process with auto-send
const result = await autoSendService.processAutoSend(email, category);

if (result.success) {
  console.log('Auto-sent:', result.messageId);
} else {
  console.log('Queued for review:', result.draft.id);
  console.log('Reason:', result.error);
}

// Get statistics
const stats = await autoSendService.getAutoSendStats('user123');
console.log('Total auto-sent:', stats.totalAutoSent);
console.log('Success rate:', (stats.successRate * 100).toFixed(1), '%');
```

## Response Generation Workflow

The complete email-to-response workflow:

1. **Email Received** → EmailProcessorService fetches and stores email
2. **Categorization** → EmailCategorizationService classifies email
3. **Label Applied** → GmailLabelService applies category label
4. **Check Auto-Send** → AutoSendService validates eligibility
5. **Generate Response** → ResponseGeneratorService creates draft
   - Retrieves similar historical responses
   - Finds matching template
   - Extracts personalization details (sender name, event details)
   - Gets thread history for context
   - Calls LLM with comprehensive prompt
   - Validates response quality
6. **Send or Queue** → Either auto-send via Gmail or queue for manual review

## Requirements Mapping (Task 5)

This implementation satisfies the following requirements:

- **Requirement 2.1:** Generate draft responses within 60 seconds
- **Requirement 2.2:** Personalize responses with sender name and event details
- **Requirement 2.3:** Base responses on historical patterns and templates
- **Requirement 2.4:** Maintain professional tone consistent with brand voice
- **Requirement 2.5:** Include all necessary information in responses
- **Requirement 4.1:** Auto-send for qualified categories
- **Requirement 4.2:** Explicit auto-send configuration
- **Requirement 4.3:** Include all booking details in auto-sent responses
- **Requirement 4.4:** Log all auto-sent responses
- **Requirement 4.5:** Notify team of auto-send failures

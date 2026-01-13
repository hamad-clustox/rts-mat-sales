# AI Email Automation Assistant - Design Document

## Overview

The AI Email Automation Assistant is a cloud-based service that integrates with Gmail/Google Workspace to automate email categorization, response generation, and sending. The system uses natural language processing (NLP) to understand email content, machine learning to improve over time, and the Gmail API for seamless integration with existing workflows.

The architecture follows a microservices pattern with three core components: Email Processor (categorization), Response Generator (draft creation), and Learning Engine (continuous improvement). A web-based dashboard provides the approval workflow interface.

## Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Gmail/Google Workspace                   │
└────────────────────┬────────────────────────────────────────┘
                     │ Gmail API (OAuth 2.0)
                     │
┌────────────────────▼────────────────────────────────────────┐
│                   API Gateway Layer                          │
│  - Authentication & Authorization                            │
│  - Rate Limiting & Quota Management                          │
│  - Request Routing                                           │
└────────────────────┬────────────────────────────────────────┘
                     │
        ┌────────────┼────────────┐
        │            │            │
┌───────▼──────┐ ┌──▼─────────┐ ┌▼──────────────┐
│   Email      │ │  Response  │ │   Learning    │
│  Processor   │ │  Generator │ │    Engine     │
│              │ │            │ │               │
│ - Fetch      │ │ - Template │ │ - Feedback    │
│ - Categorize │ │ - Generate │ │ - Training    │
│ - Queue      │ │ - Approve  │ │ - Analytics   │
└───────┬──────┘ └──┬─────────┘ └┬──────────────┘
        │           │            │
        └───────────┼────────────┘
                    │
        ┌───────────▼────────────┐
        │   Database Layer       │
        │ - Email Metadata       │
        │ - Categories           │
        │ - Response Templates   │
        │ - Feedback History     │
        │ - User Preferences     │
        └────────────────────────┘
```

### Technology Stack

**Backend:**
- Node.js with TypeScript for type safety and maintainability
- Express.js for API endpoints
- Gmail API Client Library (@googleapis/gmail)
- OpenAI API or similar LLM for response generation
- PostgreSQL for structured data storage
- Redis for caching and job queues

**Frontend:**
- React with TypeScript for the approval dashboard
- Gmail Add-on SDK for in-Gmail interface
- TailwindCSS for styling

**Infrastructure:**
- Cloud hosting (AWS, GCP, or similar)
- Background job processing (Bull queue with Redis)
- Monitoring and logging (Winston, CloudWatch)

## Components and Interfaces

### 1. Email Processor Service

**Responsibilities:**
- Poll Gmail API for new emails using push notifications (Gmail Pub/Sub)
- Extract email content, metadata, and thread history
- Categorize emails using NLP classification
- Queue emails for response generation
- Handle API rate limits and retries

**Key Interfaces:**

```typescript
interface EmailProcessor {
  // Fetch new emails from Gmail
  fetchNewEmails(): Promise<Email[]>;
  
  // Categorize a single email
  categorizeEmail(email: Email): Promise<EmailCategory>;
  
  // Process email and determine next action
  processEmail(email: Email): Promise<ProcessingResult>;
}

interface Email {
  id: string;
  threadId: string;
  from: string;
  to: string;
  subject: string;
  body: string;
  timestamp: Date;
  labels: string[];
  attachments?: Attachment[];
}

interface EmailCategory {
  category: 'event_inquiry' | 'booking_confirmation' | 
            'technical_question' | 'participant_query' | 
            'vendor_communication' | 'manual_review';
  confidence: number; // 0-1
  reasoning?: string;
}

interface ProcessingResult {
  email: Email;
  category: EmailCategory;
  action: 'generate_draft' | 'auto_send' | 'manual_review';
  queuedForResponse: boolean;
}
```

**Categorization Logic:**
- Use a fine-tuned text classification model or LLM with few-shot prompting
- Extract key features: subject keywords, sender domain, email body patterns
- Confidence threshold: 0.8 (80%) for automatic categorization
- Below threshold → flag for manual review

### 2. Response Generator Service

**Responsibilities:**
- Generate contextual draft responses based on email category
- Retrieve relevant historical responses and templates
- Personalize responses with sender name and event details
- Handle both draft generation and auto-send scenarios
- Maintain response quality and brand voice

**Key Interfaces:**

```typescript
interface ResponseGenerator {
  // Generate a draft response for review
  generateDraft(email: Email, category: EmailCategory): Promise<DraftResponse>;
  
  // Generate and auto-send response
  autoSendResponse(email: Email, category: EmailCategory): Promise<SentResponse>;
  
  // Retrieve similar historical responses
  findSimilarResponses(email: Email): Promise<HistoricalResponse[]>;
}

interface DraftResponse {
  id: string;
  emailId: string;
  subject: string;
  body: string;
  generatedAt: Date;
  status: 'pending_review' | 'approved' | 'rejected' | 'edited';
  confidence: number;
}

interface SentResponse {
  id: string;
  emailId: string;
  sentAt: Date;
  messageId: string; // Gmail message ID
  autoSent: boolean;
}

interface ResponseTemplate {
  id: string;
  category: EmailCategory['category'];
  template: string;
  variables: string[]; // e.g., ['senderName', 'eventDate', 'venue']
  usageCount: number;
  approvalRate: number;
}
```

**Response Generation Strategy:**
- Use LLM (GPT-4 or similar) with prompt engineering
- Provide context: email thread, category, historical responses
- Include system prompt with brand voice guidelines
- Extract entities (names, dates, venues) for personalization
- Validate response completeness before presenting

**Prompt Template Example:**
```
You are an email assistant for RTS, an event management company. 
Generate a professional, friendly response to the following email.

Category: {category}
Sender: {senderName}
Email Content: {emailBody}

Historical similar responses:
{historicalResponses}

Requirements:
- Address the sender by name
- Answer all questions completely
- Include relevant event details
- Maintain professional yet warm tone
- Keep response concise (under 200 words)

Generate response:
```

### 3. Learning Engine Service

**Responsibilities:**
- Collect feedback from approved/edited/rejected drafts
- Analyze patterns in team corrections
- Update response templates and classification models
- Track performance metrics
- Recommend auto-send eligibility

**Key Interfaces:**

```typescript
interface LearningEngine {
  // Record feedback from team review
  recordFeedback(feedback: ResponseFeedback): Promise<void>;
  
  // Analyze corrections and update models
  processLearningBatch(): Promise<LearningReport>;
  
  // Check if category qualifies for auto-send
  evaluateAutoSendEligibility(category: string): Promise<AutoSendEvaluation>;
  
  // Generate performance reports
  generateMetricsReport(timeRange: DateRange): Promise<MetricsReport>;
}

interface ResponseFeedback {
  draftId: string;
  originalResponse: string;
  finalResponse?: string; // null if rejected
  action: 'approved' | 'edited' | 'rejected';
  edits?: TextDiff[];
  rejectionReason?: string;
  reviewedBy: string;
  reviewedAt: Date;
}

interface LearningReport {
  processedFeedbackCount: number;
  identifiedPatterns: Pattern[];
  updatedTemplates: string[];
  improvementMetrics: {
    approvalRateChange: number;
    avgEditDistance: number;
  };
}

interface AutoSendEvaluation {
  category: string;
  eligible: boolean;
  approvalRate: number;
  sampleSize: number;
  recommendation: string;
}

interface MetricsReport {
  timeRange: DateRange;
  totalEmailsProcessed: number;
  categorization: {
    accuracy: number;
    byCategory: Record<string, number>;
  };
  responses: {
    totalGenerated: number;
    approvalRate: number;
    autoSentCount: number;
    avgResponseTime: number;
  };
  timeSaved: {
    estimatedHours: number;
    emailsAutomated: number;
  };
}
```

**Learning Strategy:**
- Batch process feedback every 24 hours
- Use edit distance algorithms to identify common corrections
- Update prompt templates with successful patterns
- Fine-tune classification model with corrected labels
- A/B test template variations

### 4. Approval Workflow Interface

**Responsibilities:**
- Display pending draft responses for review
- Allow team to approve, edit, or reject drafts
- Provide context (original email, category, confidence)
- Enable bulk actions for efficiency
- Show learning metrics and suggestions

**Key Interfaces:**

```typescript
interface ApprovalWorkflow {
  // Get pending drafts for review
  getPendingDrafts(filters?: DraftFilters): Promise<DraftResponse[]>;
  
  // Approve and send a draft
  approveDraft(draftId: string, userId: string): Promise<void>;
  
  // Edit and send a draft
  editAndSend(draftId: string, editedBody: string, userId: string): Promise<void>;
  
  // Reject a draft
  rejectDraft(draftId: string, reason: string, userId: string): Promise<void>;
  
  // Bulk approve multiple drafts
  bulkApprove(draftIds: string[], userId: string): Promise<BulkResult>;
}

interface DraftFilters {
  category?: EmailCategory['category'];
  confidenceMin?: number;
  dateRange?: DateRange;
  status?: DraftResponse['status'];
}

interface BulkResult {
  successful: string[];
  failed: Array<{ draftId: string; error: string }>;
}
```

**UI Components:**
- Dashboard with pending drafts queue
- Side-by-side view: original email + draft response
- Inline editing with rich text editor
- Quick action buttons (Approve, Edit, Reject)
- Confidence indicator and category badge
- Gmail Add-on for in-context review

### 5. Gmail Integration Layer

**Responsibilities:**
- Authenticate with Gmail API using OAuth 2.0
- Set up push notifications for new emails
- Send emails via Gmail API
- Apply labels and manage threads
- Handle rate limits and quotas

**Key Interfaces:**

```typescript
interface GmailIntegration {
  // Authenticate user
  authenticate(userId: string): Promise<AuthTokens>;
  
  // Set up push notifications
  setupPushNotifications(userId: string): Promise<void>;
  
  // Fetch emails
  fetchEmails(query: GmailQuery): Promise<Email[]>;
  
  // Send email
  sendEmail(draft: EmailDraft): Promise<string>; // returns message ID
  
  // Apply labels
  applyLabels(messageId: string, labels: string[]): Promise<void>;
}

interface GmailQuery {
  userId: string;
  query?: string; // Gmail search syntax
  maxResults?: number;
  pageToken?: string;
}

interface EmailDraft {
  to: string;
  subject: string;
  body: string;
  threadId?: string; // for replies
  inReplyTo?: string;
  references?: string;
}

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
}
```

**Gmail API Setup:**
- OAuth 2.0 scopes: `gmail.readonly`, `gmail.send`, `gmail.modify`
- Push notifications via Cloud Pub/Sub
- Rate limit: 250 quota units per user per second
- Implement exponential backoff for retries

## Data Models

### Database Schema

**emails table:**
```sql
CREATE TABLE emails (
  id VARCHAR(255) PRIMARY KEY,
  thread_id VARCHAR(255) NOT NULL,
  user_id VARCHAR(255) NOT NULL,
  from_address VARCHAR(255) NOT NULL,
  to_address VARCHAR(255) NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  received_at TIMESTAMP NOT NULL,
  processed_at TIMESTAMP,
  category VARCHAR(50),
  category_confidence DECIMAL(3,2),
  status VARCHAR(50) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_received (user_id, received_at),
  INDEX idx_category (category),
  INDEX idx_status (status)
);
```

**draft_responses table:**
```sql
CREATE TABLE draft_responses (
  id UUID PRIMARY KEY,
  email_id VARCHAR(255) NOT NULL REFERENCES emails(id),
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  generated_at TIMESTAMP NOT NULL,
  status VARCHAR(50) NOT NULL,
  confidence DECIMAL(3,2),
  reviewed_by VARCHAR(255),
  reviewed_at TIMESTAMP,
  final_body TEXT,
  sent_message_id VARCHAR(255),
  auto_sent BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_email (email_id),
  INDEX idx_status (status),
  INDEX idx_reviewed (reviewed_at)
);
```

**response_templates table:**
```sql
CREATE TABLE response_templates (
  id UUID PRIMARY KEY,
  category VARCHAR(50) NOT NULL,
  template TEXT NOT NULL,
  variables JSONB,
  usage_count INTEGER DEFAULT 0,
  approval_count INTEGER DEFAULT 0,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_category (category),
  INDEX idx_active (active)
);
```

**feedback_history table:**
```sql
CREATE TABLE feedback_history (
  id UUID PRIMARY KEY,
  draft_id UUID NOT NULL REFERENCES draft_responses(id),
  action VARCHAR(50) NOT NULL,
  original_response TEXT NOT NULL,
  final_response TEXT,
  edit_distance INTEGER,
  rejection_reason TEXT,
  reviewed_by VARCHAR(255) NOT NULL,
  reviewed_at TIMESTAMP NOT NULL,
  processed_for_learning BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_draft (draft_id),
  INDEX idx_learning (processed_for_learning)
);
```

**user_preferences table:**
```sql
CREATE TABLE user_preferences (
  user_id VARCHAR(255) PRIMARY KEY,
  auto_send_categories JSONB DEFAULT '[]',
  notification_settings JSONB,
  gmail_tokens JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

## Error Handling

### Error Categories and Strategies

**1. Gmail API Errors:**
- Rate limit exceeded (429): Implement exponential backoff, queue requests
- Authentication failure (401): Refresh OAuth tokens, re-authenticate if needed
- Network timeout: Retry up to 5 times with exponential backoff
- Invalid request (400): Log error, flag email for manual review

**2. LLM API Errors:**
- Rate limit: Queue requests, implement request throttling
- Timeout: Retry with shorter context, fallback to template-based response
- Invalid response: Regenerate with modified prompt, escalate to manual review
- Cost limits: Implement daily budget caps, alert administrators

**3. Processing Errors:**
- Categorization confidence below threshold: Flag for manual review
- Missing email data: Log error, skip processing, notify team
- Database connection failure: Queue operations in Redis, retry when available
- Template not found: Use generic template, log for template creation

**4. User Errors:**
- Invalid edit: Validate before saving, show error message
- Concurrent edits: Implement optimistic locking, show conflict resolution UI
- Permission denied: Check user roles, show appropriate error message

### Error Response Format

```typescript
interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: any;
    retryable: boolean;
    timestamp: Date;
  };
}
```

### Logging Strategy

- Log all API calls with request/response details
- Track processing times for performance monitoring
- Log all errors with stack traces and context
- Implement structured logging (JSON format)
- Set up alerts for critical errors (authentication failures, high error rates)

## Testing Strategy

### Unit Testing
- Test individual functions in isolation
- Mock external dependencies (Gmail API, LLM API, database)
- Focus on business logic: categorization, template matching, feedback processing
- Target: 80% code coverage
- Tools: Jest, ts-jest

### Integration Testing
- Test component interactions
- Use test Gmail account and sandbox environment
- Test full email processing pipeline
- Verify database operations
- Test OAuth flow
- Tools: Jest, Supertest, Testcontainers for PostgreSQL

### End-to-End Testing
- Simulate real user workflows
- Test complete email automation flow: receive → categorize → generate → approve → send
- Test approval workflow UI
- Verify Gmail integration
- Test learning engine with feedback loops
- Tools: Playwright or Cypress

### Performance Testing
- Load test: Process 100+ emails concurrently
- Stress test: Verify behavior under Gmail API rate limits
- Response time: Ensure categorization < 30s, draft generation < 60s
- Tools: k6 or Artillery

### User Acceptance Testing
- Deploy to staging environment with real RTS team
- Process actual emails (with permission)
- Gather feedback on response quality
- Measure time savings and approval rates
- Iterate based on feedback

### Testing Priorities for POC
1. Core email categorization accuracy
2. Draft response quality and relevance
3. Gmail API integration reliability
4. Approval workflow usability
5. Basic learning engine functionality

## Security Considerations

**Authentication & Authorization:**
- OAuth 2.0 for Gmail access with minimal required scopes
- Secure token storage (encrypted at rest)
- Token refresh mechanism
- Role-based access control for approval workflow

**Data Privacy:**
- Encrypt sensitive email data at rest
- Use HTTPS for all API communications
- Implement data retention policies
- Comply with GDPR/privacy regulations
- Anonymize data used for model training

**API Security:**
- Rate limiting on all endpoints
- Input validation and sanitization
- CORS configuration
- API key rotation
- Audit logging for all actions

## Deployment Architecture

**POC Deployment:**
- Single cloud instance (AWS EC2 or GCP Compute Engine)
- Managed PostgreSQL database (RDS or Cloud SQL)
- Managed Redis (ElastiCache or Memorystore)
- Cloud storage for logs and backups
- Environment: Staging/Demo environment for client review

**Production Considerations (Post-POC):**
- Load balancer for high availability
- Auto-scaling for email processing workers
- Database replication for reliability
- CDN for frontend assets
- Monitoring and alerting (CloudWatch, Datadog)
- Backup and disaster recovery procedures

## Success Metrics

**For POC Demonstration:**
- Categorization accuracy: >85%
- Draft approval rate: >70%
- Response generation time: <60 seconds
- System uptime: >95%
- Time saved per email: >5 minutes average

**Business Impact Metrics:**
- Emails automated per day
- Hours saved per week
- Response time improvement
- Team satisfaction score
- Client satisfaction (faster responses)

# Controllers

This directory contains all HTTP request handlers (controllers) for the AI Email Automation Assistant API.

## Available Controllers

### AuthController
Handles OAuth 2.0 authentication flow with Gmail.

**Endpoints:**
- `GET /auth/gmail` - Initiate OAuth flow
- `GET /auth/callback` - Handle OAuth callback
- `GET /auth/status` - Check authentication status
- `POST /auth/revoke` - Revoke Gmail access

### WebhookController
Handles Gmail push notifications via Cloud Pub/Sub.

**Endpoints:**
- `POST /webhook/gmail` - Receive Gmail push notifications
- `POST /webhook/setup` - Setup push notifications for a user
- `POST /webhook/stop` - Stop push notifications for a user

### DraftController
Handles the approval workflow for draft responses.

**Endpoints:**
- `GET /api/drafts` - Retrieve pending drafts with filters
- `POST /api/drafts/:id/approve` - Approve and send a draft
- `PUT /api/drafts/:id/edit` - Edit and send a draft
- `POST /api/drafts/:id/reject` - Reject a draft with reason
- `POST /api/drafts/bulk-approve` - Bulk approve multiple drafts

## Draft API Details

### GET /api/drafts
Retrieve pending drafts with optional filters.

**Query Parameters:**
- `category` (optional) - Filter by email category
- `confidenceMin` (optional) - Minimum confidence score (0-1)
- `dateFrom` (optional) - Start date (ISO 8601)
- `dateTo` (optional) - End date (ISO 8601)
- `status` (optional) - Draft status (default: pending_review)
- `limit` (optional) - Number of results (default: 50)
- `offset` (optional) - Pagination offset (default: 0)

**Response:**
```json
{
  "drafts": [
    {
      "id": "uuid",
      "emailId": "gmail-message-id",
      "subject": "Re: Event Inquiry",
      "body": "Draft response text...",
      "generatedAt": "2025-11-15T10:00:00Z",
      "status": "pending_review",
      "confidence": 0.92,
      "email": {
        "id": "gmail-message-id",
        "fromAddress": "client@example.com",
        "subject": "Event Inquiry",
        "body": "Original email text...",
        "receivedAt": "2025-11-15T09:00:00Z",
        "category": "event_inquiry"
      }
    }
  ],
  "total": 1,
  "limit": 50,
  "offset": 0
}
```

### POST /api/drafts/:id/approve
Approve and send a draft response.

**Request Body:**
```json
{
  "userId": "user@example.com"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Draft approved and sent successfully",
  "draftId": "uuid",
  "messageId": "gmail-message-id",
  "threadId": "gmail-thread-id"
}
```

### PUT /api/drafts/:id/edit
Edit and send a draft response.

**Request Body:**
```json
{
  "userId": "user@example.com",
  "body": "Edited response text..."
}
```

**Response:**
```json
{
  "success": true,
  "message": "Draft edited and sent successfully",
  "draftId": "uuid",
  "messageId": "gmail-message-id",
  "threadId": "gmail-thread-id",
  "editDistance": 42
}
```

### POST /api/drafts/:id/reject
Reject a draft with a reason.

**Request Body:**
```json
{
  "userId": "user@example.com",
  "reason": "Response tone is too formal"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Draft rejected successfully",
  "draftId": "uuid"
}
```

### POST /api/drafts/bulk-approve
Bulk approve multiple drafts.

**Request Body:**
```json
{
  "userId": "user@example.com",
  "draftIds": ["uuid1", "uuid2", "uuid3"]
}
```

**Response:**
```json
{
  "success": true,
  "message": "Bulk approval completed: 2 succeeded, 1 failed",
  "result": {
    "successful": ["uuid1", "uuid2"],
    "failed": [
      {
        "draftId": "uuid3",
        "error": "Draft has already been approved"
      }
    ]
  }
}
```

## Error Responses

All endpoints return errors in a consistent format:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message",
    "retryable": true,
    "timestamp": "2025-11-15T10:00:00Z"
  }
}
```

Common error codes:
- `MISSING_USER_ID` - userId not provided
- `DRAFT_NOT_FOUND` - Draft ID doesn't exist
- `DRAFT_ALREADY_PROCESSED` - Draft has already been approved/rejected/edited
- `EMAIL_NOT_FOUND` - Associated email not found
- `APPROVE_DRAFT_FAILED` - Failed to approve draft
- `EDIT_DRAFT_FAILED` - Failed to edit draft
- `REJECT_DRAFT_FAILED` - Failed to reject draft
- `BULK_APPROVE_FAILED` - Failed to bulk approve drafts

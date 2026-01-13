# API Documentation

This document provides comprehensive documentation for the AI Email Automation Assistant REST API.

## Base URL

```
http://localhost:3000/api
```

For production, replace with your deployed API URL.

## Authentication

### OAuth 2.0 Flow

The API uses Gmail OAuth 2.0 for authentication.

#### Initiate Authentication

```http
GET /auth/login
```

Redirects to Google OAuth consent screen.

**Response:**
- Redirects to Google OAuth page

#### OAuth Callback

```http
GET /auth/callback?code={authorization_code}
```

Handles OAuth callback and stores tokens.

**Query Parameters:**
- `code` (string, required): Authorization code from Google

**Response:**
```json
{
  "success": true,
  "message": "Authentication successful",
  "userId": "user@example.com"
}
```

#### Check Authentication Status

```http
GET /auth/status
```

Check if user is authenticated.

**Response:**
```json
{
  "authenticated": true,
  "userId": "user@example.com"
}
```

## Drafts API

### Get Pending Drafts

```http
GET /drafts
```

Retrieve all pending draft responses.

**Query Parameters:**
- `category` (string, optional): Filter by email category
  - Values: `event_inquiry`, `booking_confirmation`, `technical_question`, `participant_query`, `vendor_communication`, `manual_review`
- `minConfidence` (number, optional): Minimum confidence score (0-1)
- `maxConfidence` (number, optional): Maximum confidence score (0-1)
- `status` (string, optional): Filter by draft status
  - Values: `pending_review`, `approved`, `rejected`, `edited`, `sent`
- `page` (number, optional): Page number for pagination (default: 1)
- `limit` (number, optional): Items per page (default: 20, max: 100)

**Example Request:**
```bash
curl -X GET "http://localhost:3000/api/drafts?category=event_inquiry&minConfidence=0.8&page=1&limit=10"
```

**Response:**
```json
{
  "success": true,
  "data": {
    "drafts": [
      {
        "id": "550e8400-e29b-41d4-a716-446655440000",
        "emailId": "email_001",
        "subject": "Re: Corporate Team Building Event Inquiry",
        "body": "Dear Sarah,\n\nThank you for your interest...",
        "generatedAt": "2024-01-15T10:00:00Z",
        "status": "pending_review",
        "confidence": 0.88,
        "autoSent": false,
        "email": {
          "id": "email_001",
          "fromAddress": "sarah.johnson@techcorp.com",
          "subject": "Corporate Team Building Event Inquiry",
          "body": "Hi there,\n\nI'm reaching out...",
          "receivedAt": "2024-01-15T09:30:00Z",
          "category": "event_inquiry",
          "categoryConfidence": 0.92
        }
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 25,
      "totalPages": 3
    }
  }
}
```

### Get Single Draft

```http
GET /drafts/:id
```

Retrieve a specific draft by ID.

**Path Parameters:**
- `id` (string, required): Draft ID (UUID)

**Example Request:**
```bash
curl -X GET "http://localhost:3000/api/drafts/550e8400-e29b-41d4-a716-446655440000"
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "emailId": "email_001",
    "subject": "Re: Corporate Team Building Event Inquiry",
    "body": "Dear Sarah,\n\nThank you for your interest...",
    "generatedAt": "2024-01-15T10:00:00Z",
    "status": "pending_review",
    "confidence": 0.88,
    "autoSent": false,
    "email": {
      "id": "email_001",
      "threadId": "thread_001",
      "fromAddress": "sarah.johnson@techcorp.com",
      "toAddress": "demo@rts-events.com",
      "subject": "Corporate Team Building Event Inquiry",
      "body": "Hi there,\n\nI'm reaching out...",
      "receivedAt": "2024-01-15T09:30:00Z",
      "category": "event_inquiry",
      "categoryConfidence": 0.92
    }
  }
}
```

### Approve Draft

```http
POST /drafts/:id/approve
```

Approve and send a draft response.

**Path Parameters:**
- `id` (string, required): Draft ID (UUID)

**Request Body:**
```json
{
  "reviewedBy": "user@example.com"
}
```

**Example Request:**
```bash
curl -X POST "http://localhost:3000/api/drafts/550e8400-e29b-41d4-a716-446655440000/approve" \
  -H "Content-Type: application/json" \
  -d '{"reviewedBy": "user@example.com"}'
```

**Response:**
```json
{
  "success": true,
  "message": "Draft approved and email sent successfully",
  "data": {
    "draftId": "550e8400-e29b-41d4-a716-446655440000",
    "sentMessageId": "18d1e2f3a4b5c6d7",
    "status": "sent"
  }
}
```

### Edit and Send Draft

```http
PUT /drafts/:id/edit
```

Edit a draft response and send the edited version.

**Path Parameters:**
- `id` (string, required): Draft ID (UUID)

**Request Body:**
```json
{
  "editedBody": "Dear Sarah,\n\nThank you for your interest in RTS Events...",
  "reviewedBy": "user@example.com"
}
```

**Example Request:**
```bash
curl -X PUT "http://localhost:3000/api/drafts/550e8400-e29b-41d4-a716-446655440000/edit" \
  -H "Content-Type: application/json" \
  -d '{
    "editedBody": "Dear Sarah,\n\nThank you...",
    "reviewedBy": "user@example.com"
  }'
```

**Response:**
```json
{
  "success": true,
  "message": "Draft edited and email sent successfully",
  "data": {
    "draftId": "550e8400-e29b-41d4-a716-446655440000",
    "sentMessageId": "18d1e2f3a4b5c6d7",
    "status": "edited",
    "editDistance": 45
  }
}
```

### Reject Draft

```http
POST /drafts/:id/reject
```

Reject a draft response with a reason.

**Path Parameters:**
- `id` (string, required): Draft ID (UUID)

**Request Body:**
```json
{
  "reason": "Incorrect event date mentioned",
  "reviewedBy": "user@example.com"
}
```

**Example Request:**
```bash
curl -X POST "http://localhost:3000/api/drafts/550e8400-e29b-41d4-a716-446655440000/reject" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Incorrect event date mentioned",
    "reviewedBy": "user@example.com"
  }'
```

**Response:**
```json
{
  "success": true,
  "message": "Draft rejected successfully",
  "data": {
    "draftId": "550e8400-e29b-41d4-a716-446655440000",
    "status": "rejected"
  }
}
```

### Bulk Approve Drafts

```http
POST /drafts/bulk-approve
```

Approve and send multiple drafts at once.

**Request Body:**
```json
{
  "draftIds": [
    "550e8400-e29b-41d4-a716-446655440000",
    "660e8400-e29b-41d4-a716-446655440001"
  ],
  "reviewedBy": "user@example.com"
}
```

**Example Request:**
```bash
curl -X POST "http://localhost:3000/api/drafts/bulk-approve" \
  -H "Content-Type: application/json" \
  -d '{
    "draftIds": ["550e8400-e29b-41d4-a716-446655440000"],
    "reviewedBy": "user@example.com"
  }'
```

**Response:**
```json
{
  "success": true,
  "message": "Bulk approval completed",
  "data": {
    "successful": [
      {
        "draftId": "550e8400-e29b-41d4-a716-446655440000",
        "sentMessageId": "18d1e2f3a4b5c6d7"
      }
    ],
    "failed": [],
    "summary": {
      "total": 1,
      "succeeded": 1,
      "failed": 0
    }
  }
}
```

## Metrics API

### Get Metrics Summary

```http
GET /metrics
```

Retrieve performance metrics and statistics.

**Query Parameters:**
- `startDate` (string, optional): Start date (ISO 8601 format)
- `endDate` (string, optional): End date (ISO 8601 format)
- `category` (string, optional): Filter by category

**Example Request:**
```bash
curl -X GET "http://localhost:3000/api/metrics?startDate=2024-01-01&endDate=2024-01-31"
```

**Response:**
```json
{
  "success": true,
  "data": {
    "overview": {
      "totalEmailsProcessed": 150,
      "totalDraftsGenerated": 145,
      "totalEmailsSent": 120,
      "approvalRate": 0.75,
      "editRate": 0.20,
      "rejectionRate": 0.05,
      "avgResponseTime": 3600,
      "timeSaved": 40
    },
    "byCategory": {
      "event_inquiry": {
        "count": 50,
        "approvalRate": 0.70,
        "avgConfidence": 0.85
      },
      "booking_confirmation": {
        "count": 40,
        "approvalRate": 0.95,
        "avgConfidence": 0.92
      },
      "technical_question": {
        "count": 25,
        "approvalRate": 0.65,
        "avgConfidence": 0.80
      },
      "participant_query": {
        "count": 20,
        "approvalRate": 0.80,
        "avgConfidence": 0.88
      },
      "vendor_communication": {
        "count": 15,
        "approvalRate": 0.70,
        "avgConfidence": 0.82
      }
    },
    "timeRange": {
      "startDate": "2024-01-01T00:00:00Z",
      "endDate": "2024-01-31T23:59:59Z"
    }
  }
}
```

### Get Category Performance

```http
GET /metrics/categories
```

Get detailed performance metrics by category.

**Response:**
```json
{
  "success": true,
  "data": {
    "categories": [
      {
        "category": "booking_confirmation",
        "totalEmails": 40,
        "approvalRate": 0.95,
        "editRate": 0.03,
        "rejectionRate": 0.02,
        "avgConfidence": 0.92,
        "autoSendEligible": true
      },
      {
        "category": "event_inquiry",
        "totalEmails": 50,
        "approvalRate": 0.70,
        "editRate": 0.25,
        "rejectionRate": 0.05,
        "avgConfidence": 0.85,
        "autoSendEligible": false
      }
    ]
  }
}
```

## Webhook API

### Gmail Push Notification Webhook

```http
POST /webhook/gmail
```

Receives push notifications from Gmail via Cloud Pub/Sub.

**Request Body:**
```json
{
  "message": {
    "data": "base64_encoded_data",
    "messageId": "message_id",
    "publishTime": "2024-01-15T10:00:00Z"
  },
  "subscription": "projects/project-id/subscriptions/subscription-name"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Notification processed"
}
```

**Note:** This endpoint is called automatically by Google Cloud Pub/Sub.

## Error Responses

### Error Format

All errors follow this format:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message",
    "details": {}
  }
}
```

### Common Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `DRAFT_NOT_FOUND` | 404 | Draft ID does not exist |
| `INVALID_REQUEST` | 400 | Request validation failed |
| `UNAUTHORIZED` | 401 | Authentication required |
| `FORBIDDEN` | 403 | Insufficient permissions |
| `GMAIL_API_ERROR` | 502 | Gmail API request failed |
| `DATABASE_ERROR` | 500 | Database operation failed |
| `INTERNAL_ERROR` | 500 | Unexpected server error |

### Example Error Response

```json
{
  "success": false,
  "error": {
    "code": "DRAFT_NOT_FOUND",
    "message": "Draft with ID 550e8400-e29b-41d4-a716-446655440000 not found",
    "details": {
      "draftId": "550e8400-e29b-41d4-a716-446655440000"
    }
  }
}
```

## Rate Limiting

The API implements rate limiting to ensure fair usage:

- **Rate Limit:** 100 requests per minute per user
- **Burst Limit:** 20 requests per second

**Rate Limit Headers:**
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1642252800
```

When rate limit is exceeded:

```json
{
  "success": false,
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "Too many requests. Please try again later.",
    "details": {
      "retryAfter": 60
    }
  }
}
```

## Pagination

List endpoints support pagination:

**Query Parameters:**
- `page` (number): Page number (default: 1)
- `limit` (number): Items per page (default: 20, max: 100)

**Response Format:**
```json
{
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "totalPages": 5,
    "hasNext": true,
    "hasPrev": false
  }
}
```

## Filtering and Sorting

### Filtering

Use query parameters to filter results:

```
GET /drafts?category=event_inquiry&minConfidence=0.8
```

### Sorting

Use `sortBy` and `sortOrder` parameters:

```
GET /drafts?sortBy=confidence&sortOrder=desc
```

**Available Sort Fields:**
- `generatedAt` - Draft generation time
- `confidence` - Confidence score
- `receivedAt` - Original email received time

**Sort Orders:**
- `asc` - Ascending
- `desc` - Descending

## Webhooks (Outgoing)

Configure webhooks to receive notifications about events:

### Available Events

- `draft.created` - New draft generated
- `draft.approved` - Draft approved
- `draft.edited` - Draft edited
- `draft.rejected` - Draft rejected
- `email.categorized` - Email categorized
- `email.sent` - Email sent

### Webhook Payload

```json
{
  "event": "draft.approved",
  "timestamp": "2024-01-15T10:00:00Z",
  "data": {
    "draftId": "550e8400-e29b-41d4-a716-446655440000",
    "emailId": "email_001",
    "reviewedBy": "user@example.com"
  }
}
```

## SDK Examples

### JavaScript/TypeScript

```typescript
import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:3000/api',
  headers: {
    'Content-Type': 'application/json'
  }
});

// Get pending drafts
const drafts = await api.get('/drafts', {
  params: {
    category: 'event_inquiry',
    minConfidence: 0.8
  }
});

// Approve a draft
const result = await api.post(`/drafts/${draftId}/approve`, {
  reviewedBy: 'user@example.com'
});
```

### Python

```python
import requests

BASE_URL = 'http://localhost:3000/api'

# Get pending drafts
response = requests.get(f'{BASE_URL}/drafts', params={
    'category': 'event_inquiry',
    'minConfidence': 0.8
})
drafts = response.json()

# Approve a draft
response = requests.post(
    f'{BASE_URL}/drafts/{draft_id}/approve',
    json={'reviewedBy': 'user@example.com'}
)
result = response.json()
```

### cURL

```bash
# Get pending drafts
curl -X GET "http://localhost:3000/api/drafts?category=event_inquiry&minConfidence=0.8"

# Approve a draft
curl -X POST "http://localhost:3000/api/drafts/550e8400-e29b-41d4-a716-446655440000/approve" \
  -H "Content-Type: application/json" \
  -d '{"reviewedBy": "user@example.com"}'
```

## Testing

### Postman Collection

A Postman collection is available for testing the API:

1. Import `postman/Email_Automation_API.postman_collection.json`
2. Set environment variables:
   - `base_url`: `http://localhost:3000`
   - `draft_id`: A valid draft ID
3. Run the collection

### Test Data

Use the seeded demo data for testing:
- Demo user: `demo@rts-events.com`
- Sample draft IDs available in database after seeding

## Versioning

Current API version: `v1`

Future versions will be accessible via:
```
http://localhost:3000/api/v2/...
```

## Support

For API support:
- Review this documentation
- Check the [Troubleshooting Guide](./TROUBLESHOOTING.md)
- Contact the development team

---

**API Version:** 1.0.0  
**Last Updated:** January 2024

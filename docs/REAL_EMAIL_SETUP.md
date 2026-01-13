# Real Email Integration Setup

This guide explains how to use the system with real Gmail emails instead of demo/seed data.

## Quick Start - Manual Fetch (Easiest)

The system now includes a "Fetch New Emails" button that will:
1. Fetch unread emails from your Gmail inbox
2. Categorize them automatically using AI
3. Generate draft responses
4. Display them in the Pending Drafts page with **real Gmail thread IDs**
5. Allow you to approve and send real replies

### How to Use:

1. **Authenticate with Gmail** (if not already done):
   - Visit: `http://localhost:3000/auth/gmail`
   - Grant permissions to your Gmail account

2. **Send yourself a test email**:
   - From another email account, send an email to your authenticated Gmail
   - Subject: "Test Event Inquiry"
   - Body: "Hi, I'm interested in booking a venue for 50 people in March. Can you provide details?"

3. **Fetch the email**:
   - Go to the Pending Drafts page
   - Click the "Fetch New Emails" button in the top right
   - Wait a few seconds for processing

4. **Review the draft**:
   - You'll see a new draft card appear with your real email
   - The draft will have a real Gmail thread ID
   - Click "Review" to see the AI-generated response

5. **Approve and Send**:
   - Click "Approve & Send"
   - The reply will be sent via Gmail to the original sender
   - It will appear in the same email thread

## How It Works

### Manual Fetch Flow:
```
Click "Fetch New Emails" Button
    ↓
POST /api/emails/fetch
    ↓
Fetch unread emails from Gmail API
    ↓
Store emails in database with real thread IDs
    ↓
Queue emails for processing (Bull queue)
    ↓
Categorize using OpenAI
    ↓
Generate draft responses using OpenAI
    ↓
Display in Pending Drafts UI
    ↓
User approves → Send via Gmail API with thread ID
```

### Key Features:
- **Real Thread IDs**: Emails fetched from Gmail have valid thread IDs
- **Thread Continuity**: Replies are sent in the same thread
- **Automatic Categorization**: AI categorizes emails (event_inquiry, booking_confirmation, etc.)
- **Context-Aware Responses**: AI generates responses based on email content and category
- **Historical Learning**: System learns from approved responses

## Advanced: Gmail Push Notifications (Real-Time)

For production use, you can set up Gmail Push Notifications via Google Cloud Pub/Sub to receive emails instantly.

### Prerequisites:
1. Google Cloud Project with billing enabled
2. Gmail API enabled
3. Cloud Pub/Sub API enabled
4. Service account with appropriate permissions

### Setup Steps:

#### 1. Create Pub/Sub Topic:
```bash
gcloud pubsub topics create gmail-push-notifications
```

#### 2. Grant Gmail Permission:
```bash
gcloud pubsub topics add-iam-policy-binding gmail-push-notifications \
  --member=serviceAccount:gmail-api-push@system.gserviceaccount.com \
  --role=roles/pubsub.publisher
```

#### 3. Create Subscription:
```bash
gcloud pubsub subscriptions create gmail-push-sub \
  --topic=gmail-push-notifications \
  --push-endpoint=https://your-domain.com/webhook/gmail
```

#### 4. Update Environment Variables:
```env
GMAIL_PUBSUB_TOPIC=projects/your-project-id/topics/gmail-push-notifications
```

#### 5. Setup Watch for User:
```bash
curl -X POST http://localhost:3000/webhook/setup \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "your-email@gmail.com",
    "labelIds": ["INBOX"]
  }'
```

### Push Notification Flow:
```
New Email Arrives in Gmail
    ↓
Gmail sends notification to Pub/Sub
    ↓
Pub/Sub pushes to /webhook/gmail
    ↓
WebhookController processes notification
    ↓
Fetch new email via Gmail API
    ↓
Process and generate draft
    ↓
Appears in Pending Drafts UI
```

## API Endpoints

### Fetch Emails Manually:
```bash
POST /api/emails/fetch
Content-Type: application/json

{
  "userId": "your-email@gmail.com",
  "query": "in:inbox is:unread",
  "maxResults": 10
}
```

### Get Queue Statistics:
```bash
GET /api/emails/queue-stats
```

### Setup Push Notifications:
```bash
POST /webhook/setup
Content-Type: application/json

{
  "userId": "your-email@gmail.com",
  "labelIds": ["INBOX"]
}
```

### Stop Push Notifications:
```bash
POST /webhook/stop
Content-Type: application/json

{
  "userId": "your-email@gmail.com"
}
```

## Testing Tips

1. **Use a test Gmail account** for initial testing
2. **Send emails from different addresses** to test categorization
3. **Try different email types**:
   - Event inquiries
   - Booking confirmations
   - Technical questions
   - Participant queries

4. **Monitor the logs** to see processing in action:
   ```bash
   # Backend logs
   npm run dev
   
   # Look for:
   # - "Fetching emails for user..."
   # - "Email categorized as..."
   # - "Generating draft for email..."
   # - "Draft generated successfully"
   ```

## Troubleshooting

### No emails fetched:
- Check Gmail authentication is valid
- Verify you have unread emails in inbox
- Check the query parameter (default: `in:inbox is:unread`)

### Drafts not appearing:
- Wait a few seconds for processing (categorization + draft generation)
- Check backend logs for errors
- Verify OpenAI API key is configured
- Check Redis is running (for Bull queue)

### Thread ID errors when sending:
- This should now be fixed with the thread ID validation
- Fake thread IDs (like `thread_001`) are automatically excluded
- Real Gmail thread IDs are 16-character hex strings

### Categorization issues:
- Check OpenAI API key and quota
- Review the email content (very short emails may be hard to categorize)
- Check the confidence threshold in config

## Configuration

### Email Fetch Settings:
```typescript
// In EmailController.ts
const query = 'in:inbox is:unread';  // Gmail search query
const maxResults = 10;                // Number of emails to fetch
```

### Categorization Threshold:
```typescript
// In config/env.ts
CATEGORIZATION_THRESHOLD=0.7  // Minimum confidence for auto-processing
```

### Queue Settings:
```typescript
// In EmailProcessorService.ts
maxConcurrentJobs: 5,    // Parallel processing
jobTimeout: 60000,       // 60 seconds per job
```

## Next Steps

1. **Test with real emails** using the manual fetch button
2. **Review and approve drafts** to train the system
3. **Set up Pub/Sub** for production real-time processing
4. **Configure auto-send** for high-confidence categories
5. **Monitor metrics** to track performance

## Support

For issues or questions:
- Check the logs for detailed error messages
- Review the API documentation
- Check Gmail API quotas in Google Cloud Console

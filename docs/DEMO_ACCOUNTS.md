# Demo User Accounts

This document describes the demo user accounts and test data configured for the POC environment.

## Demo User Account

### Primary Demo User

**Email:** `demo@rts-events.com`

**Purpose:** Main demonstration account with full access to all features

**Configuration:**
- Auto-send enabled for: `booking_confirmation` category
- All notifications enabled
- Sample emails and drafts pre-loaded

**Pre-configured Data:**
- 8 sample emails across all categories
- 4 pending draft responses for review
- 5 response templates
- User preferences configured

## Test Email Scenarios

The demo environment includes the following pre-seeded email scenarios:

### 1. Event Inquiries (2 emails)

**Email 1:** Corporate Team Building Event
- **From:** sarah.johnson@techcorp.com
- **Category:** event_inquiry
- **Confidence:** 92%
- **Status:** Has pending draft response
- **Use Case:** Demonstrates handling of corporate event inquiries

**Email 2:** Wedding Reception Venue
- **From:** michael.chen@startup.io
- **Category:** event_inquiry
- **Confidence:** 89%
- **Status:** Has pending draft response
- **Use Case:** Demonstrates handling of personal event inquiries

### 2. Booking Confirmations (2 emails)

**Email 3:** Conference Booking Confirmation
- **From:** events@globalcorp.com
- **Category:** booking_confirmation
- **Confidence:** 95%
- **Status:** Has pending draft response
- **Use Case:** Demonstrates auto-send eligible category (high confidence)

**Email 4:** Graduation Ceremony Confirmation
- **From:** david.park@university.edu
- **Category:** booking_confirmation
- **Confidence:** 97%
- **Status:** Categorized, ready for response generation
- **Use Case:** Demonstrates high-confidence categorization

### 3. Technical Questions (1 email)

**Email 5:** AV Equipment Specifications
- **From:** alex.rivera@techevents.com
- **Category:** technical_question
- **Confidence:** 88%
- **Status:** Categorized, ready for response generation
- **Use Case:** Demonstrates handling of technical inquiries

### 4. Participant Queries (1 email)

**Email 6:** Workshop Participant Question
- **From:** participant123@email.com
- **Category:** participant_query
- **Confidence:** 91%
- **Status:** Has pending draft response
- **Use Case:** Demonstrates handling of participant questions

### 5. Vendor Communications (1 email)

**Email 7:** Catering Vendor Update
- **From:** sales@cateringpro.com
- **Category:** vendor_communication
- **Confidence:** 86%
- **Status:** Categorized, ready for response generation
- **Use Case:** Demonstrates handling of vendor communications

### 6. Manual Review (1 email)

**Email 8:** Ambiguous Email
- **From:** random@example.com
- **Category:** manual_review
- **Confidence:** 45%
- **Status:** Flagged for manual review
- **Use Case:** Demonstrates low-confidence handling

## Response Templates

The demo environment includes 5 pre-configured response templates:

### 1. Event Inquiry Template
- **Category:** event_inquiry
- **Variables:** senderName, eventType, guestCount
- **Use Case:** General event inquiries

### 2. Booking Confirmation Template
- **Category:** booking_confirmation
- **Variables:** senderName, eventDate, venueName, guestCount, duration
- **Use Case:** Confirming event bookings

### 3. Technical Question Template
- **Category:** technical_question
- **Variables:** senderName, technicalDetails
- **Use Case:** Responding to technical inquiries

### 4. Participant Query Template
- **Category:** participant_query
- **Variables:** senderName, eventName, eventDate, eventDetails
- **Use Case:** Answering participant questions

### 5. Vendor Communication Template
- **Category:** vendor_communication
- **Variables:** senderName, companyName, responseContent
- **Use Case:** Responding to vendor communications

## User Preferences Configuration

### Auto-Send Settings

**Enabled Categories:**
- `booking_confirmation` - Automatically send responses for booking confirmations

**Disabled Categories:**
- `event_inquiry` - Requires manual review
- `technical_question` - Requires manual review
- `participant_query` - Requires manual review
- `vendor_communication` - Requires manual review
- `manual_review` - Always requires manual review

### Notification Settings

All notifications are enabled for the demo user:
- Email notifications: ✓ Enabled
- Draft ready notifications: ✓ Enabled
- Auto-send notifications: ✓ Enabled
- Error notifications: ✓ Enabled

## Testing Workflows

### Workflow 1: Review and Approve Draft

1. Log in to the dashboard
2. Navigate to "Pending Drafts"
3. Select the "Corporate Team Building Event" draft
4. Review the original email and generated response
5. Click "Approve" to send the response

### Workflow 2: Edit and Send Draft

1. Navigate to "Pending Drafts"
2. Select the "Wedding Reception Venue" draft
3. Click "Edit"
4. Make modifications to the response
5. Click "Send" to send the edited response
6. System records edits for learning

### Workflow 3: Reject Draft

1. Navigate to "Pending Drafts"
2. Select any draft
3. Click "Reject"
4. Provide a rejection reason
5. System records feedback for learning

### Workflow 4: Bulk Approve

1. Navigate to "Pending Drafts"
2. Select multiple drafts using checkboxes
3. Click "Bulk Approve"
4. Confirm the action
5. All selected drafts are sent

### Workflow 5: View Metrics

1. Navigate to "Metrics" dashboard
2. View approval rates by category
3. See time saved statistics
4. Review processing metrics

## Adding More Test Data

To add more test emails to the demo environment:

1. Use the Gmail API to send test emails to the demo account
2. Or manually insert data using the seeding script
3. Or use the API endpoints to create test data

### Example: Creating a Test Email via API

```bash
curl -X POST http://localhost:3000/api/emails \
  -H "Content-Type: application/json" \
  -d '{
    "from": "test@example.com",
    "subject": "Test Event Inquiry",
    "body": "I would like to inquire about hosting an event..."
  }'
```

## Resetting Demo Data

To reset the demo environment to its initial state:

```bash
# Re-run the seeding script
npm run seed
```

This will:
- Clear existing demo data
- Re-insert all sample emails
- Re-create response templates
- Reset user preferences

## Security Notes

⚠️ **Important:** These are demo accounts for POC purposes only.

- Do not use real customer data in the demo environment
- Do not share demo credentials publicly
- Reset demo data before showing to external stakeholders
- Use separate accounts for production deployment

## Support

For questions about demo accounts or test data:
- Review the [POC Setup Guide](./POC_SETUP.md)
- Check the [User Guide](./USER_GUIDE.md)
- Contact the development team

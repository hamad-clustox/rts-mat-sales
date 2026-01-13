# User Guide - AI Email Automation Assistant

This guide provides detailed instructions for using the AI Email Automation Assistant approval workflow and features.

## Table of Contents

1. [Getting Started](#getting-started)
2. [Dashboard Overview](#dashboard-overview)
3. [Reviewing Draft Responses](#reviewing-draft-responses)
4. [Managing Drafts](#managing-drafts)
5. [Understanding Categories](#understanding-categories)
6. [Metrics and Analytics](#metrics-and-analytics)
7. [Settings and Preferences](#settings-and-preferences)
8. [Best Practices](#best-practices)

## Getting Started

### Accessing the Dashboard

1. Open your web browser
2. Navigate to `http://localhost:5173` (or your configured URL)
3. You'll see the main dashboard with pending drafts

### First-Time Setup

If this is your first time using the system:

1. Authenticate with Gmail (if not already done)
2. Review your user preferences
3. Familiarize yourself with the dashboard layout
4. Review the sample drafts to understand the workflow

## Dashboard Overview

### Main Navigation

The dashboard includes the following sections:

**Pending Drafts**
- View all draft responses awaiting review
- Filter and search drafts
- Take action on individual or multiple drafts

**Metrics**
- View performance statistics
- Track approval rates
- Monitor time savings

**Settings** (if available)
- Configure auto-send preferences
- Manage notification settings
- Update response templates

### Dashboard Layout

```
┌─────────────────────────────────────────────────────┐
│  Header: AI Email Automation Assistant              │
├──────────┬──────────────────────────────────────────┤
│          │                                           │
│ Sidebar  │  Main Content Area                        │
│          │  - Pending Drafts List                    │
│ - Drafts │  - Filters                                │
│ - Metrics│  - Draft Cards                            │
│          │  - Pagination                             │
│          │                                           │
└──────────┴──────────────────────────────────────────┘
```

## Reviewing Draft Responses

### Understanding Draft Cards

Each draft card displays:

- **Email Subject**: The subject line of the original email
- **Category Badge**: The email category (color-coded)
- **Confidence Score**: AI confidence in the response (0-100%)
- **Sender Information**: Who sent the original email
- **Preview**: First few lines of the draft response
- **Timestamp**: When the draft was generated
- **Action Buttons**: Approve, Edit, Reject

### Confidence Indicators

**High Confidence (85-100%)**
- Green indicator
- Generally safe to approve
- May be eligible for auto-send

**Medium Confidence (70-84%)**
- Yellow indicator
- Review carefully before approving
- May need minor edits

**Low Confidence (Below 70%)**
- Red indicator
- Requires careful review
- Often needs editing or rejection

### Opening a Draft for Review

1. Click on any draft card
2. A modal/detail view opens showing:
   - **Left Panel**: Original email with full context
   - **Right Panel**: Generated draft response
3. Review both panels carefully
4. Check for:
   - Accuracy of information
   - Appropriate tone
   - Completeness of response
   - Proper personalization

## Managing Drafts

### Approving a Draft

**When to Approve:**
- Response is accurate and complete
- Tone is appropriate
- All questions are answered
- No edits needed

**How to Approve:**
1. Open the draft for review
2. Click the "Approve" button
3. Confirm the action (if prompted)
4. The email is sent immediately
5. Draft status changes to "Approved"

### Editing a Draft

**When to Edit:**
- Response is mostly good but needs minor changes
- Need to add specific details
- Want to adjust tone or wording
- Need to correct inaccuracies

**How to Edit:**
1. Open the draft for review
2. Click the "Edit" button
3. Make your changes in the editor
4. Review your edits
5. Click "Send" to send the edited version
6. Your edits are recorded for system learning

**Editing Tips:**
- Make minimal necessary changes
- Maintain consistent tone
- Don't rewrite completely (better to reject and write manually)
- Your edits help the AI learn and improve

### Rejecting a Draft

**When to Reject:**
- Response is significantly inaccurate
- Wrong tone or approach
- Missing critical information
- Better to write response manually

**How to Reject:**
1. Open the draft for review
2. Click the "Reject" button
3. Provide a rejection reason (required)
4. Click "Confirm"
5. Draft is marked as rejected
6. You can write a manual response in Gmail

**Rejection Reasons Help the System Learn:**
- Be specific about what was wrong
- Examples:
  - "Incorrect event date mentioned"
  - "Too formal for this client"
  - "Missing pricing information"
  - "Wrong venue suggested"

### Bulk Actions

**Bulk Approve:**
1. Select multiple drafts using checkboxes
2. Click "Bulk Approve" button
3. Review the list of selected drafts
4. Confirm the action
5. All selected drafts are sent

**Best Practices for Bulk Actions:**
- Only bulk approve high-confidence drafts
- Review at least one draft from each category first
- Don't bulk approve more than 10 at once
- Verify all are from the same category if possible

## Understanding Categories

### Email Categories

The system categorizes emails into six types:

#### 1. Event Inquiry
**Description:** Questions about hosting events

**Common Topics:**
- Venue availability
- Pricing information
- Capacity questions
- Service offerings

**Typical Response Time:** Within 24 hours

**Auto-Send Eligible:** No (requires personalization)

#### 2. Booking Confirmation
**Description:** Confirmations of event bookings

**Common Topics:**
- Confirming dates
- Finalizing details
- Contract requests
- Deposit information

**Typical Response Time:** Within 4 hours

**Auto-Send Eligible:** Yes (after meeting approval threshold)

#### 3. Technical Question
**Description:** Questions about equipment and technical capabilities

**Common Topics:**
- AV equipment specs
- Internet connectivity
- Power requirements
- Technical support

**Typical Response Time:** Within 24 hours

**Auto-Send Eligible:** No (requires technical accuracy)

#### 4. Participant Query
**Description:** Questions from event participants

**Common Topics:**
- Event logistics
- Parking information
- Schedule questions
- What to bring

**Typical Response Time:** Within 12 hours

**Auto-Send Eligible:** Potentially (after high approval rate)

#### 5. Vendor Communication
**Description:** Communications from vendors and partners

**Common Topics:**
- Service offerings
- Partnership opportunities
- Invoice questions
- Scheduling

**Typical Response Time:** Within 48 hours

**Auto-Send Eligible:** No (requires business judgment)

#### 6. Manual Review
**Description:** Emails that couldn't be confidently categorized

**Common Topics:** Varies widely

**Typical Response Time:** Varies

**Auto-Send Eligible:** Never

### Category Filters

Use category filters to:
- Focus on specific types of emails
- Prioritize urgent categories
- Review similar emails together
- Track performance by category

## Metrics and Analytics

### Available Metrics

**Approval Rate**
- Percentage of drafts approved without edits
- Tracked by category
- Indicates AI performance

**Edit Rate**
- Percentage of drafts that required editing
- Shows where AI needs improvement
- Helps identify training opportunities

**Rejection Rate**
- Percentage of drafts rejected
- Indicates problematic categories
- Guides template improvements

**Time Saved**
- Estimated hours saved by automation
- Based on average email composition time
- Calculated per category

**Emails Processed**
- Total emails categorized
- Total drafts generated
- Total emails sent

**Response Time**
- Average time from email receipt to response
- Tracked by category
- Compared to manual baseline

### Using Metrics

**Daily Review:**
- Check approval rates
- Identify problematic categories
- Monitor system performance

**Weekly Analysis:**
- Review trends over time
- Identify improvement areas
- Adjust auto-send settings

**Monthly Reporting:**
- Generate performance reports
- Calculate ROI
- Share with stakeholders

## Settings and Preferences

### Auto-Send Configuration

**Enabling Auto-Send for a Category:**

⚠️ **Important:** Only enable auto-send for categories with:
- 95%+ approval rate
- 50+ sample emails
- Consistent quality
- Low risk of errors

**Current Auto-Send Categories:**
- Booking Confirmation (enabled by default in POC)

### Notification Settings

Configure notifications for:
- New drafts ready for review
- Auto-sent emails
- System errors
- Daily summaries

### Response Templates

**Viewing Templates:**
- Access template library
- See usage statistics
- Review approval rates

**Template Variables:**
- Understand available variables
- See how they're populated
- Suggest new variables

## Best Practices

### For Reviewing Drafts

1. **Review Context First**
   - Read the original email completely
   - Understand the sender's needs
   - Check email thread history

2. **Check Accuracy**
   - Verify dates and times
   - Confirm venue names
   - Validate pricing information
   - Check contact details

3. **Assess Tone**
   - Ensure appropriate formality
   - Check for personalization
   - Verify brand voice consistency

4. **Provide Feedback**
   - Be specific in rejection reasons
   - Note patterns in edits
   - Suggest template improvements

### For Efficient Workflow

1. **Prioritize by Confidence**
   - Review high-confidence drafts first
   - Batch similar categories together
   - Save low-confidence for focused time

2. **Use Filters Effectively**
   - Filter by category
   - Sort by confidence
   - Use date ranges

3. **Batch Similar Tasks**
   - Review all booking confirmations together
   - Handle event inquiries in one session
   - Process participant queries as a group

4. **Regular Check-ins**
   - Review drafts 2-3 times daily
   - Don't let drafts accumulate
   - Maintain response time standards

### For System Learning

1. **Consistent Feedback**
   - Always provide rejection reasons
   - Make edits that teach patterns
   - Note what works well

2. **Template Suggestions**
   - Identify missing templates
   - Suggest template improvements
   - Share successful responses

3. **Category Feedback**
   - Report miscategorizations
   - Suggest new categories
   - Refine category definitions

## Keyboard Shortcuts

Speed up your workflow with keyboard shortcuts:

- `A` - Approve current draft
- `E` - Edit current draft
- `R` - Reject current draft
- `N` - Next draft
- `P` - Previous draft
- `Esc` - Close modal
- `/` - Focus search

## Troubleshooting

### Draft Not Loading

**Solution:**
- Refresh the page
- Check internet connection
- Clear browser cache

### Cannot Approve Draft

**Solution:**
- Verify you have permissions
- Check if draft was already processed
- Ensure Gmail connection is active

### Edits Not Saving

**Solution:**
- Check for validation errors
- Ensure all required fields are filled
- Try refreshing and re-editing

## Getting Help

For additional support:
- Review the [Troubleshooting Guide](./TROUBLESHOOTING.md)
- Check the [API Documentation](./API_DOCUMENTATION.md)
- Contact your system administrator
- Review application logs

## Feedback

Your feedback helps improve the system:
- Report bugs or issues
- Suggest new features
- Share success stories
- Provide usability feedback

---

**Version:** 1.0.0 (POC)  
**Last Updated:** January 2024

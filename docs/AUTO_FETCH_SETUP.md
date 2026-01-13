# Automatic Email Fetching - Setup Guide

## Overview

The system now includes **automatic email fetching** that runs in the background. Instead of manually clicking "Fetch New Emails", the system will automatically:

1. Check for new emails every X minutes (configurable)
2. Fetch unread emails from Gmail
3. Categorize them using AI
4. Generate draft responses
5. Make them available in the Pending Drafts UI

## How It Works

```
Server Starts
    ↓
Auto-Fetch Service Initializes
    ↓
Runs immediately (fetches any existing unread emails)
    ↓
Then runs every 5 minutes (configurable)
    ↓
For each cycle:
  - Fetch unread emails from Gmail
  - Categorize each email
  - Generate draft responses
  - Log results
    ↓
Drafts appear in UI automatically
```

## Configuration

All settings are in your `.env` file:

```env
# Enable/disable auto-fetch
AUTO_FETCH_ENABLED=true

# How often to check for new emails (in minutes)
AUTO_FETCH_INTERVAL_MINUTES=5

# Gmail account to monitor
AUTO_FETCH_USER_ID=testmasterhere@gmail.com

# Gmail search query (what emails to fetch)
AUTO_FETCH_QUERY=in:inbox is:unread

# Maximum emails to fetch per cycle
AUTO_FETCH_MAX_RESULTS=10
```

### Configuration Options:

#### AUTO_FETCH_ENABLED
- `true` - Auto-fetch is enabled (recommended)
- `false` - Auto-fetch is disabled (manual fetch only)

#### AUTO_FETCH_INTERVAL_MINUTES
- Recommended: `5` (checks every 5 minutes)
- For testing: `1` (checks every minute)
- For production: `10` or `15` (less frequent)

#### AUTO_FETCH_USER_ID
- Your authenticated Gmail email address
- Must match the email you authenticated with

#### AUTO_FETCH_QUERY
- `in:inbox is:unread` - Only unread emails in inbox (recommended)
- `in:inbox` - All emails in inbox
- `from:specific@email.com` - Only from specific sender
- `subject:event inquiry` - Only with specific subject
- `newer_than:1d` - Only from last 24 hours

#### AUTO_FETCH_MAX_RESULTS
- Recommended: `10` (fetch up to 10 emails per cycle)
- For high volume: `20` or `50`
- For testing: `5`

## Testing

### 1. Start the Server

```bash
npm run dev
```

You should see in the logs:
```
[INFO] Server started successfully
[INFO] Auto email fetch service started
[INFO] [Auto-Fetch] Checking for new emails for user: testmasterhere@gmail.com
```

### 2. Send Yourself a Test Email

From another email account, send an email to your authenticated Gmail.

### 3. Wait for Auto-Fetch

Within 5 minutes (or your configured interval), you'll see:

```
[INFO] [Auto-Fetch] Checking for new emails...
[INFO] [Auto-Fetch] Fetched 1 new emails
[INFO] [Auto-Fetch] Processing email 19a93c7646e69d6f...
[INFO] [Auto-Fetch] Email categorized as: event_inquiry (confidence: 0.92)
[INFO] [Auto-Fetch] Generating draft for email...
[INFO] [Auto-Fetch] Draft generated successfully
[INFO] [Auto-Fetch] Completed: 1 emails fetched, 1 drafts generated
```

### 4. Check the UI

Refresh your Pending Drafts page - the new draft will be there!

## Manual Fetch Still Available

The "Fetch New Emails" button still works! You can use it to:
- Immediately fetch emails without waiting
- Test the system
- Fetch emails on-demand

Both manual and automatic fetching work together seamlessly.

## Monitoring

### Check Auto-Fetch Status

The server logs will show:
- When auto-fetch runs
- How many emails were fetched
- How many drafts were generated
- Any errors that occur

### Example Logs:

```
[2025-11-17 22:00:00] [Auto-Fetch] Checking for new emails...
[2025-11-17 22:00:02] [Auto-Fetch] Fetched 3 new emails
[2025-11-17 22:00:05] [Auto-Fetch] Email 1 categorized as: event_inquiry
[2025-11-17 22:00:08] [Auto-Fetch] Email 2 categorized as: booking_confirmation
[2025-11-17 22:00:11] [Auto-Fetch] Email 3 categorized as: technical_question
[2025-11-17 22:00:14] [Auto-Fetch] Completed: 3 emails fetched, 3 drafts generated
```

## Advantages Over Manual Fetch

### Manual Fetch:
- ❌ Requires clicking button
- ❌ Easy to forget
- ❌ Delays in processing
- ✅ On-demand control

### Auto Fetch:
- ✅ Completely automatic
- ✅ Never miss an email
- ✅ Consistent processing
- ✅ Set it and forget it
- ✅ Still have manual option

## Comparison with Pub/Sub

### Auto-Fetch (Current Implementation):
- ✅ No Google Cloud setup required
- ✅ Works immediately
- ✅ Simple configuration
- ✅ Easy to debug
- ⚠️ Checks every X minutes (slight delay)
- ⚠️ Uses more API calls

### Pub/Sub (Advanced):
- ⚠️ Requires Google Cloud setup
- ⚠️ Requires public webhook endpoint
- ⚠️ More complex configuration
- ✅ Instant notifications (no delay)
- ✅ More efficient (fewer API calls)
- ✅ Better for high volume

**Recommendation**: Start with Auto-Fetch (current). It's perfect for most use cases. Upgrade to Pub/Sub later if you need instant notifications or have very high email volume.

## Troubleshooting

### Auto-fetch not running

**Check logs for:**
```
Auto email fetch is disabled. Set AUTO_FETCH_ENABLED=true to enable.
```

**Solution:** Set `AUTO_FETCH_ENABLED=true` in `.env` and restart server.

### No emails being fetched

**Possible causes:**
1. No unread emails in inbox
2. Gmail authentication expired
3. Query doesn't match any emails

**Solutions:**
- Send yourself a test email
- Re-authenticate with Gmail: `http://localhost:3000/auth/gmail`
- Check the query in `.env`
- Look for errors in server logs

### Drafts not being generated

**Check logs for:**
- OpenAI API errors
- Categorization failures
- Database errors

**Solutions:**
- Verify OpenAI API key is valid
- Check OpenAI API quota
- Verify database connection

### Too many API calls

**If you're hitting Gmail API limits:**
- Increase `AUTO_FETCH_INTERVAL_MINUTES` (e.g., from 5 to 15)
- Decrease `AUTO_FETCH_MAX_RESULTS` (e.g., from 10 to 5)
- Use a more specific query to fetch fewer emails

## Performance

### Resource Usage:

**Per Fetch Cycle (10 emails):**
- Gmail API calls: ~11 (1 list + 10 get)
- OpenAI API calls: ~20 (10 categorization + 10 generation)
- Processing time: ~30-60 seconds
- Memory: Minimal
- CPU: Low (only during processing)

**Daily (5-minute intervals):**
- Fetch cycles: 288 per day
- Max emails: 2,880 per day (if always 10 new)
- Typical: 50-200 emails per day

## Best Practices

1. **Start with default settings** (5-minute interval)
2. **Monitor logs** for the first few hours
3. **Adjust interval** based on your email volume
4. **Use specific queries** to reduce unnecessary processing
5. **Keep manual fetch** as backup option

## Advanced Configuration

### Multiple Users

To monitor multiple Gmail accounts, you'll need to:
1. Modify the service to support multiple users
2. Store user configurations in database
3. Run separate intervals for each user

(This is a future enhancement - current version supports one user)

### Custom Queries

Examples of useful queries:

```env
# Only from specific domain
AUTO_FETCH_QUERY=from:@techcorp.com in:inbox is:unread

# Only with specific label
AUTO_FETCH_QUERY=label:important is:unread

# Only recent emails
AUTO_FETCH_QUERY=in:inbox is:unread newer_than:1h

# Exclude certain senders
AUTO_FETCH_QUERY=in:inbox is:unread -from:noreply@

# Multiple conditions
AUTO_FETCH_QUERY=in:inbox is:unread (from:@techcorp.com OR subject:event)
```

## Disabling Auto-Fetch

To disable auto-fetch and use manual fetch only:

```env
AUTO_FETCH_ENABLED=false
```

Or remove the line entirely. The server will start normally without auto-fetch.

## Summary

✅ Automatic email fetching is now enabled
✅ Checks for new emails every 5 minutes
✅ Processes and generates drafts automatically
✅ Manual fetch button still available
✅ Easy to configure and monitor
✅ No Google Cloud setup required

Your email automation system is now fully automatic!

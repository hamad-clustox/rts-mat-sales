# Troubleshooting Guide

This guide helps you diagnose and resolve common issues with the AI Email Automation Assistant.

## Table of Contents

1. [Installation and Setup Issues](#installation-and-setup-issues)
2. [Database Issues](#database-issues)
3. [Gmail API Issues](#gmail-api-issues)
4. [OpenAI API Issues](#openai-api-issues)
5. [Application Runtime Issues](#application-runtime-issues)
6. [Frontend Issues](#frontend-issues)
7. [Performance Issues](#performance-issues)
8. [Data Issues](#data-issues)

## Installation and Setup Issues

### Node.js Version Mismatch

**Problem:** Error about unsupported Node.js version

**Symptoms:**
```
Error: The engine "node" is incompatible with this module
```

**Solution:**
1. Check your Node.js version:
   ```bash
   node --version
   ```
2. Install Node.js v18 or higher from [nodejs.org](https://nodejs.org/)
3. Or use nvm to switch versions:
   ```bash
   nvm install 18
   nvm use 18
   ```

### npm Install Fails

**Problem:** Dependencies fail to install

**Symptoms:**
```
npm ERR! code ERESOLVE
npm ERR! ERESOLVE unable to resolve dependency tree
```

**Solution:**
1. Clear npm cache:
   ```bash
   npm cache clean --force
   ```
2. Delete node_modules and package-lock.json:
   ```bash
   rm -rf node_modules package-lock.json
   ```
3. Reinstall:
   ```bash
   npm install
   ```
4. If still failing, try:
   ```bash
   npm install --legacy-peer-deps
   ```

### TypeScript Compilation Errors

**Problem:** TypeScript build fails

**Symptoms:**
```
error TS2307: Cannot find module 'xyz'
```

**Solution:**
1. Ensure all dependencies are installed:
   ```bash
   npm install
   ```
2. Check tsconfig.json is present
3. Try rebuilding:
   ```bash
   npm run build
   ```
4. Check for missing type definitions:
   ```bash
   npm install --save-dev @types/node @types/express
   ```

## Database Issues

### Cannot Connect to PostgreSQL

**Problem:** Application cannot connect to database

**Symptoms:**
```
Error: connect ECONNREFUSED 127.0.0.1:5432
```

**Solution:**
1. Check if PostgreSQL is running:
   ```bash
   pg_isready
   ```
2. Start PostgreSQL if not running:
   ```bash
   # macOS (Homebrew)
   brew services start postgresql
   
   # Linux (systemd)
   sudo systemctl start postgresql
   ```
3. Verify connection settings in `.env`:
   ```
   DB_HOST=localhost
   DB_PORT=5432
   DB_NAME=email_assistant_poc
   DB_USER=postgres
   DB_PASSWORD=your_password
   ```
4. Test connection manually:
   ```bash
   psql -h localhost -U postgres -d email_assistant_poc
   ```

### Database Does Not Exist

**Problem:** Database not found

**Symptoms:**
```
error: database "email_assistant_poc" does not exist
```

**Solution:**
1. Create the database:
   ```bash
   psql -U postgres -c "CREATE DATABASE email_assistant_poc;"
   ```
2. Run migrations:
   ```bash
   npm run migrate
   ```

### Migration Fails

**Problem:** Database migration script fails

**Symptoms:**
```
Error: relation "emails" already exists
```

**Solution:**
1. Check if migrations were already run:
   ```bash
   psql -U postgres -d email_assistant_poc -c "\dt"
   ```
2. If tables exist, skip migration or rollback:
   ```bash
   npm run migrate:rollback
   ```
3. Then re-run:
   ```bash
   npm run migrate
   ```

### Permission Denied

**Problem:** Database user lacks permissions

**Symptoms:**
```
ERROR: permission denied for table emails
```

**Solution:**
1. Grant permissions to user:
   ```sql
   GRANT ALL PRIVILEGES ON DATABASE email_assistant_poc TO postgres;
   GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO postgres;
   GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO postgres;
   ```

### Seeding Script Fails

**Problem:** Demo data seeding fails

**Symptoms:**
```
Error: duplicate key value violates unique constraint
```

**Solution:**
1. Clear existing demo data first:
   ```bash
   psql -U postgres -d email_assistant_poc -c "DELETE FROM emails WHERE id LIKE 'email_%';"
   ```
2. Re-run seeding:
   ```bash
   npm run seed
   ```

## Gmail API Issues

### OAuth Authentication Fails

**Problem:** Cannot authenticate with Gmail

**Symptoms:**
- Redirect to Google fails
- "Invalid client" error
- "Redirect URI mismatch" error

**Solution:**
1. Verify credentials in `.env`:
   ```
   GMAIL_CLIENT_ID=your_actual_client_id
   GMAIL_CLIENT_SECRET=your_actual_client_secret
   GMAIL_REDIRECT_URI=http://localhost:3000/auth/callback
   ```

2. Check Google Cloud Console:
   - Go to APIs & Services > Credentials
   - Verify Client ID matches `.env`
   - Check Authorized redirect URIs includes exact URL from `.env`

3. Ensure test user is added:
   - Go to OAuth consent screen
   - Add your Gmail account as a test user

4. Clear browser cookies and try again

### Invalid Grant Error

**Problem:** Token refresh fails

**Symptoms:**
```
Error: invalid_grant
```

**Solution:**
1. Re-authenticate:
   - Navigate to `/auth/login`
   - Complete OAuth flow again
2. Check token expiration in database
3. Verify system clock is correct

### Gmail API Quota Exceeded

**Problem:** Too many API requests

**Symptoms:**
```
Error: Quota exceeded for quota metric 'Queries' and limit 'Queries per day'
```

**Solution:**
1. Check quota usage in Google Cloud Console
2. Request quota increase if needed
3. Implement request throttling
4. Use batch operations where possible
5. Enable caching for repeated requests

### Gmail API Rate Limit

**Problem:** Rate limit exceeded

**Symptoms:**
```
Error: Rate Limit Exceeded. Retry after X seconds
```

**Solution:**
1. The application should automatically retry with exponential backoff
2. Check logs for retry attempts
3. Reduce request frequency if persistent
4. Verify rate limiting configuration

### Cannot Send Emails

**Problem:** Emails fail to send via Gmail API

**Symptoms:**
```
Error: Insufficient Permission
```

**Solution:**
1. Verify OAuth scopes include:
   - `https://www.googleapis.com/auth/gmail.send`
2. Re-authenticate with correct scopes
3. Check Gmail account settings allow API access
4. Verify email format is correct

## OpenAI API Issues

### Invalid API Key

**Problem:** OpenAI API authentication fails

**Symptoms:**
```
Error: Incorrect API key provided
```

**Solution:**
1. Verify API key in `.env`:
   ```
   OPENAI_API_KEY=sk-...
   ```
2. Check key is active in OpenAI dashboard
3. Ensure no extra spaces or quotes
4. Generate new key if needed

### Rate Limit Exceeded

**Problem:** Too many OpenAI API requests

**Symptoms:**
```
Error: Rate limit reached for requests
```

**Solution:**
1. Check your OpenAI usage dashboard
2. Upgrade to higher tier if needed
3. Implement request queuing
4. Reduce concurrent requests
5. Add delays between requests

### Insufficient Credits

**Problem:** OpenAI account has no credits

**Symptoms:**
```
Error: You exceeded your current quota
```

**Solution:**
1. Add payment method to OpenAI account
2. Purchase credits
3. Check billing settings
4. Verify payment method is valid

### Response Generation Timeout

**Problem:** OpenAI API takes too long

**Symptoms:**
```
Error: Request timeout
```

**Solution:**
1. Increase timeout in configuration
2. Reduce prompt length
3. Use faster model (e.g., gpt-3.5-turbo)
4. Check OpenAI status page for outages

### Poor Response Quality

**Problem:** Generated responses are not good

**Symptoms:**
- Irrelevant responses
- Incorrect information
- Wrong tone

**Solution:**
1. Review and improve prompts
2. Add more context to prompts
3. Include better examples
4. Adjust temperature parameter
5. Use more advanced model (gpt-4)
6. Review and update response templates

## Application Runtime Issues

### Server Won't Start

**Problem:** Backend server fails to start

**Symptoms:**
```
Error: listen EADDRINUSE: address already in use :::3000
```

**Solution:**
1. Check if port is in use:
   ```bash
   lsof -i :3000
   ```
2. Kill the process:
   ```bash
   kill -9 <PID>
   ```
3. Or change port in `.env`:
   ```
   PORT=3001
   ```

### Redis Connection Error

**Problem:** Cannot connect to Redis

**Symptoms:**
```
Error: Redis connection to localhost:6379 failed
```

**Solution:**
1. Check if Redis is running:
   ```bash
   redis-cli ping
   ```
2. Start Redis:
   ```bash
   # macOS (Homebrew)
   brew services start redis
   
   # Linux (systemd)
   sudo systemctl start redis
   ```
3. Verify Redis configuration in `.env`

### Memory Issues

**Problem:** Application runs out of memory

**Symptoms:**
```
FATAL ERROR: Reached heap limit Allocation failed
```

**Solution:**
1. Increase Node.js memory limit:
   ```bash
   NODE_OPTIONS="--max-old-space-size=4096" npm run dev
   ```
2. Check for memory leaks
3. Optimize database queries
4. Implement pagination
5. Clear caches regularly

### Crash on Startup

**Problem:** Application crashes immediately

**Symptoms:**
- Server exits with error code
- No logs generated

**Solution:**
1. Check environment variables are set
2. Review logs in `logs/` directory
3. Run with debug logging:
   ```bash
   LOG_LEVEL=debug npm run dev
   ```
4. Check all required services are running
5. Verify database migrations completed

## Frontend Issues

### Frontend Won't Start

**Problem:** React app fails to start

**Symptoms:**
```
Error: Cannot find module 'vite'
```

**Solution:**
1. Install frontend dependencies:
   ```bash
   cd client
   npm install
   ```
2. Clear cache:
   ```bash
   rm -rf node_modules .vite
   npm install
   ```

### API Connection Failed

**Problem:** Frontend cannot connect to backend

**Symptoms:**
- Network errors in browser console
- "Failed to fetch" errors

**Solution:**
1. Verify backend is running on correct port
2. Check API base URL in `client/src/lib/api.ts`
3. Check CORS configuration in backend
4. Verify no firewall blocking requests
5. Check browser console for errors

### Blank Page

**Problem:** Frontend loads but shows nothing

**Symptoms:**
- White screen
- No errors in console

**Solution:**
1. Check browser console for JavaScript errors
2. Verify API is returning data
3. Check React DevTools for component errors
4. Clear browser cache
5. Try different browser

### Styling Issues

**Problem:** UI looks broken or unstyled

**Symptoms:**
- Missing styles
- Layout broken

**Solution:**
1. Verify Tailwind CSS is configured
2. Check `client/src/index.css` is imported
3. Rebuild frontend:
   ```bash
   cd client
   npm run build
   ```
4. Clear browser cache

## Performance Issues

### Slow Email Processing

**Problem:** Emails take too long to process

**Symptoms:**
- Categorization takes > 30 seconds
- Draft generation takes > 60 seconds

**Solution:**
1. Check OpenAI API response times
2. Optimize database queries
3. Add indexes to database tables
4. Implement caching
5. Use faster OpenAI model
6. Check network latency

### High CPU Usage

**Problem:** Application uses too much CPU

**Symptoms:**
- Server becomes unresponsive
- High CPU in task manager

**Solution:**
1. Check for infinite loops in code
2. Optimize database queries
3. Implement rate limiting
4. Use connection pooling
5. Profile application to find bottlenecks

### Database Slow Queries

**Problem:** Database queries are slow

**Symptoms:**
- Long response times
- Timeout errors

**Solution:**
1. Add indexes:
   ```sql
   CREATE INDEX idx_emails_category ON emails(category);
   CREATE INDEX idx_drafts_status ON draft_responses(status);
   ```
2. Analyze query performance:
   ```sql
   EXPLAIN ANALYZE SELECT * FROM emails WHERE category = 'event_inquiry';
   ```
3. Optimize queries
4. Implement pagination
5. Use database connection pooling

## Data Issues

### Missing Emails

**Problem:** Emails not appearing in system

**Symptoms:**
- Gmail has emails but system doesn't

**Solution:**
1. Check Gmail API connection
2. Verify push notifications are working
3. Manually trigger email fetch
4. Check email filters/labels
5. Review processing logs

### Incorrect Categorization

**Problem:** Emails categorized wrongly

**Symptoms:**
- Event inquiries marked as vendor communication
- Low confidence scores

**Solution:**
1. Review categorization prompts
2. Add more training examples
3. Adjust confidence threshold
4. Manually recategorize and provide feedback
5. Update categorization model

### Draft Not Generated

**Problem:** No draft created for email

**Symptoms:**
- Email categorized but no draft

**Solution:**
1. Check if category is configured for drafts
2. Review response generation logs
3. Verify OpenAI API is working
4. Check if templates exist for category
5. Manually trigger draft generation

### Data Inconsistency

**Problem:** Data doesn't match between database and UI

**Symptoms:**
- Counts don't match
- Missing records

**Solution:**
1. Refresh browser
2. Check database directly:
   ```bash
   psql -U postgres -d email_assistant_poc
   SELECT COUNT(*) FROM draft_responses WHERE status = 'pending_review';
   ```
3. Clear application cache
4. Restart backend server
5. Check for database transaction issues

## Logging and Debugging

### Enable Debug Logging

```bash
# Set in .env
LOG_LEVEL=debug

# Or run with environment variable
LOG_LEVEL=debug npm run dev
```

### View Application Logs

```bash
# View combined logs
tail -f logs/combined.log

# View error logs only
tail -f logs/error.log

# Search logs
grep "ERROR" logs/combined.log
```

### Database Debugging

```sql
-- Check email counts by category
SELECT category, COUNT(*) FROM emails GROUP BY category;

-- Check draft statuses
SELECT status, COUNT(*) FROM draft_responses GROUP BY status;

-- View recent errors
SELECT * FROM emails WHERE status = 'failed' ORDER BY created_at DESC LIMIT 10;
```

### API Debugging

```bash
# Test API endpoint
curl -v http://localhost:3000/api/drafts

# Check server health
curl http://localhost:3000/health
```

## Getting Help

If you can't resolve the issue:

1. **Check Logs:**
   - Application logs in `logs/` directory
   - Browser console logs
   - Database logs

2. **Gather Information:**
   - Error messages
   - Steps to reproduce
   - Environment details
   - Recent changes

3. **Search Documentation:**
   - [POC Setup Guide](./POC_SETUP.md)
   - [User Guide](./USER_GUIDE.md)
   - [API Documentation](./API_DOCUMENTATION.md)

4. **Contact Support:**
   - Provide error logs
   - Describe what you tried
   - Include environment details

## Common Error Messages

| Error Message | Likely Cause | Solution |
|--------------|--------------|----------|
| `ECONNREFUSED` | Service not running | Start the service |
| `EADDRINUSE` | Port already in use | Kill process or change port |
| `Invalid credentials` | Wrong API keys | Check `.env` file |
| `Quota exceeded` | API limit reached | Wait or upgrade plan |
| `Permission denied` | Insufficient permissions | Grant permissions |
| `Timeout` | Request took too long | Increase timeout or optimize |
| `Not found` | Resource doesn't exist | Check ID or create resource |

## Prevention Tips

1. **Regular Backups:**
   ```bash
   pg_dump -U postgres email_assistant_poc > backup.sql
   ```

2. **Monitor Logs:**
   - Set up log rotation
   - Monitor error rates
   - Set up alerts

3. **Keep Updated:**
   - Update dependencies regularly
   - Apply security patches
   - Review changelogs

4. **Test Changes:**
   - Test in development first
   - Use version control
   - Document changes

5. **Monitor Resources:**
   - Check disk space
   - Monitor memory usage
   - Track API quotas

---

**Last Updated:** January 2024

For additional support, contact the development team.

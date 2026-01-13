# Quick Start Guide

Get the AI Email Automation Assistant POC running in 5 minutes!

## Prerequisites Check

Before starting, ensure you have:
- ✅ Node.js v18+ installed (`node --version`)
- ✅ PostgreSQL running (`pg_isready`)
- ✅ Redis running (`redis-cli ping`)
- ✅ Gmail API credentials ready
- ✅ OpenAI API key ready

## 5-Minute Setup

### Step 1: Run Setup Script (2 minutes)

```bash
# Run the automated setup
./scripts/poc-setup.sh
```

This will:
- Copy environment configuration
- Install dependencies (backend + frontend)
- Prompt for database setup
- Run migrations
- Seed demo data

### Step 2: Configure API Keys (1 minute)

Edit `.env` file and add your credentials:

```bash
# Gmail API (from Google Cloud Console)
GMAIL_CLIENT_ID=your_client_id_here
GMAIL_CLIENT_SECRET=your_client_secret_here

# OpenAI API (from OpenAI Platform)
OPENAI_API_KEY=sk-your_key_here
```

**Don't have these yet?** See [POC_SETUP.md](./POC_SETUP.md) for detailed instructions.

### Step 3: Start the Application (1 minute)

```bash
# Terminal 1: Start backend
npm run dev

# Terminal 2: Start frontend
cd client
npm run dev
```

### Step 4: Authenticate with Gmail (30 seconds)

1. Open http://localhost:3000/auth/login in your browser
2. You'll be redirected to Google's OAuth consent screen
3. Sign in with your Gmail account (use the test user you added in Google Cloud Console)
4. Grant the requested permissions
5. You'll be redirected back with authentication confirmation

### Step 5: Access the Dashboard (30 seconds)

1. Open http://localhost:5173
2. View pending drafts
3. Try approving, editing, or rejecting a draft!

## What's Included

The POC comes with pre-seeded demo data:

✅ **8 Sample Emails**
- 2 Event inquiries
- 2 Booking confirmations
- 1 Technical question
- 1 Participant query
- 1 Vendor communication
- 1 Manual review case

✅ **4 Pending Drafts**
- Ready for you to review
- Different confidence levels
- Various categories

✅ **5 Response Templates**
- One for each category
- Customizable variables
- Usage tracking

✅ **Demo User Account**
- Email: demo@rts-events.com
- Auto-send enabled for booking confirmations
- All notifications enabled

## Quick Test Workflow

### Test 1: Approve a Draft (30 seconds)

1. Go to http://localhost:5173
2. Click on "Corporate Team Building Event" draft
3. Review the original email and draft response
4. Click "Approve"
5. ✅ Email sent!

### Test 2: Edit a Draft (1 minute)

1. Click on "Wedding Reception Venue" draft
2. Click "Edit"
3. Make a small change to the text
4. Click "Send"
5. ✅ System records your edit for learning

### Test 3: View Metrics (30 seconds)

1. Click "Metrics" in the sidebar
2. View approval rates
3. See time saved statistics
4. Check category breakdown

## Troubleshooting

### Backend won't start?

```bash
# Check if port 3000 is in use
lsof -i :3000

# Kill the process if needed
kill -9 <PID>
```

### Frontend won't start?

```bash
# Reinstall dependencies
cd client
rm -rf node_modules
npm install
```

### Database connection error?

```bash
# Check PostgreSQL is running
pg_isready

# Start PostgreSQL if needed
brew services start postgresql  # macOS
```

### Gmail OAuth fails?

- Check credentials in `.env` match Google Cloud Console
- Verify redirect URI is exactly: `http://localhost:3000/auth/callback`
- Ensure test user is added in OAuth consent screen

## Next Steps

Now that you have the POC running:

1. 📖 Read the [User Guide](./USER_GUIDE.md) for detailed features
2. 🔧 Review [API Documentation](./API_DOCUMENTATION.md) for integration
3. 📊 Explore the metrics dashboard
4. 🧪 Test different workflows with demo data
5. 💬 Provide feedback on the POC

## Need Help?

- 📖 [Complete Setup Guide](./POC_SETUP.md)
- 🐛 [Troubleshooting Guide](./TROUBLESHOOTING.md)
- 📚 [Full Documentation](./README.md)

## Reset Demo Data

Want to start fresh?

```bash
npm run seed
```

This resets all demo data to the initial state.

---

**Ready to dive deeper?** Check out the [User Guide](./USER_GUIDE.md) for comprehensive feature documentation.

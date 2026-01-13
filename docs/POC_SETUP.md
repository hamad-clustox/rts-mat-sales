# POC Setup Guide

This guide walks you through setting up the AI Email Automation Assistant POC demonstration environment.

## Prerequisites

Before you begin, ensure you have the following installed:

- Node.js (v18 or higher)
- PostgreSQL (v14 or higher)
- Redis (v6 or higher)
- npm or yarn package manager

## Step 1: Clone and Install Dependencies

```bash
# Clone the repository (if not already done)
git clone <repository-url>
cd email-automation

# Install backend dependencies
npm install

# Install frontend dependencies
cd client
npm install
cd ..
```

## Step 2: Set Up Google Cloud Project and Gmail API

### 2.1 Create Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Click "Create Project" or select an existing project
3. Name your project (e.g., "RTS Email Assistant POC")
4. Note your Project ID

### 2.2 Enable Gmail API

1. In the Google Cloud Console, navigate to "APIs & Services" > "Library"
2. Search for "Gmail API"
3. Click "Enable"

### 2.3 Configure OAuth Consent Screen

1. Navigate to "APIs & Services" > "OAuth consent screen"
2. Select "External" user type (for testing)
3. Fill in the required fields:
   - App name: "RTS Email Assistant POC"
   - User support email: Your email
   - Developer contact: Your email
4. Click "Save and Continue"
5. Add scopes:
   - `https://www.googleapis.com/auth/gmail.readonly`
   - `https://www.googleapis.com/auth/gmail.send`
   - `https://www.googleapis.com/auth/gmail.modify`
6. Add test users (the Gmail account you'll use for testing)
7. Click "Save and Continue"

### 2.4 Create OAuth 2.0 Credentials

1. Navigate to "APIs & Services" > "Credentials"
2. Click "Create Credentials" > "OAuth client ID"
3. Select "Web application"
4. Name it "Email Assistant POC Client"
5. Add Authorized redirect URIs:
   - `http://localhost:3000/auth/callback`
6. Click "Create"
7. **Save the Client ID and Client Secret** - you'll need these for configuration

### 2.5 Set Up Cloud Pub/Sub (Optional - for real-time notifications)

1. Navigate to "Pub/Sub" in Google Cloud Console
2. Click "Create Topic"
3. Name it "gmail-push"
4. Note the full topic name (format: `projects/YOUR_PROJECT_ID/topics/gmail-push`)

**Note:** For POC demo, you can skip Pub/Sub setup and use polling instead.

## Step 3: Set Up OpenAI API

1. Go to [OpenAI Platform](https://platform.openai.com/)
2. Sign up or log in
3. Navigate to "API Keys"
4. Click "Create new secret key"
5. **Save the API key** - you'll need this for configuration
6. Ensure you have credits or a payment method set up

## Step 4: Set Up PostgreSQL Database

### 4.1 Create POC Database

```bash
# Connect to PostgreSQL
psql -U postgres

# Create database
CREATE DATABASE email_assistant_poc;

# Create user (optional, for better security)
CREATE USER poc_user WITH PASSWORD 'demo_password';
GRANT ALL PRIVILEGES ON DATABASE email_assistant_poc TO poc_user;

# Exit psql
\q
```

### 4.2 Run Database Migrations

```bash
# Copy POC environment file
cp .env.poc .env

# Update .env with your database credentials if different

# Run migrations
npm run migrate
```

## Step 5: Configure Environment Variables

1. Copy the POC environment template:
   ```bash
   cp .env.poc .env
   ```

2. Edit `.env` and update the following values:

   ```bash
   # Gmail API Configuration
   GMAIL_CLIENT_ID=<your-client-id-from-step-2.4>
   GMAIL_CLIENT_SECRET=<your-client-secret-from-step-2.4>
   
   # OpenAI Configuration
   OPENAI_API_KEY=<your-openai-api-key-from-step-3>
   
   # Database Configuration (if different from defaults)
   DB_PASSWORD=<your-postgres-password>
   ```

## Step 6: Seed Demo Data

```bash
# Seed the database with sample emails and templates
npm run seed
```

This will create:
- 8 sample emails across different categories
- 5 response templates
- 4 pending draft responses
- Demo user preferences

## Step 7: Start the Application

### 7.1 Start Backend Server

```bash
# In the root directory
npm run dev
```

The backend server will start on `http://localhost:3000`

### 7.2 Start Frontend Application

```bash
# In a new terminal, navigate to client directory
cd client
npm run dev
```

The frontend will start on `http://localhost:5173` (or another port if 5173 is busy)

## Step 8: Authenticate with Gmail

1. Open your browser and navigate to `http://localhost:3000/auth/login`
2. You'll be redirected to Google's OAuth consent screen
3. Sign in with the Gmail account you added as a test user
4. Grant the requested permissions
5. You'll be redirected back to the application

## Step 9: Access the POC Dashboard

1. Navigate to `http://localhost:5173` in your browser
2. You should see the approval workflow dashboard
3. Explore the features:
   - View pending draft responses
   - Filter by category and confidence
   - Review and approve/edit/reject drafts
   - View metrics dashboard

## Verification Checklist

- [ ] Backend server running without errors
- [ ] Frontend application accessible
- [ ] Database contains seeded demo data
- [ ] Gmail OAuth authentication successful
- [ ] Can view pending drafts in the dashboard
- [ ] Can approve/edit/reject drafts
- [ ] Metrics dashboard displays data

## Troubleshooting

### Database Connection Issues

**Problem:** Cannot connect to PostgreSQL

**Solution:**
- Verify PostgreSQL is running: `pg_isready`
- Check credentials in `.env` file
- Ensure database exists: `psql -U postgres -l`

### Gmail API Authentication Errors

**Problem:** OAuth redirect fails or shows error

**Solution:**
- Verify redirect URI in Google Cloud Console matches `.env` exactly
- Ensure test user is added to OAuth consent screen
- Check Client ID and Secret are correct
- Clear browser cookies and try again

### OpenAI API Errors

**Problem:** Response generation fails

**Solution:**
- Verify API key is correct
- Check OpenAI account has available credits
- Ensure API key has proper permissions
- Check rate limits haven't been exceeded

### Port Already in Use

**Problem:** Cannot start server, port 3000 or 5173 in use

**Solution:**
```bash
# Find process using the port
lsof -i :3000  # or :5173

# Kill the process
kill -9 <PID>

# Or change the port in .env (backend) or vite.config.ts (frontend)
```

### Seeding Script Fails

**Problem:** `npm run seed` returns errors

**Solution:**
- Ensure migrations have been run first: `npm run migrate`
- Check database connection settings
- Verify database user has proper permissions
- Try clearing existing data manually if needed

## Next Steps

Once the POC is running successfully:

1. Review the [User Guide](./USER_GUIDE.md) for detailed feature documentation
2. Test the approval workflow with the seeded demo data
3. Review the [API Documentation](./API_DOCUMENTATION.md) for integration details
4. Provide feedback on the POC functionality

## Demo User Account

The POC is configured with a demo user:
- Email: `demo@rts-events.com`
- This user has sample emails and preferences pre-configured

## Support

For issues or questions during POC setup:
1. Check the [Troubleshooting Guide](./TROUBLESHOOTING.md)
2. Review application logs in `logs/` directory
3. Contact the development team

## Security Notes for POC

⚠️ **Important:** This is a POC/demo environment. For production deployment:

- Use environment-specific credentials
- Enable HTTPS/SSL
- Implement proper secret management
- Set up monitoring and alerting
- Configure backup and disaster recovery
- Review and harden security settings
- Implement rate limiting and DDoS protection

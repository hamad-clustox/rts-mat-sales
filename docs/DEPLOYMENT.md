# Deployment Guide - Render.com (FREE)

This guide shows you how to deploy the AI Email Automation Assistant to Render.com for **completely free**.

## Prerequisites

- GitHub account
- Render.com account (sign up at https://render.com/)
- Your code pushed to GitHub

## Step 1: Push Code to GitHub

```bash
# Initialize git if not already done
git init
git add .
git commit -m "Initial commit"

# Create repo on GitHub and push
git remote add origin https://github.com/YOUR_USERNAME/email-automation.git
git push -u origin main
```

## Step 2: Deploy to Render

### Option A: One-Click Deploy (Easiest)

1. Go to https://render.com/
2. Sign up with your GitHub account
3. Click "New +" → "Blueprint"
4. Connect your GitHub repository
5. Render will detect `render.yaml` and set up everything automatically
6. Click "Apply"

### Option B: Manual Setup

#### 2.1 Create PostgreSQL Database

1. In Render dashboard, click "New +" → "PostgreSQL"
2. **Name:** rts-email-db
3. **Database:** email_assistant
4. **Plan:** Free
5. Click "Create Database"
6. **Save the connection string** (Internal Database URL)

#### 2.2 Create Redis Instance

1. Click "New +" → "Redis"
2. **Name:** rts-email-redis
3. **Plan:** Free
4. Click "Create Redis"
5. **Save the connection string**

#### 2.3 Deploy Backend

1. Click "New +" → "Web Service"
2. Connect your GitHub repository
3. Configure:
   - **Name:** rts-email-backend
   - **Region:** Oregon (US West)
   - **Branch:** main
   - **Root Directory:** (leave empty)
   - **Environment:** Node
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - **Plan:** Free

4. Add Environment Variables:
   ```
   NODE_ENV=production
   PORT=3000
   DATABASE_URL=<your-postgres-connection-string>
   REDIS_URL=<your-redis-connection-string>
   GMAIL_CLIENT_ID=<your-gmail-client-id>
   GMAIL_CLIENT_SECRET=<your-gmail-client-secret>
   GMAIL_REDIRECT_URI=https://rts-email-backend.onrender.com/auth/callback
   OPENAI_API_KEY=<your-openai-api-key>
   ```

5. Click "Create Web Service"

#### 2.4 Deploy Frontend

1. Click "New +" → "Static Site"
2. Connect your GitHub repository
3. Configure:
   - **Name:** rts-email-frontend
   - **Branch:** main
   - **Root Directory:** client
   - **Build Command:** `npm install && npm run build`
   - **Publish Directory:** dist
   - **Plan:** Free

4. Add Environment Variable:
   ```
   VITE_API_BASE_URL=https://rts-email-backend.onrender.com/api
   ```

5. Click "Create Static Site"

## Step 3: Run Database Migrations

After backend is deployed:

1. Go to your backend service in Render
2. Click "Shell" tab
3. Run migrations:
   ```bash
   npm run migrate
   ```

4. Seed demo data:
   ```bash
   npm run seed
   ```

## Step 4: Update OAuth Redirect URI

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Navigate to APIs & Services → Credentials
3. Click on your OAuth 2.0 Client ID
4. Add to **Authorized redirect URIs**:
   ```
   https://rts-email-backend.onrender.com/auth/callback
   ```
5. Click "Save"

## Step 5: Test Your Deployment

1. **Frontend URL:** `https://rts-email-frontend.onrender.com`
2. **Backend URL:** `https://rts-email-backend.onrender.com`
3. **Health Check:** `https://rts-email-backend.onrender.com/health`

Test the OAuth flow:
```
https://rts-email-backend.onrender.com/auth/login
```

## Your Deployed URLs

After deployment, you'll have:

- **Frontend:** `https://rts-email-frontend.onrender.com`
- **Backend API:** `https://rts-email-backend.onrender.com/api`
- **OAuth Login:** `https://rts-email-backend.onrender.com/auth/login`

## Important Notes

### Free Tier Limitations

- **Sleep after 15 minutes** of inactivity
- **Wake up time:** ~30 seconds on first request
- **750 hours/month** free (enough for 24/7 operation)
- **PostgreSQL:** 1GB storage
- **Redis:** 25MB storage

### Keeping Your App Awake (Optional)

If you want to prevent sleeping, use a service like:
- **UptimeRobot** (free) - Pings your app every 5 minutes
- **Cron-job.org** (free) - Scheduled health checks

Set up a ping to: `https://rts-email-backend.onrender.com/health`

## Troubleshooting

### Build Fails

**Check:**
- Node.js version in `package.json` engines
- All dependencies in `package.json`
- Build command is correct

### Database Connection Error

**Check:**
- `DATABASE_URL` environment variable is set
- Database is created and running
- Connection string is correct

### Frontend Can't Connect to Backend

**Check:**
- `VITE_API_BASE_URL` is set correctly
- Backend is deployed and running
- CORS is configured for frontend domain

### OAuth Fails

**Check:**
- Redirect URI in Google Cloud Console matches exactly
- `GMAIL_REDIRECT_URI` environment variable is correct
- Test user is added in OAuth consent screen

## Updating Your Deployment

Render auto-deploys when you push to GitHub:

```bash
git add .
git commit -m "Update feature"
git push origin main
```

Render will automatically:
1. Detect the push
2. Build your app
3. Deploy the new version

## Monitoring

In Render dashboard:
- **Logs:** View real-time logs
- **Metrics:** CPU, memory usage
- **Events:** Deployment history

## Cost

**Total Cost:** $0/month (FREE)

- Backend: Free
- Frontend: Free
- PostgreSQL: Free (1GB)
- Redis: Free (25MB)
- SSL/HTTPS: Free
- Custom domain: Free

## Alternative: Railway.app

If you prefer Railway:

1. Go to https://railway.app/
2. Sign up with GitHub
3. "New Project" → "Deploy from GitHub"
4. Select your repository
5. Railway auto-detects and deploys
6. Add PostgreSQL and Redis from marketplace
7. **Cost:** $5 credit/month (free)

## Support

- **Render Docs:** https://render.com/docs
- **Community:** https://community.render.com/
- **Status:** https://status.render.com/

---

**Congratulations!** Your POC is now deployed and accessible worldwide! 🎉

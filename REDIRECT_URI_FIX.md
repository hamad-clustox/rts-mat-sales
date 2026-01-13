# OAuth Redirect URI Issue - Fix Guide

## Problem
Google is redirecting to `/auth/callback` but NOT sending the `code` and `state` parameters. This means there's a mismatch between your configured redirect URI and what Google expects.

## Root Cause
The redirect URI in your Google Cloud Console doesn't exactly match what your application is using.

## Solution

### Step 1: Check Google Cloud Console

1. Go to https://console.cloud.google.com/
2. Select your project: **rts-email-assistant**
3. Navigate to **APIs & Services** > **Credentials**
4. Find your OAuth 2.0 Client ID and click on it
5. Look at **Authorized redirect URIs** section

### Step 2: Verify Exact Match

Your redirect URI should be **EXACTLY**:
```
http://localhost:3000/auth/callback
```

**Common Mistakes:**
- ❌ `https://localhost:3000/auth/callback` (https instead of http)
- ❌ `http://127.0.0.1:3000/auth/callback` (127.0.0.1 instead of localhost)
- ❌ `http://localhost:3000/auth/callback/` (trailing slash)
- ❌ `http://localhost:3000/callback` (wrong path)
- ✅ `http://localhost:3000/auth/callback` (CORRECT)

### Step 3: Update if Needed

If the redirect URI is wrong or missing:

1. Click **+ ADD URI** button
2. Enter exactly: `http://localhost:3000/auth/callback`
3. Click **SAVE** at the bottom
4. **Wait 5 minutes** for changes to propagate

### Step 4: Clear Browser Cache

After updating:
1. Clear your browser cookies for localhost
2. Close all browser tabs
3. Open a new incognito/private window

### Step 5: Test Again

1. Go to http://localhost:3000/auth/login
2. You should be redirected to Google
3. After granting permissions, you should be redirected back WITH parameters

## How to Verify It's Working

When Google redirects you back, the URL should look like:
```
http://localhost:3000/auth/callback?code=4/0AY0e-g7...&state=demo@rts-events.com&scope=...
```

If you see just:
```
http://localhost:3000/auth/callback
```
(without `?code=...`), then the redirect URI is still wrong.

## Alternative: Check Current Configuration

You can verify your current OAuth client configuration:

1. In Google Cloud Console, go to your OAuth client
2. Copy the **Client ID** shown
3. Compare with your `.env` file:
   ```
   GMAIL_CLIENT_ID=761087662694-s4584cud98vj3p5a8tgh5cjftodae3jv.apps.googleusercontent.com
   ```
4. Make sure they match exactly

## Still Not Working?

If you've verified everything and it's still not working:

### Option A: Create New OAuth Credentials

1. In Google Cloud Console, go to **APIs & Services** > **Credentials**
2. Click **+ CREATE CREDENTIALS** > **OAuth client ID**
3. Application type: **Web application**
4. Name: **RTS Email Assistant - Local Dev**
5. Authorized redirect URIs: `http://localhost:3000/auth/callback`
6. Click **CREATE**
7. Copy the new Client ID and Client Secret
8. Update your `.env` file with the new credentials
9. Restart your server

### Option B: Use Different Port

If localhost:3000 is causing issues:

1. Change your `.env`:
   ```
   PORT=3001
   GMAIL_REDIRECT_URI=http://localhost:3001/auth/callback
   ```
2. Update Google Cloud Console redirect URI to: `http://localhost:3001/auth/callback`
3. Restart server
4. Try http://localhost:3001/auth/login

## Debug Checklist

- [ ] Redirect URI in Google Cloud Console is exactly `http://localhost:3000/auth/callback`
- [ ] Client ID in `.env` matches Google Cloud Console
- [ ] Client Secret in `.env` matches Google Cloud Console
- [ ] Waited 5 minutes after making changes in Google Cloud Console
- [ ] Cleared browser cache/cookies
- [ ] Using incognito/private browsing window
- [ ] Server is running on port 3000
- [ ] No firewall blocking localhost:3000

## Expected Flow

1. User visits: `http://localhost:3000/auth/login`
2. Server redirects to: `https://accounts.google.com/o/oauth2/v2/auth?client_id=...&redirect_uri=http://localhost:3000/auth/callback&...`
3. User grants permissions
4. Google redirects to: `http://localhost:3000/auth/callback?code=XXX&state=YYY`
5. Server exchanges code for tokens
6. Success!

Currently, step 4 is failing - Google is redirecting to `/auth/callback` but without the `code` and `state` parameters.

---

**Next Step:** Double-check your Google Cloud Console redirect URI configuration and make sure it's exactly `http://localhost:3000/auth/callback`

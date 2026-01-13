# OAuth Access Blocked - Quick Fix

## Problem
You're seeing: "Access blocked: RTS Email has not completed the Google verification process"

## Cause
The Gmail account you're using is not added as a test user in your Google Cloud Project's OAuth consent screen.

## Solution

### Step 1: Go to Google Cloud Console
1. Open https://console.cloud.google.com/
2. Select your project (the one where you created OAuth credentials)

### Step 2: Navigate to OAuth Consent Screen
1. Click on the menu (☰) in the top-left
2. Go to **APIs & Services** > **OAuth consent screen**

### Step 3: Add Test User
1. Scroll down to the **Test users** section
2. Click **+ ADD USERS** button
3. Enter the email address you want to use for testing:
   - `testmasterhere@gmail.com` (or your Gmail account)
4. Click **Add**
5. Click **Save** at the bottom

### Step 4: Try Again
1. Go back to http://localhost:3000/auth/login
2. Sign in with the Gmail account you just added
3. Grant permissions
4. Authentication should now work!

## Important Notes

- **Testing Mode**: Your app is in "Testing" mode, which means only test users can access it
- **Test User Limit**: You can add up to 100 test users
- **No Verification Needed**: For POC/development, testing mode is perfect - no need to verify the app
- **Multiple Accounts**: You can add multiple Gmail accounts as test users

## Alternative: Use Your Own Gmail

If you want to use a different Gmail account:
1. Add that account as a test user (follow steps above)
2. Use that account when authenticating

## Verification (Optional - Not Needed for POC)

If you want to make the app public (not recommended for POC):
1. Complete all required fields in OAuth consent screen
2. Add privacy policy and terms of service URLs
3. Submit for verification (takes several days/weeks)
4. For POC, just use test users instead!

## Current Status

Your OAuth app is correctly configured, you just need to add test users. This is a security feature by Google to prevent unauthorized access during development.

---

**Next Step**: Add your Gmail account as a test user in Google Cloud Console, then try http://localhost:3000/auth/login again.

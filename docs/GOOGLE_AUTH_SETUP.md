# Google OAuth Setup Guide

This guide explains how to set up and use Google authentication in the Video-Subtitles application.

## Overview

The application now supports authentication via:
1. **Email/Password** - Traditional authentication
2. **Google OAuth** - Sign in with Google account

## Architecture

The OAuth flow works as follows:

1. User clicks "Sign in with Google" on the frontend
2. Frontend initiates OAuth flow via Supabase
3. User authenticates with Google
4. Google redirects back to `/auth/callback` with OAuth tokens
5. Frontend extracts tokens and sends them to backend `/api/auth/oauth/callback`
6. Backend validates tokens with Supabase and creates/retrieves user from database
7. Backend returns application tokens (accessToken, refreshToken)
8. User is logged in and redirected to dashboard

## Prerequisites

1. **Supabase Project** with Google OAuth enabled
2. **Google Cloud Console** project with OAuth credentials

## Setup Instructions

### 1. Configure Google Cloud Console

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Navigate to **APIs & Services** > **Credentials**
4. Click **Create Credentials** > **OAuth client ID**
5. Configure the OAuth consent screen if not already done
6. Select **Web application** as application type
7. Add authorized redirect URIs:
   - `https://your-supabase-project.supabase.co/auth/v1/callback`
   - For local development: `http://localhost:54321/auth/v1/callback`
8. Copy the **Client ID** and **Client Secret**

### 2. Configure Supabase

1. Go to your Supabase project dashboard
2. Navigate to **Authentication** > **Providers**
3. Find **Google** in the list and enable it
4. Enter the **Client ID** and **Client Secret** from Google Cloud Console
5. Save the configuration

### 3. Configure Frontend Environment Variables

Create a `.env` file in the `frontend` directory (or add to existing):

```env
# Backend API URL
VITE_API_URL=http://localhost:4000

# Supabase Configuration (for OAuth)
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

**Important:** Replace the placeholder values with your actual Supabase credentials.

You can find these values in your Supabase project:
- **Project URL**: Project Settings > API > Project URL
- **Anon Key**: Project Settings > API > Project API keys > anon/public

### 4. Backend Configuration

The backend already has Supabase configured. Ensure your backend `.env` has:

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_KEY=your-supabase-service-key
```

## Testing the Implementation

### 1. Start the Backend

```bash
cd backend
npm install
npm run dev
```

### 2. Start the Frontend

```bash
cd frontend
npm install
npm run dev
```

### 3. Test Google Login

1. Navigate to `http://localhost:5173/auth/login` (or your frontend URL)
2. Click **Sign in with Google** button
3. Select a Google account
4. Grant permissions
5. You should be redirected to the callback page and then to the dashboard

### 4. Test Google Sign Up

1. Navigate to `http://localhost:5173/auth/register`
2. Click **Sign up with Google** button
3. Complete the OAuth flow
4. A new user account will be created automatically

## Features

### Frontend Changes

1. **New Files:**
   - `frontend/src/lib/supabase.ts` - Supabase client configuration
   - `frontend/src/pages/OAuthCallbackPage.tsx` - Handles OAuth callback

2. **Modified Files:**
   - `frontend/src/pages/LoginPage.tsx` - Added Google login button
   - `frontend/src/pages/RegisterPage.tsx` - Added Google sign up button
   - `frontend/src/App.tsx` - Added callback route

### Backend Changes

1. **Modified Files:**
   - `backend/routes/auth.ts` - Added `/oauth/callback` endpoint

### Key Features

- **Auto User Creation**: Users signing in with Google are automatically created in the database
- **Name Extraction**: User's name is extracted from Google profile metadata
- **Unified User Management**: OAuth users are stored in the same database with same quota system
- **Token Exchange**: Supabase tokens are exchanged for application tokens seamlessly

## Security Considerations

1. **Environment Variables**: Never commit `.env` files to version control
2. **HTTPS in Production**: Always use HTTPS for OAuth redirects in production
3. **Token Storage**: Access and refresh tokens are stored securely in localStorage
4. **Session Management**: OAuth sessions are validated server-side
5. **Cache Management**: Auth data is cached in Redis for performance

## Troubleshooting

### "Google login failed" Error

**Possible Causes:**
- Invalid Supabase credentials in frontend `.env`
- Google OAuth not enabled in Supabase
- Incorrect redirect URI in Google Cloud Console

**Solution:**
- Verify all environment variables are correct
- Check Supabase dashboard for error logs
- Ensure redirect URI matches exactly (including protocol)

### Redirect Loop

**Possible Causes:**
- Missing callback route
- Frontend not handling callback correctly

**Solution:**
- Ensure `/auth/callback` route exists in App.tsx
- Check browser console for JavaScript errors

### "Invalid token" Error

**Possible Causes:**
- Backend can't verify Supabase token
- Token expired during callback

**Solution:**
- Check backend logs for detailed error
- Verify Supabase configuration in backend
- Try logging in again

### User Not Created in Database

**Possible Causes:**
- Database connection issue
- Prisma schema mismatch

**Solution:**
- Check backend logs for database errors
- Run Prisma migrations: `npx prisma migrate dev`
- Verify database connection string

## API Endpoints

### POST /api/auth/oauth/callback

Exchanges Supabase OAuth tokens for application tokens.

**Request Body:**
```json
{
  "access_token": "supabase-access-token",
  "refresh_token": "supabase-refresh-token"
}
```

**Response:**
```json
{
  "response": {
    "user": {
      "id": "user-id",
      "email": "user@example.com",
      "name": "User Name",
      "createdAt": "2023-10-09T12:00:00.000Z"
    },
    "accessToken": "application-access-token",
    "refreshToken": "application-refresh-token"
  }
}
```

## Production Deployment

### Frontend

1. Set production environment variables:
   ```env
   VITE_API_URL=https://your-backend-domain.com
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-production-anon-key
   ```

2. Update OAuth redirect URIs in Google Cloud Console:
   - Add: `https://your-supabase-project.supabase.co/auth/v1/callback`

3. Update Supabase site URL:
   - Go to Supabase Dashboard > Authentication > URL Configuration
   - Set Site URL to your frontend production URL
   - Add your production domain to redirect URLs

4. Build and deploy frontend:
   ```bash
   npm run build
   ```

### Backend

1. Ensure production environment variables are set
2. Deploy backend with proper CORS configuration
3. Test OAuth flow end-to-end

## Additional OAuth Providers

The same approach can be used to add other OAuth providers (GitHub, Facebook, etc.):

1. Enable provider in Supabase
2. Update frontend to add provider-specific button
3. Backend `/oauth/callback` endpoint handles all providers automatically

## Support

For issues or questions:
1. Check Supabase authentication logs
2. Review backend server logs
3. Check browser console for frontend errors
4. Refer to [Supabase Auth Documentation](https://supabase.com/docs/guides/auth)


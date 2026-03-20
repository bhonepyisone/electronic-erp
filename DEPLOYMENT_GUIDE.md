# Deployment Guide: Firebase + GitHub Storage Setup

This guide explains how to set up your ERP system to store photos on GitHub, other data on Firebase, authentication on Firebase, and deploy on Firebase for a completely free setup.

## Prerequisites

1. Node.js installed on your machine
2. Firebase account
3. GitHub account

## Part 1: Firebase Setup

### 1. Create Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click "Create a project"
3. Enter project name (e.g., "erp-system")
4. Accept terms and conditions
5. Select if you want to enable Google Analytics (optional)
6. Click "Create project"

### 2. Register Web App

1. In your Firebase project, click the web icon (</>) to register a web app
2. Enter app nickname (e.g., "ERP System")
3. Don't check "Also set up Firebase Hosting"
4. Click "Register app"
5. Save the Firebase configuration values:
   - apiKey
   - authDomain
   - projectId
   - storageBucket
   - messagingSenderId
   - appId

### 3. Enable Authentication

1. In Firebase Console, go to "Authentication" > "Sign-in method"
2. Enable "Email/Password" provider
3. Optionally enable other providers as needed

### 4. Set Up Firestore Database

1. In Firebase Console, go to "Firestore Database"
2. Click "Create database"
3. Select "Start in test mode" (you can change rules later)
4. Choose a location near you
5. Click "Enable"

## Part 2: GitHub Storage Setup

### 1. Create GitHub Repository for Images

1. Go to [GitHub](https://github.com/) and log in
2. Click "New repository"
3. Enter repository name (e.g., "erp-product-images")
4. Set to "Public" (required for image serving)
5. Click "Create repository"

### 2. Generate Personal Access Token

1. Go to GitHub Settings > Developer settings > Personal access tokens > Tokens (classic)
2. Click "Generate new token" > "Generate new token (classic)"
3. Give token a name (e.g., "ERP Image Upload")
4. Select scopes:
   - repo (full control of private repositories)
   - public_repo (access public repositories)
5. Click "Generate token"
6. Save the token securely (you won't see it again)

## Part 3: Configure Environment Variables

Update your `.env.local` file with the following values:

```env
# Firebase Configuration
VITE_FIREBASE_API_KEY=your_firebase_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project_id.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
VITE_FIREBASE_APP_ID=your_app_id

# GitHub Storage Configuration
VITE_GITHUB_TOKEN=your_github_personal_access_token
VITE_GITHUB_OWNER=your_github_username
VITE_GITHUB_REPO=your_image_repository_name
VITE_GITHUB_BRANCH=main
```

## Part 4: Install Firebase CLI and Deploy

### 1. Install Firebase CLI

```bash
npm install -g firebase-tools
```

### 2. Login to Firebase

```bash
firebase login
```

### 3. Initialize Firebase in Your Project

```bash
firebase init
```

Select the following options:
- Select "Hosting"
- Select your Firebase project
- Set public directory to "dist"
- Configure as single-page app: Yes
- Set up automatic builds and deploys with GitHub: No (optional)

This will create a `firebase.json` file in your project.

### 4. Update firebase.json (if needed)

Ensure your `firebase.json` looks like this:

```json
{
  "firestore": {
    "rules": "firestore.rules",
    "indexes": "firestore.indexes.json"
  },
  "hosting": {
    "public": "dist",
    "ignore": [
      "firebase.json",
      "**/.*",
      "**/node_modules/**"
    ],
    "rewrites": [
      {
        "source": "**",
        "destination": "/index.html"
      }
    ]
  }
}
```

## Part 5: Build and Deploy

### 1. Build Your Application

```bash
npm run build
```

### 2. Deploy to Firebase

```bash
firebase deploy
```

## Cost Structure (Free Tier)

### Cloudinary Free Tier Benefits:
- 25GB storage
- 25GB bandwidth
- 50,000 transformations
- 500GB additional CDN bandwidth

### Firebase Spark Plan (Free):
- Authentication: 50,000 monthly active users
- Firestore: 1GB storage, 20K reads/day, 10K writes/day
- Hosting: 10GB bandwidth/month, 100GB cache/storage

## Security Considerations

1. **Cloudinary Security**:
   - Never expose your API Secret in client-side code
   - Use unsigned upload presets for client-side uploads
   - Organize images in folders for better management

2. **Firebase Security Rules**:
   - Update `firestore.rules` with appropriate security rules
   - Set up authentication guards for sensitive operations

## Troubleshooting

### Common Issues:

1. **Environment Variables Not Loading**:
   - Ensure variables start with `VITE_`
   - Restart development server after changing `.env.local`

2. **Cloudinary Upload Failures**:
   - Verify Cloud Name and API Key are correct
   - Ensure upload preset is configured correctly
   - Check that the preset name matches `erp_product_images`

3. **Firebase Deployment Errors**:
   - Check Firebase project ID
   - Ensure Firebase CLI is logged in
   - Verify `firebase.json` configuration

## Maintenance

1. Regularly monitor Firebase usage quotas
2. Update dependencies regularly
3. Review and update security rules as needed
4. Periodically review and clean up unused images in Cloudinary

This setup provides a completely free, scalable solution that separates concerns appropriately:
- Static assets (images) on Cloudinary
- Dynamic data and authentication on Firebase
- Fast global CDN delivery through Firebase Hosting
# Firebase GitHub Actions Setup Guide

This guide explains how to set up Firebase service account for automatic deployment using GitHub Actions.

## Prerequisites

1. Firebase project
2. Firebase CLI installed locally
3. GitHub repository for your ERP system

## Step 1: Generate Firebase Service Account Key

1. Go to the [Firebase Console](https://console.firebase.google.com/)
2. Select your project
3. Click the gear icon next to "Project Overview" and select "Project settings"
4. Go to the "Service accounts" tab
5. Click "Generate new private key"
6. Click "Generate key"
7. Save the JSON file securely (this is your service account key)

## Step 2: Add Service Account to GitHub Secrets

1. Go to your GitHub repository
2. Click "Settings" tab
3. In the left sidebar, click "Secrets and variables" > "Actions"
4. Click "New repository secret"
5. Name the secret `FIREBASE_SERVICE_ACCOUNT`
6. Paste the entire contents of your service account JSON file as the value
7. Click "Add secret"

## Step 3: Update GitHub Actions Workflow

The workflow file (`.github/workflows/deploy.yml`) is already configured to use this secret. Ensure it contains:

```yaml
- name: Deploy to Firebase
  uses: FirebaseExtended/action-hosting-deploy@v0
  with:
    repoToken: '${{ secrets.GITHUB_TOKEN }}'
    firebaseServiceAccount: '${{ secrets.FIREBASE_SERVICE_ACCOUNT }}'
    channelId: live
    projectId: pos-for-electronic-shops
  env:
    FIREBASE_CLI_PREVIEWS: hostingchannels
```

## Step 4: Configure Firebase Hosting

Ensure your `firebase.json` is properly configured:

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

## Security Best Practices

1. **Protect Service Account Keys**: Never commit service account keys to your repository
2. **Least Privilege**: The service account should have minimal required permissions
3. **Regular Rotation**: Periodically regenerate service account keys
4. **Monitor Usage**: Regularly check Firebase usage and logs

## Troubleshooting

### Common Issues:

1. **Deployment Failures**:
   - Verify the service account key is correctly added to GitHub secrets
   - Ensure the projectId in the workflow matches your Firebase project ID
   - Check that the service account has the necessary permissions

2. **Permission Errors**:
   - The service account needs the "Firebase Hosting Admin" role
   - Verify the key hasn't expired

3. **Build Issues**:
   - Ensure all dependencies are properly installed with `npm ci`
   - Check that the build process completes successfully

## Alternative Deployment Methods

If GitHub Actions doesn't meet your needs, consider these alternatives:

1. **Manual Deployment**:
   ```bash
   npm run build
   firebase deploy
   ```

2. **Continuous Deployment with Other CI/CD Platforms**:
   - GitLab CI/CD
   - CircleCI
   - Travis CI

Each alternative would require similar service account configuration but with different secret management systems.
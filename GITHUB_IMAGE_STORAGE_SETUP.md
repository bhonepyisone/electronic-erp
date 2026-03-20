# GitHub Image Storage Setup Guide

This guide explains how to set up a GitHub repository for storing product images for your ERP system.

## Prerequisites

1. GitHub account
2. Personal access token with appropriate permissions

## Step 1: Create a Dedicated Repository for Images

1. Go to [GitHub](https://github.com/) and log in to your account
2. Click the "+" icon in the upper right corner and select "New repository"
3. Enter a repository name (e.g., "erp-product-images")
4. Set the repository to **Public** (required for image serving)
5. Do not initialize with a README, .gitignore, or license
6. Click "Create repository"

## Step 2: Generate a Personal Access Token

1. Go to GitHub Settings > Developer settings > Personal access tokens > Tokens (classic)
2. Click "Generate new token" > "Generate new token (classic)"
3. Give your token a descriptive name (e.g., "ERP Image Upload")
4. Set an expiration date (or set to "No expiration" if preferred)
5. Select the following scopes:
   - `repo` - Full control of private repositories (needed for uploading)
   - `public_repo` - Access public repositories (needed for public image serving)
6. Click "Generate token"
7. **Important**: Copy and save your token immediately as you won't be able to see it again

## Step 3: Configure Your ERP System

Update your `.env.local` file with the following values:

```env
# GitHub Storage Configuration
VITE_GITHUB_TOKEN=your_github_personal_access_token
VITE_GITHUB_OWNER=your_github_username
VITE_GITHUB_REPO=your_image_repository_name
VITE_GITHUB_BRANCH=main
```

## Step 4: Verify Configuration

1. Restart your development server to load the new environment variables
2. Go to the Settings page in your ERP application
3. Check that GitHub Storage is enabled in the App Settings
4. Try uploading an image to verify the integration works

## Security Best Practices

1. **Use a Dedicated Repository**: Create a separate repository specifically for images to isolate them from your code
2. **Token Permissions**: Only grant the minimum required permissions to your personal access token
3. **Token Storage**: Never commit tokens to your repository. Always use environment variables
4. **Regular Rotation**: Periodically regenerate your personal access tokens
5. **Monitor Usage**: Regularly check your token usage in GitHub settings

## Cost Considerations

GitHub's free tier provides:
- Unlimited public repositories
- 1GB of storage (sufficient for most product image needs)
- No bandwidth limits for public repositories

If you exceed these limits, you may need to upgrade to a paid GitHub plan or consider alternative storage solutions.

## Troubleshooting

### Common Issues:

1. **Upload Failures**:
   - Verify your personal access token is correct and has the right permissions
   - Ensure your repository name and owner are correct
   - Confirm the repository is set to Public

2. **Images Not Displaying**:
   - Check that the image URLs are correctly formed
   - Verify the images were uploaded successfully
   - Ensure the repository is public

3. **Rate Limiting**:
   - GitHub has API rate limits. If you're uploading many images rapidly, consider adding delays between uploads

## Alternative Storage Options

If GitHub storage doesn't meet your needs, consider these alternatives:
1. Firebase Storage (integrates well with Firebase Auth and Firestore)
2. AWS S3 with CloudFront
3. Google Cloud Storage
4. Cloudinary (offers a generous free tier)

Each of these alternatives would require modifications to the image upload functionality in `ProductProfileModal.tsx`.
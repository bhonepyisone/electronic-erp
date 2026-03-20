# Cloudinary Image Storage Setup Guide

This guide explains how to set up Cloudinary for storing product images for your ERP system. Cloudinary offers a generous free tier with 25GB storage and 25GB bandwidth, which is perfect for product image storage.

## Prerequisites

1. Cloudinary account
2. Cloudinary API credentials

## Step 1: Create a Cloudinary Account

1. Go to [Cloudinary](https://cloudinary.com/) and sign up for a free account
2. Verify your email address
3. Complete the registration process

## Step 2: Get Your Cloudinary Credentials

1. After logging in, go to your Cloudinary Dashboard
2. Find your credentials in the "Account Details" section:
   - Cloud Name
   - API Key
   - API Secret

## Step 3: Create an Upload Preset

1. In your Cloudinary console, go to "Settings" > "Upload"
2. Scroll down to "Upload Presets"
3. Click "Add upload preset"
4. Configure the preset:
   - Name: `erp_product_images`
   - Signing Mode: Unsigned
   - Folder: `product-images` (or your preferred folder name)
5. Click "Save"

## Step 4: Configure Your ERP System

Update your `.env.local` file with the following values:

```env
# Cloudinary Storage Configuration
VITE_CLOUDINARY_CLOUD_NAME=your_cloud_name
VITE_CLOUDINARY_API_KEY=your_api_key
VITE_CLOUDINARY_API_SECRET=your_api_secret
```

## Step 5: Enable Cloudinary in App Settings

1. Start your ERP application
2. Go to the Settings page
3. Find the Cloudinary Storage section
4. Enable Cloudinary storage
5. Verify your credentials are correctly loaded

## Security Best Practices

1. **API Secret Protection**: Never expose your API Secret in client-side code
2. **Upload Presets**: Use unsigned upload presets for client-side uploads
3. **Folder Organization**: Organize images in folders for better management
4. **Regular Cleanup**: Periodically review and clean up unused images

## Cost Considerations

Cloudinary's free tier provides:
- 25GB storage
- 25GB bandwidth
- 50,000 transformations
- 500GB additional CDN bandwidth

If you exceed these limits, you may need to upgrade to a paid plan.

## Troubleshooting

### Common Issues:

1. **Upload Failures**:
   - Verify your Cloud Name and API Key are correct
   - Ensure your upload preset is configured correctly
   - Check that the preset name matches what's in the code (`erp_product_images`)

2. **Images Not Displaying**:
   - Check that the image URLs are correctly formed
   - Verify the images were uploaded successfully
   - Ensure the folder structure is correct

3. **Rate Limiting**:
   - Cloudinary has generous rate limits on the free tier
   - If you're uploading many images rapidly, consider adding delays between uploads

## Fallback to GitHub Storage

If Cloudinary is not configured or fails, the system will automatically fall back to GitHub storage (if configured). If neither is available, images will be stored locally in Base64 format.

## Alternative Storage Options

If Cloudinary doesn't meet your needs, consider these alternatives:
1. Firebase Storage (integrates well with Firebase Auth and Firestore)
2. AWS S3 with CloudFront
3. Google Cloud Storage
4. Backblaze B2 (10GB free storage)

Each of these alternatives would require modifications to the image upload functionality in `ProductProfileModal.tsx`.
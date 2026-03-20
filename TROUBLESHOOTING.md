# Troubleshooting Guide

This document provides solutions for common issues encountered when setting up and running the ERP application.

## Development Environment Issues

### Vite Command Not Found (Windows)

**Problem**: When running `npm run dev`, you get an error similar to:
```
'-parts---erp\node_modules\.bin\' is not recognized as an internal or external command
```

**Solution**: Use direct Node.js execution instead:
```bash
node node_modules/vite/bin/vite.js
```

This bypasses shell PATH issues and works reliably across different Windows environments.

### Module Not Found Errors

**Problem**: Errors indicating that modules cannot be found.

**Solution**:
1. Ensure all dependencies are installed:
   ```bash
   npm install
   ```
2. If the problem persists, delete `node_modules` and `package-lock.json`:
   ```bash
   rm -rf node_modules package-lock.json
   npm install
   ```

### Port Conflicts

**Problem**: Vite fails to start because port 5173 is already in use.

**Solution**: Vite will automatically try the next available port. Look for a message like:
```
Port 5173 is in use, trying another one...
```
The application will then start on a different port which will be displayed in the terminal.

## Firebase Configuration Issues

### Authentication Failures

**Problem**: Unable to authenticate or access Firebase services.

**Solution**:
1. Verify that all required environment variables are set in `.env.local`:
   ```
   VITE_FIREBASE_API_KEY=your_api_key
   VITE_FIREBASE_AUTH_DOMAIN=your_auth_domain
   VITE_FIREBASE_PROJECT_ID=your_project_id
   VITE_FIREBASE_STORAGE_BUCKET=your_storage_bucket
   VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
   VITE_FIREBASE_APP_ID=your_app_id
   ```
2. Ensure the Firebase project is properly configured and the API key has the necessary permissions.

## Image Storage Issues

### Cloudinary Upload Failures

**Problem**: Images are not uploading to Cloudinary.

**Solution**:
1. Verify Cloudinary configuration in Settings:
   - Cloud Name
   - API Key
   - Folder path (optional)
2. Ensure the Cloudinary account has sufficient storage space.
3. Check browser console for specific error messages.

### GitHub Storage Issues

**Problem**: Images are not uploading to GitHub.

**Solution**:
1. Verify GitHub configuration in Settings:
   - Personal Access Token
   - Repository owner and name
   - Storage path within repository
2. Ensure the GitHub token has the necessary permissions (repo scope).
3. Check that the repository exists and is accessible.

## Barcode Scanner Issues

### Scanner Not Detected

**Problem**: Barcode scanner is not being recognized by the application.

**Solution**:
1. Ensure the scanner is properly connected via USB.
2. Check that the scanner is in keyboard emulation mode.
3. Test the scanner in a text editor to verify it's working.
4. Make sure no other application is capturing keyboard input.

### Product Not Found

**Problem**: Scanning a barcode results in "Product not found" message.

**Solution**:
1. Verify that the barcode/SKU exists in the system.
2. Check that the barcode format matches what's stored in the database.
3. Ensure the product is active and not archived.

## Performance Issues

### Slow Loading Times

**Problem**: Application takes too long to load.

**Solution**:
1. Check internet connection speed.
2. Verify Firebase and Cloudinary services are responding normally.
3. Clear browser cache and cookies.
4. Try accessing the application in an incognito/private browsing window.

### High Memory Usage

**Problem**: Browser tab consumes excessive memory.

**Solution**:
1. Close other browser tabs and applications.
2. Refresh the page to clear memory leaks.
3. Update to the latest version of your browser.

## Browser Compatibility Issues

### Layout Problems

**Problem**: UI elements are not displaying correctly.

**Solution**:
1. Ensure you're using a modern browser (Chrome, Firefox, Safari, Edge).
2. Update your browser to the latest version.
3. Disable browser extensions that might interfere with the application.
4. Check browser console for JavaScript errors.

### Feature Not Working

**Problem**: Certain features don't work in specific browsers.

**Solution**:
1. Try a different browser to isolate the issue.
2. Check if the feature requires specific browser capabilities.
3. Verify browser compatibility in the documentation.

## Data Synchronization Issues

### Data Not Updating

**Problem**: Changes are not reflected across devices/browsers.

**Solution**:
1. Check internet connection.
2. Refresh the page to force a data sync.
3. Verify that you have the necessary permissions to view/edit the data.
4. Check Firebase console for any errors.

### Offline Mode

**Problem**: Need to work when internet connection is unavailable.

**Solution**:
1. Note that the application requires an internet connection for most features.
2. Plan work when online is available.
3. Export important data regularly as backup.

## Printing Issues

### Labels Not Printing Correctly

**Problem**: Printed labels are misaligned or cut off.

**Solution**:
1. Check printer settings (paper size, margins).
2. Ensure you're using A4 paper for label sheets.
3. Adjust print settings in the browser print dialog.
4. Verify that the printer drivers are up to date.

### Transfer Slips Formatting

**Problem**: Transfer slips don't print with proper formatting.

**Solution**:
1. Use the print preview feature to check formatting before printing.
2. Ensure the browser's print settings maintain background graphics.
3. Check that the printer supports the required paper size.

## User Permission Issues

### Access Denied

**Problem**: Unable to access certain features despite having appropriate role.

**Solution**:
1. Verify your user role in User Management.
2. Check that your role has the necessary permissions for the feature.
3. Log out and log back in to refresh permissions.
4. Contact an administrator to verify role assignments.

## CSV Import/Export Issues

### Import Failures

**Problem**: CSV files fail to import with error messages.

**Solution**:
1. Verify that the CSV file follows the template format.
2. Check that all required columns are present.
3. Ensure there are no special characters or encoding issues.
4. Validate that numeric fields contain only numbers.

### Export Problems

**Problem**: Exported CSV files are corrupted or unreadable.

**Solution**:
1. Try exporting a smaller dataset.
2. Check that the browser is not blocking downloads.
3. Verify that there's sufficient disk space.
4. Try a different browser for exporting.

## Mobile Responsiveness Issues

### Layout Broken on Mobile

**Problem**: Application doesn't display properly on mobile devices.

**Solution**:
1. Ensure you're using the latest version of the application.
2. Try rotating the device to landscape mode.
3. Check that the mobile browser is up to date.
4. Clear browser cache on the mobile device.

## Reporting Issues

### Reports Not Generating

**Problem**: Reports fail to generate or display errors.

**Solution**:
1. Check that there's sufficient data for the report period.
2. Verify that date ranges are correctly specified.
3. Ensure you have permission to view the report data.
4. Try refreshing the report or selecting a different date range.

## Contact Support

If you continue to experience issues after trying these solutions, please contact the development team with:

1. A detailed description of the problem
2. Steps to reproduce the issue
3. Screenshots or error messages
4. Your environment information (browser, OS, etc.)
5. Any recent changes made to the system
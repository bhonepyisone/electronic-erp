# Security Best Practices for JM505 Laptop Parts ERP

## Service Account Key Security

### File Protection
- The `serviceAccountKey.json` file contains sensitive Firebase service account credentials
- This file is added to `.gitignore` and must never be committed to any repository
- Store `serviceAccountKey.json` securely in your local development environment only

### Secure Deployment
- Use environment variables or secure secret management systems for deployment environments
- Never upload `serviceAccountKey.json` to public repositories, shared drives, or any public locations
- Follow the principle of least privilege when granting access to this file

### Alternative Authentication Methods
Consider using Firebase Admin SDK authentication without service account keys in production:

```javascript
// Instead of using serviceAccountKey.json directly in production
const admin = require('firebase-admin');

// Initialize admin SDK
// In production, use Google Cloud default credentials
// In development, can use service account key from environment or file
if (process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.FIREBASE_SERVICE_ACCOUNT_PATH) {
  // Use service account from environment variable if available
  admin.initializeApp({
    credential: admin.credential.applicationDefault(),
  });
} else {
  // Fallback to local service account key for development
  // IMPORTANT: This should only be used in development environments
  try {
    const serviceAccount = require('./serviceAccountKey.json');
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
  } catch (error) {
    console.error('Service account key not found. Please ensure serviceAccountKey.json is properly configured for development.');
    console.error('For production, use GOOGLE_APPLICATION_CREDENTIALS environment variable instead.');
    throw error;
  }
}
```

## Environment Variables Security

### Protected Variables
Sensitive information should be stored in environment variables:
- Firebase private keys
- API secrets
- Database credentials
- Third-party service tokens

### Environment File Handling
- `.env` files should never be committed to version control
- Use `.env.example` to document required environment variables without exposing values
- Implement validation to ensure required environment variables are present

## Access Control

### Principle of Least Privilege
- Grant minimal required permissions to users and services
- Regularly audit access rights and remove unnecessary permissions
- Use role-based access control (RBAC) for user permissions

### Firebase Security Rules
- Implement strict Firestore security rules
- Validate data at the database level
- Use Firebase Authentication for user verification

## Deployment Security

### Build Process
- Sanitize build artifacts to remove sensitive information
- Scan dependencies for known vulnerabilities
- Verify integrity of third-party packages

### Production Considerations
- Disable debug information in production builds
- Use HTTPS for all communications
- Implement rate limiting to prevent abuse

## Incident Response

### Credential Compromise
If sensitive credentials are compromised:
1. Rotate all affected keys immediately
2. Audit logs for unauthorized access
3. Notify stakeholders if necessary
4. Review and strengthen security measures

## Regular Security Audits

### Checklist
- Verify `.gitignore` settings quarterly
- Review Firebase security rules regularly
- Audit environment variable usage
- Check dependency security updates
- Test access controls periodically
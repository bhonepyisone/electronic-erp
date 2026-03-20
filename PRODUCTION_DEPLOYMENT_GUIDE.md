# Production Deployment Guide - JM505 ERP System

## Pre-Deployment Checklist

### ✅ Environment Configuration
- [ ] Create `.env.local` with production credentials (DO NOT commit)
- [ ] Set all Firebase environment variables (API keys, project ID, auth domain, etc.)
- [ ] Configure GitHub token if using GitHub image storage
- [ ] Set Cloudinary credentials if using Cloudinary for image storage
- [ ] Verify `.env` is in `.gitignore`

### ✅ Security & Compliance
- [ ] Firestore security rules updated (authentication required)
- [ ] All API keys secured and rotated
- [ ] Two-factor authentication configured for admin accounts
- [ ] Audit logging enabled in Firestore
- [ ] HTTPS/SSL enforced
- [ ] Content Security Policy headers configured

### ✅ Code Quality
- [ ] `npm audit` shows 0 vulnerabilities
- [ ] All TypeScript files compile without errors
- [ ] Production build completes: `npm run build`
- [ ] Bundle size reasonable (main chunk <3MB gzipped)
- [ ] Error tracking initialized (Firebase Crashlytics/Analytics)

### ✅ Database & Backup
- [ ] Firestore database created with appropriate collections
- [ ] Backup strategy configured (daily exports)
- [ ] Cloud Storage bucket created for backups
- [ ] Firestore indexes optimized for common queries
- [ ] Test restore procedure from backup

### ✅ Performance & Monitoring
- [ ] Performance monitoring enabled
- [ ] Error tracking/reporting configured
- [ ] Log aggregation set up (optional)
- [ ] Monitoring alerts configured for key metrics
- [ ] CDN enabled for static assets

## Step-by-Step Deployment

### 1. Build Production Bundle

```bash
# Install clean dependencies
npm ci

# Build production bundle
node ./node_modules/vite/bin/vite.js build

# Verify dist folder created with index.html and assets
ls -la dist/
```

**Expected Output**:
- `dist/index.html` (~4KB)
- `dist/assets/` folder with bundled JavaScript and CSS
- Build time: ~10 seconds

### 2. Deploy to Firebase Hosting

#### Option A: Using Firebase CLI (Recommended)

```bash
# Install Firebase CLI if not already installed
npm install -g firebase-tools

# Login to Firebase
firebase login

# Initialize Firebase (if not already done)
firebase init hosting

# Deploy
firebase deploy

# Verify deployment
firebase hosting:channel:list
```

**Output**: Should show deployment URL and completion status

#### Option B: Using GitHub Actions (CI/CD)

1. Set up GitHub repository secrets:
   - `FIREBASE_TOKEN`: Get from `firebase login:ci`
   - `FIREBASE_PROJECT_ID`: Your Firebase project ID

2. Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to Firebase
on:
  push:
    branches: [main]
  
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '20'
      
      - run: npm ci
      - run: npm run build
      
      - uses: FirebaseExtended/action-hosting-deploy@v0
        with:
          repoToken: ${{ secrets.GITHUB_TOKEN }}
          firebaseServiceAccount: ${{ secrets.FIREBASE_SERVICE_ACCOUNT }}
          projectId: ${{ secrets.FIREBASE_PROJECT_ID }}
```

### 3. Configure Firestore Security Rules

```bash
# Deploy current security rules
firebase deploy --only firestore:rules

# Verify rules are enforced
firebase firestore:rules:list
```

**Security Rules Deployed**:
```
- All unauthenticated access denied
- Authenticated users can read most collections
- Write access restricted to authorized users
- User documents only readable by owner or admins
```

### 4. Post-Deployment Verification

#### Test Application Access

```bash
# Your app should be available at:
# https://<project-id>.web.app
# or
# https://your-custom-domain.com (if configured)
```

#### Verify Core Features

1. **Authentication**:
   - [ ] Can login with valid credentials
   - [ ] Cannot login with invalid credentials
   - [ ] Session persists on refresh

2. **Data Operations**:
   - [ ] Can view products list
   - [ ] Can view customers
   - [ ] Can create sales transactions
   - [ ] Data persists in Firestore

3. **Error Handling**:
   - [ ] Network errors show user-friendly messages
   - [ ] Errors logged to Firebase Analytics
   - [ ] Recovery from temporary outages works

#### Monitor Initial Traffic

```bash
# Check Firebase console for:
# - Authentication success rate
# - Firestore read/write operations
# - API error rates
# - Performance metrics
```

### 5. Enable Additional Firebase Features (Optional)

#### Enable Email Authentication
```bash
firebase login
firebase function:create emailVerification
```

#### Enable Additional Auth Providers
In Firebase Console:
1. Go to Authentication > Sign-in method
2. Enable Google, Microsoft, Facebook as needed

#### Configure Custom Domain
1. Firebase Hosting > Add custom domain
2. Follow DNS configuration steps
3. SSL certificate auto-provisioned (no additional cost)

## Environment Variables Setup

Create `.env.local` (DO NOT COMMIT):

```env
# Firebase Configuration
VITE_FIREBASE_API_KEY=<your_api_key>
VITE_FIREBASE_AUTH_DOMAIN=<project>.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=<project-id>
VITE_FIREBASE_STORAGE_BUCKET=<project>.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=<sender-id>
VITE_FIREBASE_APP_ID=<app-id>

# GitHub Storage (if using)
VITE_GITHUB_TOKEN=<personal-access-token>
VITE_GITHUB_OWNER=<username>
VITE_GITHUB_REPO=<repo-name>
VITE_GITHUB_BRANCH=main

# Cloudinary (if using)
VITE_CLOUDINARY_CLOUD_NAME=<cloud-name>
VITE_CLOUDINARY_API_KEY=<api-key>
VITE_CLOUDINARY_API_SECRET=<api-secret>
```

## Troubleshooting Deployment Issues

### Build Fails with "Module not found"

```bash
# Clean install dependencies
rm -rf node_modules package-lock.json
npm ci
node ./node_modules/vite/bin/vite.js build
```

### Firebase Deploy Fails with "Authentication required"

```bash
# Re-authenticate
firebase logout
firebase login
firebase deploy
```

### Security Rules Rejection

```bash
# Check current rules deployed
firebase firestore:rules:list

# Redeploy rules with validation
firebase deploy --only firestore:rules --force
```

### High Bundle Size Warning

The build shows chunk warnings because some modules are large. This is normal for a feature-rich ERP. Optimization:

1. Enable dynamic imports for rarely-used features
2. Configure rollup chunking in vite.config.ts
3. Analyze bundle: `npm run build -- --stats`

### Firebase Initialization Fails

```bash
# Verify .env.local has all required variables
cat .env.local

# Test Firebase connection
node -e "const {initializeApp} = require('firebase/app'); console.log('Firebase loaded')"
```

## Production Monitoring

### Key Metrics to Monitor

1. **Application Health**:
   - Daily Active Users (DAU)
   - Error rate (<1%)
   - Average response time (<2s)

2. **Firestore Usage**:
   - Daily reads/writes
   - Storage growth rate
   - Query performance
   - Hot documents

3. **Authentication**:
   - Login success rate (>99%)
   - Failed login attempts
   - Session duration

### Set Up Alerts

In Google Cloud Console > Monitoring:

```
Create Alert Policy:
- Metric: firestore.googleapis.com/operation/write_count
- Condition: > 10,000 per minute
- Notification: Email alert

Create Alert Policy:
- Metric: firestore.googleapis.com/instance/network/received_bytes_count
- Condition: > 1GB per day
- Notification: Email alert
```

## Maintenance Tasks

### Daily
- Monitor error logs in Firebase Console
- Check Firestore usage is within quota

### Weekly
- Review active users and key metrics
- Check backup completion
- Monitor storage growth

### Monthly
- Review security audit logs
- Update dependencies: `npm audit fix`
- Test disaster recovery procedure
- Review and optimize slow queries

### Quarterly
- Full backup restoration test
- Security audit of Firestore rules
- Performance optimization review
- User feedback analysis

## Rollback Procedure

If deployment causes critical issues:

```bash
# Identify last working version
firebase hosting:channel:list

# Deploy previous version
firebase deploy --version <previous-hash>

# Or restore from backup channel
firebase hosting:clone production staging --allow-failures
```

## Support & Documentation

- **Firebase Status**: https://status.firebase.google.com/
- **Firebase Documentation**: https://firebase.google.com/docs
- **Vite Documentation**: https://vitejs.dev/
- **React Documentation**: https://react.dev/

## Post-Launch

### Day 1
- [ ] Monitor error logs closely
- [ ] Check user feedback/complaints
- [ ] Verify all data syncing correctly
- [ ] Monitor performance metrics

### Week 1
- [ ] Analyze usage patterns
- [ ] Review any critical issues
- [ ] Optimize based on real usage
- [ ] Gather user feedback

### Month 1
- [ ] Full performance analysis
- [ ] Plan Phase 2 features
- [ ] Security audit results
- [ ] Cost analysis

---

**Deployment Status**: Ready for Production
**Last Updated**: December 19, 2025
**Version**: 1.0.0

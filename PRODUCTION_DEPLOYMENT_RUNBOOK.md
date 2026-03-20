# JM505 ERP - Production Deployment Guide

Complete guide for deploying JM505 ERP to production with all security, monitoring, and verification steps.

**Status:** ✅ All implementation complete and ready for deployment

---

## Table of Contents

1. [Pre-Deployment Checklist](#pre-deployment-checklist)
2. [Phase 1: Verification (Week 1)](#phase-1-verification-week-1)
3. [Phase 2: Credential Rotation (Week 1-2)](#phase-2-credential-rotation-week-1-2)
4. [Phase 3: Deployment (Week 2)](#phase-3-deployment-week-2)
5. [Phase 4: Post-Deployment (Week 2-3)](#phase-4-post-deployment-week-2-3)
6. [Emergency Procedures](#emergency-procedures)

---

## Pre-Deployment Checklist

### System Requirements

- Node.js 18+ with npm
- Firebase CLI v12+
- gcloud SDK
- Bash 4.0+ (for scripts)
- curl (for API testing)

### Installation

```bash
# Install dependencies
npm install

# Install Firebase CLI
npm install -g firebase-tools

# Install gcloud SDK
# https://cloud.google.com/sdk/docs/install

# Verify installations
node --version      # v18.0.0+
npm --version       # 9.0.0+
firebase --version  # 12.0.0+
gcloud --version    # 450.0.0+
```

---

## Phase 1: Verification (Week 1)

### Step 1.1: Run Pre-Deployment Verification

```bash
# Make script executable
chmod +x pre-deployment-verification.sh

# Run comprehensive verification
./pre-deployment-verification.sh jm505-5bf10

# Expected output:
# ✓ Firebase CLI installed
# ✓ firebase.json exists
# ✓ .firebaserc configured
# ✓ .env.production exists
# ✓ firestore.rules file exists
# ✓ Cloud Functions source exists
# ... (50+ checks)

# Report generated: pre-deployment-report-TIMESTAMP.txt
```

**Fix any critical errors before proceeding.**

### Step 1.2: Validate Credentials

```bash
# Make script executable
chmod +x validate-credentials.sh

# Validate all environment variables
./validate-credentials.sh .env.production jm505-5bf10

# Expected output:
# ✓ Firebase API Key: Configured
# ✓ Shopee Partner ID: Configured
# ✓ Lazada API Key: Configured
# ✓ TikTok Client Key: Configured
# ✓ Meta Access Token: Configured
# ✓ HTTPS enforcement enabled
# ✓ 2FA required for admin
```

**Ensure all credentials are properly configured.**

### Step 1.3: Code Review and Testing

```bash
# Run linting
npm run lint

# Run type checking
npm run type-check

# Run unit tests
npm run test

# Run integration tests
npm run test:integration

# Run E2E tests (optional, requires running app)
npm run test:e2e

# Build for production
npm run build

# Expected output:
# ✓ No linting errors
# ✓ TypeScript compilation successful
# ✓ All tests passing
# ✓ Build successful (dist/ folder created)
```

---

## Phase 2: Credential Rotation (Week 1-2)

### Step 2.1: Rotate Firebase API Keys

Follow: `CREDENTIAL_ROTATION_GUIDE.md` - Firebase API Keys section

**Time: 1-2 hours**

```bash
# 1. Generate new API key in Firebase Console
#    Project Settings → API keys → Create API key
# 2. Store new key securely
# 3. Update .env.production with new key
# 4. Test API connectivity
curl -H "Authorization: Bearer YOUR_NEW_KEY" \
     https://firestore.googleapis.com/v1/projects/jm505-prod/databases/(default)/documents/users

# 5. Wait 24 hours
# 6. Disable old API key in Firebase Console
# 7. Delete old key after 30 days
```

**Verification:**
- New API key authenticates successfully
- All API calls work with new key
- Old key is disabled

### Step 2.2: Rotate Marketplace Credentials

Follow: `CREDENTIAL_ROTATION_GUIDE.md` - Marketplace Credentials sections

**Time: 2-3 hours**

```bash
# Shopee Credential Rotation (30 mins)
# 1. Login to Shopee Partner Center
# 2. Navigate to Settings → API Credentials
# 3. Generate new Partner ID and Partner Secret
# 4. Update .env.production with new credentials
# 5. Test Shopee API endpoint

# Lazada Credential Rotation (30 mins)
# 1. Login to Lazada Seller Center
# 2. Navigate to Settings → API Settings
# 3. Generate new API Key
# 4. Update .env.production with new key
# 5. Test Lazada API endpoint

# TikTok Credential Rotation (45 mins)
# 1. Login to TikTok Business Center
# 2. Navigate to Developer → API Management
# 3. Generate new Client Key and Secret
# 4. Update .env.production with new credentials
# 5. Test TikTok API endpoint

# Meta Credential Rotation (30 mins)
# 1. Login to Meta Business Manager
# 2. Navigate to Settings → Apps
# 3. Generate new Access Token
# 4. Update .env.production with new token
# 5. Test Meta API endpoint

# Verify all marketplace endpoints
./validate-credentials.sh .env.production jm505-5bf10
```

**Verification:**
- All marketplace credentials updated
- API endpoints responding
- No errors in validation report

### Step 2.3: Enable 2FA for Admin Accounts

**Time: 1 hour**

```bash
# 1. Deploy 2FA Cloud Functions (see Phase 3)

# 2. For each admin user:
#    a. Login as admin
#    b. Go to Settings → Security
#    c. Click "Enable 2FA"
#    d. Scan QR code with Google Authenticator or Authy
#    e. Verify with 6-digit code
#    f. Save backup codes in secure location

# 3. Verify 2FA is working
#    a. Logout
#    b. Try login without 2FA (should require code)
#    c. Enter 6-digit code from authenticator
#    d. Should successfully authenticate

# 4. Store backup codes in secure vault
#    (Google Drive, 1Password, LastPass, etc.)
```

**Verification:**
- All admin accounts have 2FA enabled
- Backup codes securely stored
- Login flow with 2FA working

---

## Phase 3: Deployment (Week 2)

### Step 3.1: Deploy Security Rules

```bash
# 1. Review firestore.rules (already implemented)
cat firestore.rules

# 2. Verify rules are correct
# Key rules implemented:
# - isAdmin(), isStaff(), isManager() helper functions
# - Read/write controls on all collections
# - Prevent modification of completed transactions
# - Append-only audit logs
# - Customer data isolation

# 3. Deploy rules to production
firebase deploy --only firestore:rules --project=jm505-5bf10

# Expected output:
# ✔  Released rules for database (default) in project jm505-5bf10
```

**Verification:**
- Rules deployed successfully
- No errors in deployment
- Existing data accessible

### Step 3.2: Deploy Cloud Functions

```bash
# 1. Install Cloud Functions dependencies
cd functions
npm install
cd ..

# 2. Verify function implementations
ls functions/src/
# Expected files:
# - index.ts (exports all functions)
# - queue.ts (job queue system)
# - logging.ts (logging utilities)
# - twoFactorFunctions.ts (2FA operations)

# 3. Deploy all functions to production
firebase deploy --only functions --project=jm505-5bf10

# Expected output:
# ✔  functions: Deploying new functions(s)...
# ✔  ... (list of functions deployed)
# ✔  Deploy complete!

# 4. Verify deployments
firebase functions:list --project=jm505-5bf10

# Expected output:
# listing functions in project jm505-prod...
# TYPE            NAME                            STATUS
# HTTP            initiate2FA                     active
# HTTP            verify2FASetup                  active
# HTTP            processSyncQueue                active
# ... (other functions)
```

**Verification:**
- All functions deployed
- No errors during deployment
- Functions show as "active"

### Step 3.3: Update Application Environment

```bash
# 1. Ensure .env.production has all settings
cat .env.production | grep -E "VITE_|FIREBASE_|SHOPEE_|LAZADA_|TIKTOK_|META_"

# 2. Build application
npm run build

# 3. Test build output
ls -la dist/
# Should contain: index.html, _app/, _assets/ etc.

# 4. Deploy to Firebase Hosting
firebase deploy --only hosting --project=jm505-5bf10

# Expected output:
# ✔  Deploy complete!
# Project Console: https://console.firebase.google.com/project/jm505-5bf10
# Hosting URL: https://jm505-prod.web.app
```

**Verification:**
- Build successful
- Hosting deployed
- Application accessible at URL

### Step 3.4: Verify Deployment Success

```bash
# Check if app is running
curl -I https://jm505-prod.web.app

# Should return:
# HTTP/2 200
# ...
# Server: Firebase Hosting

# Test critical endpoint
curl https://jm505-prod.web.app/api/health

# Should return health status
```

---

## Phase 4: Post-Deployment (Week 2-3)

### Step 4.1: Setup Monitoring and Alerts

```bash
# Make script executable
chmod +x setup-monitoring.sh

# Run monitoring setup
./setup-monitoring.sh jm505-5bf10

# Provide admin email when prompted

# Expected output:
# ✓ Cloud Logging enabled
# ✓ Custom metrics created
# ✓ BigQuery sink configured
# ✓ Email notification channel created
# ✓ Monitoring dashboard created
# ✓ Alert policies configured

# Verify monitoring
gcloud monitoring dashboards list --project=jm505-5bf10

# Should show dashboard: JM505 ERP Production Dashboard
```

**Next Steps:**
1. Update notification channels in alert policies
2. Add Slack channel for alerts
3. Add SMS for critical alerts (optional)
4. Test alert triggers with synthetic errors

### Step 4.2: Run Post-Deployment Smoke Tests

```bash
# Make script executable
chmod +x post-deployment-smoke-tests.sh

# Run smoke tests
./post-deployment-smoke-tests.sh jm505-prod https://jm505-prod.web.app

# Expected output:
# ✓ HTTPS connectivity (jm505-prod.web.app)
# ✓ SSL certificate valid
# ✓ Frontend page loads successfully
# ✓ JavaScript bundles loaded
# ✓ CSS stylesheets loaded
# ✓ Authentication API responding
# ✓ Health check endpoint responding
# ... (50+ checks)

# Report generated: smoke-test-report-TIMESTAMP.txt
```

**Verification:**
- All smoke tests pass
- Performance metrics acceptable
- No errors detected

### Step 4.3: User Acceptance Testing (UAT)

```bash
# 1. Create test accounts for each role
#    - Admin
#    - Manager
#    - Staff
#    - Customer

# 2. Test core workflows
#    a. User login with 2FA
#    b. POS checkout (regular and pre-order)
#    c. Inventory management
#    d. Pre-order creation and fulfillment
#    e. Marketplace sync (Shopee, Lazada, TikTok, Meta)
#    f. Report generation
#    g. Audit log tracking

# 3. Test error scenarios
#    a. Network disconnection
#    b. Database timeout
#    c. Invalid marketplace credentials
#    d. Bulk data import

# 4. Verify monitoring
#    a. Check logs in Cloud Logging
#    b. Verify alerts trigger
#    c. Review monitoring dashboard

# 5. Performance testing
#    a. Monitor response times
#    b. Check database performance
#    c. Verify no resource exhaustion
```

### Step 4.4: Security Audit

```bash
# 1. Review Firestore security rules
gcloud firestore describe --project=jm505-5bf10

# 2. Verify API authentication
# All endpoints should require authentication

# 3. Check Cloud Function permissions
gcloud functions describe initiate2FA --project=jm505-5bf10

# 4. Audit database access logs
gcloud logging read 'resource.type=cloud_firestore_database' \
    --limit 100 --project=jm505-5bf10

# 5. Review service accounts
gcloud iam service-accounts list --project=jm505-5bf10

# 6. Check SSL/TLS configuration
openssl s_client -connect jm505-prod.web.app:443

# 7. Verify environment variables not exposed
grep -r "VITE_" dist/ | grep -v ".js"
# Should find no .env variables in HTML
```

### Step 4.5: Documentation and Handover

```bash
# 1. Prepare operational documentation
#    - Production access procedures
#    - Incident response playbook
#    - Backup and disaster recovery plan
#    - Performance tuning guide

# 2. Brief operations team
#    - System architecture overview
#    - Common issues and solutions
#    - Monitoring dashboard walkthrough
#    - Alert response procedures

# 3. Archive deployment artifacts
mkdir -p deployment-artifacts/$(date +%Y%m%d)
cp -r pre-deployment-report-* deployment-artifacts/$(date +%Y%m%d)/
cp -r smoke-test-report-* deployment-artifacts/$(date +%Y%m%d)/
cp firestore.rules deployment-artifacts/$(date +%Y%m%d)/
cp alert-policies.json deployment-artifacts/$(date +%Y%m%d)/

# 4. Setup continuous monitoring
#    - Configure alerting
#    - Schedule log retention cleanup
#    - Setup backup procedures
#    - Plan next security audit
```

---

## Emergency Procedures

### Rollback Procedure

If critical issues arise post-deployment:

```bash
# 1. Identify the issue
# Check logs:
gcloud logging read --limit 50 --project=jm505-5bf10

# 2. If Firestore rules broke functionality
# Rollback rules immediately:
firebase deploy --only firestore:rules --project=jm505-5bf10
# (Have previous working rules backed up)

# 3. If Cloud Functions causing issues
# Disable problematic function:
gcloud functions delete FUNCTION_NAME \
    --region=us-central1 \
    --project=jm505-5bf10

# 4. If application code has issues
# Rollback hosting:
firebase hosting:channel:deploy main --expires 24h --project=jm505-5bf10

# 5. Communicate with users
# - Post incident notice
# - Provide ETA for resolution
# - Use alternative system if available

# 6. Root cause analysis
# Review logs, identify issue, fix in development, test, redeploy
```

### Database Recovery

If data corruption occurs:

```bash
# 1. Backup current state
# Firestore automatically maintains backups
# Access via: Cloud Console → Firestore → Backups

# 2. Restore from backup
# Steps in Console:
# 1. Go to Firestore in Cloud Console
# 2. Click "Backups"
# 3. Select backup to restore
# 4. Click "Restore"

# 3. Verify data integrity
# Check key collections after restore
gcloud firestore documents list --collection-ids --project=jm505-5bf10
```

### Credential Compromise

If credentials are compromised:

```bash
# 1. IMMEDIATELY rotate affected credentials
# Follow CREDENTIAL_ROTATION_GUIDE.md

# 2. Review audit logs for unauthorized access
gcloud logging read "severity=WARNING OR severity=ERROR" \
    --project=jm505-prod | head -50

# 3. Force re-authentication for all users
# (May require code change to invalidate sessions)

# 4. Reset admin 2FA codes if admin account compromised

# 5. File incident report

# 6. Review and strengthen security controls
```

---

## Maintenance Tasks

### Daily

- Monitor Cloud Logging for errors
- Check alert notifications
- Review monitoring dashboard for anomalies

### Weekly

- Review Firestore quota usage
- Check storage bucket usage
- Verify all marketplace syncs are successful
- Review security audit logs

### Monthly

- Analyze application performance metrics
- Review and optimize Firestore indexes
- Update dependencies for security patches
- Test backup and recovery procedures
- Rotate service account keys if needed

### Quarterly

- Full security audit
- Update security rules if needed
- Review and optimize Cloud Functions
- Performance testing and optimization
- Plan and execute security updates

---

## Support and Escalation

### Tier 1 - Application Issues

- Check monitoring dashboard
- Review application logs
- Restart Cloud Functions if needed
- Contact development team

### Tier 2 - Infrastructure Issues

- Check GCP status page
- Review infrastructure logs
- Check quotas and limits
- Contact GCP support

### Tier 3 - Data Issues

- Check Firestore backups
- Review transaction logs
- Initiate data recovery
- Contact data recovery team

---

## Success Criteria

✅ **Deployment is successful when:**

- [ ] All pre-deployment checks pass
- [ ] All credentials rotated and validated
- [ ] All Cloud Functions deployed and active
- [ ] Firestore security rules deployed
- [ ] 2FA enabled for all admin accounts
- [ ] Monitoring and alerts configured
- [ ] All smoke tests pass
- [ ] User acceptance testing complete
- [ ] Security audit passed
- [ ] Team trained on operations
- [ ] Runbooks and documentation complete
- [ ] Incident response procedures tested

---

## Quick Reference

| Task | Command | Time |
|------|---------|------|
| Pre-deployment check | `./pre-deployment-verification.sh jm505-prod` | 10 min |
| Validate credentials | `./validate-credentials.sh .env.production` | 5 min |
| Deploy rules | `firebase deploy --only firestore:rules` | 2 min |
| Deploy functions | `firebase deploy --only functions` | 5 min |
| Deploy hosting | `firebase deploy --only hosting` | 5 min |
| Setup monitoring | `./setup-monitoring.sh jm505-prod` | 20 min |
| Run smoke tests | `./post-deployment-smoke-tests.sh jm505-prod` | 15 min |
| **Total Deployment** | | **~2 hours** |
| **Total (with credential rotation)** | | **~5-6 hours** |

---

## Additional Resources

- [CREDENTIAL_ROTATION_GUIDE.md](CREDENTIAL_ROTATION_GUIDE.md) - Detailed credential rotation procedures
- [SECURITY_AUDIT_CHECKLIST.md](SECURITY_AUDIT_CHECKLIST.md) - Security audit checklist
- [IMPLEMENTATION_COMPLETE.md](IMPLEMENTATION_COMPLETE.md) - Feature implementation summary
- [Firebase Documentation](https://firebase.google.com/docs)
- [GCP Security Best Practices](https://cloud.google.com/security/best-practices)

---

**Deployment Status:** ✅ Ready for Production

**Last Updated:** December 19, 2025

**Prepared By:** Development Team

**Approved By:** (To be signed off by team lead)

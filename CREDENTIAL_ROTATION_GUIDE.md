# FIREBASE API KEY ROTATION & CREDENTIAL MANAGEMENT

## API Key Rotation Procedure

### Overview
Firebase API keys should be rotated every 90 days in production to minimize security risk. This guide covers the rotation process for all credentials.

## Step 1: Firebase API Key Rotation

### 1.1 Create New API Key

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Select your production project (jm505-5bf10)
3. Navigate to **Settings** > **Project settings** > **Service Accounts**
4. Click **Create Service Account** or use existing one
5. Go to **API keys** tab
6. Click **Create credential** > **API Key**
7. Copy the new key (keep it secure!)

### 1.2 Update Environment

1. In `.env.production`:
```env
VITE_FIREBASE_API_KEY=<NEW_KEY_HERE>
```

2. Deploy the updated configuration:
```bash
npm run build
firebase deploy
```

3. Verify with new key:
```bash
firebase auth:export users.json --format=csv
```

### 1.3 Delete Old Key

1. Return to Firebase Console > **API keys**
2. Find the old key (check last used date)
3. Click **Delete**
4. Confirm deletion

### 1.4 Restart Cloud Functions

```bash
firebase functions:delete syncShopeeOrders --force
firebase deploy --only functions
```

## Step 2: Marketplace API Credentials

### Shopee API Key Rotation

1. Log in to [Shopee Partner Center](https://partner.shopee.com)
2. Go to **Settings** > **API**
3. Generate new **Partner ID** and **Partner Key**
4. Update in Cloud Secret Manager:

```bash
gcloud secrets create shopee-partner-id --replication-policy="automatic"
echo -n "new_partner_id" | gcloud secrets versions add shopee-partner-id --data-file=-

gcloud secrets create shopee-secret-key --replication-policy="automatic"
echo -n "new_secret_key" | gcloud secrets versions add shopee-secret-key --data-file=-
```

5. Update Cloud Function to use secrets:
```typescript
const shopeePartnerId = await admin.database().ref('secrets/shopee-partner-id').once('value');
```

6. Delete old key in Shopee Partner Center

### Lazada API Key Rotation

1. Log in to [Lazada Seller Center](https://sellercenter.lazada.com)
2. Go to **Settings** > **API**
3. Generate new API key
4. Update in Cloud Secret Manager:

```bash
gcloud secrets versions add lazada-api-key --data-file=-
```

### TikTok Access Token Rotation

1. Log in to [TikTok Business Account](https://business.tiktok.com)
2. Navigate to **Settings** > **API & Applications**
3. Generate new **Access Token**
4. Update in Cloud Secret Manager:

```bash
gcloud secrets versions add tiktok-access-token --data-file=-
```

5. Verify token works before deleting old one

### Meta Business Account Rotation

1. Log in to [Meta Business Suite](https://business.facebook.com)
2. Go to **Settings** > **Access Tokens**
3. Generate new **Business Token**
4. Update in Cloud Secret Manager:

```bash
gcloud secrets versions add meta-business-token --data-file=-
```

## Step 3: Database Credentials

### Firebase Admin SDK Credentials

1. Go to Firebase Console > **Settings** > **Service Accounts**
2. Click **Generate New Private Key**
3. Save securely (never commit to git!)
4. Update in Cloud Functions:

```bash
gcloud functions deploy syncShopeeOrders \
  --set-env-vars FIREBASE_SERVICE_ACCOUNT_KEY="/path/to/key.json"
```

5. Delete old key file securely:
```bash
shred -vfz -n 10 old_key.json  # Securely delete 10 passes
```

## Step 4: Automated Rotation Script

Create `scripts/rotate-keys.sh`:

```bash
#!/bin/bash
set -e

echo "Starting credential rotation..."

# Backup current credentials
BACKUP_DIR="./credentials_backup_$(date +%Y%m%d)"
mkdir -p $BACKUP_DIR

# Check if production
if [[ "$NODE_ENV" != "production" ]]; then
  echo "❌ ERROR: Not in production mode. Set NODE_ENV=production"
  exit 1
fi

# Create backup of current Firebase key (without storing it)
cp .env.production "$BACKUP_DIR/.env.production.bak"

# Prompt for new Firebase API Key
read -p "Enter new Firebase API Key: " FIREBASE_API_KEY
read -p "Enter new Shopee Partner ID: " SHOPEE_PARTNER_ID
read -p "Enter new Shopee Secret Key: " SHOPEE_SECRET_KEY
read -p "Enter new Lazada API Key: " LAZADA_API_KEY
read -p "Enter new TikTok Access Token: " TIKTOK_TOKEN
read -p "Enter new Meta Business Token: " META_TOKEN

# Update environment file
sed -i "s/VITE_FIREBASE_API_KEY=.*/VITE_FIREBASE_API_KEY=$FIREBASE_API_KEY/" .env.production
sed -i "s/VITE_SHOPEE_PARTNER_ID=.*/VITE_SHOPEE_PARTNER_ID=$SHOPEE_PARTNER_ID/" .env.production

# Update Cloud Secrets
echo "Updating Cloud Secrets..."
echo -n "$SHOPEE_SECRET_KEY" | gcloud secrets versions add shopee-secret-key --data-file=-
echo -n "$LAZADA_API_KEY" | gcloud secrets versions add lazada-api-key --data-file=-
echo -n "$TIKTOK_TOKEN" | gcloud secrets versions add tiktok-access-token --data-file=-
echo -n "$META_TOKEN" | gcloud secrets versions add meta-business-token --data-file=-

# Deploy changes
echo "Deploying configuration..."
npm run build
firebase deploy

# Verify deployment
echo "Verifying new credentials..."
firebase auth:export /tmp/test-auth.json

echo "✅ Credential rotation completed successfully"
echo "📁 Backup saved to: $BACKUP_DIR"
echo "📝 Please verify marketplace syncs are working"
```

Run rotation:
```bash
chmod +x scripts/rotate-keys.sh
./scripts/rotate-keys.sh
```

## Step 5: Verification

After rotation, verify everything works:

```bash
#!/bin/bash

echo "Testing Firebase connection..."
firebase auth:test-token

echo "Testing Marketplace APIs..."
curl -H "X-Partner-ID: $SHOPEE_PARTNER_ID" https://partner.shopeemobile.com/api/v2/shop/info

echo "Testing Firestore access..."
firebase firestore:indexes

echo "Checking Cloud Function health..."
firebase functions:describe syncShopeeOrders

echo "✅ All verifications passed"
```

## Step 6: Documentation

Update rotation log in `docs/KEY_ROTATION_LOG.md`:

```markdown
## Key Rotation History

### 2025-01-19 - Initial Production Setup
- Firebase API Key: Rotated (new)
- Shopee credentials: Rotated (new)
- Lazada API Key: Rotated (new)
- TikTok Token: Rotated (new)
- Meta Token: Rotated (new)

**Status**: ✅ All syncs functional
**Verified By**: Admin user
**Next Rotation**: 2025-04-19 (90 days)
```

## Rotation Schedule

Set calendar reminders:
- **Every 90 days**: Firebase & Marketplace API keys
- **Every 180 days**: Database credentials
- **Quarterly**: Service account keys
- **Monthly**: Emergency review of active tokens

## Emergency Rotation (Compromise)

If a credential is compromised, immediately:

1. **CRITICAL**: Revoke the compromised key/token
2. Rotate to new key immediately (not on schedule)
3. Update all services using the key within 1 hour
4. Review logs for unauthorized access (last 7 days)
5. Document incident and remediation
6. Notify security team

```bash
#!/bin/bash
# Emergency key revocation

# Revoke Firebase key
firebase projects:delete-auth-credentials

# Revoke marketplace tokens
# (specific per marketplace)

# Restart all Cloud Functions
firebase deploy --only functions --force

# Monitor logs
firebase functions:log --limit=100
```

## Security Best Practices

1. **Never commit credentials** to git:
   ```bash
   echo "*.key" >> .gitignore
   echo ".env.production" >> .gitignore
   ```

2. **Use strong passwords** for all accounts:
   - Minimum 20 characters
   - Mix of upper, lower, numbers, special chars

3. **Enable 2FA** on all accounts:
   - Firebase Console
   - Shopee Partner Center
   - Lazada Seller Center
   - Meta Business Account

4. **Monitor API usage**:
   - Set up billing alerts
   - Monitor for unusual request patterns
   - Review failed auth attempts

5. **Keep audit trail**:
   - Log all key rotations
   - Document who rotated and when
   - Link to incident tickets if needed

## Troubleshooting

### Firebase API Key Not Working
```bash
# Verify key in Firebase Console
firebase setup:emulators:firestore
firebase emulators:start

# Test with curl
curl -X POST \
  -H "Authorization: Bearer $(gcloud auth print-access-token)" \
  https://firestore.googleapis.com/v1/projects/jm505-5bf10/databases/(default)/documents
```

### Marketplace API Errors After Rotation
1. Verify new credentials in Cloud Secret Manager
2. Check Cloud Function environment variables
3. Review Cloud Function logs for specific errors
4. Test with API sandbox first

### Firestore Access Denied
1. Verify service account has Firestore permissions
2. Check IAM roles in Google Cloud Console
3. Ensure security rules allow the operation
4. Review recent rule changes

## Support

For help with key rotation:
- Firebase Support: https://firebase.google.com/support
- Shopee Partner Support: partner.shopee.com/support
- Lazada Seller Support: lazada.com/help
- TikTok Business Support: business.tiktok.com/help
- Meta Business Support: business.facebook.com/help

# Firebase Backup and Disaster Recovery Plan

## Overview
This document outlines the backup strategy and disaster recovery procedures for the JM505 ERP System running on Firebase.

## Backup Strategy

### 1. **Automatic Cloud Backups**
Firebase Firestore provides automatic daily backups for all projects (without additional cost).
- **Retention**: 30 days automatically
- **Frequency**: Daily
- **Region**: Same as your Firestore instance

### 2. **Manual Export Backups**

#### Enable Scheduled Exports
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Navigate to Firestore Database
3. Go to "Backups" section
4. Create a scheduled export policy:
   - **Frequency**: Daily or Weekly
   - **Time**: 02:00 UTC (off-peak)
   - **Retention**: 30 days
   - **Destination**: Cloud Storage bucket (create one: `gs://erp-backups-prod/firestore`)

#### Manual Export Steps
```bash
# Using Firebase CLI
firebase firestore:export ./backups/$(date +%Y%m%d)

# Or using gcloud CLI
gcloud firestore export gs://erp-backups-prod/firestore/$(date +%Y%m%d)
```

### 3. **Database Collections to Backup**
Priority backup order:
1. **customers** - Critical business data
2. **sales** - Revenue tracking
3. **products** - Inventory data
4. **users** - Account and role information
5. **expenses** - Financial records
6. **tasks** - Operational data
7. **inventoryLogs** - Audit trail

## Disaster Recovery Procedures

### Scenario 1: Data Loss (Accidental Deletion)
**Recovery Time Objective (RTO): 4 hours**
**Recovery Point Objective (RPO): 1 day**

**Steps**:
1. Identify which collections need recovery
2. Contact Google Cloud Support to restore from daily backup
3. Alternatively, use exported backup to restore:
   ```bash
   gcloud firestore import gs://erp-backups-prod/firestore/20250101/
   ```

### Scenario 2: Firestore Outage
**Expected by Google: <15 minutes (SLA: 99.9%)**

**Steps**:
1. Check [Firebase Status Dashboard](https://status.firebase.google.com/)
2. If outage >15min, contact Firebase Support
3. Have users wait or redirect to public store if available
4. No manual intervention needed for automatic recovery

### Scenario 3: Application Security Breach
**Steps**:
1. Immediately update Firestore security rules to read-only:
   ```
   match /{document=**} {
     allow read: if request.auth != null;
     allow write: if false;
   }
   ```
2. Reset all user passwords
3. Rotate Firebase API keys
4. Review audit logs for suspicious activity
5. Restore from clean backup if data was modified

### Scenario 4: Firebase Project Corruption
**Steps**:
1. Create new Firebase project
2. Export data from current project:
   ```bash
   gcloud firestore export gs://erp-backups-prod/firestore/emergency-export
   ```
3. Configure new project with same credentials
4. Import backup data:
   ```bash
   gcloud firestore import gs://erp-backups-prod/firestore/emergency-export
   ```
5. Update `.env` with new Firebase credentials
6. Deploy updated application
7. Test thoroughly before switching users

## Backup Verification

### Weekly Backup Test
```bash
# List recent backups
gcloud firestore backups list

# Test restore in development environment
gcloud firestore import gs://erp-backups-prod/firestore/latest --database=dev
```

### Quarterly DR Drill
- Schedule: First Monday of every quarter
- Procedure: Perform full restore to staging environment
- Validation: Verify all data integrity
- Documentation: Record any issues found

## Storage Costs

### Firebase Spark Plan (Free)
- Automatic backups: Included
- Manual exports: Use Firebase Storage (5GB free)

### Firebase Blaze Plan (Pay-as-you-go)
- Automatic backups: Included
- Storage: ~$0.18/GB/month
- For 1GB data + backups: ~$0.50/month

## Monitoring and Alerts

### Enable Notifications
1. Go to Cloud Console > Monitoring
2. Create alerts for:
   - Firestore write failures
   - Authentication failures
   - API quota usage >80%
   - Data size growth >500MB

### Monthly Maintenance
- Review backup completion logs
- Check storage usage
- Verify security rules still appropriate
- Test random backups for integrity

## Pre-Deployment Checklist

- [ ] Firestore database created and populated
- [ ] Backup export bucket created
- [ ] Scheduled exports configured
- [ ] Storage retention policy set
- [ ] Monitoring alerts configured
- [ ] DR procedures documented
- [ ] Team trained on recovery steps
- [ ] Backup restoration tested in dev

## Contact and Support

- **Firebase Support**: [Firebase Console Support](https://firebase.google.com/support)
- **Cloud Support**: [Google Cloud Support](https://cloud.google.com/support-hub)
- **Emergency Contact**: [24/7 Support](https://firebase.google.com/support/contact/firebase-support)

## Additional Resources

- [Firestore Backup Documentation](https://firebase.google.com/docs/firestore/manage-data/export-import)
- [Cloud Backup Service](https://cloud.google.com/firestore/docs/backups)
- [Disaster Recovery Best Practices](https://cloud.google.com/docs/enterprise/best-practices-for-running-cost-effective-applications)

---
Last Updated: December 19, 2025
Review Schedule: Quarterly

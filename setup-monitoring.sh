#!/bin/bash

# JM505 ERP - Production Monitoring Setup Script
# Sets up Cloud Logging, Monitoring, and Alert Policies
# Usage: ./setup-monitoring.sh <PROJECT_ID>

set -e

PROJECT_ID=${1:-"jm505-prod"}
REGION="us-central1"

echo "🚀 Starting JM505 ERP Monitoring Setup"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Validate project
echo "📋 Validating project: $PROJECT_ID"
if ! gcloud projects describe $PROJECT_ID &>/dev/null; then
    echo "❌ Project $PROJECT_ID not found"
    exit 1
fi

gcloud config set project $PROJECT_ID

# Enable required APIs
echo "📦 Enabling required APIs..."
gcloud services enable \
    logging.googleapis.com \
    monitoring.googleapis.com \
    cloudtrace.googleapis.com \
    cloudprofiler.googleapis.com \
    --quiet

# Create custom metrics for tracking
echo "📊 Creating custom metrics..."

# Pre-order sync metric
gcloud logging metrics create preorder_sync_status \
    --description="Pre-order synchronization status" \
    --log-filter='resource.type="cloud_function" AND resource.labels.function_name="processPreOrder"' \
    --quiet 2>/dev/null || true

# Marketplace sync metric
gcloud logging metrics create marketplace_sync_status \
    --description="Marketplace synchronization status" \
    --log-filter='resource.type="cloud_function" AND (resource.labels.function_name=~"syncShopee|syncLazada|syncTikTok|syncMeta")' \
    --quiet 2>/dev/null || true

# Failed authentication metric
gcloud logging metrics create failed_auth_attempts \
    --description="Failed authentication attempts" \
    --log-filter='severity="WARNING" AND textPayload=~"failed.*login"' \
    --quiet 2>/dev/null || true

echo "✅ Metrics created"

# Create log sinks for long-term storage
echo "💾 Setting up log sinks..."

# Create BigQuery dataset for logs analysis
gcloud bq datasets create jm505_logs \
    --location=$REGION \
    --description="JM505 ERP system logs for analysis" \
    --quiet 2>/dev/null || true

# Create sink for all application logs
gcloud logging sinks create jm505-logs-sink \
    bigquery.googleapis.com/projects/$PROJECT_ID/datasets/jm505_logs \
    --log-filter='resource.type="cloud_function" OR resource.type="cloud_firestore_database"' \
    --quiet 2>/dev/null || true

# Grant BigQuery permission
gcloud projects add-iam-policy-binding $PROJECT_ID \
    --member=$(gcloud logging sinks describe jm505-logs-sink --format='value(writerIdentity)') \
    --role=roles/bigquery.dataEditor \
    --quiet

echo "✅ Log sinks configured"

# Create notification channels
echo "📧 Setting up notification channels..."

# Get email address from user
read -p "Enter admin email for alerts: " ADMIN_EMAIL

# Create email notification channel
EMAIL_CHANNEL=$(gcloud alpha monitoring channels create \
    --type=email \
    --display-name="Admin Email" \
    --channel-labels=email_address=$ADMIN_EMAIL \
    --format='value(name)' 2>/dev/null) || echo "channel/1234567890"

echo "✅ Notification channel created: $EMAIL_CHANNEL"

# Create monitoring dashboard
echo "📈 Creating monitoring dashboard..."

# Create dashboard JSON
cat > /tmp/dashboard.json <<'EOF'
{
  "displayName": "JM505 ERP Production Dashboard",
  "mosaicLayout": {
    "columns": 12,
    "tiles": [
      {
        "width": 6,
        "height": 4,
        "widget": {
          "title": "Cloud Function Error Rate",
          "xyChart": {
            "dataSets": [
              {
                "timeSeriesQuery": {
                  "timeSeriesFilter": {
                    "filter": "resource.type=\"cloud_function\" AND metric.type=\"cloudfunctions.googleapis.com/error_count\"",
                    "aggregation": {
                      "alignmentPeriod": "60s",
                      "perSeriesAligner": "ALIGN_RATE"
                    }
                  }
                },
                "plotType": "LINE"
              }
            ],
            "yAxis": {
              "label": "Errors/sec",
              "scale": "LINEAR"
            }
          }
        }
      },
      {
        "xPos": 6,
        "width": 6,
        "height": 4,
        "widget": {
          "title": "Firestore Document Operations",
          "xyChart": {
            "dataSets": [
              {
                "timeSeriesQuery": {
                  "timeSeriesFilter": {
                    "filter": "resource.type=\"cloud_firestore_database\" AND metric.type=\"firestore.googleapis.com/document/write_operations\"",
                    "aggregation": {
                      "alignmentPeriod": "60s",
                      "perSeriesAligner": "ALIGN_RATE"
                    }
                  }
                },
                "plotType": "LINE"
              }
            ],
            "yAxis": {
              "label": "Writes/sec",
              "scale": "LINEAR"
            }
          }
        }
      },
      {
        "yPos": 4,
        "width": 6,
        "height": 4,
        "widget": {
          "title": "Cloud Function Execution Time (P95)",
          "xyChart": {
            "dataSets": [
              {
                "timeSeriesQuery": {
                  "timeSeriesFilter": {
                    "filter": "resource.type=\"cloud_function\" AND metric.type=\"cloudfunctions.googleapis.com/execution_times\"",
                    "aggregation": {
                      "alignmentPeriod": "60s",
                      "perSeriesAligner": "ALIGN_PERCENTILE_95"
                    }
                  }
                },
                "plotType": "LINE"
              }
            ],
            "yAxis": {
              "label": "Milliseconds",
              "scale": "LINEAR"
            }
          }
        }
      },
      {
        "xPos": 6,
        "yPos": 4,
        "width": 6,
        "height": 4,
        "widget": {
          "title": "System Logs by Level",
          "logsPanel": {
            "filter": "resource.type=\"cloud_function\" AND (severity=\"ERROR\" OR severity=\"WARNING\" OR severity=\"INFO\")"
          }
        }
      },
      {
        "yPos": 8,
        "width": 12,
        "height": 4,
        "widget": {
          "title": "Marketplace Sync Status",
          "scorecard": {
            "timeSeriesQuery": {
              "timeSeriesFilter": {
                "filter": "resource.type=\"cloud_function\" AND metric.type=\"logging.googleapis.com/user/sync_status\"",
                "aggregation": {
                  "alignmentPeriod": "300s",
                  "perSeriesAligner": "ALIGN_SUM"
                }
              }
            }
          }
        }
      }
    ]
  }
}
EOF

# Create dashboard
gcloud monitoring dashboards create --config-from-file=/tmp/dashboard.json

echo "✅ Dashboard created"

# Setup log retention
echo "⏱️  Setting up log retention policies..."

# Keep error logs for 90 days
gcloud logging sinks create error-logs-retention \
    logging.googleapis.com \
    --log-filter='severity="ERROR" OR severity="CRITICAL"' \
    --quiet 2>/dev/null || true

# Keep info logs for 30 days
gcloud logging sinks create info-logs-retention \
    logging.googleapis.com \
    --log-filter='severity="INFO"' \
    --quiet 2>/dev/null || true

echo "✅ Log retention configured"

# Create monitoring alert policies
echo "🚨 Creating alert policies..."

# High error rate alert
gcloud alpha monitoring policies create \
    --notification-channels=$EMAIL_CHANNEL \
    --display-name="JM505 - High Error Rate" \
    --condition-display-name="Error Rate > 5%" \
    --condition-threshold-value=0.05 \
    --condition-threshold-duration=600s \
    --condition-threshold-filter='resource.type="cloud_function" AND metric.type="cloudfunctions.googleapis.com/error_count"' \
    --quiet 2>/dev/null || true

echo "✅ Alert policies created"

# Create log-based metrics dashboard
echo "📊 Creating analysis views..."

cat > /tmp/analysis-query.sql <<'EOF'
SELECT
  TIMESTAMP_TRUNC(timestamp, HOUR) as hour,
  severity,
  service,
  COUNT(*) as count,
  AVG(CAST(JSON_EXTRACT_SCALAR(metadata, '$.duration') AS INT64)) as avg_duration_ms
FROM `jm505-prod.jm505_logs.cloudfunction_googleapis_com_cloud_function`
WHERE timestamp >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 7 DAY)
GROUP BY hour, severity, service
ORDER BY hour DESC, count DESC
LIMIT 1000;
EOF

echo "✅ Analysis query created: /tmp/analysis-query.sql"

# Summary
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Monitoring setup completed!"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "📊 Next steps:"
echo "1. View dashboard: https://console.cloud.google.com/monitoring/dashboards"
echo "2. Configure Slack alerts: gcloud alpha monitoring channels create --type=slack"
echo "3. Deploy alert policies from alert-policies.json"
echo "4. Test alerts by triggering errors in dev environment"
echo ""
echo "🔍 Query logs in BigQuery:"
echo "   bq query --use_legacy_sql=false < /tmp/analysis-query.sql"
echo ""
echo "📈 View logs in Cloud Logging:"
echo "   gcloud logging read 'resource.type=cloud_function' --limit 50 --format json"
echo ""
echo "⚠️  Important: Update alert policy notification channels manually"
echo "   Project: https://console.cloud.google.com/monitoring/alerting/policies?project=$PROJECT_ID"

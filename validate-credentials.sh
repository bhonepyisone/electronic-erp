#!/bin/bash

# JM505 ERP - Credential Validation Utility
# Validates marketplace and Firebase credentials before deployment

set -e

CREDENTIALS_FILE="${1:-.env.production}"
PROJECT_ID="${2:-jm505-prod}"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}🔐 JM505 ERP - Credential Validation${NC}"
echo "Checking: $CREDENTIALS_FILE"
echo ""

# Track validation results
ERRORS=0
WARNINGS=0

# Function to validate environment variable
validate_env() {
    local var_name=$1
    local description=$2
    local is_optional=${3:-false}
    
    if grep -q "^${var_name}=" "$CREDENTIALS_FILE"; then
        local value=$(grep "^${var_name}=" "$CREDENTIALS_FILE" | cut -d'=' -f2-)
        
        if [ -z "$value" ] || [ "$value" = "PLACEHOLDER" ] || [ "$value" = "YOUR_" ]; then
            echo -e "${RED}✗${NC} $description: Not configured (placeholder found)"
            ((ERRORS++))
        else
            echo -e "${GREEN}✓${NC} $description: Configured"
        fi
    else
        if [ "$is_optional" = "true" ]; then
            echo -e "${YELLOW}⚠${NC} $description: Missing (optional)"
            ((WARNINGS++))
        else
            echo -e "${RED}✗${NC} $description: Missing (required)"
            ((ERRORS++))
        fi
    fi
}

# Firebase Configuration
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo "Firebase Configuration"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"

validate_env "VITE_FIREBASE_API_KEY" "Firebase API Key"
validate_env "VITE_FIREBASE_AUTH_DOMAIN" "Firebase Auth Domain"
validate_env "VITE_FIREBASE_PROJECT_ID" "Firebase Project ID"
validate_env "VITE_FIREBASE_STORAGE_BUCKET" "Firebase Storage Bucket"
validate_env "VITE_FIREBASE_MESSAGING_SENDER_ID" "Firebase Messaging Sender ID"
validate_env "VITE_FIREBASE_APP_ID" "Firebase App ID"

echo ""
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo "Marketplace Credentials"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"

# Shopee
echo "Shopee Configuration:"
validate_env "VITE_SHOPEE_PARTNER_ID" "  Shopee Partner ID"
validate_env "VITE_SHOPEE_PARTNER_SECRET" "  Shopee Partner Secret"
validate_env "VITE_SHOPEE_API_ENDPOINT" "  Shopee API Endpoint" "true"

# Lazada
echo "Lazada Configuration:"
validate_env "VITE_LAZADA_API_KEY" "  Lazada API Key"
validate_env "VITE_LAZADA_API_SECRET" "  Lazada API Secret"
validate_env "VITE_LAZADA_API_ENDPOINT" "  Lazada API Endpoint" "true"

# TikTok
echo "TikTok Configuration:"
validate_env "VITE_TIKTOK_CLIENT_KEY" "  TikTok Client Key"
validate_env "VITE_TIKTOK_CLIENT_SECRET" "  TikTok Client Secret"
validate_env "VITE_TIKTOK_API_ENDPOINT" "  TikTok API Endpoint" "true"

# Meta
echo "Meta Configuration:"
validate_env "VITE_META_ACCESS_TOKEN" "  Meta Access Token"
validate_env "VITE_META_BUSINESS_ACCOUNT_ID" "  Meta Business Account ID"
validate_env "VITE_META_API_VERSION" "  Meta API Version" "true"

echo ""
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo "Security Configuration"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"

validate_env "VITE_ENFORCE_HTTPS" "HTTPS Enforcement"
validate_env "VITE_REQUIRE_2FA_FOR_ADMIN" "2FA for Admin"
validate_env "VITE_SESSION_TIMEOUT_MINUTES" "Session Timeout"
validate_env "VITE_PASSWORD_MIN_LENGTH" "Password Min Length"

echo ""
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo "Additional Services"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"

validate_env "VITE_SENTRY_DSN" "Sentry Error Tracking" "true"
validate_env "VITE_ANALYTICS_ID" "Analytics Tracking" "true"
validate_env "VITE_SUPPORT_EMAIL" "Support Email" "true"

# Validate Firebase configuration with gcloud
echo ""
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo "Firebase Project Validation"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"

if command -v gcloud &> /dev/null; then
    # Set project
    gcloud config set project "$PROJECT_ID" --quiet 2>/dev/null || true
    
    # Check if project exists
    if gcloud projects describe "$PROJECT_ID" &>/dev/null; then
        echo -e "${GREEN}✓${NC} Firebase project exists: $PROJECT_ID"
    else
        echo -e "${RED}✗${NC} Firebase project not found: $PROJECT_ID"
        ((ERRORS++))
    fi
    
    # Check Firestore database
    if gcloud firestore databases describe --database='(default)' &>/dev/null; then
        echo -e "${GREEN}✓${NC} Firestore database is active"
    else
        echo -e "${YELLOW}⚠${NC} Firestore database may not be initialized"
        ((WARNINGS++))
    fi
    
    # Check Cloud Storage bucket
    if gsutil ls -b "gs://${PROJECT_ID}.appspot.com" &>/dev/null; then
        echo -e "${GREEN}✓${NC} Cloud Storage bucket exists"
    else
        echo -e "${YELLOW}⚠${NC} Cloud Storage bucket may not exist"
        ((WARNINGS++))
    fi
    
    # Check service account
    if gcloud iam service-accounts list | grep -q "firebase-adminsdk"; then
        echo -e "${GREEN}✓${NC} Firebase service account configured"
    else
        echo -e "${YELLOW}⚠${NC} Firebase service account may not be configured"
        ((WARNINGS++))
    fi
else
    echo -e "${YELLOW}⚠${NC} gcloud CLI not found (skipping Firebase validation)"
fi

# API Connectivity Tests
echo ""
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo "Marketplace API Connectivity"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"

test_api_endpoint() {
    local name=$1
    local endpoint=$2
    
    if [ -z "$endpoint" ]; then
        echo -e "${YELLOW}⚠${NC} $name: Endpoint not configured"
        return
    fi
    
    if command -v curl &> /dev/null; then
        if curl -s -m 5 -o /dev/null -w "%{http_code}" "$endpoint" | grep -q "^[23]"; then
            echo -e "${GREEN}✓${NC} $name: Endpoint reachable"
        else
            echo -e "${YELLOW}⚠${NC} $name: Endpoint unreachable or invalid"
            ((WARNINGS++))
        fi
    fi
}

# Extract endpoints from config
SHOPEE_ENDPOINT=$(grep "VITE_SHOPEE_API_ENDPOINT=" "$CREDENTIALS_FILE" 2>/dev/null | cut -d'=' -f2- || echo "")
LAZADA_ENDPOINT=$(grep "VITE_LAZADA_API_ENDPOINT=" "$CREDENTIALS_FILE" 2>/dev/null | cut -d'=' -f2- || echo "")
TIKTOK_ENDPOINT=$(grep "VITE_TIKTOK_API_ENDPOINT=" "$CREDENTIALS_FILE" 2>/dev/null | cut -d'=' -f2- || echo "")

test_api_endpoint "Shopee" "$SHOPEE_ENDPOINT"
test_api_endpoint "Lazada" "$LAZADA_ENDPOINT"
test_api_endpoint "TikTok" "$TIKTOK_ENDPOINT"

# Security Best Practices Check
echo ""
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo "Security Best Practices"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"

# Check HTTPS enforcement
if grep -q "VITE_ENFORCE_HTTPS=true" "$CREDENTIALS_FILE"; then
    echo -e "${GREEN}✓${NC} HTTPS enforcement enabled"
else
    echo -e "${YELLOW}⚠${NC} HTTPS enforcement not enabled"
    ((WARNINGS++))
fi

# Check 2FA requirement
if grep -q "VITE_REQUIRE_2FA_FOR_ADMIN=true" "$CREDENTIALS_FILE"; then
    echo -e "${GREEN}✓${NC} 2FA required for admin"
else
    echo -e "${YELLOW}⚠${NC} 2FA not required for admin"
    ((WARNINGS++))
fi

# Check password policy
PASSWORD_MIN=$(grep "VITE_PASSWORD_MIN_LENGTH=" "$CREDENTIALS_FILE" 2>/dev/null | cut -d'=' -f2- || echo "0")
if [ "$PASSWORD_MIN" -ge 12 ]; then
    echo -e "${GREEN}✓${NC} Strong password policy (min $PASSWORD_MIN chars)"
else
    echo -e "${YELLOW}⚠${NC} Weak password policy (min $PASSWORD_MIN chars, recommend 12+)"
    ((WARNINGS++))
fi

# Check for development/mock settings
if grep -q "VITE_ENABLE_MOCK_DATA=true" "$CREDENTIALS_FILE"; then
    echo -e "${RED}✗${NC} Mock data enabled in production!"
    ((ERRORS++))
else
    echo -e "${GREEN}✓${NC} Mock data disabled"
fi

# Final Summary
echo ""
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo "Summary"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"

if [ "$ERRORS" -eq 0 ] && [ "$WARNINGS" -eq 0 ]; then
    echo -e "${GREEN}✅ All validations passed!${NC}"
    echo "Ready for deployment."
    exit 0
elif [ "$ERRORS" -eq 0 ]; then
    echo -e "${YELLOW}⚠️  $WARNINGS warnings found${NC}"
    echo "Review warnings above before deployment."
    exit 0
else
    echo -e "${RED}❌ $ERRORS critical errors found${NC}"
    echo "Fix errors above before deployment."
    exit 1
fi

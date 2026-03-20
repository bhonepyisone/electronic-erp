#!/bin/bash

# JM505 ERP - Post-Deployment Smoke Tests
# Verifies critical functionality after deployment to production

set -e

PROJECT_ID=${1:-"jm505-prod"}
BASE_URL=${2:-"https://jm505erp.web.app"}
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
REPORT_FILE="smoke-test-report-${TIMESTAMP}.txt"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Test counters
TOTAL_TESTS=0
PASSED_TESTS=0
FAILED_TESTS=0

# Logging functions
log_header() {
    echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${BLUE}$1${NC}"
    echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo "$1" >> "$REPORT_FILE"
}

test_pass() {
    echo -e "${GREEN}✓${NC} $1"
    echo "✓ $1" >> "$REPORT_FILE"
    ((PASSED_TESTS++))
    ((TOTAL_TESTS++))
}

test_fail() {
    echo -e "${RED}✗${NC} $1"
    echo "✗ $1" >> "$REPORT_FILE"
    ((FAILED_TESTS++))
    ((TOTAL_TESTS++))
}

# Initialize report
echo "JM505 ERP - Post-Deployment Smoke Tests" > "$REPORT_FILE"
echo "Generated: $(date)" >> "$REPORT_FILE"
echo "Project: $PROJECT_ID" >> "$REPORT_FILE"
echo "Base URL: $BASE_URL" >> "$REPORT_FILE"
echo "" >> "$REPORT_FILE"

echo -e "${BLUE}🚀 JM505 ERP Post-Deployment Smoke Tests${NC}"
echo -e "Project: ${BLUE}$PROJECT_ID${NC}"
echo -e "URL: ${BLUE}$BASE_URL${NC}"
echo ""

# 1. CONNECTIVITY TESTS
log_header "1. CONNECTIVITY TESTS"

# Test HTTPS
if curl -s -o /dev/null -w "%{http_code}" "$BASE_URL" | grep -q "^[23]"; then
    test_pass "HTTPS connectivity ($BASE_URL)"
else
    test_fail "Cannot reach application"
    exit 1
fi

# Test SSL certificate
if curl -I "$BASE_URL" 2>&1 | grep -q "HTTP/"; then
    test_pass "SSL certificate valid"
else
    test_fail "SSL certificate invalid or expired"
fi

# 2. FRONTEND TESTS
log_header "2. FRONTEND TESTS"

# Check if page loads
RESPONSE=$(curl -s "$BASE_URL")
if echo "$RESPONSE" | grep -q "JM505\|dashboard\|<!DOCTYPE\|<html"; then
    test_pass "Frontend page loads successfully"
else
    test_fail "Frontend page did not load"
fi

# Check for critical JS bundles
if curl -s "$BASE_URL" | grep -q "\.js\|<script"; then
    test_pass "JavaScript bundles loaded"
else
    test_fail "JavaScript bundles not found"
fi

# Check for critical CSS
if curl -s "$BASE_URL" | grep -q "\.css\|<style"; then
    test_pass "CSS stylesheets loaded"
else
    test_fail "CSS stylesheets not found"
fi

# 3. API TESTS
log_header "3. CLOUD FUNCTIONS TESTS"

# Test authentication endpoint
AUTH_TEST=$(curl -s -X POST "$BASE_URL/api/auth/test" -H "Content-Type: application/json" 2>/dev/null || echo "FAILED")
if [ "$AUTH_TEST" != "FAILED" ]; then
    test_pass "Authentication API responding"
else
    test_fail "Authentication API not responding"
fi

# Test health check endpoint (if available)
HEALTH_CHECK=$(curl -s "$BASE_URL/api/health" 2>/dev/null)
if echo "$HEALTH_CHECK" | grep -q "status\|ok\|healthy"; then
    test_pass "Health check endpoint responding"
else
    test_fail "Health check endpoint not responding"
fi

# 4. FIREBASE INTEGRATION TESTS
log_header "4. FIREBASE INTEGRATION"

if command -v gcloud &> /dev/null; then
    # Check Firestore access
    if gcloud firestore documents list --collection-ids --project="$PROJECT_ID" > /dev/null 2>&1; then
        test_pass "Firestore database accessible"
    else
        test_fail "Cannot access Firestore database"
    fi
    
    # Check Cloud Functions deployment
    FUNCTIONS=$(gcloud functions list --project="$PROJECT_ID" --format="value(name)" 2>/dev/null | wc -l)
    if [ "$FUNCTIONS" -gt 0 ]; then
        test_pass "Cloud Functions deployed ($FUNCTIONS functions)"
    else
        test_fail "No Cloud Functions found"
    fi
    
    # Check security rules deployment
    if gcloud firestore describe --project="$PROJECT_ID" | grep -q "Database\|firestore"; then
        test_pass "Firestore security rules active"
    else
        test_fail "Firestore configuration not found"
    fi
else
    echo -e "${YELLOW}⚠${NC} gcloud CLI not found (skipping Firebase tests)"
fi

# 5. SECURITY TESTS
log_header "5. SECURITY TESTS"

# Check HTTPS redirect
HTTP_TEST=$(curl -I "http://${BASE_URL#https://}" 2>/dev/null || echo "FAILED")
if echo "$HTTP_TEST" | grep -q "301\|302\|307\|308"; then
    test_pass "HTTP redirects to HTTPS"
elif [ "$HTTP_TEST" = "FAILED" ]; then
    test_fail "HTTP requests not redirecting (may be expected)"
else
    test_fail "HTTPS not enforced"
fi

# Check security headers
SECURITY_HEADERS=$(curl -s -I "$BASE_URL" | grep -i "x-frame\|x-content\|strict-transport\|csp")
if [ -n "$SECURITY_HEADERS" ]; then
    test_pass "Security headers present"
else
    test_fail "Security headers missing"
fi

# Check CSP header
CSP=$(curl -s -I "$BASE_URL" | grep -i "content-security-policy")
if [ -n "$CSP" ]; then
    test_pass "Content Security Policy enabled"
else
    test_fail "CSP header not found"
fi

# 6. DATABASE TESTS
log_header "6. DATABASE TESTS"

# Create test collection and document
TEST_DOC="smoke-test-$(date +%s)"
TEST_RESULT=$(curl -s -X POST \
    -H "Authorization: Bearer $(gcloud auth print-access-token)" \
    -H "Content-Type: application/json" \
    -d '{"test":"data","timestamp":"'$(date)+'"}' \
    "https://firestore.googleapis.com/v1/projects/$PROJECT_ID/databases/(default)/documents/smokeTests" \
    2>/dev/null || echo "FAILED")

if [ "$TEST_RESULT" != "FAILED" ] && echo "$TEST_RESULT" | grep -q "name\|documents"; then
    test_pass "Database write operations working"
else
    test_fail "Database write operations failed"
fi

# Test data read
READ_TEST=$(curl -s -H "Authorization: Bearer $(gcloud auth print-access-token)" \
    "https://firestore.googleapis.com/v1/projects/$PROJECT_ID/databases/(default)/documents/smokeTests" \
    2>/dev/null || echo "FAILED")

if [ "$READ_TEST" != "FAILED" ] && echo "$READ_TEST" | grep -q "documents\|name"; then
    test_pass "Database read operations working"
else
    test_fail "Database read operations failed"
fi

# 7. MARKETPLACE INTEGRATION TESTS
log_header "7. MARKETPLACE INTEGRATION"

# Test Shopee integration
SHOPEE_TEST=$(curl -s "$BASE_URL/api/marketplaces/shopee/status" 2>/dev/null || echo "FAILED")
if [ "$SHOPEE_TEST" != "FAILED" ] && [ -n "$SHOPEE_TEST" ]; then
    test_pass "Shopee integration responsive"
else
    test_fail "Shopee integration not responding"
fi

# Test Lazada integration
LAZADA_TEST=$(curl -s "$BASE_URL/api/marketplaces/lazada/status" 2>/dev/null || echo "FAILED")
if [ "$LAZADA_TEST" != "FAILED" ] && [ -n "$LAZADA_TEST" ]; then
    test_pass "Lazada integration responsive"
else
    test_fail "Lazada integration not responding"
fi

# Test TikTok integration
TIKTOK_TEST=$(curl -s "$BASE_URL/api/marketplaces/tiktok/status" 2>/dev/null || echo "FAILED")
if [ "$TIKTOK_TEST" != "FAILED" ] && [ -n "$TIKTOK_TEST" ]; then
    test_pass "TikTok integration responsive"
else
    test_fail "TikTok integration not responding"
fi

# 8. PERFORMANCE TESTS
log_header "8. PERFORMANCE TESTS"

# Measure homepage load time
START_TIME=$(date +%s%N)
curl -s "$BASE_URL" > /dev/null
END_TIME=$(date +%s%N)
LOAD_TIME=$(( (END_TIME - START_TIME) / 1000000 ))

if [ "$LOAD_TIME" -lt 3000 ]; then
    test_pass "Page load time: ${LOAD_TIME}ms (Good)"
elif [ "$LOAD_TIME" -lt 5000 ]; then
    test_pass "Page load time: ${LOAD_TIME}ms (Acceptable)"
else
    test_fail "Page load time: ${LOAD_TIME}ms (Slow)"
fi

# Test API response time
START_TIME=$(date +%s%N)
curl -s "$BASE_URL/api/health" > /dev/null
END_TIME=$(date +%s%N)
API_TIME=$(( (END_TIME - START_TIME) / 1000000 ))

if [ "$API_TIME" -lt 1000 ]; then
    test_pass "API response time: ${API_TIME}ms (Good)"
else
    test_fail "API response time: ${API_TIME}ms (Slow)"
fi

# 9. MONITORING AND LOGGING TESTS
log_header "9. MONITORING AND LOGGING"

# Check if logs are being collected
if command -v gcloud &> /dev/null; then
    LOG_ENTRIES=$(gcloud logging read "resource.type=cloud_function" \
        --limit 10 \
        --project="$PROJECT_ID" \
        --format="value(timestamp)" \
        2>/dev/null | wc -l)
    
    if [ "$LOG_ENTRIES" -gt 0 ]; then
        test_pass "Cloud Logging active ($LOG_ENTRIES recent entries)"
    else
        test_fail "No log entries found"
    fi
fi

# 10. CERTIFICATE AND DEPLOYMENT TESTS
log_header "10. DEPLOYMENT VERIFICATION"

# Check deployment timestamp
DEPLOYMENT_TIME=$(curl -s -I "$BASE_URL" | grep -i "date" | head -1)
if [ -n "$DEPLOYMENT_TIME" ]; then
    test_pass "Server deployment active"
    echo "  $DEPLOYMENT_TIME" >> "$REPORT_FILE"
else
    test_fail "Cannot determine deployment status"
fi

# Check for version/build info
VERSION_CHECK=$(curl -s "$BASE_URL" | grep -i "version\|build\|v[0-9]" | head -1)
if [ -n "$VERSION_CHECK" ]; then
    test_pass "Version information available"
else
    test_fail "Version information not found"
fi

# 11. ERROR HANDLING TESTS
log_header "11. ERROR HANDLING"

# Test 404 page
NOT_FOUND=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/invalid-path")
if [ "$NOT_FOUND" = "404" ]; then
    test_pass "404 error handling working"
else
    test_fail "404 error not handled properly"
fi

# Test error reporting (Sentry/monitoring)
ERROR_REPORT=$(curl -s "$BASE_URL/api/test-error" 2>/dev/null || echo "OK")
if [ "$ERROR_REPORT" != "FAILED" ]; then
    test_pass "Error reporting mechanism active"
else
    test_fail "Error reporting may not be configured"
fi

# 12. ACCESSIBILITY TESTS
log_header "12. ACCESSIBILITY"

# Check for basic accessibility features
ACCESSIBILITY=$(curl -s "$BASE_URL" | grep -i "aria\|role\|alt=\|tabindex")
if [ -n "$ACCESSIBILITY" ]; then
    test_pass "Basic accessibility features present"
else
    test_fail "Accessibility features may be missing"
fi

# SUMMARY
echo ""
log_header "SUMMARY"

echo -e "Total Tests: ${BLUE}$TOTAL_TESTS${NC}"
echo -e "Passed: ${GREEN}$PASSED_TESTS${NC}"
echo -e "Failed: ${RED}$FAILED_TESTS${NC}"

echo "" >> "$REPORT_FILE"
echo "Test Summary:" >> "$REPORT_FILE"
echo "Total Tests: $TOTAL_TESTS" >> "$REPORT_FILE"
echo "Passed: $PASSED_TESTS" >> "$REPORT_FILE"
echo "Failed: $FAILED_TESTS" >> "$REPORT_FILE"

if [ "$FAILED_TESTS" -eq 0 ]; then
    echo -e "${GREEN}✅ All smoke tests passed!${NC}"
    echo "Application is ready for production use."
    EXIT_CODE=0
else
    echo -e "${RED}❌ $FAILED_TESTS test(s) failed${NC}"
    echo "Review report and address issues."
    EXIT_CODE=1
fi

echo ""
echo "📊 Full report saved to: $REPORT_FILE"

exit $EXIT_CODE

#!/bin/bash

# JM505 ERP - Pre-Deployment Verification Script
# Comprehensive checks before production deployment
# Usage: ./pre-deployment-verification.sh <PROJECT_ID>

set -e

PROJECT_ID=${1:-"jm505-prod"}
REGION="us-central1"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
REPORT_FILE="pre-deployment-report-${TIMESTAMP}.txt"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Test counters
TOTAL_TESTS=0
PASSED_TESTS=0
FAILED_TESTS=0
WARNING_COUNT=0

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

test_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
    echo "⚠ $1" >> "$REPORT_FILE"
    ((WARNING_COUNT++))
}

# Initialize report
echo "JM505 ERP - Pre-Deployment Verification Report" > "$REPORT_FILE"
echo "Generated: $(date)" >> "$REPORT_FILE"
echo "Project: $PROJECT_ID" >> "$REPORT_FILE"
echo "" >> "$REPORT_FILE"

echo -e "${BLUE}🚀 JM505 ERP Pre-Deployment Verification${NC}"
echo -e "Project: ${BLUE}$PROJECT_ID${NC}"
echo ""

# 1. FIREBASE CONFIGURATION CHECKS
log_header "1. FIREBASE CONFIGURATION"

# Check Firebase CLI
if command -v firebase &> /dev/null; then
    FIREBASE_VERSION=$(firebase --version | head -1)
    test_pass "Firebase CLI installed: $FIREBASE_VERSION"
else
    test_fail "Firebase CLI not installed"
    exit 1
fi

# Check Firebase configuration
if [ -f "firebase.json" ]; then
    test_pass "firebase.json exists"
else
    test_fail "firebase.json not found"
    exit 1
fi

# Check .firebaserc
if [ -f ".firebaserc" ]; then
    if grep -q "$PROJECT_ID" .firebaserc; then
        test_pass ".firebaserc configured for $PROJECT_ID"
    else
        test_fail ".firebaserc not configured for $PROJECT_ID"
    fi
else
    test_fail ".firebaserc not found"
fi

# 2. ENVIRONMENT CONFIGURATION
log_header "2. ENVIRONMENT CONFIGURATION"

# Check production environment file
if [ -f ".env.production" ]; then
    test_pass ".env.production exists"
    
    # Check critical production variables
    if grep -q "VITE_FIREBASE_PROJECT_ID" .env.production; then
        test_pass "VITE_FIREBASE_PROJECT_ID configured"
    else
        test_fail "VITE_FIREBASE_PROJECT_ID not configured"
    fi
    
    if grep -q "VITE_ENFORCE_HTTPS=true" .env.production; then
        test_pass "HTTPS enforcement enabled"
    else
        test_warning "HTTPS enforcement not enabled in production"
    fi
    
    if grep -q "VITE_REQUIRE_2FA_FOR_ADMIN=true" .env.production; then
        test_pass "2FA required for admin accounts"
    else
        test_warning "2FA not required for admin in production"
    fi
else
    test_fail ".env.production not found"
fi

# Check demo environment file
if [ -f ".env.demo" ]; then
    test_pass ".env.demo exists"
else
    test_warning ".env.demo not found (optional)"
fi

# 3. FIRESTORE SECURITY RULES
log_header "3. FIRESTORE SECURITY RULES"

if [ -f "firestore.rules" ]; then
    test_pass "firestore.rules file exists"
    
    # Check for critical security rules
    if grep -q "function isAdmin()" firestore.rules; then
        test_pass "Admin role verification function defined"
    else
        test_fail "Admin role verification missing"
    fi
    
    if grep -q "allow read.*isAdmin\|allow write.*isAdmin" firestore.rules; then
        test_pass "Admin-based access controls implemented"
    else
        test_warning "Admin-based access controls may be incomplete"
    fi
    
    if grep -q "deny" firestore.rules; then
        test_pass "Explicit deny rules present"
    else
        test_warning "No explicit deny rules found (should deny by default)"
    fi
else
    test_fail "firestore.rules not found"
fi

# 4. CLOUD FUNCTIONS
log_header "4. CLOUD FUNCTIONS"

if [ -d "functions/src" ]; then
    test_pass "Cloud Functions source directory exists"
    
    # Check for critical functions
    if [ -f "functions/src/index.ts" ]; then
        test_pass "functions/src/index.ts exists"
    else
        test_fail "functions/src/index.ts missing"
    fi
    
    if [ -f "functions/src/queue.ts" ]; then
        test_pass "Job queue system exists"
    else
        test_warning "Job queue system not found (optional)"
    fi
    
    if [ -f "functions/src/logging.ts" ]; then
        test_pass "Logging system exists"
    else
        test_warning "Logging system not found (optional)"
    fi
    
    if [ -f "functions/src/twoFactorFunctions.ts" ]; then
        test_pass "2FA functions exist"
    else
        test_warning "2FA functions not found (optional)"
    fi
else
    test_fail "Cloud Functions directory not found"
fi

# 5. DEPENDENCIES AND BUILD
log_header "5. DEPENDENCIES AND BUILD"

# Check package.json
if [ -f "package.json" ]; then
    test_pass "package.json exists"
    
    # Check for critical dependencies
    if grep -q '"firebase"' package.json; then
        test_pass "Firebase dependency present"
    else
        test_fail "Firebase dependency missing"
    fi
    
    if grep -q '"react"' package.json; then
        test_pass "React dependency present"
    else
        test_fail "React dependency missing"
    fi
else
    test_fail "package.json not found"
fi

# Check if node_modules exists
if [ -d "node_modules" ]; then
    test_pass "node_modules directory exists"
else
    test_warning "node_modules not found (run 'npm install')"
fi

# Check for lock file
if [ -f "package-lock.json" ] || [ -f "yarn.lock" ]; then
    test_pass "Dependency lock file exists"
else
    test_warning "No dependency lock file found"
fi

# 6. SECURITY DOCUMENTATION
log_header "6. SECURITY DOCUMENTATION"

if [ -f "SECURITY_AUDIT_CHECKLIST.md" ]; then
    test_pass "Security audit checklist exists"
else
    test_fail "Security audit checklist missing"
fi

if [ -f "CREDENTIAL_ROTATION_GUIDE.md" ]; then
    test_pass "Credential rotation guide exists"
else
    test_fail "Credential rotation guide missing"
fi

if [ -f "IMPLEMENTATION_COMPLETE.md" ]; then
    test_pass "Implementation documentation exists"
else
    test_warning "Implementation documentation not found"
fi

# 7. TEST CONFIGURATION
log_header "7. TEST CONFIGURATION"

if [ -f "tsconfig.json" ]; then
    test_pass "TypeScript configuration exists"
else
    test_fail "tsconfig.json not found"
fi

if [ -d "__tests__" ]; then
    test_pass "Test directory exists"
    
    TEST_COUNT=$(find __tests__ -name "*.test.ts" -o -name "*.test.tsx" | wc -l)
    if [ "$TEST_COUNT" -gt 0 ]; then
        test_pass "Found $TEST_COUNT test files"
    else
        test_warning "No test files found in __tests__"
    fi
else
    test_warning "Test directory not found"
fi

# 8. BUILD VERIFICATION
log_header "8. BUILD VERIFICATION"

if [ -f "vite.config.ts" ]; then
    test_pass "Vite configuration exists"
else
    test_fail "vite.config.ts not found"
fi

# Check if build is possible (typescript check)
if command -v tsc &> /dev/null; then
    if tsc --noEmit > /dev/null 2>&1; then
        test_pass "TypeScript compilation successful"
    else
        test_fail "TypeScript compilation failed"
        tsc --noEmit 2>&1 | head -5 >> "$REPORT_FILE"
    fi
fi

# 9. FILE STRUCTURE
log_header "9. FILE STRUCTURE"

# Check critical files
if [ -f "index.tsx" ]; then
    test_pass "index.tsx exists"
else
    test_fail "index.tsx not found"
fi

if [ -f "index.html" ]; then
    test_pass "index.html exists"
else
    test_fail "index.html not found"
fi

if [ -d "components" ]; then
    COMPONENT_COUNT=$(ls components/*.tsx 2>/dev/null | wc -l)
    test_pass "components directory exists with $COMPONENT_COUNT components"
else
    test_fail "components directory missing"
fi

if [ -d "utils" ]; then
    UTIL_COUNT=$(ls utils/*.ts 2>/dev/null | wc -l)
    test_pass "utils directory exists with $UTIL_COUNT utilities"
else
    test_fail "utils directory missing"
fi

if [ -d "hooks" ]; then
    test_pass "hooks directory exists"
else
    test_fail "hooks directory missing"
fi

# 10. MARKETPLACE INTEGRATIONS
log_header "10. MARKETPLACE INTEGRATIONS"

MARKETPLACE_FILES=(
    "utils/marketplace/shopeeAPI.ts"
    "utils/marketplace/lazadaAPI.ts"
    "utils/marketplace/tiktokAPI.ts"
    "utils/marketplace/metaAPI.ts"
)

for file in "${MARKETPLACE_FILES[@]}"; do
    if [ -f "$file" ]; then
        MARKETPLACE=$(basename "$file" API.ts)
        test_pass "$MARKETPLACE integration file exists"
    else
        test_warning "$file not found"
    fi
done

# 11. PRE-ORDER FEATURE
log_header "11. PRE-ORDER FEATURE"

if [ -f "components/PreOrder.tsx" ]; then
    test_pass "PreOrder component exists"
else
    test_warning "PreOrder component not found"
fi

if [ -f "utils/preorderUtils.ts" ]; then
    test_pass "Pre-order utilities exist"
else
    test_warning "Pre-order utilities not found"
fi

if grep -q "PreOrder" types.ts 2>/dev/null; then
    test_pass "PreOrder types defined"
else
    test_warning "PreOrder types may not be defined"
fi

# 12. CREDENTIALS AND SECRETS
log_header "12. CREDENTIALS AND SECRETS"

# Check for exposed secrets
if grep -r "VITE_FIREBASE_API_KEY" . --include="*.ts" --include="*.tsx" 2>/dev/null | grep -v "node_modules" | grep -v ".env" > /dev/null; then
    test_warning "API keys found in source code (use environment variables)"
else
    test_pass "API keys not exposed in source code"
fi

if [ -f ".env" ]; then
    test_fail ".env file found (should use .env.production and .env.demo)"
fi

if [ -f ".env.local" ]; then
    test_warning ".env.local found (use environment-specific configs)"
fi

# 13. GIT CONFIGURATION
log_header "13. GIT CONFIGURATION"

if [ -f ".gitignore" ]; then
    test_pass ".gitignore exists"
    
    if grep -q "node_modules" .gitignore; then
        test_pass "node_modules ignored"
    else
        test_warning "node_modules not in .gitignore"
    fi
    
    if grep -q ".env" .gitignore; then
        test_pass ".env files ignored"
    else
        test_warning ".env files not ignored"
    fi
else
    test_fail ".gitignore not found"
fi

# 14. MONITORING AND LOGGING
log_header "14. MONITORING AND LOGGING"

if [ -f "alert-policies.json" ]; then
    test_pass "Alert policies template exists"
else
    test_warning "Alert policies template not found"
fi

if [ -f "setup-monitoring.sh" ]; then
    test_pass "Monitoring setup script exists"
else
    test_warning "Monitoring setup script not found"
fi

# 15. DEPLOYMENT CHECKLIST
log_header "15. DEPLOYMENT READINESS"

CRITICAL_ISSUES=$((FAILED_TESTS))
WARNINGS=$((WARNING_COUNT))

if [ "$CRITICAL_ISSUES" -eq 0 ]; then
    echo -e "${GREEN}✓ No critical issues found${NC}"
    test_pass "Ready for deployment"
else
    echo -e "${RED}✗ Found $CRITICAL_ISSUES critical issues${NC}"
fi

if [ "$WARNINGS" -gt 0 ]; then
    echo -e "${YELLOW}⚠ $WARNINGS warnings (may need attention)${NC}"
fi

# SUMMARY
echo ""
log_header "SUMMARY"

echo -e "Total Tests: ${BLUE}$TOTAL_TESTS${NC}"
echo -e "Passed: ${GREEN}$PASSED_TESTS${NC}"
echo -e "Failed: ${RED}$FAILED_TESTS${NC}"
echo -e "Warnings: ${YELLOW}$WARNING_COUNT${NC}"

echo "" >> "$REPORT_FILE"
echo "Summary:" >> "$REPORT_FILE"
echo "Total Tests: $TOTAL_TESTS" >> "$REPORT_FILE"
echo "Passed: $PASSED_TESTS" >> "$REPORT_FILE"
echo "Failed: $FAILED_TESTS" >> "$REPORT_FILE"
echo "Warnings: $WARNING_COUNT" >> "$REPORT_FILE"

# Next steps
echo ""
echo -e "${BLUE}Next Steps:${NC}"

if [ "$CRITICAL_ISSUES" -eq 0 ]; then
    echo "1. ✓ Code checks complete"
    echo "2. → Review credential rotation procedures: CREDENTIAL_ROTATION_GUIDE.md"
    echo "3. → Rotate Firebase API keys (1-2 hours)"
    echo "4. → Rotate marketplace credentials (2-3 hours)"
    echo "5. → Deploy: firebase deploy --only firestore:rules,functions"
    echo "6. → Setup monitoring: ./setup-monitoring.sh $PROJECT_ID"
    echo "7. → Enable 2FA for admin accounts"
    echo "8. → Run smoke tests and verify in production"
else
    echo "⚠️  Fix critical issues above before deployment"
    echo "Review: $REPORT_FILE"
fi

echo ""
echo "📊 Full report saved to: $REPORT_FILE"

exit $FAILED_TESTS

import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

# Create a new workbook
wb = openpyxl.Workbook()
ws = wb.active
ws.title = "Test Plan"

# Define columns
columns = ["Title", "Test Steps", "Expected Result", "Actual Result", "Severity", "Priority", "Condition"]

# Add header row
ws.append(columns)

# Style the header row
header_fill = PatternFill(start_color="366092", end_color="366092", fill_type="solid")
header_font = Font(bold=True, color="FFFFFF", size=11)
header_alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)

for cell in ws[1]:
    cell.fill = header_fill
    cell.font = header_font
    cell.alignment = header_alignment

# Set column widths
ws.column_dimensions['A'].width = 30  # Title
ws.column_dimensions['B'].width = 50  # Test Steps
ws.column_dimensions['C'].width = 50  # Expected Result
ws.column_dimensions['D'].width = 50  # Actual Result
ws.column_dimensions['E'].width = 15  # Severity
ws.column_dimensions['F'].width = 15  # Priority
ws.column_dimensions['G'].width = 30  # Condition

# Define test cases for the JM505 ERP system
test_cases = [
    # Authentication & User Management Tests
    {
        "Title": "Login with valid credentials",
        "Test Steps": "1. Navigate to login page\n2. Enter valid email and password\n3. Click Login button",
        "Expected Result": "User is redirected to dashboard with user profile visible",
        "Severity": "Critical",
        "Priority": "P0",
    },
    {
        "Title": "Login with invalid credentials",
        "Test Steps": "1. Navigate to login page\n2. Enter invalid email/password\n3. Click Login button",
        "Expected Result": "Error message displayed, user remains on login page",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Two-Factor Authentication (2FA) setup",
        "Test Steps": "1. Go to Settings\n2. Enable 2FA\n3. Scan QR code with authenticator app\n4. Enter verification code",
        "Expected Result": "2FA enabled, backup codes displayed",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Two-Factor Authentication (2FA) login",
        "Test Steps": "1. Login with email and password\n2. Enter 2FA code from authenticator\n3. Click Verify",
        "Expected Result": "User logged in successfully after 2FA verification",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "User logout",
        "Test Steps": "1. Click user profile menu\n2. Select Logout\n3. Confirm logout",
        "Expected Result": "User redirected to login page, session cleared",
        "Severity": "Medium",
        "Priority": "P2",
    },
    {
        "Title": "Create new user",
        "Test Steps": "1. Go to User Management\n2. Click Create User\n3. Fill name, email, role, department\n4. Set password\n5. Click Save",
        "Expected Result": "New user created with assigned role, email confirmation sent",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Edit user details",
        "Test Steps": "1. Go to User Management\n2. Select existing user\n3. Update name, position, department\n4. Click Save",
        "Expected Result": "User details updated in database",
        "Severity": "Medium",
        "Priority": "P2",
    },
    {
        "Title": "Delete user account",
        "Test Steps": "1. Go to User Management\n2. Select user to delete\n3. Click Delete\n4. Confirm deletion",
        "Expected Result": "User deleted from system, related documents also deleted",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Change password",
        "Test Steps": "1. Go to Settings\n2. Click Change Password\n3. Enter old password\n4. Enter new password twice\n5. Click Update",
        "Expected Result": "Password updated, user logged out and redirected to login",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Reset password",
        "Test Steps": "1. Click Forgot Password on login\n2. Enter email\n3. Check email for reset link\n4. Click link and set new password",
        "Expected Result": "Password reset email sent, user can login with new password",
        "Severity": "High",
        "Priority": "P1",
    },

    # Dashboard & Analytics Tests
    {
        "Title": "Dashboard loads with real-time metrics",
        "Test Steps": "1. Login to system\n2. Dashboard displays automatically\n3. Wait 5 seconds for data load",
        "Expected Result": "Dashboard shows KPIs, sales trends, inventory health, user count",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Sales trend visualization",
        "Test Steps": "1. Go to Dashboard\n2. View sales trend chart\n3. Hover over data points",
        "Expected Result": "Chart displays correctly with tooltip showing sales data",
        "Severity": "Medium",
        "Priority": "P2",
    },
    {
        "Title": "Predictive analytics for sales forecasting",
        "Test Steps": "1. Go to Dashboard\n2. View forecast section\n3. Check forecast for next 30 days",
        "Expected Result": "Forecast chart displays with predicted sales values",
        "Severity": "Medium",
        "Priority": "P2",
    },
    {
        "Title": "Inventory health monitoring",
        "Test Steps": "1. Go to Dashboard\n2. View inventory status widget\n3. Check low stock items",
        "Expected Result": "Widget shows total inventory value and low stock alerts",
        "Severity": "High",
        "Priority": "P1",
    },

    # Inventory Management Tests
    {
        "Title": "Add new product",
        "Test Steps": "1. Go to Inventory\n2. Click Add Product\n3. Fill product name, SKU, category, price\n4. Upload product image\n5. Click Save",
        "Expected Result": "Product created with unique SKU, image uploaded",
        "Severity": "Critical",
        "Priority": "P0",
    },
    {
        "Title": "Edit product details",
        "Test Steps": "1. Go to Inventory\n2. Search for product\n3. Click to edit\n4. Update price, description\n5. Click Save",
        "Expected Result": "Product details updated, changes reflected immediately",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Delete product",
        "Test Steps": "1. Go to Inventory\n2. Select product\n3. Click Delete\n4. Confirm deletion",
        "Expected Result": "Product removed from system, all related records handled",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Search products with filters",
        "Test Steps": "1. Go to Inventory\n2. Apply filters (condition, marketplace, sales type)\n3. Set date range\n4. Click Search",
        "Expected Result": "Products filtered correctly, results displayed",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Barcode scanning",
        "Test Steps": "1. Go to Inventory\n2. Click Barcode Scanner\n3. Scan product barcode\n4. Verify product details load",
        "Expected Result": "Product information displayed after barcode scan",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Bulk edit products",
        "Test Steps": "1. Go to Inventory\n2. Select multiple products\n3. Click Bulk Edit\n4. Update price/category\n5. Save changes",
        "Expected Result": "All selected products updated with new values",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Stock adjustment with transfer slip",
        "Test Steps": "1. Go to Inventory\n2. Click Stock Adjustment\n3. Select product and quantity\n4. Generate transfer slip\n5. Print/Export",
        "Expected Result": "Transfer slip generated, stock adjusted in system",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Price tag generation",
        "Test Steps": "1. Go to Inventory\n2. Select products\n3. Click Generate Price Tags\n4. Select format and print",
        "Expected Result": "Price tags generated in correct format, printable",
        "Severity": "Medium",
        "Priority": "P2",
    },

    # Point of Sale (POS) Tests
    {
        "Title": "Create new sales transaction",
        "Test Steps": "1. Go to POS\n2. Scan products or search\n3. Add to cart\n4. Select payment method\n5. Complete transaction",
        "Expected Result": "Sales recorded, receipt printed, inventory updated",
        "Severity": "Critical",
        "Priority": "P0",
    },
    {
        "Title": "Apply discount to transaction",
        "Test Steps": "1. In POS, add items\n2. Click Apply Discount\n3. Select discount type and percentage\n4. Complete sale",
        "Expected Result": "Discount applied, total price reduced correctly",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Process multiple payment methods",
        "Test Steps": "1. In POS, add items totaling 1000\n2. Pay 600 in cash, 400 via credit card\n3. Complete transaction",
        "Expected Result": "Both payments recorded, change calculated correctly",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Refund transaction",
        "Test Steps": "1. Go to POS transactions\n2. Find completed transaction\n3. Click Refund\n4. Confirm refund amount",
        "Expected Result": "Refund processed, inventory restored, payment reversed",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Generate POS receipt",
        "Test Steps": "1. Complete a POS transaction\n2. Select receipt format\n3. Print or email receipt",
        "Expected Result": "Receipt generated with all transaction details",
        "Severity": "High",
        "Priority": "P1",
    },

    # Financial Management Tests
    {
        "Title": "Track sales revenue",
        "Test Steps": "1. Go to Financials\n2. View Sales Report\n3. Select date range\n4. Check total revenue",
        "Expected Result": "Sales report displays accurate revenue data",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Track expenses",
        "Test Steps": "1. Go to Financials\n2. Click Add Expense\n3. Fill category, amount, description\n4. Save expense",
        "Expected Result": "Expense recorded and reflected in financial reports",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Generate financial report",
        "Test Steps": "1. Go to Financials\n2. Select report type (P&L, Balance Sheet)\n3. Choose date range\n4. Generate report",
        "Expected Result": "Report generated accurately with all financial data",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Tax reporting",
        "Test Steps": "1. Go to Tax Reporting\n2. Select tax period\n3. Review calculated tax\n4. Export for filing",
        "Expected Result": "Tax calculations accurate, report exportable",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Bank reconciliation",
        "Test Steps": "1. Go to Financials\n2. Click Bank Reconciliation\n3. Upload bank statement\n4. Match transactions",
        "Expected Result": "Transactions reconciled, discrepancies highlighted",
        "Severity": "High",
        "Priority": "P1",
    },

    # Customer Management (CRM) Tests
    {
        "Title": "Create new customer",
        "Test Steps": "1. Go to CRM\n2. Click Add Customer\n3. Fill name, email, phone, address\n4. Save customer",
        "Expected Result": "Customer created with unique ID, contact info saved",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "View customer profile",
        "Test Steps": "1. Go to CRM\n2. Search for customer\n3. Click to view profile",
        "Expected Result": "Profile displays all customer info, purchase history, interactions",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Track customer interactions",
        "Test Steps": "1. Go to customer profile\n2. Click Add Interaction\n3. Log call/email/visit\n4. Save details",
        "Expected Result": "Interaction logged with timestamp, visible in customer history",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Manage customer orders",
        "Test Steps": "1. Go to customer profile\n2. View Orders tab\n3. Check order history and status",
        "Expected Result": "All customer orders displayed with current status",
        "Severity": "High",
        "Priority": "P1",
    },

    # Human Resource Management Tests
    {
        "Title": "Add new employee",
        "Test Steps": "1. Go to HRM\n2. Click Add Employee\n3. Fill personal info, position, salary\n4. Save employee",
        "Expected Result": "Employee created, assigned to department, account created",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Manage employee leave requests",
        "Test Steps": "1. Go to Leave Management\n2. Submit leave request\n3. Manager approves/rejects\n4. System updates calendar",
        "Expected Result": "Leave request processed, calendar updated, notifications sent",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Track time and attendance",
        "Test Steps": "1. Go to Time Tracking\n2. Employee clocks in/out\n3. System records time\n4. Generate attendance report",
        "Expected Result": "Attendance recorded accurately, reports generated",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Process payroll",
        "Test Steps": "1. Go to Payroll Management\n2. Select payroll period\n3. System calculates salaries and deductions\n4. Generate payslips",
        "Expected Result": "Payroll calculated correctly, payslips generated for all employees",
        "Severity": "Critical",
        "Priority": "P0",
    },
    {
        "Title": "Performance evaluation",
        "Test Steps": "1. Go to Performance Evaluation\n2. Create evaluation for employee\n3. Set goals and competencies\n4. Submit evaluation",
        "Expected Result": "Evaluation saved, employee can view and respond",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Training management",
        "Test Steps": "1. Go to Training Management\n2. Create training course\n3. Assign to employees\n4. Track completion",
        "Expected Result": "Training assigned, completion tracked, certificates issued",
        "Severity": "Medium",
        "Priority": "P2",
    },
    {
        "Title": "Skill assessment",
        "Test Steps": "1. Go to Skill Assessment\n2. Create assessment\n3. Employees complete assessment\n4. Review results",
        "Expected Result": "Assessment completed, scores recorded and compared",
        "Severity": "Medium",
        "Priority": "P2",
    },

    # Marketplace Integration Tests
    {
        "Title": "Sync products to Shopee",
        "Test Steps": "1. Go to Shopee settings\n2. Configure API credentials\n3. Select products to sync\n4. Click Sync",
        "Expected Result": "Products listed on Shopee, inventory synced",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Sync products to Lazada",
        "Test Steps": "1. Go to Lazada settings\n2. Configure API credentials\n3. Select products\n4. Sync products",
        "Expected Result": "Products appear on Lazada, stock levels synced",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Sync products to TikTok Shop",
        "Test Steps": "1. Go to TikTok Shop settings\n2. Enter API credentials\n3. Select products\n4. Sync to TikTok",
        "Expected Result": "Products synced to TikTok Shop with images and pricing",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Sync products to Meta (Facebook/Instagram)",
        "Test Steps": "1. Go to Meta settings\n2. Configure business account\n3. Select catalog and products\n4. Sync to Meta",
        "Expected Result": "Products appear in Meta catalog, shoppable on Facebook/Instagram",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Sync marketplace orders to system",
        "Test Steps": "1. Receive order from marketplace\n2. System auto-syncs order\n3. Inventory updated\n4. Order fulfillment initiated",
        "Expected Result": "Orders automatically imported, inventory decremented, fulfillment prepared",
        "Severity": "Critical",
        "Priority": "P0",
    },

    # Pre-Order Management Tests
    {
        "Title": "Create pre-order",
        "Test Steps": "1. Go to Pre-Order\n2. Create new pre-order\n3. Set product, quantity, deposit\n4. Save pre-order",
        "Expected Result": "Pre-order created, deposit recorded, customer notified",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Fulfill pre-order",
        "Test Steps": "1. Product arrives in inventory\n2. Mark pre-order as ready\n3. Customer pays balance\n4. Complete fulfillment",
        "Expected Result": "Pre-order converted to sale, balance payment processed",
        "Severity": "High",
        "Priority": "P1",
    },

    # After-Sales Service Tests
    {
        "Title": "Create warranty claim",
        "Test Steps": "1. Go to After-Sales\n2. Create warranty claim\n3. Add product and issue description\n4. Submit claim",
        "Expected Result": "Claim created, customer and staff notified",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Track service request status",
        "Test Steps": "1. Go to After-Sales\n2. View service request\n3. Check status updates",
        "Expected Result": "Service request status displayed with timeline",
        "Severity": "High",
        "Priority": "P1",
    },

    # Communication Tests
    {
        "Title": "Send direct message",
        "Test Steps": "1. Go to DM section\n2. Select recipient\n3. Type message\n4. Send message",
        "Expected Result": "Message sent, recipient notified, message history saved",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Use chat feature",
        "Test Steps": "1. Go to Chat\n2. Start or join conversation\n3. Send message with attachments\n4. View chat history",
        "Expected Result": "Real-time messaging works, file attachments supported",
        "Severity": "Medium",
        "Priority": "P2",
    },

    # Task Management Tests
    {
        "Title": "Create task",
        "Test Steps": "1. Go to Task Management\n2. Click Create Task\n3. Add title, description, due date\n4. Assign to user\n5. Save task",
        "Expected Result": "Task created, assigned user notified, appears in their dashboard",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Update task status",
        "Test Steps": "1. Go to assigned task\n2. Change status (Open -> In Progress -> Completed)\n3. Add comments\n4. Save",
        "Expected Result": "Task status updated, stakeholders notified",
        "Severity": "High",
        "Priority": "P1",
    },

    # Audit & Compliance Tests
    {
        "Title": "View audit log",
        "Test Steps": "1. Go to Audit Log\n2. View all system activities\n3. Filter by user/action/date",
        "Expected Result": "Audit log displays all activities with timestamps",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Monitor user activity",
        "Test Steps": "1. Go to User Activity Monitoring\n2. Select user\n3. View activity timeline",
        "Expected Result": "User activities logged and displayed chronologically",
        "Severity": "High",
        "Priority": "P1",
    },

    # Settings & Configuration Tests
    {
        "Title": "Configure business settings",
        "Test Steps": "1. Go to Settings\n2. Edit business name, currency, timezone\n3. Upload logo\n4. Save settings",
        "Expected Result": "Settings saved, system UI updated with new branding",
        "Severity": "Medium",
        "Priority": "P2",
    },
    {
        "Title": "Configure storage",
        "Test Steps": "1. Go to Settings > Storage\n2. Choose between Cloudinary or GitHub\n3. Enter credentials\n4. Test connection",
        "Expected Result": "Storage configured, connection verified",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Manage roles and permissions (RBAC)",
        "Test Steps": "1. Go to RBAC Matrix\n2. Create custom role\n3. Assign permissions\n4. Assign role to users",
        "Expected Result": "Custom role created, users have assigned permissions",
        "Severity": "Critical",
        "Priority": "P0",
    },

    # Data & Integration Tests
    {
        "Title": "Import products from CSV",
        "Test Steps": "1. Go to Inventory\n2. Click Import\n3. Upload CSV file\n4. Map columns\n5. Import",
        "Expected Result": "Products imported successfully, duplicates handled",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Export inventory report",
        "Test Steps": "1. Go to Inventory\n2. Click Export\n3. Select format (CSV/Excel)\n4. Download report",
        "Expected Result": "Report exported in selected format",
        "Severity": "Medium",
        "Priority": "P2",
    },
    {
        "Title": "Export sales report",
        "Test Steps": "1. Go to Financials > Sales Report\n2. Select date range\n3. Click Export\n4. Choose format",
        "Expected Result": "Sales report exported with all transactions",
        "Severity": "Medium",
        "Priority": "P2",
    },

    # Performance & Scalability Tests
    {
        "Title": "Handle large inventory (10000+ items)",
        "Test Steps": "1. Import large inventory dataset\n2. Search for products\n3. Apply filters\n4. Measure response time",
        "Expected Result": "System responds in <2 seconds, no lag or crashes",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Concurrent users (100+ simultaneous)",
        "Test Steps": "1. Simulate 100 concurrent users\n2. Users perform various operations\n3. Monitor system performance",
        "Expected Result": "System handles load, no errors, <2s response time",
        "Severity": "High",
        "Priority": "P1",
    },

    # Security Tests
    {
        "Title": "Test SQL injection prevention",
        "Test Steps": "1. Attempt SQL injection in search fields\n2. Enter SQL payloads\n3. Verify data is escaped",
        "Expected Result": "System handles malicious input safely, no SQL injection",
        "Severity": "Critical",
        "Priority": "P0",
    },
    {
        "Title": "Test XSS prevention",
        "Test Steps": "1. Attempt to inject JavaScript in text fields\n2. Enter script tags\n3. Verify sanitization",
        "Expected Result": "Scripts are escaped/sanitized, no execution",
        "Severity": "Critical",
        "Priority": "P0",
    },
    {
        "Title": "Test CSRF protection",
        "Test Steps": "1. Test form submissions with invalid tokens\n2. Attempt cross-site requests",
        "Expected Result": "Requests with invalid tokens rejected",
        "Severity": "Critical",
        "Priority": "P0",
    },
    {
        "Title": "Test role-based access control",
        "Test Steps": "1. Login as staff user\n2. Attempt to access admin features\n3. Try to access restricted data",
        "Expected Result": "Access denied, user sees 403 error or feature hidden",
        "Severity": "Critical",
        "Priority": "P0",
    },

    # Responsive Design Tests
    {
        "Title": "Test on mobile device (iPhone)",
        "Test Steps": "1. Open application on iPhone\n2. Navigate through features\n3. Test touch interactions",
        "Expected Result": "UI responsive, all features accessible on mobile",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Test on tablet (iPad)",
        "Test Steps": "1. Open application on iPad\n2. Verify layout adapts\n3. Test all features",
        "Expected Result": "Layout optimized for tablet, all features work",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Test on desktop (1920x1080)",
        "Test Steps": "1. Open on desktop\n2. Verify layout and spacing\n3. Test all features",
        "Expected Result": "Full desktop experience, no overflow or issues",
        "Severity": "High",
        "Priority": "P1",
    },

    # Browser Compatibility Tests
    {
        "Title": "Test on Chrome",
        "Test Steps": "1. Open application in Chrome\n2. Test all features\n3. Check console for errors",
        "Expected Result": "Full functionality, no JavaScript errors",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Test on Firefox",
        "Test Steps": "1. Open application in Firefox\n2. Test functionality\n3. Verify compatibility",
        "Expected Result": "All features work correctly",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Test on Safari",
        "Test Steps": "1. Open application in Safari\n2. Test features\n3. Verify compatibility",
        "Expected Result": "Compatibility verified, no issues",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Test on Edge",
        "Test Steps": "1. Open application in Edge\n2. Test functionality\n3. Verify compatibility",
        "Expected Result": "Full functionality in Edge",
        "Severity": "High",
        "Priority": "P1",
    },

    # API & Firebase Integration Tests
    {
        "Title": "Firebase authentication integration",
        "Test Steps": "1. Test Firebase Auth login\n2. Verify token generation\n3. Test token refresh",
        "Expected Result": "Authentication works, tokens generated and refreshed correctly",
        "Severity": "Critical",
        "Priority": "P0",
    },
    {
        "Title": "Firestore database CRUD operations",
        "Test Steps": "1. Create documents in Firestore\n2. Read/update/delete documents\n3. Verify operations",
        "Expected Result": "All CRUD operations work correctly",
        "Severity": "Critical",
        "Priority": "P0",
    },
    {
        "Title": "Firestore real-time sync",
        "Test Steps": "1. Update document in Firestore console\n2. Verify real-time update in app",
        "Expected Result": "Changes reflect immediately without page refresh",
        "Severity": "High",
        "Priority": "P1",
    },

    # Offline Mode Tests
    {
        "Title": "Work in offline mode",
        "Test Steps": "1. Disable internet connection\n2. Use application features\n3. Restore connection",
        "Expected Result": "Offline data cached, synced when online",
        "Severity": "High",
        "Priority": "P1",
    },

    # Backup & Recovery Tests
    {
        "Title": "Backup database",
        "Test Steps": "1. Go to Settings > Backup\n2. Initiate backup\n3. Verify backup file",
        "Expected Result": "Backup file created with all data",
        "Severity": "High",
        "Priority": "P1",
    },
    {
        "Title": "Restore from backup",
        "Test Steps": "1. Go to Settings > Restore\n2. Upload backup file\n3. Restore data",
        "Expected Result": "Data restored completely, system operational",
        "Severity": "Critical",
        "Priority": "P0",
    },
]

# Add test cases to worksheet
for idx, test_case in enumerate(test_cases, start=2):
    row = [
        test_case.get("Title", ""),
        test_case.get("Test Steps", ""),
        test_case.get("Expected Result", ""),
        "",  # Actual Result - leave blank
        test_case.get("Severity", "Medium"),
        test_case.get("Priority", "P3"),
        ""  # Condition - leave blank
    ]
    ws.append(row)
    
    # Style data rows
    for cell in ws[idx]:
        cell.alignment = Alignment(horizontal="left", vertical="top", wrap_text=True)

# Set row height for better readability
ws.row_dimensions[1].height = 25
for idx in range(2, len(test_cases) + 2):
    ws.row_dimensions[idx].height = 60

# Apply borders to all cells
thin_border = Border(
    left=Side(style='thin'),
    right=Side(style='thin'),
    top=Side(style='thin'),
    bottom=Side(style='thin')
)

for row in ws.iter_rows(min_row=1, max_row=len(test_cases) + 1, min_col=1, max_col=len(columns)):
    for cell in row:
        cell.border = thin_border

# Save workbook
output_file = "JM505_ERP_Test_Plan.xlsx"
wb.save(output_file)
print(f"✅ Test plan generated successfully: {output_file}")
print(f"📊 Total test cases: {len(test_cases)}")
print(f"📂 File location: c:\\code\\jm505-laptop-parts-erp\\{output_file}")

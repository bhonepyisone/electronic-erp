const ExcelJS = require('exceljs');
const fs = require('fs');
const path = require('path');

async function generateTestPlan() {
  try {
    const workbook = new ExcelJS.Workbook();
    const ws = workbook.addWorksheet('Test Plan');

    // Define columns
    const columns = [
      { header: 'Title', key: 'title', width: 30 },
      { header: 'Test Steps', key: 'testSteps', width: 50 },
      { header: 'Expected Result', key: 'expectedResult', width: 50 },
      { header: 'Actual Result', key: 'actualResult', width: 50 },
      { header: 'Severity', key: 'severity', width: 15 },
      { header: 'Priority', key: 'priority', width: 15 },
      { header: 'Condition', key: 'condition', width: 30 }
    ];

    ws.columns = columns;

    // Style header row
    ws.getRow(1).eachCell((cell) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF366092' }
      };
      cell.font = {
        bold: true,
        color: { argb: 'FFFFFFFF' },
        size: 11
      };
      cell.alignment = {
        horizontal: 'center',
        vertical: 'center',
        wrapText: true
      };
    });

    // Define test cases
    const testCases = [
      // Authentication & User Management Tests
      {
        title: 'Login with valid credentials',
        testSteps: '1. Navigate to login page\n2. Enter valid email and password\n3. Click Login button',
        expectedResult: 'User is redirected to dashboard with user profile visible',
        severity: 'Critical',
        priority: 'P0'
      },
      {
        title: 'Login with invalid credentials',
        testSteps: '1. Navigate to login page\n2. Enter invalid email/password\n3. Click Login button',
        expectedResult: 'Error message displayed, user remains on login page',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Two-Factor Authentication (2FA) setup',
        testSteps: '1. Go to Settings\n2. Enable 2FA\n3. Scan QR code with authenticator app\n4. Enter verification code',
        expectedResult: '2FA enabled, backup codes displayed',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Two-Factor Authentication (2FA) login',
        testSteps: '1. Login with email and password\n2. Enter 2FA code from authenticator\n3. Click Verify',
        expectedResult: 'User logged in successfully after 2FA verification',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'User logout',
        testSteps: '1. Click user profile menu\n2. Select Logout\n3. Confirm logout',
        expectedResult: 'User redirected to login page, session cleared',
        severity: 'Medium',
        priority: 'P2'
      },
      {
        title: 'Create new user',
        testSteps: '1. Go to User Management\n2. Click Create User\n3. Fill name, email, role, department\n4. Set password\n5. Click Save',
        expectedResult: 'New user created with assigned role, email confirmation sent',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Edit user details',
        testSteps: '1. Go to User Management\n2. Select existing user\n3. Update name, position, department\n4. Click Save',
        expectedResult: 'User details updated in database',
        severity: 'Medium',
        priority: 'P2'
      },
      {
        title: 'Delete user account',
        testSteps: '1. Go to User Management\n2. Select user to delete\n3. Click Delete\n4. Confirm deletion',
        expectedResult: 'User deleted from system, related documents also deleted',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Change password',
        testSteps: '1. Go to Settings\n2. Click Change Password\n3. Enter old password\n4. Enter new password twice\n5. Click Update',
        expectedResult: 'Password updated, user logged out and redirected to login',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Reset password',
        testSteps: '1. Click Forgot Password on login\n2. Enter email\n3. Check email for reset link\n4. Click link and set new password',
        expectedResult: 'Password reset email sent, user can login with new password',
        severity: 'High',
        priority: 'P1'
      },

      // Dashboard & Analytics Tests
      {
        title: 'Dashboard loads with real-time metrics',
        testSteps: '1. Login to system\n2. Dashboard displays automatically\n3. Wait 5 seconds for data load',
        expectedResult: 'Dashboard shows KPIs, sales trends, inventory health, user count',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Sales trend visualization',
        testSteps: '1. Go to Dashboard\n2. View sales trend chart\n3. Hover over data points',
        expectedResult: 'Chart displays correctly with tooltip showing sales data',
        severity: 'Medium',
        priority: 'P2'
      },
      {
        title: 'Predictive analytics for sales forecasting',
        testSteps: '1. Go to Dashboard\n2. View forecast section\n3. Check forecast for next 30 days',
        expectedResult: 'Forecast chart displays with predicted sales values',
        severity: 'Medium',
        priority: 'P2'
      },
      {
        title: 'Inventory health monitoring',
        testSteps: '1. Go to Dashboard\n2. View inventory status widget\n3. Check low stock items',
        expectedResult: 'Widget shows total inventory value and low stock alerts',
        severity: 'High',
        priority: 'P1'
      },

      // Inventory Management Tests
      {
        title: 'Add new product',
        testSteps: '1. Go to Inventory\n2. Click Add Product\n3. Fill product name, SKU, category, price\n4. Upload product image\n5. Click Save',
        expectedResult: 'Product created with unique SKU, image uploaded',
        severity: 'Critical',
        priority: 'P0'
      },
      {
        title: 'Edit product details',
        testSteps: '1. Go to Inventory\n2. Search for product\n3. Click to edit\n4. Update price, description\n5. Click Save',
        expectedResult: 'Product details updated, changes reflected immediately',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Delete product',
        testSteps: '1. Go to Inventory\n2. Select product\n3. Click Delete\n4. Confirm deletion',
        expectedResult: 'Product removed from system, all related records handled',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Search products with filters',
        testSteps: '1. Go to Inventory\n2. Apply filters (condition, marketplace, sales type)\n3. Set date range\n4. Click Search',
        expectedResult: 'Products filtered correctly, results displayed',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Barcode scanning',
        testSteps: '1. Go to Inventory\n2. Click Barcode Scanner\n3. Scan product barcode\n4. Verify product details load',
        expectedResult: 'Product information displayed after barcode scan',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Bulk edit products',
        testSteps: '1. Go to Inventory\n2. Select multiple products\n3. Click Bulk Edit\n4. Update price/category\n5. Save changes',
        expectedResult: 'All selected products updated with new values',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Stock adjustment with transfer slip',
        testSteps: '1. Go to Inventory\n2. Click Stock Adjustment\n3. Select product and quantity\n4. Generate transfer slip\n5. Print/Export',
        expectedResult: 'Transfer slip generated, stock adjusted in system',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Price tag generation',
        testSteps: '1. Go to Inventory\n2. Select products\n3. Click Generate Price Tags\n4. Select format and print',
        expectedResult: 'Price tags generated in correct format, printable',
        severity: 'Medium',
        priority: 'P2'
      },

      // Point of Sale (POS) Tests
      {
        title: 'Create new sales transaction',
        testSteps: '1. Go to POS\n2. Scan products or search\n3. Add to cart\n4. Select payment method\n5. Complete transaction',
        expectedResult: 'Sales recorded, receipt printed, inventory updated',
        severity: 'Critical',
        priority: 'P0'
      },
      {
        title: 'Apply discount to transaction',
        testSteps: '1. In POS, add items\n2. Click Apply Discount\n3. Select discount type and percentage\n4. Complete sale',
        expectedResult: 'Discount applied, total price reduced correctly',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Process multiple payment methods',
        testSteps: '1. In POS, add items totaling 1000\n2. Pay 600 in cash, 400 via credit card\n3. Complete transaction',
        expectedResult: 'Both payments recorded, change calculated correctly',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Refund transaction',
        testSteps: '1. Go to POS transactions\n2. Find completed transaction\n3. Click Refund\n4. Confirm refund amount',
        expectedResult: 'Refund processed, inventory restored, payment reversed',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Generate POS receipt',
        testSteps: '1. Complete a POS transaction\n2. Select receipt format\n3. Print or email receipt',
        expectedResult: 'Receipt generated with all transaction details',
        severity: 'High',
        priority: 'P1'
      },

      // Financial Management Tests
      {
        title: 'Track sales revenue',
        testSteps: '1. Go to Financials\n2. View Sales Report\n3. Select date range\n4. Check total revenue',
        expectedResult: 'Sales report displays accurate revenue data',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Track expenses',
        testSteps: '1. Go to Financials\n2. Click Add Expense\n3. Fill category, amount, description\n4. Save expense',
        expectedResult: 'Expense recorded and reflected in financial reports',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Generate financial report',
        testSteps: '1. Go to Financials\n2. Select report type (P&L, Balance Sheet)\n3. Choose date range\n4. Generate report',
        expectedResult: 'Report generated accurately with all financial data',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Tax reporting',
        testSteps: '1. Go to Tax Reporting\n2. Select tax period\n3. Review calculated tax\n4. Export for filing',
        expectedResult: 'Tax calculations accurate, report exportable',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Bank reconciliation',
        testSteps: '1. Go to Financials\n2. Click Bank Reconciliation\n3. Upload bank statement\n4. Match transactions',
        expectedResult: 'Transactions reconciled, discrepancies highlighted',
        severity: 'High',
        priority: 'P1'
      },

      // Customer Management (CRM) Tests
      {
        title: 'Create new customer',
        testSteps: '1. Go to CRM\n2. Click Add Customer\n3. Fill name, email, phone, address\n4. Save customer',
        expectedResult: 'Customer created with unique ID, contact info saved',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'View customer profile',
        testSteps: '1. Go to CRM\n2. Search for customer\n3. Click to view profile',
        expectedResult: 'Profile displays all customer info, purchase history, interactions',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Track customer interactions',
        testSteps: '1. Go to customer profile\n2. Click Add Interaction\n3. Log call/email/visit\n4. Save details',
        expectedResult: 'Interaction logged with timestamp, visible in customer history',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Manage customer orders',
        testSteps: '1. Go to customer profile\n2. View Orders tab\n3. Check order history and status',
        expectedResult: 'All customer orders displayed with current status',
        severity: 'High',
        priority: 'P1'
      },

      // Human Resource Management Tests
      {
        title: 'Add new employee',
        testSteps: '1. Go to HRM\n2. Click Add Employee\n3. Fill personal info, position, salary\n4. Save employee',
        expectedResult: 'Employee created, assigned to department, account created',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Manage employee leave requests',
        testSteps: '1. Go to Leave Management\n2. Submit leave request\n3. Manager approves/rejects\n4. System updates calendar',
        expectedResult: 'Leave request processed, calendar updated, notifications sent',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Track time and attendance',
        testSteps: '1. Go to Time Tracking\n2. Employee clocks in/out\n3. System records time\n4. Generate attendance report',
        expectedResult: 'Attendance recorded accurately, reports generated',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Process payroll',
        testSteps: '1. Go to Payroll Management\n2. Select payroll period\n3. System calculates salaries and deductions\n4. Generate payslips',
        expectedResult: 'Payroll calculated correctly, payslips generated for all employees',
        severity: 'Critical',
        priority: 'P0'
      },
      {
        title: 'Performance evaluation',
        testSteps: '1. Go to Performance Evaluation\n2. Create evaluation for employee\n3. Set goals and competencies\n4. Submit evaluation',
        expectedResult: 'Evaluation saved, employee can view and respond',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Training management',
        testSteps: '1. Go to Training Management\n2. Create training course\n3. Assign to employees\n4. Track completion',
        expectedResult: 'Training assigned, completion tracked, certificates issued',
        severity: 'Medium',
        priority: 'P2'
      },
      {
        title: 'Skill assessment',
        testSteps: '1. Go to Skill Assessment\n2. Create assessment\n3. Employees complete assessment\n4. Review results',
        expectedResult: 'Assessment completed, scores recorded and compared',
        severity: 'Medium',
        priority: 'P2'
      },

      // Marketplace Integration Tests
      {
        title: 'Sync products to Shopee',
        testSteps: '1. Go to Shopee settings\n2. Configure API credentials\n3. Select products to sync\n4. Click Sync',
        expectedResult: 'Products listed on Shopee, inventory synced',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Sync products to Lazada',
        testSteps: '1. Go to Lazada settings\n2. Configure API credentials\n3. Select products\n4. Sync products',
        expectedResult: 'Products appear on Lazada, stock levels synced',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Sync products to TikTok Shop',
        testSteps: '1. Go to TikTok Shop settings\n2. Enter API credentials\n3. Select products\n4. Sync to TikTok',
        expectedResult: 'Products synced to TikTok Shop with images and pricing',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Sync products to Meta (Facebook/Instagram)',
        testSteps: '1. Go to Meta settings\n2. Configure business account\n3. Select catalog and products\n4. Sync to Meta',
        expectedResult: 'Products appear in Meta catalog, shoppable on Facebook/Instagram',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Sync marketplace orders to system',
        testSteps: '1. Receive order from marketplace\n2. System auto-syncs order\n3. Inventory updated\n4. Order fulfillment initiated',
        expectedResult: 'Orders automatically imported, inventory decremented, fulfillment prepared',
        severity: 'Critical',
        priority: 'P0'
      },

      // Pre-Order Management Tests
      {
        title: 'Create pre-order',
        testSteps: '1. Go to Pre-Order\n2. Create new pre-order\n3. Set product, quantity, deposit\n4. Save pre-order',
        expectedResult: 'Pre-order created, deposit recorded, customer notified',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Fulfill pre-order',
        testSteps: '1. Product arrives in inventory\n2. Mark pre-order as ready\n3. Customer pays balance\n4. Complete fulfillment',
        expectedResult: 'Pre-order converted to sale, balance payment processed',
        severity: 'High',
        priority: 'P1'
      },

      // After-Sales Service Tests
      {
        title: 'Create warranty claim',
        testSteps: '1. Go to After-Sales\n2. Create warranty claim\n3. Add product and issue description\n4. Submit claim',
        expectedResult: 'Claim created, customer and staff notified',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Track service request status',
        testSteps: '1. Go to After-Sales\n2. View service request\n3. Check status updates',
        expectedResult: 'Service request status displayed with timeline',
        severity: 'High',
        priority: 'P1'
      },

      // Communication Tests
      {
        title: 'Send direct message',
        testSteps: '1. Go to DM section\n2. Select recipient\n3. Type message\n4. Send message',
        expectedResult: 'Message sent, recipient notified, message history saved',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Use chat feature',
        testSteps: '1. Go to Chat\n2. Start or join conversation\n3. Send message with attachments\n4. View chat history',
        expectedResult: 'Real-time messaging works, file attachments supported',
        severity: 'Medium',
        priority: 'P2'
      },

      // Task Management Tests
      {
        title: 'Create task',
        testSteps: '1. Go to Task Management\n2. Click Create Task\n3. Add title, description, due date\n4. Assign to user\n5. Save task',
        expectedResult: 'Task created, assigned user notified, appears in their dashboard',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Update task status',
        testSteps: '1. Go to assigned task\n2. Change status (Open -> In Progress -> Completed)\n3. Add comments\n4. Save',
        expectedResult: 'Task status updated, stakeholders notified',
        severity: 'High',
        priority: 'P1'
      },

      // Audit & Compliance Tests
      {
        title: 'View audit log',
        testSteps: '1. Go to Audit Log\n2. View all system activities\n3. Filter by user/action/date',
        expectedResult: 'Audit log displays all activities with timestamps',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Monitor user activity',
        testSteps: '1. Go to User Activity Monitoring\n2. Select user\n3. View activity timeline',
        expectedResult: 'User activities logged and displayed chronologically',
        severity: 'High',
        priority: 'P1'
      },

      // Settings & Configuration Tests
      {
        title: 'Configure business settings',
        testSteps: '1. Go to Settings\n2. Edit business name, currency, timezone\n3. Upload logo\n4. Save settings',
        expectedResult: 'Settings saved, system UI updated with new branding',
        severity: 'Medium',
        priority: 'P2'
      },
      {
        title: 'Configure storage',
        testSteps: '1. Go to Settings > Storage\n2. Choose between Cloudinary or GitHub\n3. Enter credentials\n4. Test connection',
        expectedResult: 'Storage configured, connection verified',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Manage roles and permissions (RBAC)',
        testSteps: '1. Go to RBAC Matrix\n2. Create custom role\n3. Assign permissions\n4. Assign role to users',
        expectedResult: 'Custom role created, users have assigned permissions',
        severity: 'Critical',
        priority: 'P0'
      },

      // Data & Integration Tests
      {
        title: 'Import products from CSV',
        testSteps: '1. Go to Inventory\n2. Click Import\n3. Upload CSV file\n4. Map columns\n5. Import',
        expectedResult: 'Products imported successfully, duplicates handled',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Export inventory report',
        testSteps: '1. Go to Inventory\n2. Click Export\n3. Select format (CSV/Excel)\n4. Download report',
        expectedResult: 'Report exported in selected format',
        severity: 'Medium',
        priority: 'P2'
      },
      {
        title: 'Export sales report',
        testSteps: '1. Go to Financials > Sales Report\n2. Select date range\n3. Click Export\n4. Choose format',
        expectedResult: 'Sales report exported with all transactions',
        severity: 'Medium',
        priority: 'P2'
      },

      // Performance & Scalability Tests
      {
        title: 'Handle large inventory (10000+ items)',
        testSteps: '1. Import large inventory dataset\n2. Search for products\n3. Apply filters\n4. Measure response time',
        expectedResult: 'System responds in <2 seconds, no lag or crashes',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Concurrent users (100+ simultaneous)',
        testSteps: '1. Simulate 100 concurrent users\n2. Users perform various operations\n3. Monitor system performance',
        expectedResult: 'System handles load, no errors, <2s response time',
        severity: 'High',
        priority: 'P1'
      },

      // Security Tests
      {
        title: 'Test SQL injection prevention',
        testSteps: '1. Attempt SQL injection in search fields\n2. Enter SQL payloads\n3. Verify data is escaped',
        expectedResult: 'System handles malicious input safely, no SQL injection',
        severity: 'Critical',
        priority: 'P0'
      },
      {
        title: 'Test XSS prevention',
        testSteps: '1. Attempt to inject JavaScript in text fields\n2. Enter script tags\n3. Verify sanitization',
        expectedResult: 'Scripts are escaped/sanitized, no execution',
        severity: 'Critical',
        priority: 'P0'
      },
      {
        title: 'Test CSRF protection',
        testSteps: '1. Test form submissions with invalid tokens\n2. Attempt cross-site requests',
        expectedResult: 'Requests with invalid tokens rejected',
        severity: 'Critical',
        priority: 'P0'
      },
      {
        title: 'Test role-based access control',
        testSteps: '1. Login as staff user\n2. Attempt to access admin features\n3. Try to access restricted data',
        expectedResult: 'Access denied, user sees 403 error or feature hidden',
        severity: 'Critical',
        priority: 'P0'
      },

      // Responsive Design Tests
      {
        title: 'Test on mobile device (iPhone)',
        testSteps: '1. Open application on iPhone\n2. Navigate through features\n3. Test touch interactions',
        expectedResult: 'UI responsive, all features accessible on mobile',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Test on tablet (iPad)',
        testSteps: '1. Open application on iPad\n2. Verify layout adapts\n3. Test all features',
        expectedResult: 'Layout optimized for tablet, all features work',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Test on desktop (1920x1080)',
        testSteps: '1. Open on desktop\n2. Verify layout and spacing\n3. Test all features',
        expectedResult: 'Full desktop experience, no overflow or issues',
        severity: 'High',
        priority: 'P1'
      },

      // Browser Compatibility Tests
      {
        title: 'Test on Chrome',
        testSteps: '1. Open application in Chrome\n2. Test all features\n3. Check console for errors',
        expectedResult: 'Full functionality, no JavaScript errors',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Test on Firefox',
        testSteps: '1. Open application in Firefox\n2. Test functionality\n3. Verify compatibility',
        expectedResult: 'All features work correctly',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Test on Safari',
        testSteps: '1. Open application in Safari\n2. Test features\n3. Verify compatibility',
        expectedResult: 'Compatibility verified, no issues',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Test on Edge',
        testSteps: '1. Open application in Edge\n2. Test functionality\n3. Verify compatibility',
        expectedResult: 'Full functionality in Edge',
        severity: 'High',
        priority: 'P1'
      },

      // API & Firebase Integration Tests
      {
        title: 'Firebase authentication integration',
        testSteps: '1. Test Firebase Auth login\n2. Verify token generation\n3. Test token refresh',
        expectedResult: 'Authentication works, tokens generated and refreshed correctly',
        severity: 'Critical',
        priority: 'P0'
      },
      {
        title: 'Firestore database CRUD operations',
        testSteps: '1. Create documents in Firestore\n2. Read/update/delete documents\n3. Verify operations',
        expectedResult: 'All CRUD operations work correctly',
        severity: 'Critical',
        priority: 'P0'
      },
      {
        title: 'Firestore real-time sync',
        testSteps: '1. Update document in Firestore console\n2. Verify real-time update in app',
        expectedResult: 'Changes reflect immediately without page refresh',
        severity: 'High',
        priority: 'P1'
      },

      // Offline Mode Tests
      {
        title: 'Work in offline mode',
        testSteps: '1. Disable internet connection\n2. Use application features\n3. Restore connection',
        expectedResult: 'Offline data cached, synced when online',
        severity: 'High',
        priority: 'P1'
      },

      // Backup & Recovery Tests
      {
        title: 'Backup database',
        testSteps: '1. Go to Settings > Backup\n2. Initiate backup\n3. Verify backup file',
        expectedResult: 'Backup file created with all data',
        severity: 'High',
        priority: 'P1'
      },
      {
        title: 'Restore from backup',
        testSteps: '1. Go to Settings > Restore\n2. Upload backup file\n3. Restore data',
        expectedResult: 'Data restored completely, system operational',
        severity: 'Critical',
        priority: 'P0'
      }
    ];

    // Add test cases to worksheet
    testCases.forEach((testCase) => {
      ws.addRow({
        title: testCase.title,
        testSteps: testCase.testSteps,
        expectedResult: testCase.expectedResult,
        actualResult: '',
        severity: testCase.severity,
        priority: testCase.priority,
        condition: ''
      });
    });

    // Apply styling to data rows
    ws.eachRow((row, rowNumber) => {
      if (rowNumber > 1) {
        row.eachCell((cell) => {
          cell.alignment = {
            horizontal: 'left',
            vertical: 'top',
            wrapText: true
          };
          cell.border = {
            top: { style: 'thin' },
            left: { style: 'thin' },
            bottom: { style: 'thin' },
            right: { style: 'thin' }
          };
        });
        row.height = 60;
      }
    });

    // Set header row height
    ws.getRow(1).height = 25;

    // Apply borders to header
    ws.getRow(1).eachCell((cell) => {
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      };
    });

    // Save the workbook
    const fileName = 'JM505_ERP_Test_Plan.xlsx';
    await workbook.xlsx.writeFile(fileName);
    console.log(`✅ Test plan generated successfully: ${fileName}`);
    console.log(`📊 Total test cases: ${testCases.length}`);
    console.log(`📂 File location: ${process.cwd()}\\${fileName}`);
  } catch (error) {
    console.error('Error generating test plan:', error);
    process.exit(1);
  }
}

generateTestPlan();

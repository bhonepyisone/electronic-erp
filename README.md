# Electronic ERP

An Enterprise Resource Planning (ERP) web application built for laptop and parts business operations.

📦 **Repository:** [github.com/bhonepyisone/electronic-erp](https://github.com/bhonepyisone/electronic-erp)
🌐 **Live:** [jm505-5bf10.web.app](https://jm505-5bf10.web.app)

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Alternative method if the above doesn't work (Windows workaround)
node node_modules/vite/bin/vite.js

# Build for production
npm run build

# Preview production build
npm run preview
```

## 📋 Project Overview

This ERP system integrates various business functions into a single comprehensive platform:

- **Dashboard** - Real-time business metrics and predictive analytics
- **Inventory Management** - Comprehensive product catalog with advanced filtering
- **Point of Sale (POS)** - Fast transaction processing
- **Financial Management** - Sales tracking and financial reporting
- **Customer Relationship Management (CRM)** - Customer database and service tracking
- **E-commerce Integration** - Shopee, Lazada, TikTok, and Meta marketplace connectivity
- **Human Resource Management (HRM)** - Employee and task management
- **User Management** - Role-based access control

## 🛠️ Technology Stack

- **Frontend**: React 19, TypeScript, Zustand, Vite, Recharts
- **Backend**: Firebase (Authentication, Firestore)
- **Storage**: Cloudinary or GitHub (configurable)
- **Deployment**: Static hosting (Vercel, Netlify, etc.)

## 🎯 Key Features

### Dashboard
- Real-time KPIs and metrics
- Sales trend visualization
- Inventory health monitoring
- **NEW**: Predictive analytics for sales forecasting

### Inventory Management
- Advanced product catalog with variants
- **NEW**: Enhanced filtering (condition, marketplace, sales type, date range)
- **NEW**: Improved bulk actions with expanded edit capabilities
- **NEW**: Price tag generation and batch stock adjustment with transfer slips
- Barcode scanning integration

### Product Management
- **NEW**: Enhanced marketplace targeting (Shopee, Lazada, TikTok, Meta)
- **NEW**: Expanded marketing content generation
- **NEW**: Advanced stock management features
- **NEW**: Enhanced pricing tools with margin calculation and markup options

### System Integration
- Role-based access control
- Multi-location support
- Cloud storage configuration
- Responsive design for all devices

## 📁 Project Structure

```
├── components/          # React components
├── hooks/              # Custom hooks
├── services/           # External service integrations
├── types/              # TypeScript type definitions
├── firebase/           # Firebase configuration
├── public/             # Static assets
├── templates/          # CSV templates
└── docs/              # Documentation files
```

## 🔧 Environment Configuration

Create a `.env.local` file with your Firebase configuration:

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_auth_domain
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_storage_bucket
VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

## 📚 Documentation

- [IMPLEMENTED_TASKS.md](IMPLEMENTED_TASKS.md) - Completed features
- [TODO_LIST.md](TODO_LIST.md) - Future enhancements (95 items)
- [ENHANCEMENTS_SUMMARY.md](ENHANCEMENTS_SUMMARY.md) - Implementation summary
- [RUNNING_THE_APP.md](RUNNING_THE_APP.md) - Setup and deployment guide
- [PROJECT_DOCUMENTATION.md](PROJECT_DOCUMENTATION.md) - Complete documentation
- [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) - Current status report
- [TROUBLESHOOTING.md](TROUBLESHOOTING.md) - Solutions for common issues

## 🚀 Deployment

1. Build the application: `npm run build`
2. Deploy the `dist` folder to any static hosting provider
3. Configure environment variables
4. Set up redirects for client-side routing

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a pull request

## 📄 License

This project is proprietary and intended for use by JM505 Laptop & Parts business.

## 🆘 Support

For support, please contact the development team or refer to the documentation files in the repository.
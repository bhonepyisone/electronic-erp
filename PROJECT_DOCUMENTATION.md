# JM505 Laptop & Parts ERP System

## Project Overview

This is an Enterprise Resource Planning (ERP) web application built for laptop and parts business operations. The system integrates various business functions into a single comprehensive platform with modern web technologies.

## Core Features

### Dashboard
- Real-time business metrics and KPIs
- Sales trend visualization
- Inventory health monitoring
- Predictive analytics for sales forecasting

### Inventory Management
- Comprehensive product catalog with variants
- Advanced filtering and search capabilities
- Barcode scanning integration
- Stock level monitoring and alerts
- Multi-location inventory tracking

### Point of Sale (POS)
- Fast transaction processing
- Multiple payment methods
- Receipt generation
- Customer management during checkout

### Financial Management
- Sales and revenue tracking
- Expense management
- Profit and loss analysis
- Financial reporting

### Customer Relationship Management (CRM)
- Customer database management
- Sales history tracking
- Credit management
- After-sales service tracking

### E-commerce Integration
- Shopee integration (Local and Philippines markets)
- Lazada integration (Local and Philippines markets)
- TikTok Shop integration
- Meta (Facebook/Instagram) marketplace integration

### Human Resource Management (HRM)
- Employee database
- Task and project management
- Performance tracking

### User Management
- Role-based access control
- User authentication and authorization
- Audit trails

### Settings & Configuration
- Company information management
- Branch/location management
- Product category management
- Currency and financial settings
- Cloud storage configuration (Cloudinary/GitHub)

## Technology Stack

### Frontend
- **Framework**: React 19 with TypeScript
- **State Management**: Zustand
- **Build Tool**: Vite
- **UI Components**: Custom TailwindCSS implementation
- **Data Visualization**: Recharts
- **Routing**: Built-in component-based navigation

### Backend
- **Platform**: Firebase (Authentication, Firestore, Cloud Functions)
- **Storage**: Cloudinary or GitHub (configurable)
- **Deployment**: Vercel or similar static hosting

### Development Tools
- **Language**: TypeScript
- **Package Manager**: npm or yarn
- **Linting**: ESLint
- **Formatting**: Prettier

## Implemented Enhancements

### Dashboard Component
- Added predictive analytics for sales forecasting using linear regression
- Created sales forecast visualization showing next 7 days predictions

### Inventory Component
- Enhanced advanced filtering with condition, marketplace, sales type, and date range filters
- Improved bulk actions with expanded edit capabilities
- Added price tag generation feature
- Enhanced batch stock adjustment with transfer slip generation
- Added export filtered products functionality
- Implemented purchase order generation functionality with supplier selection and product ordering

### Product Profile Modal
- Enhanced marketplace targeting options with TikTok and Meta
- Expanded marketing tab with comprehensive content fields
- Enhanced stock tab with advanced features
- Enhanced pricing tab with margin calculation and markup tools
- Added sales type selection

### System-wide Improvements
- Enhanced barcode scanner integration
- Improved data export/import functionality
- Enhanced UI/UX with consistent icons and better organization
- Updated permission system to include business-owner access to Stock Control

## Documentation Files

1. `IMPLEMENTED_TASKS.md` - Tracks all completed tasks
2. `TODO_LIST.md` - Comprehensive list of remaining tasks
3. `ENHANCEMENTS_SUMMARY.md` - Summary of all enhancements made
4. `RUNNING_THE_APP.md` - Instructions for running the application
5. `PROJECT_DOCUMENTATION.md` - This document

## Getting Started

### Prerequisites
1. Node.js (version 16 or higher)
2. npm or yarn package manager
3. Firebase account for backend services
4. Cloudinary or GitHub account for image storage (optional)

### Installation
1. Clone the repository
2. Install dependencies with `npm install` or `yarn install`
3. Configure environment variables in `.env.local`
4. Run the development server with `npm run dev` or `yarn dev`
   - If you encounter PATH-related issues on Windows, use: `node node_modules/vite/bin/vite.js`

### Environment Configuration
Create a `.env.local` file with the following variables:
```
VITE_FIREBASE_API_KEY=your_firebase_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_firebase_auth_domain
VITE_FIREBASE_PROJECT_ID=your_firebase_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_firebase_storage_bucket
VITE_FIREBASE_MESSAGING_SENDER_ID=your_firebase_messaging_sender_id
VITE_FIREBASE_APP_ID=your_firebase_app_id
```

## Deployment

The application can be deployed to any static hosting provider that supports client-side routing:
1. Build the application with `npm run build`
2. Deploy the `dist` folder to your hosting provider
3. Configure redirects to support client-side routing

## Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a pull request

## License

This project is proprietary and intended for use by JM505 Laptop & Parts business.

## Support

For support, please contact the development team or refer to the documentation files in the repository.

## Future Roadmap

Refer to `TODO_LIST.md` for a comprehensive list of planned features and enhancements, including:
- AI-powered demand forecasting
- Machine learning for customer insights
- Blockchain for supply chain transparency
- IoT device integration
- Voice command controls
- Augmented reality product demos
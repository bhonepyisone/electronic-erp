# JM505 Laptop & Parts ERP - Development Setup Guide

## Overview
This document provides detailed instructions for setting up the JM505 ERP system for local development. The system is a comprehensive inventory control, Point of Sale (POS), and financial management application designed for laptop and parts retail and wholesale businesses.

## System Architecture
- **Frontend**: React 19 with TypeScript
- **Build Tool**: Vite
- **State Management**: Zustand
- **Backend**: Firebase (Authentication, Firestore)
- **UI Framework**: Tailwind CSS

## Prerequisites
1. Node.js (version 16 or higher)
2. npm (comes with Node.js)
3. Firebase account

## Initial Setup

### 1. Clone the Repository
```bash
git clone <repository-url>
cd jm505-laptop-parts-erp
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
You can either:
1. Manually create a `.env.local` file based on `.env.example`
2. Run the setup script: `npm run setup-env`

Then update the values in `.env.local` with your actual Firebase and GitHub credentials.

## Firebase Configuration

### 1. Firebase Project Setup
The Firebase project has already been created with the following details:
- Project Name: JM505 Laptop & Parts ERP
- Project ID: pos-for-electronic-shops

### 2. Environment Variables
The `.env.local` file contains all necessary Firebase configuration:
```
# Firebase Configuration
VITE_FIREBASE_API_KEY=AIzaSyBZ45nF8BkZ1ZQ-O-ycVvFTCLn3mwbEIZ0
VITE_FIREBASE_AUTH_DOMAIN=pos-for-electronic-shops.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=pos-for-electronic-shops
VITE_FIREBASE_STORAGE_BUCKET=pos-for-electronic-shops.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=615345849688
VITE_FIREBASE_APP_ID=1:615345849688:web:5d1f0a3eaf2b41f9f5d12d

# GitHub Storage Configuration
VITE_GITHUB_TOKEN=
VITE_GITHUB_OWNER=
VITE_GITHUB_REPO=
VITE_GITHUB_BRANCH=main
```

### 3. Firestore Setup
Firestore has been initialized with the following collections:
- products
- customers
- users
- sales
- expenses
- tasks
- inventoryLogs

Seed data has been added for products and customers.

### 4. Security Rules
Development rules have been deployed to allow read/write access:
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if true;
    }
  }
}
```

**Note**: For production deployment, these rules should be updated to require authentication.

## AI Features Removed

All AI features have been removed from this version of the application.

## Running the Application

### Development Server
```bash
npm run dev
```
The application will be available at `http://localhost:3001` (or the next available port).

### Build for Production
```bash
npm run build
```

### Preview Production Build
```bash
npm run preview
```

## Project Structure
```
.
├── components/              # React components for each module
├── hooks/                   # Custom hooks (useAppStore)
├── services/                # External service integrations
├── App.tsx                  # Main application component
├── firebase.ts              # Firebase configuration
├── index.html               # HTML entry point
├── index.tsx                # React entry point
├── metadata.json            # AI Studio metadata
├── package.json             # Project dependencies and scripts
├── tsconfig.json            # TypeScript configuration
├── types.ts                 # TypeScript interfaces and types
├── vite.config.ts           # Vite configuration
├── .env.local              # Environment variables
├── .env.example             # Example environment variables
├── .firebaserc              # Firebase project configuration
├── firebase.json            # Firebase deployment configuration
├── firestore.rules          # Firestore security rules
├── firestore.indexes.json   # Firestore indexes
└── init-firestore.cjs       # Firestore initialization script
```

## Key Features

### Core Modules
1. **Dashboard** - Central overview with business insights
2. **Inventory Management** - Complete product and stock control
3. **Point of Sale (POS)** - Retail transaction processing
4. **Financial Management** - Expense tracking and financial reporting
5. **Customer Relationship Management (CRM)** - Customer profiles and interactions
6. **Direct Messaging (DM)** - Communication platform
7. **Task Management** - Internal task tracking
8. **User Management** - Staff administration
9. **System Settings** - Configuration management
10. **After-sales Service** - Warranty and support tracking
11. **Audit Log** - System activity monitoring
12. **Credit Management** - Customer credit handling
13. **Order Tracking** - Shipment tracking
14. **Public Store** - Customer-facing storefront
15. **Stock Control** - Advanced inventory operations
16. **Human Resource Management (HRM)** - Employee management

### E-commerce Integrations
- Shopee marketplace integration
- Lazada marketplace integration
- Meta (Facebook/Instagram) integration
- TikTok commerce integration

## Development Workflow

### Adding New Features
1. Create a new component in the `components/` directory
2. Add the route in `App.tsx`
3. Update the navigation in `Sidebar.tsx`
4. Add any new state management in `hooks/useAppStore.ts`

### Data Models
Refer to `types.ts` for all TypeScript interfaces and data models used throughout the application.

### State Management
The application uses Zustand for state management. All application state is managed through the `useAppStore` hook.

## Troubleshooting

### Common Issues
1. **Firebase connection errors**: Verify environment variables in `.env.local`
2. **Development server not starting**: Check Node.js version compatibility
3. **Permission errors**: Verify Firestore security rules

For detailed troubleshooting of these and other issues, please refer to the [Troubleshooting Guide](./TROUBLESHOOTING.md).

### Useful Commands
```bash
# Check Firebase project status
firebase projects:list

# Deploy Firestore rules
firebase deploy --only firestore:rules

# Initialize Firestore with seed data
node init-firestore.cjs

# Clean install dependencies
rm -rf node_modules package-lock.json
npm install
```

## Deployment Options

### Option 1: Firebase Only (Simplest)
To deploy entirely to Firebase:
1. Install Firebase CLI: `npm install -g firebase-tools`
2. Login: `firebase login`
3. Deploy: `firebase deploy`

### Option 2: Hybrid Approach (Recommended - Free & Scalable)
For a cost-effective solution that stores photos on Cloudinary and data on Firebase:

1. Follow the detailed instructions in [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md)
2. Set up Cloudinary image storage using [CLOUDINARY_IMAGE_STORAGE_SETUP.md](./CLOUDINARY_IMAGE_STORAGE_SETUP.md)
3. This approach provides:
   - Photos stored on Cloudinary (25GB free storage)
   - Data and authentication on Firebase
   - Application hosted on Firebase Hosting

### Environment Considerations
For production deployment:
1. Update Firestore security rules to require authentication
2. Set proper environment variables
3. Configure domain and SSL certificates

## Support
For issues with the development setup, contact the development team or refer to the Firebase and Vite documentation.
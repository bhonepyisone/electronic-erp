# Getting Started with JM505 ERP System

## Prerequisites
1. Node.js (version 16 or higher)
2. Firebase account

## Setup Instructions

### 1. Firebase Configuration
The Firebase configuration has been set up automatically. The `.env.local` file contains all the necessary Firebase credentials.

### 2. AI Features Removed

All AI features have been removed from this version of the application.

### 3. Running the Application
1. Install dependencies:
   ```
   npm install
   ```

2. Start the development server:
   ```
   npm run dev
   ```

3. Open your browser to `http://localhost:3001`

## Testing Firebase Connection
The application should connect to Firebase automatically. You can verify this by:
1. Opening the app in your browser
2. Checking the browser console for any Firebase-related errors
3. Trying to add a product or customer (requires Firebase connection)

## Testing the Application
1. Restart the development server
2. Navigate through the different modules
3. Try adding products, customers, and sales

## Troubleshooting
- If Firebase connection fails, verify the credentials in `.env.local` are correct
- Check browser console for specific error messages
# Running the ERP Application

This document provides instructions on how to run the ERP application locally.

## Prerequisites

1. Node.js (version 16 or higher)
2. npm (comes with Node.js) or yarn

## Installation Steps

1. Navigate to the project directory:
   ```
   cd jm505-laptop-parts-erp
   ```

2. Install dependencies:
   ```
   npm install
   ```
   or if using yarn:
   ```
   yarn install
   ```

## Running the Development Server

After installing dependencies, you can start the development server using one of these commands:

### Using npm:
```
npm run dev
```

### Using yarn:
```
yarn dev
```

### Using npx:
```
npx vite
```

### Direct Node Execution (Windows workaround):
If you encounter PATH-related issues on Windows, you can directly execute Vite using Node:
```
node node_modules/vite/bin/vite.js
```

## Building for Production

To create a production build of the application:

### Using npm:
```
npm run build
```

### Using yarn:
```
yarn build
```

## Previewing the Production Build

After building the application, you can preview it locally:

### Using npm:
```
npm run preview
```

### Using yarn:
```
yarn preview
```

## Troubleshooting

### Common Issues

1. **Module Not Found Errors**
   - Ensure all dependencies are installed by running `npm install` or `yarn install`
   - Delete `node_modules` folder and `package-lock.json` (or `yarn.lock`), then reinstall

2. **Port Conflicts**
   - Vite runs on port 5173 by default
   - If this port is occupied, Vite will automatically try the next available port

3. **Environment Variables**
   - Make sure `.env.local` file is properly configured with Firebase credentials
   - Refer to the setup documentation for proper configuration

### Windows-specific Issues

If you encounter path-related issues on Windows:

1. Try using PowerShell instead of Command Prompt
2. Ensure your Node.js installation is added to your system PATH
3. Consider using Windows Subsystem for Linux (WSL) for a more consistent development environment

## Accessing the Application

Once the development server is running, you can access the application in your browser at:
- http://localhost:5173 (default)
- Or whichever port Vite indicates in the terminal output

## Development Workflow

1. Start the development server
2. Make changes to the code
3. The browser will automatically refresh with your changes (hot module replacement)
4. Check the terminal for any compilation errors

## Additional Commands

### Linting (if configured):
```
npm run lint
```

### Testing (if configured):
```
npm run test
```

## Firebase Configuration

Ensure your Firebase configuration in `.env.local` includes:
- VITE_FIREBASE_API_KEY
- VITE_FIREBASE_AUTH_DOMAIN
- VITE_FIREBASE_PROJECT_ID
- VITE_FIREBASE_STORAGE_BUCKET
- VITE_FIREBASE_MESSAGING_SENDER_ID
- VITE_FIREBASE_APP_ID

## Cloudinary Configuration (Optional)

For image storage, configure in Settings:
- Cloudinary Cloud Name
- Cloudinary API Key
- Folder path (optional)

## GitHub Storage Configuration (Alternative)

As an alternative to Cloudinary:
- GitHub Personal Access Token
- Repository owner and name
- Storage path within repository

import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentSingleTabManager,
} from "firebase/firestore";

// These variables should be set in your .env.local file or deployment configuration
// VITE_FIREBASE_API_KEY=...
// VITE_FIREBASE_AUTH_DOMAIN=...
// etc.

// Safe access to environment variables, defaulting to empty object if undefined
const env = (import.meta as any).env || {};

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || "demo-api-key",
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || "demo-project.firebaseapp.com",
  projectId: env.VITE_FIREBASE_PROJECT_ID || "demo-project",
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || "demo-project.appspot.com",
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || "123456789",
  appId: env.VITE_FIREBASE_APP_ID || "1:123456789:web:abcdef"
};

// GitHub Storage Configuration
export const githubConfig = {
  token: env.VITE_GITHUB_TOKEN || "",
  owner: env.VITE_GITHUB_OWNER || "",
  repo: env.VITE_GITHUB_REPO || "",
  branch: env.VITE_GITHUB_BRANCH || "main"
};

// Cloudinary Storage Configuration
export const cloudinaryConfig = {
  cloudName: env.VITE_CLOUDINARY_CLOUD_NAME || "",
  apiKey: env.VITE_CLOUDINARY_API_KEY || "",
  apiSecret: env.VITE_CLOUDINARY_API_SECRET || ""
};

// Initialize Firebase app with error handling
let app;
let auth, db;

// Check if API key is valid before initializing Firebase
const isApiKeyValid = firebaseConfig.apiKey && 
  firebaseConfig.apiKey !== 'demo-api-key' && 
  !firebaseConfig.apiKey.includes('demo') && 
  firebaseConfig.apiKey.length > 0;

if (isApiKeyValid) {
  try {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    // Use long-polling fallback detection to avoid production listener failures
    // in restrictive networks/browsers where the default WebChannel transport
    // can error and leave collections appearing empty.
    db = initializeFirestore(app, {
      experimentalForceLongPolling: true,
      useFetchStreams: false,
      localCache: persistentLocalCache({
        tabManager: persistentSingleTabManager(),
      }),
    });
  } catch (error) {
    console.error('Firebase initialization failed:', error);
    
    // Create mock objects to prevent application crashes
    app = {};
    auth = {};
    db = {};
  }
} else {
  console.warn('Firebase not initialized: API key is invalid or missing');
  
  // Create mock objects to prevent application crashes
  app = {};
  auth = {};
  db = {};
}

export { auth, db };
export default app;

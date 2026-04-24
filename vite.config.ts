import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    const useSafeDefaultChunking = true;
    return {
      server: {
        port: parseInt(env.VITE_PORT) || 3000,
        host: '0.0.0.0',
        strictPort: false, // Allow Vite to auto-assign a port if the configured one is busy
      },
      plugins: [react()],
      define: {
        // AI features have been removed
      },
      resolve: {
        alias: [
          { find: 'antd/dist/reset.css', replacement: path.resolve(__dirname, 'components/ui/antd-reset.css') },
          { find: 'antd', replacement: path.resolve(__dirname, 'components/ui/antd-lite.tsx') },
          { find: '@', replacement: path.resolve(__dirname, '.') },
        ]
      },
      build: {
        // exceljs is intentionally lazy-loaded for inventory import/export workflows.
        // Its standalone chunk is large, but it does not impact the initial app shell.
        chunkSizeWarningLimit: 1000,
        rollupOptions: {
          output: {
            manualChunks(id) {
              if (id.includes('exceljs')) {
                return 'exceljs';
              }

              if (useSafeDefaultChunking) {
                return undefined;
              }

              if (!id.includes('node_modules')) {
                return undefined;
              }

              if (id.includes('firebase/auth')) {
                return 'firebase-auth';
              }

              if (id.includes('firebase/firestore')) {
                return 'firebase-firestore';
              }

              if (id.includes('firebase/functions')) {
                return 'firebase-functions';
              }

              if (id.includes('firebase/app')) {
                return 'firebase-app';
              }

              if (id.includes('firebase')) {
                return 'firebase-core';
              }

              if (id.includes('recharts')) {
                return 'charts';
              }

              if (id.includes('apexcharts') || id.includes('react-apexcharts')) {
                return 'charts-apex';
              }

              if (id.includes('jspdf') || id.includes('jspdf-autotable') || id.includes('html2canvas') || id.includes('react-to-pdf') || id.includes('exceljs')) {
                return 'documents';
              }

              if (id.includes('@zxing')) {
                return 'scanner-camera';
              }

              if (id.includes('react-qr-code') || id.includes('qrcode')) {
                return 'qrcode';
              }

              if (id.includes('react-icons')) {
                const familyMatch = id.match(/react-icons[\\/](.+?)[\\/]/);
                if (familyMatch?.[1]) {
                  return `icons-${familyMatch[1]}`;
                }
                return 'icons-react-icons';
              }

              if (id.includes('lucide-react') || id.includes('@heroicons')) {
                return 'icons';
              }

              if (id.includes('framer-motion')) {
                return 'motion';
              }

              if (id.includes('react-hot-toast')) {
                return 'feedback';
              }

              if (id.includes('react-loading-skeleton')) {
                return 'ui-skeleton';
              }

              if (id.includes('react-intersection-observer')) {
                return 'viewport';
              }

              if (id.includes('react-hook-form') || id.includes('react-datepicker')) {
                return 'forms';
              }

              if (id.includes('axios')) {
                return 'network';
              }

              if (id.includes('crypto-js') || id.includes('speakeasy')) {
                return 'security';
              }

              if (id.includes('uuid')) {
                return 'uuid';
              }

              if (id.includes('dotenv')) {
                return 'utils';
              }

              if (id.includes('react-router') || id.includes('react-dom') || id.includes('scheduler')) {
                return 'react-core';
              }

              if (id.includes('zustand')) {
                return 'state';
              }

              if (id.includes('@dnd-kit') || id.includes('@headlessui')) {
                return 'interaction';
              }

              if (id.includes('cloudinary')) {
                return 'media';
              }

              return 'vendor';
            }
          }
        }
      }
    };
});

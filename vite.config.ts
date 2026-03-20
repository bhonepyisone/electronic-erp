import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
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
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      },
      build: {
        rollupOptions: {
          output: {
            manualChunks: {
              // Separate large libraries into their own chunks
              firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
              charts: ['recharts', 'apexcharts', 'react-apexcharts'],
              ui: ['framer-motion', 'react-icons', 'lucide-react'],
              utils: ['axios', 'crypto-js', 'qrcode', 'speakeasy'],
              forms: ['react-hook-form', 'react-datepicker'],
            }
          }
        }
      }
    };
});

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "./*.{js,ts,jsx,tsx}"
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#818cf8',
          50: '#e0e7ff',
          100: '#c7d2fe',
          200: '#a5b4fc',
          300: '#818cf8',
          400: '#6366f1',
          500: '#4f46e5',
          600: '#4338ca',
          700: '#3730a3',
          800: '#312e81',
          900: '#1e1b4b',
        },
        secondary: '#c7d2fe',
        background: '#0f172a',
        surface: '#1e293b',
        text: '#f1f5f9',
        textSecondary: '#94a3b8',
        border: '#334155',
        success: '#34d399',
        warning: '#fbbf24',
        error: '#f87171',
      },
    },
  },
  plugins: [
    function ({ addComponents }) {
      addComponents({
        '.input-field': {
          '@apply w-full px-3 py-2 rounded-lg transition-colors': {},
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
          color: 'var(--color-text)',
          '&:hover': {
            borderColor: 'var(--color-primary)',
          },
          '&:focus': {
            borderColor: 'var(--color-primary)',
            boxShadow: '0 0 0 3px rgba(129, 140, 248, 0.2)',
            outline: 'none'
          },
          '&:disabled': {
            backgroundColor: 'var(--color-disabled)',
            color: 'var(--color-text-secondary)',
            cursor: 'not-allowed',
            opacity: '0.7'
          }
        },
        '.input-field-sm': {
          '@apply px-2 py-1.5 text-sm rounded-md transition-colors': {},
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
          color: 'var(--color-text)',
          '&:hover': {
            borderColor: 'var(--color-primary)',
          },
          '&:focus': {
            borderColor: 'var(--color-primary)',
            boxShadow: '0 0 0 3px rgba(129, 140, 248, 0.2)',
            outline: 'none'
          },
          '&:disabled': {
            backgroundColor: 'var(--color-disabled)',
            color: 'var(--color-text-secondary)',
            cursor: 'not-allowed',
            opacity: '0.7'
          }
        },
        '.input-field-lg': {
          '@apply px-4 py-3 text-base rounded-xl transition-colors': {},
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
          color: 'var(--color-text)',
          '&:hover': {
            borderColor: 'var(--color-primary)',
          },
          '&:focus': {
            borderColor: 'var(--color-primary)',
            boxShadow: '0 0 0 3px rgba(129, 140, 248, 0.2)',
            outline: 'none'
          },
          '&:disabled': {
            backgroundColor: 'var(--color-disabled)',
            color: 'var(--color-text-secondary)',
            cursor: 'not-allowed',
            opacity: '0.7'
          }
        },
        '.custom-select': {
          '@apply w-full px-3 py-2 rounded-lg transition-colors appearance-none': {},
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
          color: 'var(--color-text)',
          '&:hover': {
            borderColor: 'var(--color-primary)',
          },
          '&:focus': {
            borderColor: 'var(--color-primary)',
            boxShadow: '0 0 0 3px rgba(129, 140, 248, 0.2)',
            outline: 'none'
          },
          '&:disabled': {
            backgroundColor: 'var(--color-disabled)',
            color: 'var(--color-text-secondary)',
            cursor: 'not-allowed',
            opacity: '0.7'
          }
        },
        '.custom-select-sm': {
          '@apply px-2 py-1.5 text-sm rounded-md transition-colors appearance-none': {},
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
          color: 'var(--color-text)',
          '&:hover': {
            borderColor: 'var(--color-primary)',
          },
          '&:focus': {
            borderColor: 'var(--color-primary)',
            boxShadow: '0 0 0 3px rgba(129, 140, 248, 0.2)',
            outline: 'none'
          },
          '&:disabled': {
            backgroundColor: 'var(--color-disabled)',
            color: 'var(--color-text-secondary)',
            cursor: 'not-allowed',
            opacity: '0.7'
          }
        }
      });
    },
    // Semantic components plugin for better accessibility and semantics
    function ({ addVariant }) {
      // Add hover and focus variants for semantic components
      addVariant('hocus', ['&:hover', '&:focus']);
    }
  ],
}
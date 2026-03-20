/**
 * Theme Utility Functions
 * Manage application themes and color schemes
 */

// Theme types
export type Theme = 'dark';

// Theme configuration
export const themeConfig = {
  dark: {
    name: 'Dark',
    colors: {
      primary: '#818cf8',
      secondary: '#c7d2fe',
      background: '#0f172a',
      surface: '#1e293b',
      text: '#f1f5f9',
      textSecondary: '#94a3b8',
      border: '#334155',
      success: '#34d399',
      warning: '#fbbf24',
      error: '#f87171',
    }
  }
};

// Apply theme to document
export const applyTheme = (_theme: Theme): void => {
  const root = document.documentElement;

  // Clear existing theme classes
  root.classList.remove('dark');

  // Apply new theme (always dark)
  root.classList.add('dark');

  // Set CSS variables
  const colors = themeConfig['dark'].colors;
  Object.entries(colors).forEach(([key, value]) => {
    root.style.setProperty(`--color-${key}`, value);
  });
  
  // Also set the root variables for consistency
  root.style.setProperty('--color-primary', colors.primary);
  root.style.setProperty('--color-primary-hover', '#6366f1');
  root.style.setProperty('--color-secondary', colors.secondary);
  root.style.setProperty('--color-background', colors.background);
  root.style.setProperty('--color-surface', colors.surface);
  root.style.setProperty('--color-text', colors.text);
  root.style.setProperty('--color-text-secondary', colors.textSecondary);
  root.style.setProperty('--color-border', colors.border);
  root.style.setProperty('--color-success', colors.success);
  root.style.setProperty('--color-warning', colors.warning);
  root.style.setProperty('--color-error', colors.error);
  root.style.setProperty('--color-skeleton', '#374151');

  // Set additional theme-related CSS variables
  root.style.setProperty('--color-card-bg', colors.surface);
  root.style.setProperty('--color-card-text', colors.text);
  root.style.setProperty('--color-input-bg', colors.surface);
  root.style.setProperty('--color-input-text', colors.text);
  root.style.setProperty('--color-input-border', colors.border);
  root.style.setProperty('--color-button-text', '#ffffff');
  root.style.setProperty('--color-link', colors.primary);
  root.style.setProperty('--color-link-hover', '#a5b4fc');
  
  // Ensure Ant Design dark theme is properly applied
  document.body.classList.add('ant-design-dark-theme');
};

// Get effective theme (resolves 'system' to actual theme)
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const getEffectiveTheme = (_theme: Theme): 'dark' => {
  return 'dark';
};

// Toggle theme
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const toggleTheme = (_currentTheme: Theme): Theme => {
  return 'dark'; // Always return dark since theme switching is disabled
};

// Initialize theme listener for system preference changes
export const initThemeListener = (callback: (theme: 'light' | 'dark') => void): (() => void) => {
  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  
  const handleChange = () => {
    callback(mediaQuery.matches ? 'dark' : 'light');
  };
  
  // Initial call
  handleChange();
  
  // Listen for changes
  mediaQuery.addEventListener('change', handleChange);
  
  // Return cleanup function
  return () => mediaQuery.removeEventListener('change', handleChange);
};

// Save theme preference to localStorage
export const saveThemePreference = (theme: Theme): void => {
  try {
    localStorage.setItem('theme', theme);
  } catch (e) {
    console.warn('Failed to save theme preference:', e);
  }
};

// Load theme preference from localStorage
export const loadThemePreference = (): Theme | null => {
  try {
    const theme = localStorage.getItem('theme') as Theme | null;
    return theme && (theme === 'dark') ? theme : null;
  } catch (e) {
    console.warn('Failed to load theme preference:', e);
    return null;
  }
};
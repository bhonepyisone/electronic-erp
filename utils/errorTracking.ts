import { initializeAnalytics, logEvent } from 'firebase/analytics';
import app from '../firebase';

/**
 * Initialize error tracking and monitoring for production
 * Includes Firebase Crashlytics, Analytics, and error logging
 */

// Initialize Analytics if not in development and enabled in environment
import { ENV } from './environment';

let analytics: any = null;

// Only initialize Analytics if we have a valid Firebase app and API key
if (typeof window !== 'undefined' && 
    !ENV.isDevelopment && 
    ENV.logging.analyticsEnabled && 
    app && 
    typeof app.options !== 'undefined' && 
    app.options.apiKey && 
    !app.options.apiKey.includes('demo') && 
    app.options.apiKey !== 'demo-api-key') {
  try {
    analytics = initializeAnalytics(app);
  } catch (error) {
    console.warn('Analytics not available:', error);
  }
}

/**
 * Log errors to Firebase Crashlytics
 * @param error - The error object
 * @param context - Additional context information
 */
export const logErrorToFirebase = async (error: Error, context?: Record<string, any>) => {
  try {
    // Handle case where error is null/undefined
    if (!error) {
      error = new Error('Unknown error occurred (error object was null/undefined)');
    }
    
    // Log to console in development
    if (ENV.isDevelopment) {
      console.error('Error Context:', context);
      console.error('Error:', error);
      return;
    }

    // Send to Firebase via Analytics event
    if (analytics) {
      logEvent(analytics, 'exception', {
        description: error.message,
        stack: error.stack,
        ...context,
      });
    } else {
      // Analytics not initialized, log to console
      console.warn('Analytics not available for error logging:', error.message);
    }

    // You can also send to a custom logging service
    // await fetch('/api/logs', {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json' },
    //   body: JSON.stringify({
    //     error: error.message,
    //     stack: error.stack,
    //     context,
    //     timestamp: new Date().toISOString(),
    //   }),
    // });
  } catch (err) {
    console.error('Failed to log error:', err);
  }
};

/**
 * Set up global error handlers
 */
export const setupGlobalErrorHandlers = () => {
  // Unhandled promise rejections
  window.addEventListener('unhandledrejection', (event) => {
    // Check if event is null/undefined to prevent reading properties of null
    if (!event) {
      logErrorToFirebase(
        new Error('Unhandled Promise Rejection with null event'),
        { type: 'unhandledRejection', message: 'Event object was null/undefined' }
      );
      return;
    }
    
    logErrorToFirebase(
      new Error(`Unhandled Promise: ${event.reason}`),
      {
        type: 'unhandledRejection',
        reason: event.reason?.toString?.(),
      }
    );
  });

  // Uncaught errors
  window.addEventListener('error', (event) => {
    // Check if event is null/undefined to prevent reading properties of null
    if (!event) {
      logErrorToFirebase(
        new Error('Unknown error occurred'),
        { type: 'uncaughtError', message: 'Event object was null/undefined' }
      );
      return;
    }
    
    // Check if this is a dynamic import failure
    if (event.message && (event.message.includes('Failed to fetch dynamically imported module') || event.message.includes('Import assertion type'))) {
      // This is usually a stale chunk hash after deploy or a transient network issue.
      // The bootstrap now attempts a one-time self-recovery, so we avoid double-reporting it here.
      console.warn('Dynamic import failed (stale chunk or transient network issue):', event.message);
      return; // Don't log dynamic import failures as critical errors
    }
    
    logErrorToFirebase(
      new Error(event.message),
      {
        type: 'uncaughtError',
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
      }
    );
  });
};

/**
 * Log performance metrics
 */
export const logPerformanceMetric = (metricName: string, value: number, unit: string = 'ms') => {
  if (analytics && !ENV.isDevelopment) {
    logEvent(analytics, 'performance_metric', {
      metric_name: metricName,
      value,
      unit,
      timestamp: new Date().toISOString(),
    });
  } else if (ENV.isDevelopment) {
    console.log(`[Performance] ${metricName}: ${value}${unit}`);
  } else {
    // Analytics not initialized, log to console
    console.warn(`Analytics not available for performance metric: ${metricName}`);
  }
};

/**
 * Log user actions for analytics
 */
export const logUserAction = (action: string, properties?: Record<string, any>) => {
  if (analytics && !ENV.isDevelopment) {
    logEvent(analytics, action, {
      ...properties,
      timestamp: new Date().toISOString(),
    });
  } else {
    // Analytics not initialized, log to console
    console.warn(`Analytics not available for user action: ${action}`);
  }
};

export { analytics };

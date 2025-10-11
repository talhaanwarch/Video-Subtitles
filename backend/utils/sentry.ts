// Import and initialize Sentry BEFORE any other imports
// This file must be imported at the very top of server.ts before Express
import * as Sentry from "@sentry/node";
import { env } from '../config/env.js';

// Only initialize Sentry in production environment with valid DSN
if (env.NODE_ENV === 'production' && env.SENTRY_DSN) {
  Sentry.init({
    // DSN from your Sentry project configuration
    dsn: env.SENTRY_DSN,

    // Send structured logs to Sentry
    enableLogs: true,

    // Setting this option to true will send default PII data to Sentry.
    // For example, automatic IP address collection on events
    sendDefaultPii: true,

    // Set the environment to production
    environment: 'production',

    // Capture uncaught exceptions and unhandled rejections
    integrations: [
      // Add Express integration for automatic error tracking
      Sentry.expressIntegration(),
      Sentry.captureConsoleIntegration({ levels: ['error'] }),
    ],

    // Set tracesSampleRate for production performance monitoring
    tracesSampleRate: 0.05, // 5% sampling in production to reduce costs
  });

  // Use proper logging instead of console.log
  if (typeof console !== 'undefined') {
    console.log('🔍 Sentry initialized for production.');
  }
} else if (env.NODE_ENV === 'production') {
  // Warning for production without Sentry DSN
  if (typeof console !== 'undefined') {
    console.warn('Warning: SENTRY_DSN not provided, Sentry error monitoring is disabled in production');
  }
} else {
  if (typeof console !== 'undefined') {
    console.log('🔧 Sentry disabled in development environment');
  }
}

// Export Sentry instance for conditional usage throughout the app
export { Sentry };

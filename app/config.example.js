/**
 * Health Vibe AI - Configuration Template (config.example.js)
 * Copy this file to config.js to configure your local or target environment.
 */

window.HEALTH_VIBE_CONFIG = {
  // Current active environment: "development" | "demo" | "staging" | "production"
  // Each environment MUST use its own distinct Firebase projectId:
  //   - development: "health-vibes-dev"
  //   - demo:        "health-vibes-demo" (NEVER point demo to production!)
  //   - staging:     "health-vibes-staging"
  //   - production:  "health-vibes-a4b3b"
  environment: "development",

  // Backend API URL (use http://localhost:4000 for local dev server, or leave empty for same-origin)
  apiBaseUrl: "http://localhost:4000",

  // Demo seeding permission
  allowDemoSeed: false,

  // Debug logging
  debug: true,

  // Account verification overrides. Administrative access is assigned by backend custom claims only.
  adminAccess: {
    revokedVerificationEmails: []
  },

  // Official Support / Sales WhatsApp number (digits only with country code, e.g. "2010XXXXXXXX").
  // Leave null to hide WhatsApp buttons across the app until an official number is verified.
  supportContact: {
    whatsappNumber: null,
    displayPhone: null
  },

  // Local Firebase Emulators (development and demo only)
  emulators: {
    enabled: true,
    authUrl: "http://localhost:9099",
    firestoreHost: "localhost",
    firestorePort: 8080,
    storageHost: "localhost",
    storagePort: 9199
  },

  // Firebase Web Client Configuration (replace placeholders with real keys from Firebase Console)
  expectedFirebaseProjectId: "health-vibes-dev",
  firebase: {
    apiKey: "DEV_FIREBASE_API_KEY",
    authDomain: "health-vibes-dev.firebaseapp.com",
    projectId: "health-vibes-dev",
    storageBucket: "health-vibes-dev.firebasestorage.app",
    messagingSenderId: "DEV_MESSAGING_SENDER_ID",
    appId: "DEV_FIREBASE_APP_ID",
    measurementId: "DEV_MEASUREMENT_ID"
  }

  // Example distinct project configs for other environments:
  // demo:       projectId: "health-vibes-demo",    apiKey: "DEMO_FIREBASE_API_KEY"
  // staging:    projectId: "health-vibes-staging", apiKey: "STAGING_FIREBASE_API_KEY"
  // production: projectId: "health-vibes-a4b3b",   apiKey: "<LIVE_PROD_KEY_FROM_CONSOLE>"
};

import { initializeApp } from 'firebase/app'
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check'
import { getAuth, signInAnonymously } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

// Firebase settings come from .env.local (see .env.example). These values are
// not secret: they only identify the project. Access is controlled by the
// security rules in firestore.rules and by App Check.
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}
const recaptchaSiteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY

export const firebaseReady = Boolean(config.apiKey && config.projectId)

if (!firebaseReady) {
  console.warn('Kapit: walang Firebase settings sa .env.local. Sa phone lang ito magse-save ng report.')
}

export const app = firebaseReady ? initializeApp(config) : null

// App Check proves requests come from the real Kapit app, so outsiders can't
// flood the barangay with fake reports. Uses Google Cloud Fraud Defense
// (reCAPTCHA Enterprise, score-based, no puzzle for residents); the key is in
// Google Cloud console > Security > reCAPTCHA (project kapit-58430) and is
// registered in Firebase App Check. Turned on once VITE_RECAPTCHA_SITE_KEY
// is set. During `npm run dev`, a debug token stands in for reCAPTCHA:
// VITE_APPCHECK_DEBUG_TOKEN in .env.local (registered in Firebase console >
// App Check > Manage debug tokens). Without it, a new token is printed in the
// browser console to register there. Never used in the built app.
if (app && recaptchaSiteKey) {
  if (import.meta.env.DEV) self.FIREBASE_APPCHECK_DEBUG_TOKEN = import.meta.env.VITE_APPCHECK_DEBUG_TOKEN || true
  initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(recaptchaSiteKey),
    isTokenAutoRefreshEnabled: true,
  })
}

export const db = app ? getFirestore(app) : null
export const auth = app ? getAuth(app) : null

// Residents don't log in yet, so each phone gets an anonymous account. Its id
// lets a resident follow only their own reports. Resident and staff login
// with roles comes later.
// Callers that ask at the same time (the Details screen's warm-up and a quick
// Send) share one sign-in. Two parallel sign-ins made two accounts: the report
// was saved under one while Firestore saw the other, and the rules refused it.
let signingIn = null

export async function ensureSignedIn() {
  if (!auth) return null
  await auth.authStateReady()
  if (auth.currentUser) return auth.currentUser
  signingIn ??= signInAnonymously(auth)
    .then((cred) => cred.user)
    .finally(() => {
      signingIn = null
    })
  return signingIn
}

// Called when the Details screen opens, so the report sends faster later.
export function warmUp() {
  return ensureSignedIn().catch(() => {})
}

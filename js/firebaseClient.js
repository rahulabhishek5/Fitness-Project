// fallow-ignore-file unused-file
import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { appEnv } from './config.js';

const firebaseConfig = {
    apiKey: appEnv.FIREBASE_API_KEY,
    authDomain: appEnv.FIREBASE_AUTH_DOMAIN,
    projectId: appEnv.FIREBASE_PROJECT_ID,
    storageBucket: appEnv.FIREBASE_STORAGE_BUCKET,
    messagingSenderId: appEnv.FIREBASE_MESSAGING_SENDER_ID,
    appId: appEnv.FIREBASE_APP_ID,
};

if (!firebaseConfig.apiKey) {
    console.error("CRITICAL: VITE_FIREBASE_API_KEY is missing from environment variables.");
    // Optionally trigger a UI alert or toast if needed, but console error is a start.
}

// Initialize Firebase Services
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

/**
 * Promise helper that resolves once Firebase Auth initial state is determined.
 * Returns the current Firebase User or null.
 */
let authReadyPromise = null;

export function awaitAuthReady() {
    if (!authReadyPromise) {
        authReadyPromise = new Promise((resolve) => {
            const unsubscribe = onAuthStateChanged(auth, (user) => {
                unsubscribe();
                resolve(user);
            });
        });
    }
    return authReadyPromise;
}

// fallow-ignore-file unused-file
// auth-guard.js
// Shared Firebase session management for all protected app pages.
import { auth, awaitAuthReady } from './firebaseClient.js';
import { onAuthStateChanged, signOut } from 'firebase/auth';

/**
 * Returns true if the current page is a public (unauthenticated) page.
 * Extracted to eliminate internal duplication (dup:affb049b).
 */
function isPublicPage() {
    const currentPath = window.location.pathname.toLowerCase();
    return currentPath.endsWith('login.html') || currentPath.endsWith('index.html') || currentPath === '/';
}

/**
 * Check for a valid session on load.
 * If no session exists, redirect to login.html immediately (unless on a public page).
 */
async function enforceAuth() {
    const user = await awaitAuthReady();

    if (!user && !isPublicPage()) {
        // No active session — redirect to login
        window.location.href = 'login.html';
        return;
    }

    if (user && isPublicPage()) {
        // Active session on public page — redirect to dashboard
        window.location.href = 'dashboard.html';
        return;
    }

    if (user) {
        // Session exists — expose the user object globally for page scripts
        window._currentUser = user;

        // Dispatch custom events so page scripts can safely access the user
        document.dispatchEvent(new CustomEvent('auth:ready', { detail: { user } }));
        document.dispatchEvent(new CustomEvent('supabase:ready', { detail: { user } })); // Legacy compatibility
    }
}

/**
 * Listen for auth state changes to handle forced sign-out.
 */
onAuthStateChanged(auth, (user) => {
    if (!user && !isPublicPage()) {
        window.location.href = 'login.html';
    } else if (user) {
        window._currentUser = user;
    }
});

// Run immediately on script load
enforceAuth();

// ── Logout helper ────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
            await signOut(auth);
            window.location.href = 'login.html';
        });
    }
});

export { awaitAuthReady };

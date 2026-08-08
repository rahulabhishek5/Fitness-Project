// fallow-ignore-file unused-file
// login.js — Firebase Authentication
import { auth } from './firebaseClient.js';
import {
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signInWithPopup,
    GoogleAuthProvider,
    sendPasswordResetEmail,
    onAuthStateChanged,
} from 'firebase/auth';

const googleProvider = new GoogleAuthProvider();

// ─── On load & Auth listener: redirect if already logged in ───────────────────
onAuthStateChanged(auth, (user) => {
    if (user) {
        window.location.href = 'dashboard.html';
    }
});

const googleBtn = document.getElementById('googleLoginBtn');
if (googleBtn) {
    googleBtn.addEventListener('click', async () => {
        try {
            clearMessages();
            await signInWithPopup(auth, googleProvider);
            window.location.href = 'dashboard.html';
        } catch (error) {
            if (error.code === 'auth/popup-closed-by-user' || error.code === 'auth/cancelled-popup-request') {
                showError('Google sign-in was cancelled.');
            } else {
                showError('Google sign-in failed: ' + error.message);
            }
        }
    });
}

// ─── Email / Password Login & Sign Up ─────────────────────────────────────────
const loginForm = document.getElementById('loginForm');
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearMessages();

        const email = (document.getElementById('username') || document.getElementById('email'))?.value?.trim();
        const password = document.getElementById('password')?.value;

        if (!email || !password) {
            showError('Please enter your email and password.');
            return;
        }

        const submitBtn = loginForm.querySelector('button[type="submit"]');
        submitBtn.textContent = 'Signing in…';
        submitBtn.disabled = true;

        try {
            await signInWithEmailAndPassword(auth, email, password);
            window.location.href = 'dashboard.html';
        } catch (error) {
            if (
                error.code === 'auth/user-not-found' ||
                error.code === 'auth/invalid-credential' ||
                error.message.toLowerCase().includes('user-not-found')
            ) {
                const wantsSignUp = confirm(
                    'No account found for this email (or invalid credentials). Would you like to create a new account?'
                );
                if (wantsSignUp) {
                    await handleSignUp(email, password);
                }
            } else {
                showError(error.message);
            }
            submitBtn.textContent = 'Login';
            submitBtn.disabled = false;
        }
    });
}

// ─── Sign Up Helper ───────────────────────────────────────────────────────────
async function handleSignUp(email, password) {
    try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        if (userCredential.user) {
            window.location.href = 'profile-setup.html';
        }
    } catch (error) {
        showError('Sign-up failed: ' + error.message);
    }
}

// ─── Password Reset ───────────────────────────────────────────────────────────
const forgotPasswordLink = document.getElementById('forgotPasswordLink');
if (forgotPasswordLink) {
    forgotPasswordLink.addEventListener('click', async (e) => {
        e.preventDefault();
        const email = (document.getElementById('username') || document.getElementById('email'))?.value?.trim();
        if (!email) {
            showError('Please enter your email address above first.');
            return;
        }
        try {
            await sendPasswordResetEmail(auth, email);
            showSuccess('Password reset email sent! Please check your inbox.');
        } catch (error) {
            showError('Password reset failed: ' + error.message);
        }
    });
}

// ─── UI Helpers ───────────────────────────────────────────────────────────────
function showError(message) {
    let el = document.getElementById('loginError');
    if (!el) {
        el = document.createElement('div');
        el.id = 'loginError';
        el.className = 'error-msg';
        loginForm?.insertAdjacentElement('afterend', el);
    }
    el.textContent = message;
    el.style.display = 'block';
}

function showSuccess(message) {
    let el = document.getElementById('loginSuccess');
    if (!el) {
        el = document.createElement('div');
        el.id = 'loginSuccess';
        el.className = 'success-msg';
        loginForm?.insertAdjacentElement('afterend', el);
    }
    el.textContent = message;
    el.style.display = 'block';
}

function clearMessages() {
    const err = document.getElementById('loginError');
    const suc = document.getElementById('loginSuccess');
    if (err) err.style.display = 'none';
    if (suc) suc.style.display = 'none';
}
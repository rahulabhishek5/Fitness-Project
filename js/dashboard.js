// fallow-ignore-file unused-file
// dashboard.js — Firebase Cloud Firestore integration
import { db, awaitAuthReady } from './firebaseClient.js';
import { doc, getDoc, setDoc, collection, addDoc, getDocs, query, where, orderBy, deleteDoc, serverTimestamp } from 'firebase/firestore';

async function initDashboard() {
    try {
        const user = await awaitAuthReady();
        if (!user) {
            window.location.href = 'login.html';
            return;
        }

        // ── Fetch user profile from Firestore profiles/{userId} ──────────────
        const profileRef = doc(db, 'profiles', user.uid);
        const profileSnap = await getDoc(profileRef);

        let profile = {};
        if (profileSnap.exists()) {
            profile = profileSnap.data();
        }

        // ── Populate stat cards ───────────────────────────────────────────────
        setEl('userName', profile.name || user.displayName || user.email?.split('@')[0] || 'User');
        setEl('currentWeight', profile.weight ? `${profile.weight} kg` : '-- kg');
        setEl('userAge', profile.age ?? '--');
        setEl('userHeight', profile.height ? `${profile.height} cm` : '-- cm');
        setEl('userGender', profile.gender
            ? profile.gender.charAt(0).toUpperCase() + profile.gender.slice(1)
            : '--');

        // ── Setup Profile Editor ──────────────────────────────────────────────
        setupProfileEditor(user, profile);

    } catch (err) {
        console.error('[dashboard] Error loading profile:', err);
    }
}



document.addEventListener('auth:ready', () => {
    initDashboard();
});
document.addEventListener('supabase:ready', () => {
    initDashboard();
});

// Run directly on script load after auth checks out
initDashboard();

function setEl(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
}

function setupProfileEditor(user, profile) {
    const editBtn = document.getElementById('editProfileBtn');
    const editModal = document.getElementById('editProfileModal');
    const closeBtn = document.getElementById('closeEditProfileModal');
    const form = document.getElementById('editProfileForm');

    if (!editBtn || !editModal || !form) return;

    // Toggle modal
    editBtn.addEventListener('click', () => {
        // Pre-fill form
        document.getElementById('editName').value = profile.name || '';
        document.getElementById('editAge').value = profile.age || '';
        document.getElementById('editGender').value = profile.gender || 'male';
        document.getElementById('editHeight').value = profile.height || '';
        document.getElementById('editWeight').value = profile.weight || '';
        
        const activityRadios = document.getElementsByName('editActivity');
        if (profile.activity !== undefined) {
            activityRadios.forEach(r => { if(r.value == profile.activity) r.checked = true; });
        }
        
        const diettypeRadios = document.getElementsByName('editDiettype');
        if (profile.diettype !== undefined) {
            diettypeRadios.forEach(r => { if(r.value == profile.diettype) r.checked = true; });
        }

        document.getElementById('editDietaryPrefs').value = profile.dietaryPrefs || 'omnivore';
        document.getElementById('editFitnessLevel').value = profile.fitnessLevel || 'beginner';
        document.getElementById('editGoals').value = profile.goals || '';
        document.getElementById('editTargetCalories').value = profile.targetCalories || '';

        editModal.style.display = 'flex';
    });

    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            editModal.style.display = 'none';
        });
    }

    window.addEventListener('click', (e) => {
        if (e.target === editModal) editModal.style.display = 'none';
    });

    // Handle form submission
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const submitBtn = document.getElementById('saveProfileBtn');
        submitBtn.disabled = true;
        submitBtn.textContent = 'Saving...';

        try {
            const updatedProfile = {
                name: document.getElementById('editName').value,
                age: parseInt(document.getElementById('editAge').value),
                gender: document.getElementById('editGender').value,
                height: parseFloat(document.getElementById('editHeight').value),
                weight: parseFloat(document.getElementById('editWeight').value),
                activity: document.querySelector('input[name="editActivity"]:checked')?.value || '1',
                diettype: document.querySelector('input[name="editDiettype"]:checked')?.value || '0',
                dietaryPrefs: document.getElementById('editDietaryPrefs').value,
                fitnessLevel: document.getElementById('editFitnessLevel').value,
                goals: document.getElementById('editGoals').value,
                targetCalories: parseInt(document.getElementById('editTargetCalories').value)
            };

            const profileRef = doc(db, 'profiles', user.uid);
            await setDoc(profileRef, updatedProfile, { merge: true });

            // Update local state and UI
            Object.assign(profile, updatedProfile);
            setEl('userName', profile.name || 'User');
            setEl('userAge', profile.age ?? '--');
            setEl('userHeight', profile.height ? `${profile.height} cm` : '-- cm');
            setEl('currentWeight', profile.weight ? `${profile.weight} kg` : '-- kg');
            setEl('userGender', profile.gender ? profile.gender.charAt(0).toUpperCase() + profile.gender.slice(1) : '--');

            editModal.style.display = 'none';
        } catch (error) {
            console.error('[dashboard] Error saving profile:', error);
            alert('Failed to save profile. Please try again.');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Save Profile';
        }
    });
}

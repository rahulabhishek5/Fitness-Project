// fallow-ignore-file unused-file
import { db, awaitAuthReady } from './firebaseClient.js';
import { doc, getDoc, setDoc, arrayUnion, arrayRemove, collection, addDoc, deleteDoc, getDocs, query, where } from 'firebase/firestore';
import { appEnv } from './config.js';

const API_KEY = appEnv.API_NINJAS_API_KEY || '';
let currentUser = null;
let userProfile = null;

function mapPrefToApiType(pref) {
    switch (pref) {
        case 'strength': return 'strength';
        case 'cardio': return 'cardio';
        case 'flexibility': return 'stretching';
        case 'balance': return null;
        default: return null;
    }
}

async function fetchRecommendations(profile) {
    const container = document.getElementById('recommendations');
    if (!container) return;
    
    container.innerHTML = '<p>Loading…</p>';

    if (!API_KEY) {
        container.innerText = 'Missing API Ninjas API key.';
        return;
    }

    const prefs = Array.isArray(profile.preferences) ? profile.preferences : [];
    const types = prefs.map(mapPrefToApiType).filter(t => !!t);

    if (types.length === 0) types.push('strength');

    const diff = {
        beginner: 'beginner',
        intermediate: 'intermediate',
        advanced: 'expert'
    }[profile.fitnessLevel] || 'beginner';

    let allExercises = [];

    for (let type of types) {
        const url = new URL('https://api.api-ninjas.com/v1/exercises');
        url.searchParams.set('type', type);
        url.searchParams.set('difficulty', diff);

        try {
            const res = await fetch(url.toString(), {
                headers: {
                    'X-Api-Key': API_KEY,
                    'Accept': 'application/json'
                }
            });
            if (res.status === 429) {
                console.warn(`Workout API rate limited.`);
                break; // Stop fetching more types if rate limited
            }
            if (!res.ok) {
                console.warn(`Workout API (${type}) failed:`, res.status);
                continue;
            }
            const list = await res.json();
            allExercises = allExercises.concat(list);
        } catch (err) {
            console.error('Network error fetching', type, err);
        }
    }
    
    if (allExercises.length === 0) {
        container.innerText = 'Unable to load recommendations at this time.';
        return;
    }

    renderRecommendations(allExercises);
}

function createWorkoutCardHTML(w, index, isSaved = false) {
    const descRaw = w.description || w.instructions || 'No instructions provided.';
    let desc = typeof descRaw === 'string' ? descRaw.replace(/<[^>]+>/g, '') : '';
    
    let isLong = desc.length > 250;
    let shortDesc = isLong ? desc.substring(0, 250) + '...' : desc;

    const dur = w.duration || { beginner: 10, intermediate: 18, expert: 30 }[w.difficulty] || '--';
    
    const badgeMuscle = w.muscle ? `<span class="badge badge-muscle">${w.muscle.replace('_', ' ')}</span>` : '';
    const badgeEquip = w.equipment ? `<span class="badge badge-equip">${w.equipment.replace('_', ' ')}</span>` : '';
    const badgeDiff = w.difficulty ? `<span class="badge badge-diff">${w.difficulty}</span>` : '';

    const safeExerciseStr = encodeURIComponent(JSON.stringify(w));

    let actionBtn = '';
    if (isSaved) {
        actionBtn = `<button class="btn btn-secondary" style="width:100%; margin-top:10px; color: var(--color-error); border-color: var(--color-error);" onclick="removeExerciseFromRoutine('${safeExerciseStr}')">Remove from Routine</button>`;
    } else {
        actionBtn = `<button class="btn btn-secondary" style="width:100%; margin-top:10px;" onclick="saveExerciseToRoutine('${safeExerciseStr}')">Add to Routine</button>`;
    }

    return `
    <div class="workout-info">
        <h3>${w.name}</h3>
        <div class="badges">
            ${badgeMuscle}${badgeEquip}${badgeDiff}
        </div>
        <div class="workout-instructions" id="desc-${index}">
            <span class="short-text">${shortDesc}</span>
            <span class="full-text" style="display:none;">${desc}</span>
        </div>
        ${isLong ? `<button class="btn-read-more" onclick="toggleReadMore('${index}', this)">Read Steps</button>` : ''}
        <small class="workout-dur">Duration: ${dur} min</small>
        ${actionBtn}
    </div>
  `;
}

function renderRecommendations(list) {
    const container = document.getElementById('recommendations');
    if (!container) return;
    container.innerHTML = '';

    if (!Array.isArray(list) || list.length === 0) {
        // Fallback data if API failed or returned empty
        list = [
            { name: 'Push-ups', muscle: 'chest', difficulty: 'beginner', equipment: 'body_only', instructions: 'Start in a plank position. Lower your body until your chest nearly touches the floor. Push yourself back up.' },
            { name: 'Squats', muscle: 'quadriceps', difficulty: 'beginner', equipment: 'body_only', instructions: 'Stand with feet hip-width apart. Lower your hips as if sitting in a chair. Keep your back straight and knees over toes.' }
        ];
    }

    list.forEach((w, index) => {
        const card = document.createElement('div');
        card.className = 'workout-card card-base';
        card.innerHTML = createWorkoutCardHTML(w, `rec-${index}`, false);
        container.appendChild(card);
    });
}

window.toggleReadMore = function(index, btn) {
    const container = document.getElementById(`desc-${index}`);
    const shortText = container.querySelector('.short-text');
    const fullText = container.querySelector('.full-text');
    
    if (shortText.style.display === 'none') {
        shortText.style.display = 'inline';
        fullText.style.display = 'none';
        btn.textContent = 'Read More';
    } else {
        shortText.style.display = 'none';
        fullText.style.display = 'inline';
        btn.textContent = 'Read Less';
    }
};

// DOM Elements
const workoutDaysElement = document.getElementById('workoutDays');
const workoutDurationElement = document.getElementById('workoutDuration');
const caloriesBurnedElement = document.getElementById('caloriesBurned');
const workoutLogBody = document.getElementById('workoutLogBody');
const explorerGrid = document.getElementById('explorerGrid');
const savedRoutinesGrid = document.getElementById('savedRoutinesGrid');
const logWorkoutModal = document.getElementById('logWorkoutModal');
const logWorkoutForm = document.getElementById('logWorkoutForm');
const workoutDayInput = document.getElementById('workoutDay');

// Explorer Controls
const searchExercisesBtn = document.getElementById('searchExercisesBtn');
const exerciseSearchInput = document.getElementById('exerciseSearchInput');
const muscleFilter = document.getElementById('muscleFilter');
const equipmentFilter = document.getElementById('equipmentFilter');
const difficultyFilter = document.getElementById('difficultyFilter');
const explorerSpinner = document.getElementById('explorerSpinner');
const explorerEmptyState = document.getElementById('explorerEmptyState');

async function initWorkoutsPage() {
    try {
        if (!currentUser) return;
        const profileRef = doc(db, 'profiles', currentUser.uid);
        const profileSnap = await getDoc(profileRef);

        if (profileSnap.exists()) {
            userProfile = profileSnap.data();
        } else {
            const local = localStorage.getItem('userProfile');
            if (local) {
                try { userProfile = JSON.parse(local); } catch(e) {}
            }
        }

        if (userProfile) {
            generateWorkoutPlan(userProfile);
            await fetchRecommendations(userProfile);
        } else {
            displayDefaultWorkoutPlan();
            const rec = document.getElementById('recommendations');
            if (rec) rec.innerText = 'Please complete your profile first.';
        }
        await loadWorkoutHistory();
        await loadSavedRoutines(); // Load bookmarked exercises
        addEventListeners();
    } catch (error) {
        console.error('Init error:', error);
        showError('Failed to load workouts.');
    }
}

function generateWorkoutPlan(profile) {
    const activityLevelMap = {
        '0': { days: 1, duration: 30 },
        '1': { days: 2, duration: 45 },
        '2': { days: 4, duration: 60 },
        '3': { days: 6, duration: 75 },
        '4': { days: 7, duration: 60 }
    };

    const activityDetails = activityLevelMap[profile?.activity] || { days: 3, duration: 45 };
    const daysPerWeek = activityDetails.days;
    const sessionDuration = activityDetails.duration;
    const estimatedCaloriesPerSession = sessionDuration * 7;

    if (workoutDaysElement) workoutDaysElement.textContent = `${daysPerWeek} days/week`;
    if (workoutDurationElement) workoutDurationElement.textContent = `${sessionDuration} minutes`;
    if (caloriesBurnedElement) caloriesBurnedElement.textContent = `${estimatedCaloriesPerSession} kcal`;

    const daysOfWeek = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    const workoutTypes = ['Strength Training', 'Cardio', 'Flexibility', 'HIIT'];
    let workoutTypeIndex = 0;

    daysOfWeek.forEach((day, i) => {
        const workoutContentElement = document.getElementById(`${day}Workout`);
        if (workoutContentElement) {
            if (i < daysPerWeek) {
                workoutContentElement.textContent = workoutTypes[workoutTypeIndex % workoutTypes.length];
                workoutTypeIndex++;
            } else {
                workoutContentElement.textContent = 'Rest day';
            }
        }
    });
}

function displayDefaultWorkoutPlan() {
    if (workoutDaysElement) workoutDaysElement.textContent = '-- days/week';
    if (workoutDurationElement) workoutDurationElement.textContent = '-- minutes';
    if (caloriesBurnedElement) caloriesBurnedElement.textContent = '-- kcal';

    const daysOfWeek = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    daysOfWeek.forEach(day => {
        const workoutContentElement = document.getElementById(`${day}Workout`);
        if (workoutContentElement) {
            workoutContentElement.textContent = 'Plan not available';
        }
    });
}

async function loadWorkoutHistory() {
    if (!currentUser) return;
    try {
        const q = query(collection(db, 'workout_logs'), where('userId', '==', currentUser.uid));
        const querySnapshot = await getDocs(q);
        const workouts = querySnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        updateWorkoutLogTable(workouts);
    } catch (error) {
        console.error("Error loading workout history:", error);
        updateWorkoutLogTable([]);
    }
}

function updateWorkoutLogTable(workouts) {
    if (!workoutLogBody) return;
    workoutLogBody.innerHTML = '';

    if (!workouts || workouts.length === 0) {
        workoutLogBody.innerHTML = '<tr><td colspan="6" style="text-align:center;">No workout history available.</td></tr>';
        return;
    }

    workouts.forEach(workout => {
        const row = document.createElement('tr');
        row.dataset.id = workout.id;

        row.innerHTML = `
            <td>${new Date(workout.createdAt || workout.created_at || workout.date || Date.now()).toLocaleDateString()}</td>
            <td>${workout.type}</td>
            <td>${workout.duration} minutes</td>
            <td>${workout.calories} kcal</td>
            <td>${workout.notes || ''}</td>
            <td>
                <button class="btn secondary delete-workout" data-id="${workout.id}">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        `;
        workoutLogBody.appendChild(row);
    });

    document.querySelectorAll('.delete-workout').forEach(button => {
        button.addEventListener('click', async (e) => {
            const workoutId = e.target.closest('button').dataset.id;
            await deleteWorkout(workoutId);
        });
    });
}

async function logWorkout(workoutData) {
    if (!currentUser) return;
    try {
        const newWorkout = {
            userId: currentUser.uid,
            type: workoutData.type,
            duration: workoutData.duration,
            calories: workoutData.calories,
            notes: workoutData.notes,
            createdAt: new Date().toISOString()
        };
        await addDoc(collection(db, 'workout_logs'), newWorkout);
        await loadWorkoutHistory();
        if (logWorkoutModal) logWorkoutModal.style.display = 'none';
        if (logWorkoutForm) logWorkoutForm.reset();
    } catch (error) {
        console.error("Error logging workout:", error);
        showError("Failed to save workout log.");
    }
}

async function deleteWorkout(workoutId) {
    try {
        await deleteDoc(doc(db, 'workout_logs', workoutId));
        await loadWorkoutHistory();
    } catch (error) {
        console.error("Error deleting workout:", error);
        showError("Failed to delete workout.");
    }
}

async function searchExplorerExercises() {
    if (!API_KEY) {
        showError('Missing API Ninjas API key.');
        return;
    }

    if (explorerGrid) explorerGrid.innerHTML = '';
    if (explorerSpinner) explorerSpinner.style.display = 'block';
    if (explorerEmptyState) explorerEmptyState.style.display = 'none';

    const url = new URL('https://api.api-ninjas.com/v1/exercises');
    
    const name = exerciseSearchInput?.value.trim();
    if (name) url.searchParams.set('name', name);
    
    const muscle = muscleFilter?.value;
    if (muscle) url.searchParams.set('muscle', muscle);
    
    const equipment = equipmentFilter?.value;
    if (equipment) url.searchParams.set('equipment', equipment);
    
    const diff = difficultyFilter?.value;
    if (diff) url.searchParams.set('difficulty', diff);

    try {
        const res = await fetch(url.toString(), {
            headers: {
                'X-Api-Key': API_KEY,
                'Accept': 'application/json'
            }
        });
        
        if (explorerSpinner) explorerSpinner.style.display = 'none';

        if (!res.ok) {
            console.error('Explorer API failed:', res.status);
            showError('Failed to load exercises. Please try again.');
            return;
        }

        const list = await res.json();
        
        if (list.length === 0) {
            if (explorerEmptyState) explorerEmptyState.style.display = 'block';
            return;
        }

        list.forEach((w, index) => {
            const card = document.createElement('div');
            card.className = 'workout-card card-base';
            card.innerHTML = createWorkoutCardHTML(w, `exp-${index}`, false);
            explorerGrid.appendChild(card);
        });

    } catch (err) {
        if (explorerSpinner) explorerSpinner.style.display = 'none';
        console.error('Explorer network error:', err);
        showError('Network error while searching exercises.');
    }
}

async function loadSavedRoutines() {
    if (!currentUser || !savedRoutinesGrid) return;
    try {
        const profileRef = doc(db, 'profiles', currentUser.uid);
        const profileSnap = await getDoc(profileRef);
        
        savedRoutinesGrid.innerHTML = '';
        
        if (profileSnap.exists()) {
            const data = profileSnap.data();
            const saved = data.saved_routines || [];
            
            if (saved.length === 0) {
                savedRoutinesGrid.innerHTML = '<p style="text-align:center; width:100%; color:var(--color-text-light);">No saved routines yet. Bookmark exercises from the Explorer.</p>';
                return;
            }
            
            saved.forEach((w, index) => {
                const card = document.createElement('div');
                card.className = 'workout-card card-base';
                card.innerHTML = createWorkoutCardHTML(w, `saved-${index}`, true);
                savedRoutinesGrid.appendChild(card);
            });
        }
    } catch (error) {
        console.error('Error loading saved routines:', error);
        savedRoutinesGrid.innerHTML = '<p style="text-align:center; width:100%; color:var(--color-error);">Error loading routines.</p>';
    }
}

window.saveExerciseToRoutine = async function(exerciseStr) {
    if (!currentUser) return;
    try {
        const exerciseObj = JSON.parse(decodeURIComponent(exerciseStr));
        const profileRef = doc(db, 'profiles', currentUser.uid);
        
        await setDoc(profileRef, {
            saved_routines: arrayUnion(exerciseObj)
        }, { merge: true });
        
        alert(`Saved ${exerciseObj.name} to your routines!`);
        await loadSavedRoutines(); // Refresh the list
    } catch (error) {
        console.error('Error saving routine:', error);
        alert('Failed to save exercise.');
    }
};

window.removeExerciseFromRoutine = async function(exerciseStr) {
    if (!currentUser) return;
    if (!confirm('Remove this exercise from your routines?')) return;
    
    try {
        const exerciseObj = JSON.parse(decodeURIComponent(exerciseStr));
        const profileRef = doc(db, 'profiles', currentUser.uid);
        
        await setDoc(profileRef, {
            saved_routines: arrayRemove(exerciseObj)
        }, { merge: true });
        
        await loadSavedRoutines(); // Refresh the list
    } catch (error) {
        console.error('Error removing routine:', error);
        alert('Failed to remove exercise.');
    }
};

function addEventListeners() {
    document.querySelectorAll('.log-workout-btn').forEach(button => {
        button.addEventListener('click', () => {
            const day = button.dataset.day;
            if (workoutDayInput) workoutDayInput.value = day;
            if (logWorkoutModal) logWorkoutModal.style.display = 'flex';
        });
    });

    if (logWorkoutForm) {
        logWorkoutForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const workoutData = {
                type: document.getElementById('workoutType').value,
                duration: parseInt(document.getElementById('duration').value),
                calories: parseInt(document.getElementById('calories').value),
                notes: document.getElementById('notes').value
            };

            if (!workoutData.type || isNaN(workoutData.duration) || isNaN(workoutData.calories)) {
                showError("Please fill out all required fields.");
                return;
            }

            await logWorkout(workoutData);
        });
    }

    if (searchExercisesBtn) {
        searchExercisesBtn.addEventListener('click', searchExplorerExercises);
    }
    if (exerciseSearchInput) {
        exerciseSearchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') searchExplorerExercises();
        });
    }

    window.addEventListener('click', (e) => {
        if (e.target === logWorkoutModal) {
            logWorkoutModal.style.display = 'none';
        }
    });

    const closeButton = document.querySelector('.modal .close');
    if (closeButton) {
        closeButton.addEventListener('click', () => {
            if (logWorkoutModal) logWorkoutModal.style.display = 'none';
        });
    }
}

function showError(message) {
    alert(message);
}

async function start() {
    currentUser = await awaitAuthReady();
    if (currentUser) {
        await initWorkoutsPage();
    }
}

document.addEventListener('auth:ready', async ({ detail: { user } }) => {
    currentUser = user;
    await initWorkoutsPage();
});
document.addEventListener('supabase:ready', async ({ detail: { user } }) => {
    currentUser = user;
    await initWorkoutsPage();
});

start();
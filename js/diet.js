// fallow-ignore-file unused-file
import { db, awaitAuthReady } from './firebaseClient.js';
import { doc, getDoc, collection, addDoc, deleteDoc, getDocs, query, where } from 'firebase/firestore';
import { appEnv } from './config.js';

// ========== DOM ELEMENTS ==========
const dailyCaloriesElement = document.getElementById('dailyCalories');
const proteinTargetElement = document.getElementById('proteinTarget');
const carbsTargetElement = document.getElementById('carbsTarget');
const fatsTargetElement = document.getElementById('fatsTarget');

const profileNameElement = document.getElementById('profileName');
const profileAgeElement = document.getElementById('profileAge');
const profileGenderElement = document.getElementById('profileGender');
const profileHeightElement = document.getElementById('profileHeight');
const profileWeightElement = document.getElementById('profileWeight');

const logFoodModal = document.getElementById('logFoodModal');
const closeFoodModal = document.getElementById('closeFoodModal');
const logFoodBtn = document.getElementById('logFoodBtn');
const foodForm = document.getElementById('foodForm');
const foodLogBody = document.getElementById('foodLogBody');

// Dashboard Elements
const calProgressText = document.getElementById('calProgressText');
const calProgressBar = document.getElementById('calProgressBar');
const proteinProgressText = document.getElementById('proteinProgressText');
const proteinProgressBar = document.getElementById('proteinProgressBar');
const carbsProgressText = document.getElementById('carbsProgressText');
const carbsProgressBar = document.getElementById('carbsProgressBar');
const fatsProgressText = document.getElementById('fatsProgressText');
const fatsProgressBar = document.getElementById('fatsProgressBar');

// Recipe Explorer Elements
const recipeSearchInput = document.getElementById('recipeSearchInput');
const dietTypeFilter = document.getElementById('dietTypeFilter');
const maxCaloriesFilter = document.getElementById('maxCaloriesFilter');
const searchRecipesBtn = document.getElementById('searchRecipesBtn');
const recipeSpinner = document.getElementById('recipeSpinner');
const recipeEmptyState = document.getElementById('recipeEmptyState');
const recipeGrid = document.getElementById('recipeGrid');

// ========== STATE ==========
const API_KEY = appEnv.SPOONACULAR_API_KEY || '';
let userProfile = {};
let currentUser = null;

// ========== FOOD LOG ==========
async function loadFoodLog() {
    if (!currentUser) return [];
    try {
        const q = query(collection(db, 'food_logs'), where('userId', '==', currentUser.uid));
        const snap = await getDocs(q);
        return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
        console.error('Error loading food log:', error);
        return [];
    }
}

async function renderFoodLog() {
    if (!foodLogBody) return;
    const log = await loadFoodLog();
    foodLogBody.innerHTML = '';
    
    let sumCal = 0, sumPro = 0, sumCarbs = 0, sumFat = 0;
    
    // Filter for today's logs only
    const today = new Date().toLocaleDateString();
    
    log.forEach(item => {
        const itemDate = new Date(item.createdAt || item.created_at || item.date || Date.now()).toLocaleDateString();
        
        if (itemDate === today) {
            sumCal += (item.calories || 0);
            sumPro += (item.protein || 0);
            sumCarbs += (item.carbs || 0);
            sumFat += (item.fats || 0);
        }
        
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${itemDate}</td>
          <td>${item.mealType || 'General'}</td>
          <td>${item.foodName || item.food_name || '-'}</td>
          <td>${item.calories || 0}</td>
          <td>${item.protein || 0}g</td>
          <td>${item.carbs || 0}g</td>
          <td>${item.fats || 0}g</td>
          <td><button class="delete btn btn-secondary" style="padding:4px 8px; font-size:12px; color:var(--color-error); border-color:var(--color-error);" data-id="${item.id}">Delete</button></td>
        `;
        foodLogBody.appendChild(tr);
    });
    
    updateProgressDashboard(sumCal, sumPro, sumCarbs, sumFat);
}

if (foodLogBody) {
    foodLogBody.addEventListener('click', async e => {
        if (e.target.matches('.delete')) {
            const id = e.target.dataset.id;
            try {
                await deleteDoc(doc(db, 'food_logs', id));
                await renderFoodLog();
            } catch (error) {
                console.error('Error deleting food log:', error);
                alert('Failed to delete food log item.');
            }
        }
    });
}

// ========== MODAL LOGIC ==========
if (logFoodBtn && logFoodModal) {
    logFoodBtn.addEventListener('click', () => {
        logFoodModal.classList.remove('hidden');
    });
}

if (logFoodModal) {
    logFoodModal.addEventListener('click', e => {
        if (e.target === logFoodModal) {
            logFoodModal.classList.add('hidden');
        }
    });
}

if (closeFoodModal && logFoodModal) {
    closeFoodModal.addEventListener('click', () => {
        logFoodModal.classList.add('hidden');
    });
}

if (foodForm) {
    foodForm.addEventListener('submit', async e => {
        e.preventDefault();
        
        const mealType = document.getElementById('mealTypeSelect')?.value || 'Snack';
        const foodName = document.getElementById('foodNameInput')?.value;
        const calories = document.getElementById('caloriesInput')?.value;
        const protein = document.getElementById('proteinInput')?.value;
        const carbs = document.getElementById('carbsInput')?.value;
        const fat = document.getElementById('fatInput')?.value;

        if (!currentUser) return;

        const entry = {
            userId: currentUser.uid,
            mealType: mealType,
            foodName: foodName,
            calories: parseInt(calories, 10) || 0,
            protein: parseInt(protein, 10) || 0,
            carbs: parseInt(carbs, 10) || 0,
            fats: parseInt(fat, 10) || 0,
            createdAt: new Date().toISOString()
        };

        try {
            await addDoc(collection(db, 'food_logs'), entry);
            foodForm.reset();
            if (logFoodModal) logFoodModal.classList.add('hidden');
            await renderFoodLog();
        } catch (error) {
            console.error('Error saving food log:', error);
            alert('Failed to save food log item.');
        }
    });
}

// ========== MACRO CALCULATIONS ==========
// Store calculated targets globally for dashboard updates
let dailyTargets = { cal: 0, carbs: 0, prot: 0, fat: 0 };

function calculateAndDisplayMacros(profile) {
    if (!profile.weight || !profile.height || !profile.age || !profile.gender) return;

    let weightKg = parseFloat(profile.weight);
    if (profile.weightUnit === 'lbs') weightKg *= 0.453592;

    let heightCm = parseFloat(profile.height);
    if (profile.heightUnit === 'inches') heightCm *= 2.54;
    else if (profile.heightUnit === 'feet') heightCm *= 30.48;

    const age = parseInt(profile.age, 10);
    const s = profile.gender.toLowerCase() === 'male' ? 5 : -161;

    const BMR = 10 * weightKg + 6.25 * heightCm - 5 * age + s;
    const actFactor = { '0': 1.4, '1': 1.6, '2': 1.7, '3': 1.8, '4': 2 }[profile.activity] || 1.5;
    const maintenance = BMR * actFactor;

    const carbRatio = 0.4, protRatio = 0.3, fatRatio = 0.3;
    const cal = Math.round(profile.recommended_calories || profile.daily_calories || maintenance);
    const carbsG = Math.round(carbRatio * cal / 4);
    const protG = Math.round(protRatio * cal / 4);
    const fatG = Math.round(fatRatio * cal / 9);

    dailyTargets = { cal, carbs: carbsG, prot: protG, fat: fatG };
}

function updateProgressDashboard(sumCal, sumPro, sumCarbs, sumFat) {
    if (!calProgressBar || !dailyTargets.cal) return;

    // Update Text
    calProgressText.textContent = `${sumCal} / ${dailyTargets.cal} kcal`;
    proteinProgressText.textContent = `${sumPro} / ${dailyTargets.prot} g`;
    carbsProgressText.textContent = `${sumCarbs} / ${dailyTargets.carbs} g`;
    fatsProgressText.textContent = `${sumFat} / ${dailyTargets.fat} g`;

    // Calculate Percentages (Cap at 100% for bar UI)
    const calPct = Math.min((sumCal / dailyTargets.cal) * 100, 100) || 0;
    const proPct = Math.min((sumPro / dailyTargets.prot) * 100, 100) || 0;
    const carbPct = Math.min((sumCarbs / dailyTargets.carbs) * 100, 100) || 0;
    const fatPct = Math.min((sumFat / dailyTargets.fat) * 100, 100) || 0;

    // Update Bars
    calProgressBar.style.width = `${calPct}%`;
    proteinProgressBar.style.width = `${proPct}%`;
    carbsProgressBar.style.width = `${carbPct}%`;
    fatsProgressBar.style.width = `${fatPct}%`;
}

// ========== PROFILE DISPLAY ==========
async function loadAndDisplayProfile() {
    if (!currentUser) return;
    try {
        const snap = await getDoc(doc(db, 'profiles', currentUser.uid));
        if (snap.exists()) {
            userProfile = snap.data();
        } else {
            const local = localStorage.getItem('userProfile');
            if (local) {
                try { userProfile = JSON.parse(local); } catch(e) {}
            }
        }

        if (profileNameElement) profileNameElement.textContent = userProfile.name || '-';
        if (profileAgeElement) profileAgeElement.textContent = userProfile.age || '-';
        if (profileGenderElement && userProfile.gender) {
            profileGenderElement.textContent = userProfile.gender.charAt(0).toUpperCase() + userProfile.gender.slice(1);
        }
        if (profileHeightElement) profileHeightElement.textContent = `${userProfile.height || '-'} ${userProfile.heightUnit || 'cm'}`;
        if (profileWeightElement) profileWeightElement.textContent = `${userProfile.weight || '-'} ${userProfile.weightUnit || 'kg'}`;

        calculateAndDisplayMacros(userProfile);
        // fetchFoodRecommendations(); - Replaced by explorer
    } catch (error) {
        console.error('Error fetching profile:', error);
    }
}

// ========== INTERACTIVE RECIPE EXPLORER ==========
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

function getCachedRecipes(cacheKey) {
    const cached = sessionStorage.getItem(cacheKey);
    if (!cached) return null;

    try {
        const { timestamp, data } = JSON.parse(cached);
        if (Date.now() - timestamp < CACHE_TTL_MS) {
            return data;
        }
        sessionStorage.removeItem(cacheKey); // Expired
    } catch (e) {
        sessionStorage.removeItem(cacheKey);
    }
    return null;
}

function setCachedRecipes(cacheKey, data) {
    const payload = {
        timestamp: Date.now(),
        data: data
    };
    sessionStorage.setItem(cacheKey, JSON.stringify(payload));
}

function debounce(func, wait) {
    let timeout;
    return function(...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), wait);
    };
}

if (searchRecipesBtn) {
    searchRecipesBtn.addEventListener('click', fetchRecipeExplorer);
}
if (recipeSearchInput) {
    recipeSearchInput.addEventListener('input', debounce(() => fetchRecipeExplorer(), 400));
}

async function fetchRecipeExplorer(overrideParams = {}) {
    if (overrideParams instanceof Event) {
        overrideParams = {}; // Ignore the event object when called from event listeners
    }
    if (!recipeGrid) return;
    if (!API_KEY) {
        alert('Missing Spoonacular API key.');
        return;
    }

    recipeGrid.innerHTML = '';
    if (recipeSpinner) recipeSpinner.style.display = 'block';
    if (recipeEmptyState) recipeEmptyState.style.display = 'none';

    // 1. Get targets with safe defaults
    const targets = dailyTargets || { cal: 2000, prot: 120 };

    // 2. Derive single-meal baseline targets with tolerance buffers
    const targetMealCalories = targets.cal ? (targets.cal / 3) : 650;
    const targetMealProtein = targets.prot ? (targets.prot / 3) : 35;

    const defaultMaxCalories = Math.round(targetMealCalories * 1.25);
    const defaultMinCalories = Math.round(targetMealCalories * 0.70);
    const defaultMinProtein = Math.round(targetMealProtein * 0.80);

    // Read UI values if overrideParams is not explicitly provided
    let queryStr = overrideParams?.query !== undefined ? overrideParams.query : (recipeSearchInput?.value.trim() || '');
    let diet = overrideParams?.diet !== undefined ? overrideParams.diet : (dietTypeFilter?.value || userProfile?.dietPreference || '');
    let maxCalUI = overrideParams?.maxCalories !== undefined ? overrideParams.maxCalories : maxCaloriesFilter?.value;

    // UI Transparency: Pre-fill dietTypeFilter if userProfile has a preference and UI is empty
    if (dietTypeFilter && !dietTypeFilter.value && userProfile?.dietPreference) {
        const optionExists = Array.from(dietTypeFilter.options).some(opt => opt.value === userProfile.dietPreference.toLowerCase());
        if (optionExists) {
            dietTypeFilter.value = userProfile.dietPreference.toLowerCase();
            diet = userProfile.dietPreference.toLowerCase();
        }
    }

    // 3. Build API parameters
    const url = new URL('https://api.spoonacular.com/recipes/complexSearch');
    url.searchParams.set('apiKey', API_KEY);
    url.searchParams.set('number', 12);
    url.searchParams.set('addRecipeNutrition', 'true');
    url.searchParams.set('addRecipeInformation', 'true');

    // Handle Search Term vs Random
    if (queryStr) {
        url.searchParams.set('query', queryStr);
    } else {
        url.searchParams.set('sort', 'random');
    }

    // Handle Dietary Preference
    if (diet) url.searchParams.set('diet', diet);

    // Handle Calorie Constraints
    if (maxCalUI) {
        url.searchParams.set('maxCalories', maxCalUI);
    } else {
        url.searchParams.set('minCalories', defaultMinCalories);
        url.searchParams.set('maxCalories', defaultMaxCalories);
    }

    // Handle Protein Constraints
    let minProt = overrideParams?.minProtein !== undefined ? overrideParams.minProtein : defaultMinProtein;
    if (minProt && !overrideParams?.isFallback) {
        url.searchParams.set('minProtein', minProt);
    }

    // Caching layer to save credits
    const cacheKey = `recipes_${queryStr}_${diet}_${maxCalUI || defaultMaxCalories}_${minProt}`;
    
    // 1. Check Cache
    const cachedData = getCachedRecipes(cacheKey);
    if (cachedData) {
        if (recipeSpinner) recipeSpinner.style.display = 'none';
        if (cachedData.length === 0 && recipeEmptyState) recipeEmptyState.style.display = 'block';
        else renderRecipeCards(cachedData);
        return;
    }

    try {
        const res = await fetch(url.toString());
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        
        // 4. Fallback retry if constraints yielded zero results
        if (data.results.length === 0 && !queryStr && !overrideParams?.isFallback) {
            console.warn('Personalized filters yielded 0 results. Retrying with wider bounds...');
            return fetchRecipeExplorer({ query: '', maxCalories: Math.round(defaultMaxCalories * 1.5), isFallback: true });
        }

        const recipes = data.results || [];
        setCachedRecipes(cacheKey, recipes);
        
        if (recipeSpinner) recipeSpinner.style.display = 'none';

        if (recipes.length === 0) {
            if (recipeEmptyState) recipeEmptyState.style.display = 'block';
            return;
        }

        renderRecipeCards(recipes);
    } catch (error) {
        console.error('Failed to fetch personalized recipes:', error);
        if (recipeSpinner) recipeSpinner.style.display = 'none';
        if (recipeEmptyState) recipeEmptyState.style.display = 'block';
    }
}

function renderRecipeCards(recipes) {
    recipes.forEach(r => {
        const nutrients = r.nutrition?.nutrients || [];
        const cal = nutrients.find(n => n.name === 'Calories')?.amount || 0;
        const pro = nutrients.find(n => n.name === 'Protein')?.amount || 0;
        const carbs = nutrients.find(n => n.name === 'Carbohydrates')?.amount || 0;
        const fat = nutrients.find(n => n.name === 'Fat')?.amount || 0;

        const safeRecipe = encodeURIComponent(JSON.stringify({
            name: r.title,
            calories: Math.round(cal),
            protein: Math.round(pro),
            carbs: Math.round(carbs),
            fats: Math.round(fat)
        }));

        const card = document.createElement('div');
        card.className = 'recipe-card card-base';
        card.innerHTML = `
            <div class="recipe-info">
                <h3>${r.title}</h3>
                <div class="badges">
                    <span class="badge badge-cal">${Math.round(cal)} kcal</span>
                    <span class="badge badge-pro">Pro: ${Math.round(pro)}g</span>
                    <span class="badge badge-carb">Carb: ${Math.round(carbs)}g</span>
                </div>
                <div class="recipe-instructions">
                    <img src="${r.image}" alt="${r.title}" class="recipe-image">
                    ${r.readyInMinutes ? `<p>Ready in ${r.readyInMinutes} min</p>` : ''}
                </div>
                <button class="btn btn-primary log-recipe-btn" onclick="window.logRecipeToToday('${safeRecipe}')">Add to Today's Log</button>
            </div>
        `;
        recipeGrid.appendChild(card);
    });
}

// Global function for the inline button
window.logRecipeToToday = async function(safeRecipeStr) {
    if (!currentUser) {
        alert('Please log in first.');
        return;
    }
    
    try {
        const recipeObj = JSON.parse(decodeURIComponent(safeRecipeStr));
        const entry = {
            userId: currentUser.uid,
            mealType: 'Dinner', // Default for auto-logging
            foodName: recipeObj.name,
            calories: recipeObj.calories,
            protein: recipeObj.protein,
            carbs: recipeObj.carbs,
            fats: recipeObj.fats,
            createdAt: new Date().toISOString()
        };
        
        await addDoc(collection(db, 'food_logs'), entry);
        alert(`Successfully logged ${recipeObj.name}!`);
        await renderFoodLog(); // Update dashboard
    } catch (err) {
        console.error('Error auto-logging recipe:', err);
        alert('Failed to log recipe.');
    }
}

// ========== INIT ==========
async function startDietPage() {
    currentUser = await awaitAuthReady();
    if (currentUser) {
        await loadAndDisplayProfile();
        await renderFoodLog();
        fetchRecipeExplorer(); // Pre-load random/default recipes
    }
}

document.addEventListener('auth:ready', async ({ detail: { user } }) => {
    currentUser = user;
    await loadAndDisplayProfile();
    await renderFoodLog(); // Also updates the progress dashboard
    fetchRecipeExplorer(); // Initialize explorer
});
document.addEventListener('supabase:ready', async ({ detail: { user } }) => {
    currentUser = user;
    await loadAndDisplayProfile();
    await renderFoodLog(); // Also updates the progress dashboard
    fetchRecipeExplorer(); // Initialize explorer
});

startDietPage();
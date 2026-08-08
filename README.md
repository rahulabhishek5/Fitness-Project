# Personalised Fitness App - Rep-wise

> A lightweight, AI-powered fitness web application designed for personalized workouts, dynamic diet guidance, and progress-focused tracking.

## Overview

**Personalised Fitness App - Rep-wise** helps users build a comprehensive fitness profile, generates customized workout and meal recommendations, and presents a sleek, responsive dashboard for day-to-day guidance. Built with modern web standards, it leverages external APIs to craft truly bespoke fitness journeys.

## Features

- **Personalized Onboarding**: Tailored data collection including age, height, weight, gender, goals, and dietary preferences.
- **AI-Powered Workouts**: Dynamic workout recommendations based on individual fitness levels and preferred training styles (Powered by API Ninjas).
- **Custom Diet Plans**: Intelligent calorie tracking, macro guidance, and recipe suggestions tailored to user input (Powered by Spoonacular API).
- **Secure Authentication**: Seamless login and registration flows utilizing Firebase Auth.
- **Interactive Dashboard**: A responsive, premium-styled dashboard for reviewing profile data, tracking goals, and planning workouts.
- **Mobile-First Design**: Completely responsive grid layouts that adapt beautifully from 4K desktop displays down to small mobile screens.

## Project Structure

- `index.html` — Landing page and application entry point.
- `login.html` — User authentication and registration.
- `profile-setup.html` — Onboarding flow to collect fitness metrics.
- `dashboard.html` — Central hub for user progress and overview.
- `diet.html` — Calorie tracking and intelligent meal recommendations.
- `workouts.html` — Personalized exercise planning page.
- `js/` — Core application logic (Authentication, API integrations, Form validation).
- `css/` — Shared design system (`base.css`) and page-specific styling.
- `assets/` — Media assets including images, videos, and icons.

## Tech Stack

- **Frontend**: HTML5, Vanilla CSS (Custom Design System, CSS Grid/Flexbox), JavaScript (ES6 Modules).
- **Build Tool**: [Vite](https://vitejs.dev/) for fast local development and optimized production builds.
- **Authentication**: [Firebase Authentication](https://firebase.google.com/products/auth).
- **External APIs**: 
  - [Spoonacular API](https://spoonacular.com/food-api) (Nutrition & Recipes)
  - [API Ninjas](https://api-ninjas.com/) (Workouts & Exercises)

## Setup & Installation

1. **Clone the repository**:
   ```bash
   git clone <your-repo-url>
   cd "Fitness Project"
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure Environment Variables**:
   Copy the example environment file to create your local configuration:
   ```bash
   cp .env.example .env.local
   ```
   Open `.env.local` and fill in your actual API keys:
   - `VITE_SPOONACULAR_API_KEY`
   - `VITE_API_NINJAS_API_KEY`
   - Firebase Configuration Keys

4. **Start the Development Server**:
   ```bash
   npm run dev
   ```
   Open the provided local URL (usually `http://localhost:5173`) in your browser.

## Security Notes

- **Never commit `.env` files**: API credentials must remain local. The `.gitignore` is pre-configured to prevent accidental exposure of your secrets.
- **Production Builds**: Ensure that your hosting provider (e.g., Vercel, Netlify, Firebase Hosting) is configured with the correct environment variables before deployment. Run `npm run build` to generate the optimized static assets in the `dist/` directory.

## License

&copy; 2025 Personalised Fitness App - Rep-wise. All rights reserved.

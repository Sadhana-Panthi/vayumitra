# VayuMitra

**VayuMitra** is a responsive, AI-assisted clean-air companion built for Indian families and neighborhood communities navigating severe winter smog and urban air pollution.

It pairs live atmospheric telemetry and official **CPCB Indian National Air Quality Index (NAQI)** calculations with Gemini-powered household planning, daily family habit tracking, neighborhood pledges, and a context-grounded streaming AI advisor.

---

## Key Features

### 1. Overview & Live City Pulse (`#overview`)
- Clean editorial landing view showing the active city's live **NAQI score**, category, and **best daytime cross-ventilation window**.
- Quick navigation cards to jump straight into air telemetry, tailored planning, or community actions.

### 2. Live Indian NAQI & Ventilation Window (`#monitor`)
- **City Presets & Search**: One-click presets for Delhi, Gurugram, Noida, Lucknow, Kanpur, Patna, Bengaluru, Mumbai, and Kolkata, plus live geocoding search across Indian cities (with alias matching such as `Bangalore` → `Bengaluru` and `Gurgaon` → `Gurugram`).
- **Official CPCB NAQI & GRAP Stages**: Computes sub-indices across **PM2.5, PM10, NO₂, and O₃**, identifies the dominant pollutant, and surfaces actionable **GRAP (Stage I–IV)** advisories.
- **24-Hour PM2.5 Trend & Cleanest Window**: Interactive SVG chart highlighting the cleanest daytime hours for cross-ventilation alongside the CPCB 60 µg/m³ reference line.

### 3. Gemini Tailored Clean-Air Plan (`#plan`)
- Builds a **6-action household plan** using structured JSON output from Gemini (`2 Low-Emission Routines`, `2 Indoor Air Quality Hacks`, `2 Sustainable Swaps`).
- Customizes actions by household size, sensitive members (infants, elderly, asthma/respiratory, pregnant members), commute mode, home air setup, and cooking fuel.
- Estimates realistic **PM2.5 exposure reduction (%)** and **weekly CO₂e avoided (kg/wk)** for each step, with one-click adoption into Family Routines.

### 4. Family Routines & Community Collective (`#collective`)
- **Family Routines**: Track daily completion toggles, habit streaks, and weekly CO₂e impact synced to Cloud Firestore per user.
- **Neighborhood Pledges**: Join or launch local RWA/ward initiatives (`Carpool Pod`, `Zero Leaf Burning`, `RWA Dust Control`, `Clean Commute`) backed by atomic Firestore transactions and strict security rules.
- **Google Sign-In**: Popup-safe authentication flow with account persistence across devices.

### 5. Floating Streaming AI Advisor
- Compact bottom-right emblem button opens a live-grounded **Server-Sent Events (SSE)** chat drawer.
- Grounded in the user's current city NAQI, ventilation window, and household profile, with input sanitization, rate limiting, and prompt-injection detection.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Backend**: Node.js, Express (`server.ts`), Vite middleware in development
- **AI**: `@google/genai` SDK (structured JSON plans & SSE streaming chat)
- **Air & Geo Data**: Open-Meteo Air Quality & Geocoding APIs (proxied & cached server-side)
- **Auth & Database**: Firebase Authentication (Google Sign-In) & Cloud Firestore with rule linting (`@firebase/eslint-plugin-security-rules`)

---

## Getting Started

### Prerequisites
- **Node.js 20+**
- A **Gemini API key**
- A **Firebase project** with Firestore and Google Authentication enabled

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env` and fill in your values:
```bash
cp .env.example .env
```

Required variables in `.env`:
```env
GEMINI_API_KEY="your_gemini_api_key"
APP_URL="http://localhost:3000"
```

### 3. Configure Firebase
Ensure `firebase-applet-config.json` in the project root contains your Firebase web configuration (`apiKey`, `authDomain`, `projectId`, `appId`, `firestoreDatabaseId`) and deploy `firestore.rules` to your Firebase project before production use.

### 4. Run in development
Starts the Express API + Vite dev server on port `3000`:
```bash
npm run dev
```

### 5. Build & run for production
```bash
npm run build
npm start
```

---

## Verification & Tests

Run TypeScript type-checking:
```bash
npm run lint
```

Run pure logic, server helper, and security unit tests:
```bash
npm test
```

Lint Firestore security rules:
```bash
npx eslint firestore.rules
```

---

## Project Structure

```text
├── server.ts                  # Express + Vite server bootstrap
├── server/
│   ├── apiRouter.ts           # API route handlers (/health, /geocode, /air-quality, /plan, /advisor/stream)
│   ├── airQualityService.ts   # Open-Meteo proxy, CPCB NAQI telemetry & TTL caching
│   └── geminiService.ts       # Structured Clean-Air Plan & streaming Advisor AI service
├── firestore.rules            # Cloud Firestore RBAC & field-validation security rules
├── firebase-blueprint.json    # Firestore data model schema
├── index.html                 # HTML entry & metadata
└── src/
    ├── App.tsx                # Multi-page state, auth sync, and Firestore subscriptions
    ├── firebase.ts            # Firebase Auth & Firestore initialization
    ├── types.ts               # Shared TypeScript interfaces
    ├── components/
    │   ├── Header.tsx             # Navigation bar & Google Sign-In trigger
    │   ├── HeroSection.tsx        # Overview hero, live NAQI summary & quick routes
    │   ├── AwarenessQuote.tsx     # Editorial awareness highlight
    │   ├── AirQualityMonitor.tsx  # City search/presets, NAQI telemetry & GRAP advisories
    │   ├── Pm25TrendChart.tsx     # Keyboard- and pointer-interactive 24h PM2.5 SVG chart
    │   ├── CleanAirPlanSection.tsx# Household profile form & 6-step Gemini action plan
    │   ├── CollectiveSection.tsx  # Layout container for routines & neighborhood pledges
    │   ├── FamilyRoutinesCard.tsx # Daily family habit checklist & streak tracker
    │   ├── NeighborhoodPledgesCard.tsx # Filterable community pledges & creation form
    │   ├── AdvisorWidget.tsx      # Floating bottom-right streaming AI advisor drawer
    │   ├── ErrorBoundary.tsx      # React error boundary fallback
    │   └── ResilientImage.tsx     # Graceful image component with fallback
    └── utils/
        ├── naqi.ts                # CPCB NAQI calculator, GRAP & ventilation window logic
        ├── security.ts            # Input sanitization & prompt-injection guardrails
        ├── cache.ts               # Bounded TTL cache & sliding-window rate limiter
        ├── cities.ts              # Indian city presets & alias resolver
        ├── airContext.ts          # Client air-quality payload & error helpers
        ├── seedData.ts            # Deterministic starter routines & neighborhood pledges
        ├── firestoreService.ts    # Firestore CRUD & atomic pledge transactions
        ├── pledgeHelpers.ts       # Starter/live pledge merge helpers
        ├── navigation.ts          # Hash-based page routing
        └── authError.ts           # User-friendly Firebase Auth error mapping
```

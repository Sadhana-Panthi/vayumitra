# VayuMitra

**VayuMitra** is a responsive, AI-assisted clean-air companion built for Indian families and neighborhood communities navigating severe winter smog and urban air pollution.

It pairs live atmospheric telemetry and official **CPCB Indian National Air Quality Index (NAQI)** calculations with Gemini-powered household planning, daily family habit tracking, neighborhood pledges, and a context-grounded streaming AI advisor.

---

## Problem → Solution

| Problem faced by Indian households in winter smog | How VayuMitra addresses it |
| --- | --- |
| Raw AQI numbers don't tell families *what to do* | Official CPCB NAQI + GRAP stage → three concrete advisories per stage |
| Opening windows at the wrong hour pulls smog indoors | 24h PM2.5 forecast → cleanest 3-hour daytime **ventilation window** |
| Generic advice ignores infants, elders, asthma, cooking fuel | Gemini plan grounded in live telemetry **and** the household profile |
| Good intentions fade after a day | Family routines with daily check-offs, streaks, and CO₂e totals |
| One home can't clean a ward's air | Neighborhood pledges (carpool pods, zero leaf burning, RWA dust control) |
| Questions come up in the moment | Streaming AI advisor grounded in the current city's NAQI |

---

## Key Features

### 1. Overview & Live City Pulse (`#overview`)
- Clean editorial landing view showing the active city's live **NAQI score**, category, and **best daytime cross-ventilation window**.
- Quick navigation cards to jump straight into air telemetry, tailored planning, or community actions.

### 2. Live Indian NAQI & Ventilation Window (`#monitor`)
- **City Presets & Search**: One-click presets for Delhi, Gurugram, Noida, Lucknow, Kanpur, Patna, Bengaluru, Mumbai, and Kolkata, plus live geocoding search across Indian cities (with alias matching such as `Bangalore` → `Bengaluru` and `Gurgaon` → `Gurugram`).
- **CPCB NAQI & GRAP Stages**: Applies the official CPCB breakpoints to **PM2.5, PM10, NO₂, and O₃**, identifies the dominant pollutant, and surfaces actionable **GRAP (Stage I–IV)** advisories. CPCB publishes NAQI on 24-hour/8-hour averages; VayuMitra applies the same breakpoints to the latest hourly readings, so the score is an *indicative real-time* NAQI.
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
- **Node.js 22.18+** (runs the TypeScript server natively)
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

| Command | What it checks |
| --- | --- |
| `npm run lint` | Strict TypeScript (`tsc --noEmit`) + Firestore security-rule lint |
| `npm run format:check` | Prettier formatting |
| `npm test` | Unit, API-integration, and accessibility tests (`node:test` via `tsx`) |
| `npm run test:coverage` | Same suite with Node's built-in coverage report |
| `npm run check` | Everything above plus the production build (also run in GitHub Actions CI) |

Test coverage includes:
- **Domain logic** – CPCB sub-index breakpoints, NAQI categories, GRAP boundaries, ventilation window, day-accurate habit streaks, date boundaries.
- **Upstream integration** – Open-Meteo parsing, caching, retry on 5xx, and alias-aware geocoding with a mocked `fetch`.
- **Security** – request-body validators, prompt-injection detection, input sanitization, safe error mapping, Firestore rule invariants.
- **API integration** – the real Express app on an ephemeral port: validation errors, security headers, 413/400 handling, per-client rate limiting.
- **Accessibility** – components rendered with `react-dom/server` and asserted for labelled controls, named buttons, `aria-pressed`/`aria-expanded`/`aria-current` states, and live regions.

---

## Security

- **Trust-boundary validation**: every JSON body sent to the AI endpoints is type-checked, enum-checked, range-clamped, and newline-collapsed (`server/requestValidation.ts`) before it can reach a prompt.
- **Prompt-injection defense**: pattern-based blocking plus `<untrusted_user_question>` delimiting in the system prompt.
- **No secret or internals leakage**: the Gemini key stays server-side; upstream errors are logged server-side and mapped to generic client messages (`server/httpError.ts`).
- **Content-Security-Policy** in production (no inline scripts, `object-src 'none'`), plus Firestore rules binding the stored email to the signed-in account.
- **Abuse limits**: per-client sliding-window rate limits on AI and data endpoints (`trust proxy` set for Cloud Run), 64 KB JSON body cap, upstream timeouts with bounded retries.
- **Headers**: `nosniff`, strict referrer policy, restrictive `Permissions-Policy`, `Cross-Origin-Opener-Policy`, HSTS in production, `no-store` on API responses.
- **Firestore rules**: default-deny, verified-email writes, owner-only PII, `hasOnly` field allow-lists, server timestamps, and atomic supporter counters (see `security_spec.md`).
- **Privacy**: Firestore error logs exclude user email and provider data.

## Efficiency

- Route-level code splitting (`React.lazy`) with idle prefetch; Firebase and React in long-lived vendor chunks.
- Immutable 1-year caching for hashed assets; `no-cache` for `index.html`.
- Server-side TTL caches for geocoding (15 min) and air quality (5 min); one shared Gemini client.
- Advisor streams are aborted when the drawer closes or the browser disconnects (no wasted tokens); stale air-quality requests are cancelled on city switch.
- Generated plans persist across page switches, and identical plan requests are served from a 10-minute server cache instead of a new Gemini call.
- The pledge feed is capped and only re-reads joined state for pledges that actually changed.
- Profile edits are debounced into a single Firestore write; chart geometry is memoized.
- Vite is imported only in development, so production starts without the build toolchain.

## Accessibility

- Skip-to-content link, focus moved to the page on navigation, visible `focus-visible` rings on every control.
- Keyboard-explorable PM2.5 chart (arrows / Home / End / Esc) with a screen-reader text summary and live readout.
- Advisor drawer closes on `Esc` and returns focus to its launcher; the conversation is an `aria-live` log.
- All inputs labelled; toggle buttons expose `aria-pressed`; loading states announce via `role="status"`; errors via `role="alert"`.
- Honors `prefers-reduced-motion`.

---

## Project Structure

```text
├── server.ts                  # Bootstrap: static assets (prod) or Vite middleware (dev)
├── server/
│   ├── app.ts                 # Express app factory: security headers, body limits, error handler
│   ├── apiRouter.ts           # API routes (/health, /geocode, /air-quality, /plan, /advisor/stream) + rate limits
│   ├── requestValidation.ts   # Trust-boundary validators for AI request bodies
│   ├── httpError.ts           # Client-safe HttpServiceError + sendError helper
│   ├── cache.ts               # Bounded LRU/TTL cache & sliding-window rate limiter
│   ├── airQualityService.ts   # Open-Meteo proxy, CPCB NAQI telemetry & TTL caching
│   └── geminiService.ts       # Structured Clean-Air Plan & streaming Advisor AI service
├── test/fixtures.ts           # Shared telemetry/profile fixtures for tests
├── firestore.rules            # Cloud Firestore RBAC & field-validation security rules
├── firebase-blueprint.json    # Firestore data model schema
├── index.html                 # HTML entry & metadata
└── src/
    ├── App.tsx                # Page composition, lazy routes, and Firestore subscriptions
    ├── constants.ts           # Single source of truth for enums & limits (types derive from it)
    ├── firebase.ts            # Firebase Auth & Firestore initialization
    ├── types.ts               # Shared TypeScript interfaces
    ├── hooks/                 # useAirQuality, useAdvisorStream, useAuthSession, useHashNavigation, useDebouncedCallback
    ├── components/
    │   ├── Header.tsx             # Navigation bar & Google Sign-In trigger
    │   ├── HeroSection.tsx        # Overview hero, live NAQI summary & quick routes
    │   ├── AwarenessQuote.tsx     # Editorial awareness highlight
    │   ├── AirQualityMonitor.tsx  # NAQI telemetry, ventilation window & GRAP advisories
    │   ├── CityPicker.tsx         # City search & one-click Indian city presets
    │   ├── Pm25TrendChart.tsx     # Keyboard- and pointer-interactive 24h PM2.5 SVG chart
    │   ├── CleanAirPlanSection.tsx# Plan generation, category filters & results
    │   ├── HouseholdProfileFields.tsx # Household size, commute, air setup, fuel & sensitive members
    │   ├── RecommendationCard.tsx # One plan step with impact metrics & adopt action
    │   ├── CollectiveSection.tsx  # Layout container for routines & neighborhood pledges
    │   ├── FamilyRoutinesCard.tsx # Daily family habit checklist & streak tracker
    │   ├── NeighborhoodPledgesCard.tsx # Filterable community pledges & creation form
    │   ├── AdvisorWidget.tsx      # Floating bottom-right streaming AI advisor drawer
    │   ├── ErrorBoundary.tsx      # React error boundary fallback
    │   └── ResilientImage.tsx     # Graceful image component with fallback
    └── utils/
        ├── naqi.ts                # CPCB NAQI calculator, GRAP & ventilation window logic
        ├── security.ts            # Input sanitization & prompt-injection guardrails
        ├── dates.ts               # Local-calendar date helpers for streaks
        ├── cities.ts              # Indian city presets & alias resolver
        ├── airContext.ts          # Client air-quality payload & error helpers
        ├── seedData.ts            # Deterministic starter routines & neighborhood pledges
        ├── firestoreService.ts    # Firestore CRUD & atomic pledge transactions
        ├── pledgeHelpers.ts       # Starter/live pledge merge helpers
        ├── routines.ts            # Shared routine toggle/streak & summary logic
        ├── sse.ts                 # Server-Sent Events stream parser
        ├── api.ts                 # JSON fetch helpers with user-facing errors
        ├── profile.ts             # Household profile helpers
        ├── navigation.ts          # Hash-based page routing
        └── authError.ts           # User-friendly Firebase Auth error mapping
```

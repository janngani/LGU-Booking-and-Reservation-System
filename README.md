# Bulan Community Multi-Purpose Hall Reservation System

Official reservation and venue scheduling portal for the **Bulan Community Multi-Purpose Hall** (Municipality of Bulan, Sorsogon). Built for public school representatives, school heads/coordinators, and LGU hall administrators to manage school event bookings, availability, and facility resources.

## Features

- **Role-Separated Portals**
  - **Public Portal:** Hall overview, facility inventory, public availability calendar, event guidelines, and account sign-in/registration.
  - **Student / School Representative Portal:** Submit hall reservation requests with automatic time-conflict validation, track booking status, and view LGU remarks.
  - **School Head / Coordinator Portal:** Review and endorse pending reservation requests from their assigned school, submit coordinator requests, and track school bookings.
  - **LGU Admin / Hall Manager Portal:** Executive dashboard metrics, approve/reject requests with remarks, master calendar management, and live hall facility/equipment editor.
- **Real-Time Availability & Conflict Prevention:** Live synchronization via Cloud Firestore ensures overlapping time slots on the same date cannot be double-booked.
- **Role-Based Access Control:** Enforced both in client routing and server-side through `firestore.rules` with email verification and PII isolation (`publicSchedule` vs. `reservations`).
- **Local Fallback Mode:** Built-in `localStorage` fallback store for offline/demo credential testing when Firebase auth is not active.

## Tech Stack

- **Frontend:** Vanilla JavaScript (ES Modules), HTML5, Modular CSS (`tokens.css`, `base.css`, `layout.css`, `components.css`)
- **Build Tool:** Vite 8
- **Backend & Database:** Firebase Authentication (Google Sign-In & Email/Password) & Cloud Firestore
- **Security & Validation:** Firestore Security Rules (`firestore.rules`), TypeScript (`tsc --noEmit` with `allowJs`), ESLint (`@firebase/eslint-plugin-security-rules`)

## Project Structure

```text
├── firebase-applet-config.json   # Firebase Web SDK & Firestore database config
├── firebase-blueprint.json       # Entity schemas and Firestore collection map
├── firestore.rules               # Hardened Firestore security rules
├── index.html                    # SPA entry HTML
├── package.json
├── vite.config.ts
└── src/
    ├── config/                   # Domain constants & Firebase initialization
    ├── services/                 # Auth, Firestore listeners, facilities, state
    ├── components/               # Portal shell, calendar, modals, forms, toasts
    ├── pages/
    │   ├── public/               # Landing, auth, public calendar, guidelines
    │   ├── student/              # Student home, calendar, reserve, my bookings
    │   ├── coordinator/          # Coordinator overview, endorsements, bookings
    │   └── admin/                # Admin dashboard, requests, calendar, facilities
    ├── styles/                   # Design tokens, base, layout, and component CSS
    ├── utils/                    # Date helpers, DOM utilities, validators
    ├── router.js                 # Role-guarded client-side hash router
    └── main.js                   # Application entry point
```

## Getting Started

### Prerequisites

- Node.js 22+ (or Node 24 LTS)
- A Firebase project with **Cloud Firestore** and **Authentication** (**Google** and **Email/Password** providers) enabled

### Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure `/firebase-applet-config.json` with your Firebase project credentials and `"firestoreDatabaseId"` (typically `"(default)"`).
3. Publish `/firestore.rules` to your Firebase project's Firestore Rules tab.
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Build for production:
   ```bash
   npm run build
   ```

## Deploying to Vercel

1. Push the repository to GitHub and import it into Vercel (Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`).
2. In Firebase Console → **Authentication → Settings → Authorized domains**, add your Vercel deployment domain (e.g., `your-app.vercel.app`).

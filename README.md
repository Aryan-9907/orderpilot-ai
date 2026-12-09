# OrderPilot AI

**PromptWars RU · Challenge 1: Autonomous Systems**

OrderPilot is an AI sales operator for small Instagram clothing sellers. It can answer product questions from the seller's catalogue, check stock and delivery rules, apply discount policy, create and update orders, and escalate requests that need a person. The seller can review conversations, inventory, orders, and business metrics in one workspace.

## Challenge fit

The challenge asks for an AI system that completes multi-step tasks, makes decisions, uses tools, and adapts to changing information. OrderPilot applies that loop to a clothing order:

1. Read the customer message and the current seller workspace.
2. Call catalogue, inventory, pricing-policy, and order tools as needed.
3. Use tool results to decide whether to answer, offer an allowed price, create an order, or hand off to the seller.
4. Persist seller-side changes and show the tool activity in the inbox.

The agent uses an allowlisted set of tools and deterministic policy checks for stock, order status, and price floors. Gemini chooses the next step; application code validates and applies the business operation. Human takeover is available for exceptions.

## Product capabilities

- **Seller inbox:** multi-turn customer conversations, AI/human handoff, deal closing, activity logs, and order-linked chats. Messages are entered by the seller for the customer simulation; no fixed challenge prompts are shown.
- **Catalogue and inventory:** product variants, stock, pricing floors, delivery availability, and up to five compressed product photos.
- **Order operations:** create and update orders with validated status transitions and stock changes.
- **Seller controls:** store settings, discount campaigns, low-stock alerts, insights, CSV/PDF export, and a read-only business assistant.
- **Overview:** sales summaries, daily revenue, order-status distribution, recent orders, and product performance.
- **Demo mode:** synthetic sample data for evaluation without signing in. Signed-in seller accounts start with an empty workspace.

## Screenshots

These screenshots were captured from the running app in demo mode; names, products, and order metrics shown are synthetic demo data.

### Landing page

![OrderPilot landing page](docs/screenshots/landing-page.png)

### Seller overview

![Seller overview with sales and order-status charts](docs/screenshots/seller-overview.png)

### Seller inbox

![Seller inbox showing catalogue-aware customer conversation](docs/screenshots/seller-inbox.png)

## Architecture

| Area | Implementation |
| --- | --- |
| UI | React 19, Vite, Lucide icons, responsive CSS |
| Authentication | Firebase Authentication (Google and email/password) |
| Seller persistence | Firebase Realtime Database at `/sellers/{uid}` |
| AI | Gemini through server-side Netlify Functions |
| Local development | Vite middleware serves the Netlify function routes |
| Tests | Vitest unit and service tests |

The browser sends Firebase ID tokens to the server functions. The functions verify each token with Firebase before calling Gemini. Seller data is scoped in Realtime Database rules to the authenticated user's UID. Local browser storage is an offline cache, not a cross-device backup.

## Quick start

Requirements: Node.js 20 or newer and npm.

```bash
npm install
cp .env.example .env
# Fill in the local values described below.
npm run dev
```

The customer demo works without credentials. Firebase login and seller persistence require Firebase configuration. Gemini-backed features also require a server-side Gemini key.

### Environment variables

Copy `.env.example` to `.env` and configure:

| Variable | Where | Purpose |
| --- | --- | --- |
| `VITE_FIREBASE_API_KEY` | Browser config and server | Firebase web app config and ID-token verification |
| `VITE_FIREBASE_AUTH_DOMAIN` | Browser | Firebase Authentication |
| `VITE_FIREBASE_PROJECT_ID` | Browser and server | Firebase project identifier |
| `VITE_FIREBASE_DATABASE_URL` | Browser | Realtime Database endpoint |
| `VITE_FIREBASE_STORAGE_BUCKET` | Browser | Firebase web app config |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Browser | Firebase web app config |
| `VITE_FIREBASE_APP_ID` | Browser | Firebase web app config |
| `VITE_FIREBASE_MEASUREMENT_ID` | Browser, optional | Firebase Analytics |
| `GEMINI_API_KEY` | Server only | Primary Gemini API key; never prefix with `VITE_` |
| `GEMINI_API_KEY_FALLBACK` | Server only, optional | Secondary key tried after primary-key request failure |

Firebase web configuration is public client configuration. Service-account keys, personal tokens, and `GEMINI_API_KEY` are secrets and must stay out of source control. `.gitignore` excludes `.env*` while allowing the placeholder-only `.env.example`.

### Firebase setup

1. Create/register a Firebase project and web app. Enable Google and Email/Password in Authentication, and authorize `localhost` plus the deployed domain.
2. Create a Realtime Database and set its URL in `VITE_FIREBASE_DATABASE_URL`.
3. Deploy the UID-scoped rules in `database.rules.json`:

   ```bash
   npx --yes firebase-tools login
   npx --yes firebase-tools deploy --only database --project YOUR_FIREBASE_PROJECT_ID
   ```

4. Set `GEMINI_API_KEY` as a Netlify function environment variable. For local development, put it in `.env` only. Restart Vite after changing environment variables.

Optionally set `GEMINI_API_KEY_FALLBACK` in the same private environment. Gemini endpoints try the primary key first and then the distinct fallback key. If both fail, customer inbox turns use the local policy engine. The read-only assistant reports that Gemini is unavailable because it has no local analytics-language model.

On a database permission/network failure, the app keeps changes in the current browser's per-UID cache and retries when it reconnects. Verify sync by signing in and checking the workspace status indicator.

## Quality checks

```bash
npm test
npm run build
```

Tests cover catalogue lookup, pricing policy, inventory/order workflows, analytics, seller cache, local fallback behavior, agent tools, and endpoint authentication. The rate limiter is in-memory and best-effort per serverless instance; production abuse control should use a shared rate-limit store and monitoring. No automated end-to-end browser or live Firebase test is currently configured.

## Accessibility and safety

The app uses semantic forms and buttons, labels for inputs, accessible names for icon controls, live regions for conversation/status updates, and responsive layouts. Keyboard-only and screen-reader checks should be included in release review. The agent receives seller data needed to handle the conversation; do not use real customer data in public demos. Do not rely on the model alone for stock, order, or discount decisions: those are checked in application tools.

## Netlify deployment

`netlify.toml` configures `npm run build`, `dist`, and `netlify/functions`. Add all required `VITE_FIREBASE_*` values in the site build environment and `GEMINI_API_KEY` plus optional `GEMINI_API_KEY_FALLBACK` in the function environment. Keep both Gemini keys server-only. Firebase, Gemini, and Netlify each have their own quotas and terms.

## Repository map

```text
src/pages/       Seller and demo screens
src/services/    Catalogue, order, policy, analytics, and agent logic
src/context/     Authentication, routing, seller state, persistence
src/firebase/    Firebase app and environment configuration
netlify/functions/  Authenticated Gemini endpoints
tests/           Unit and security-focused tests
database.rules.json  Per-seller Realtime Database access rules
```

# OrderPilot AI

Autonomous AI sales employee for Instagram clothing businesses — built with React, Vite, Firebase (Google Auth + Realtime Database), Netlify Functions, and `@google/genai` (`gemini-3.8-flash`).

## Key Features

- **Unified Design System (`orderpilot-design`)**: Cohesive blue SaaS design language across Landing Page, Login, and Seller Workspace with light mode default, opt-in dark mode toggle, dotted-grid backdrop, sliding top-navigation indicator pill, and accessible modals.
- **Authenticated Gemini APIs**: The Netlify functions use server-side `GEMINI_API_KEY`, verify Firebase ID tokens, and apply a best-effort per-instance request limit. The customer demo uses the labeled offline policy fallback; seller Gemini requests require sign-in.
- **Interactive Customer Inbox (`src/pages/InboxPage.jsx`)**: Multi-turn Instagram DM simulation, catalogue-backed product cards, Human Takeover / Hand back to AI, deal closing, per-conversation activity, and seller alerts. Customer messages are entered manually so the inbox stays tied to the seller's own catalogue and policies.
- **Seller Workspace**: Overview KPIs, Products & Inventory with minimum selling prices, recommended and code-only discount campaigns, Orders linked to their originating conversations, date-filtered Insights with CSV/PDF export, and a Gemini-only read-only business assistant with agent activity logs.
- **New seller accounts**: Firebase-backed accounts start with empty business data. Demo mode retains sample products and offers for testing.

## Local Development

```bash
npm install
npm run dev
```

For local Gemini conversations, create a Gemini API key and put it in `.env` as `GEMINI_API_KEY` (never use a `VITE_` prefix). Configure Firebase as described below, then sign in: both Gemini functions require a verified Firebase ID token. `npm run dev` serves the website and its local middleware for `/.netlify/functions/agent` and `/.netlify/functions/assistant`. Without a signed-in Firebase account, the customer demo uses the labeled offline fallback and the business assistant remains unavailable.

Never paste API keys into source files, commits, or chat. If a key has been shared, revoke it and create a replacement before use.

## Firebase Setup

1. Create a Firebase project on the **Spark (no-cost) plan** and register a Web App. A billing account is not needed for Spark. Copy the Web App configuration into a local `.env` using the `VITE_FIREBASE_*` names from `.env.example`.
2. In Firebase Authentication, enable Google and Email/Password as sign-in providers and add `localhost` plus the deployed website domain to Authorized domains. The Login page supports Google sign-in and email sign-in/account creation.
3. Create a Firebase Realtime Database and set `VITE_FIREBASE_DATABASE_URL` to its database URL. Deploy the included owner-only rules:

   ```bash
   npx --yes firebase-tools login
   npx --yes firebase-tools deploy --only database
   ```

   The rules allow each signed-in seller to read and write only `sellers/{their-auth-uid}`. New accounts start empty; create products and campaigns yourself. Demo sample data is separate and remains available without signing in.

   If Realtime Database is unavailable after sign-in, seller changes are saved in browser storage for that Firebase UID and retried on reconnect or the next sign-in. This fallback is specific to that browser/device, is not encrypted, and does not sync across devices until Realtime Database is available.
4. Add `GEMINI_API_KEY` as a server-side environment variable in Netlify for deployment; set it in local `.env` only for local development. The backend also needs `VITE_FIREBASE_API_KEY` to verify sign-in tokens. `VITE_FIREBASE_MEASUREMENT_ID` is optional and enables Firebase Analytics in supported browsers. Restart the dev server after changing `.env`, then use the Login page’s Google or email sign-in to verify authentication and Realtime Database sync.

Firebase Spark includes limited no-cost Realtime Database usage. Quotas are shared at project level and may change; check the [official Firebase pricing page](https://firebase.google.com/pricing). Gemini API and Netlify function usage have separate quotas and terms; Firebase Spark does not make those services free.

To get setup help, provide the Firebase project ID, Web App config values (`apiKey`, `authDomain`, `projectId`, `databaseURL`, `storageBucket`, `messagingSenderId`, and `appId`), and the domain(s) that should be authorized. These client configuration values are not service-account credentials; never send a service-account JSON/private key, OAuth client secret, Gemini API key, or account password. You can also keep the config private by entering it directly in your local `.env` and sharing only setup errors.

## Testing & Build

```bash
npm test
npm run build
```

The Vitest suite covers catalogue lookup, inventory and order workflows, pricing policy, analytics, local-agent behavior, seller-cache persistence, Gemini tool execution, and endpoint authentication/security.

## Data and Security

- Firebase Authentication handles Google and email sign-in. Seller workspace data is stored in Realtime Database at `/sellers/{uid}`; the database rules allow each authenticated UID to access only its matching seller node.
- The browser keeps a local per-UID cache and retries pending writes when the connection returns. Browser cache is device-specific and should not be treated as a backup.
- Gemini API keys stay in Netlify's server environment. The functions verify Firebase ID tokens before invoking Gemini and bound request sizes, conversation history, and per-instance request rates. The in-memory rate limit is best-effort and resets when a function instance restarts.
- Firebase web configuration is public client configuration, not a secret. Never put service-account credentials or `GEMINI_API_KEY` in browser variables or source control.
- Customer demo data is synthetic sample content. Seller accounts start with an empty workspace; sample inbox prompts are not shown in the seller inbox.

## Netlify Deployment

Configured via `netlify.toml`:
- Build command: `npm run build`
- Publish directory: `dist`
- Functions directory: `netlify/functions` (`esbuild` bundler)
- Set `GEMINI_API_KEY` and the required `VITE_FIREBASE_*` environment variables in Netlify Site Settings. Keep `GEMINI_API_KEY` server-only. Firebase Spark, Gemini, and Netlify are separate services with independent limits.

# OrderPilot AI

Autonomous AI sales employee for Instagram clothing businesses — built with React, Vite, Firebase (Google Auth + Cloud Firestore), Netlify Functions, and `@google/genai` (`gemini-3.8-flash`).

## Key Features

- **Unified Design System (`orderpilot-design`)**: Cohesive blue SaaS design language across Landing Page, Login, and Seller Workspace with light mode default, opt-in dark mode toggle, dotted-grid backdrop, sliding top-navigation indicator pill, and accessible modals.
- **Netlify Serverless Gemini Agent (`netlify/functions/agent.mjs`)**: Server-side `gemini-3.8-flash` agent wired to 9 controlled tools (`search_products`, `check_inventory`, `get_product_price`, `check_delivery_availability`, `get_discount_policy`, `evaluate_bargain`, `recommend_similar_products`, `create_order`, `escalate_to_human`) with an explicitly labeled deterministic local fallback when offline or without `GEMINI_API_KEY`.
- **Interactive Customer Inbox (`src/pages/InboxPage.jsx`)**: Multi-turn Instagram DM simulation, cloth photo cards inside AI replies, quick-test scenario chips (Scenarios 1, 2, 3), Human Takeover / Hand back to AI, live `Show Logs` drawer, and instant WhatsApp Seller Alerts.
- **Complete Seller Workspace**: Overview KPIs & SVG charts, Products & Inventory CRUD with per-item minimum selling prices and market-price discounts, Inbox deal management and per-conversation logs, seller-managed AI discount campaigns, Orders, WhatsApp Seller Alerts, Business Insights, and live Policy/AI Settings.

## Local Development

```bash
npm install
npm run dev
```

For real Gemini conversations locally, create a new Gemini API key in Google AI Studio, put it in `.env` as `GEMINI_API_KEY` (never use a `VITE_` prefix), then run `npx netlify-cli dev --offline --port 8888`. Open the local URL printed by Netlify; this serves both the Vite website and `/.netlify/functions/agent`. `npm run dev` alone serves the UI and uses the labeled offline policy fallback because it does not run Netlify Functions.

Never paste API keys into source files, commits, or chat. If a key has been shared, revoke it and create a replacement before use.

## Firebase Setup

1. Create a Firebase project and register a Web App. Copy its public Web App configuration into a local `.env` using the `VITE_FIREBASE_*` names from `.env.example`.
2. In Firebase Authentication, enable Google as a sign-in provider and add `localhost` plus the deployed website domain to Authorized domains.
3. Create a Cloud Firestore database, then deploy the included owner-only rules:

   ```bash
   firebase login
   firebase use --add
   firebase deploy --only firestore:rules
   ```

   The rules allow each signed-in seller to read and write only `sellers/{their-auth-uid}`.
4. Restart the dev server after changing `.env`. Use the Login page’s Google button to verify sign-in and Firestore sync.

To help configure Firebase, provide the Firebase project ID, Web App config values (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, and `appId`), and the domain(s) that should be authorized. These client configuration values are not service-account credentials; never send a service-account JSON/private key, OAuth client secret, or account password. You can also keep the config private by entering it directly in your local `.env` and sharing only setup errors.

## Testing & Build

```bash
npm test
npm run build
```

## Netlify Deployment

Configured via `netlify.toml`:
- Build command: `npm run build`
- Publish directory: `dist`
- Functions directory: `netlify/functions` (`esbuild` bundler)
- Set `GEMINI_API_KEY` and `VITE_FIREBASE_*` environment variables in Netlify Site Settings. Keep `GEMINI_API_KEY` server-only.

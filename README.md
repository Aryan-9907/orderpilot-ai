# OrderPilot AI 🛍️🤖

**Autonomous AI Sales Assistant for Instagram and WhatsApp Sellers**

Built for **PromptWars RU · Challenge 1: Autonomous Systems**

![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-7-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Auth%20%2B%20Realtime%20Database-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)
![Gemini](https://img.shields.io/badge/Google-Gemini-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white)
![Netlify](https://img.shields.io/badge/Netlify-Functions-00C7B7?style=for-the-badge&logo=netlify&logoColor=white)

---

## About This Project

**OrderPilot AI** is designed for small businesses selling through Instagram and WhatsApp conversations, across product categories. It helps manage the path from a customer's question to an order: check a catalogue and stock, apply seller-defined pricing rules, create or update an order, and hand a conversation to a person when needed.

The current prototype uses a simulated customer inbox and mock WhatsApp alerts; direct Instagram Messaging and WhatsApp Business API connections are not implemented yet. The project addresses the PromptWars RU **Challenge 1: Autonomous Systems** problem statement: build an AI system that completes multi-step tasks, makes decisions, interacts with tools, and adapts to changing information. Gemini chooses and sequences actions; application tools enforce stock, order, and pricing rules before changes are applied. Sellers can review conversations and take over at any time.

The app is built with React and Vite, Firebase Authentication and Realtime Database, Gemini, and Netlify Functions.

---

## ✨ Features

- 🤖 Multi-step AI agent for customer conversations
- 🧰 Catalogue, inventory, pricing-policy, and order tools
- 📦 Product variants, stock tracking, and order management
- 🖼️ Upload up to five compressed product photos
- 🧑‍💼 Human takeover and conversation escalation
- 🏷️ Seller-controlled discount campaigns and price floors
- 📊 Sales overview, order-status charts, and business insights
- 💬 Seller inbox with conversation activity and order-linked chats
- 🔔 Low-stock and seller notifications
- 🧠 Read-only Gemini business assistant
- 🔐 Firebase Authentication and per-seller Realtime Database rules
- 📴 Browser cache and local policy-based inbox fallback
- 🌙 Responsive workspace with light and dark themes
- ⌨️ Keyboard-operable dialogs with focus trapping and focus restoration
- 🎨 WCAG AA contrast checks for core light and dark theme text colors
- 🧪 Unit and security-focused tests

---

## The Problem

Small sellers often manage product questions, availability checks, bargaining, delivery details, and order capture through chats. Doing each step manually can make quick, consistent replies difficult while keeping stock and prices accurate across conversations.

### Problem evidence

These published figures show broad demand for messaging-based business interactions. They are market context, **not measurements of OrderPilot's impact**:

- A 2026 global survey reports **73.3%** of consumers prefer messaging to communicate with businesses, and **72.4%** say they are more likely to purchase from a brand that offers messaging. It surveyed **11,056 adults across 22 markets**; the research was commissioned by Meta and conducted by Kantar. [Report and methodology](https://whatsappbusiness.com/resources/resource-library/state-of-business-messaging/)
- A 2024 Meta/Bain report estimates **65 million+ small businesses** and about **5 million online SMB sellers** in India, indicating a large opportunity to make digital selling more accessible. [Report PDF](https://about.fb.com/wp-content/uploads/2024/05/Win-With-Conversations-Report_2024.pdf)

These findings are self-reported or market estimates; they do not establish that AI or messaging alone increases sales.

## The Solution

Built for the PromptWars RU **Challenge 1: Build an AI Agent That Gets Things Done**, OrderPilot demonstrates this multi-step seller workflow:

1. Read the customer message and current seller data.
2. Decide which catalogue, stock, discount, or order tools are needed.
3. Use tool results to answer, offer an allowed price, create or update an order, or escalate to the seller.
4. Save workspace changes and show the action history to the seller.

Gemini handles language and next-step decisions. Deterministic application tools validate stock, order transitions, and price floors before applying operations. The seller can take over at any time.

### Chosen vertical and assumptions

- **Vertical:** PromptWars RU Challenge 1, Autonomous Systems. The seller support workflow is the persona used to demonstrate an agent that plans, calls tools, applies verified changes, and escalates exceptions.
- **Catalogue:** Sellers maintain their product names, categories, prices, stock, and policies. The agent uses that catalogue rather than assuming a particular product industry.
- **Order safety:** The customer must provide required order details and explicitly confirm before the order tool can create an order. The seller configures valid delivery areas and discount limits.
- **Channel scope:** Instagram and WhatsApp conversations are represented by a prototype inbox and mock notifications. The app does not connect to live Instagram or WhatsApp accounts or send messages to customers.
- **Evaluation scope:** Demo records are synthetic. No claim is made that the prototype has reduced response times or increased sales; those outcomes require real channel integrations and seller trials.

## Problems Addressed and Prototype Evidence

| Seller problem | OrderPilot behavior | Evidence in this project |
| --- | --- | --- |
| Repeatedly checking products and variant availability | Catalogue and inventory tools search the seller workspace | Catalogue and agent-tool tests |
| Risk of quoting an unauthorized discount | Policy tools enforce campaign rules and product price floors | Policy and agent-tool tests |
| Converting a conversation into an order | Order tools validate details, transitions, and stock changes | Order-workflow tests |
| Losing track of agent actions | Tool activity and order-linked chats are shown in the workspace | Inbox prototype and agent-tool tests |
| Exceptions need a person | Seller takeover and agent escalation are supported | Inbox workflow |
| Gemini or network failure interrupts chat | Seller cache plus local policy-based customer-agent fallback | Seller-cache and local-agent tests |

### Measured results

- **79 automated tests pass across 13 test files** (`npm test`); coverage includes service workflows, request payload minimization, endpoint input boundaries, database ownership rules, theme contrast, and the Vercel adapter.
- **Production build succeeds** (`npm run build`).
- Business outcomes such as response-time reduction, conversion lift, revenue, and customer satisfaction have **not been measured**. They require live channel integration and evaluation with real sellers.

---

## 📸 Screenshots

Screenshots are from the running application in demo mode. Names, products, and figures shown are synthetic sample data.

<table>
  <tr>
    <td><strong>Landing page</strong><br><img src="docs/screenshots/landing-page.png" width="100%" alt="OrderPilot AI landing page" /></td>
    <td><strong>Seller overview</strong><br><img src="docs/screenshots/seller-overview.png" width="100%" alt="Seller dashboard overview with sales and order status charts" /></td>
  </tr>
  <tr>
    <td colspan="2"><strong>Seller inbox</strong><br><img src="docs/screenshots/seller-inbox.png" width="100%" alt="Seller inbox showing an AI-assisted customer conversation and product cards" /></td>
  </tr>
</table>

---

## 🛠️ Technologies Used

- React 19 and Vite
- Firebase Authentication
- Firebase Realtime Database
- Google Gemini via `@google/genai`
- Netlify Functions
- Vitest
- Lucide React

---

## 🚀 Run Locally

### Requirements

- Node.js 20 or newer
- npm
- Firebase project for seller sign-in and cloud persistence
- Gemini API key for Gemini-backed features

### 1. Clone and install

```bash
git clone https://github.com/Aryan-9907/orderpilot-ai.git
cd orderpilot-ai
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and fill in your Firebase web app configuration and Realtime Database URL. Add Gemini keys as server-only values:

```dotenv
GEMINI_API_KEY=your_primary_key
GEMINI_API_KEY_FALLBACK=your_optional_secondary_key
```

Keep these keys in `.env` or your hosting provider’s private environment settings. Never add them to source files, browser variables (`VITE_*`), commits, or chat. `.env*` files are ignored by Git; `.env.example` contains placeholders only.

### 3. Set up Firebase

Enable Google and Email/Password sign-in, create a Realtime Database, and set `VITE_FIREBASE_DATABASE_URL` to its URL. Deploy the per-seller rules:

```bash
npx --yes firebase-tools login
npx --yes firebase-tools deploy --only database --project YOUR_FIREBASE_PROJECT_ID
```

The rules restrict each signed-in user to `/sellers/{uid}` matching their Firebase UID.

### 4. Start the app

```bash
npm run dev
```

The customer demo works without credentials. Firebase is needed for seller sign-in and cloud persistence. Gemini requests try the primary key first, then the optional secondary key. If both fail, inbox conversations use the local policy-based agent; the read-only business assistant requires Gemini.

---

## 🧪 Tests and Production Build

```bash
npm test
npm run build
```

The Vitest suite contains 79 tests across these 13 files:

- `agentClient.test.js` — verifies uploaded product photos stay out of AI request payloads and remain in local state.
- `agentSecurity.test.js` — method restrictions, invalid/oversized bodies, authentication ordering, Firebase token checks, and per-user rate limits.
- `agentTools.test.js` — catalogue-scoped prompting, all agent tools, discounts, confirmed orders, escalation, and Gemini fallback behavior.
- `analyticsService.test.js` — date-window calculations, privacy-safe assistant context, product rankings, and empty seller setup.
- `catalog.test.js` — catalogue search, variant stock, recommendations, prices, and delivery regions.
- `databaseRules.test.js` — authenticated UID ownership and no public root access.
- `geminiKeys.test.js` — server-only key selection and fallback behavior.
- `localAgentFallback.test.js` — offline replies, policies, order intent, and safe escalation.
- `orderWorkflow.test.js` — order validation, stock transitions, price floors, and confirmation requirements.
- `policy.test.js` — discount policy, customer acceptance, and minimum-price enforcement.
- `sellerStorage.test.js` — browser cache read/write and invalid data handling.
- `themeContrast.test.js` — WCAG AA contrast for core text and status colors in light/dark themes.
- `vercelAdapter.test.js` — request and response adaptation for Vercel Functions.

---

## Deploy to Vercel

The Vercel Functions in `api/` expose `/api/agent` and `/api/assistant`, adapting requests to the shared Gemini handlers in `netlify/functions/`. Seller data remains in Firebase Realtime Database; it is not copied to Vercel.

1. Import `Aryan-9907/orderpilot-ai` into Vercel and use the project root.
2. Use `npm run build` as the build command and `dist` as the output directory.
3. Add the `VITE_FIREBASE_*` variables from `.env.example` to the Vercel project's Production environment.
4. Add `GEMINI_API_KEY` and optional `GEMINI_API_KEY_FALLBACK` as server environment variables. Never add `VITE_` to Gemini keys.
5. Deploy and confirm the build completes. Environment-variable changes require a new deployment.

For CLI deployment, install/log in to Vercel and link this repo with `vercel link`. Keep `.env` local; use `vercel env add` for secret values or import only through a trusted local CLI session.

---

## 🔐 Security Notes

- Firebase ID tokens are verified by server functions before Gemini is called.
- Realtime Database rules scope seller data to the authenticated UID.
- Gemini API keys are read only by server-side functions.
- Requests and conversation histories have size limits; the in-memory Gemini rate limit is best-effort per serverless instance.
- Browser storage is a device-specific offline cache, not a backup or cross-device sync service.
- Use synthetic data for public demos. Avoid sending real customer information to AI services unless your business has approved that use.

---

## 📂 Project Structure

```text
src/
├── components/       Shared UI components
├── context/          Authentication, routing, and seller state
├── data/             Synthetic demo data
├── firebase/         Firebase app configuration
├── pages/            Landing, inbox, products, orders, and seller screens
├── services/         Agent tools, policy, catalogue, orders, and analytics
└── styles/           Landing and workspace styles
netlify/functions/    Authenticated Gemini endpoints
api/                 Vercel routes adapting the shared Gemini endpoints
tests/                Unit and security tests
docs/screenshots/     README screenshots captured from the app
database.rules.json   Per-seller Realtime Database access rules
```

---

## 🤝 Contributing

Ideas and improvements are welcome. Please run `npm test` and `npm run build` before opening a pull request. Never include `.env` files, API keys, service-account credentials, or real customer data in a contribution.

---

<div align="center">

### ⭐ If OrderPilot is useful or interesting, consider starring the repository!

Made with care by **Aryan** for PromptWars RU

</div>

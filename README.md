# OrderPilot AI 🛍️🤖

**Autonomous AI Sales Operator for Instagram Clothing Sellers**

Built for **PromptWars RU · Challenge 1: Autonomous Systems**

![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-7-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Auth%20%2B%20Realtime%20Database-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)
![Gemini](https://img.shields.io/badge/Google-Gemini-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white)
![Netlify](https://img.shields.io/badge/Netlify-Functions-00C7B7?style=for-the-badge&logo=netlify&logoColor=white)

---

## About This Project

**OrderPilot AI** helps small Instagram clothing sellers manage the path from a customer’s question to an order. It can check a seller’s catalogue and inventory, apply the seller’s discount rules, create or update orders, and hand conversations to a person when needed.

The project addresses the PromptWars RU **Autonomous Systems** challenge: build an AI system that completes multi-step tasks, makes decisions, interacts with tools, and adapts to changing information. Gemini chooses and sequences actions; application tools enforce stock, order, and pricing rules before changes are applied. Sellers can review conversations and take over at any time.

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
- 🧪 Unit and security-focused tests

---

## 🏆 PromptWars RU · Challenge 1

### Build an AI Agent That Gets Things Done

OrderPilot demonstrates an autonomous workflow for a clothing-store customer request:

1. Read the customer message and current seller data.
2. Decide which catalogue, stock, discount, and order tools are needed.
3. Use tool results to answer, offer an allowed price, create or update an order, or escalate to the seller.
4. Save the resulting workspace changes and show the action history to the seller.

The model handles language and next-step decisions. Deterministic application code checks business rules and performs the operations, so critical stock and pricing decisions do not rely on generated text alone.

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

Tests cover catalogue lookup, pricing policy, inventory and order workflows, analytics, local-agent fallback, seller-cache persistence, Gemini tool execution, key failover, and endpoint authentication/security.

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

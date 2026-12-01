# PayEngine Console

A B2B financial operations dashboard built with **React**, **Vite**, and **Tailwind CSS** around BankingComponent's PayEngine API.

**Live Demo:** [https://payengine-console.netlify.app/]

## Features
- **Clients & Wallets:** Onboard customers with KYC fields (`customer.create`), look up profiles, and provision dedicated virtual sub-accounts (`wallet.create`).
- **Collections & Checkout:** Generate inbound payment orders (`payment.initiate`) using a 17–18 digit `initiation_reference` for idempotency, track the 30-minute validity window, and poll settlement via `payment.verifyStatus`.
- **Vendor Transfers:** Two-step outbound payouts with 10-digit NUBAN name resolution (`lookup.accountNumber`), an 11-second anti-duplicate initiation cooldown guard, and 5-layer Base64 PIN encoding (`payment.bankTransfer`).
- **Ledger & Webhooks:** Reconcile settled entries (`transaction.findTransaction`), inspect normalized/raw JSON API envelopes, and simulate incoming `events.credit.transaction` credit webhooks.

## Architecture Notes
- **Centralized API Layer (`src/services/payengineApi.js`):** Standardizes request headers, response envelopes, and PayEngine status code mapping (`4000`, `4408`, `4403`, `4405`, etc.).
- **Hybrid Request Mode:** Attempts live sandbox API calls first and falls back to local simulation if browser CORS or sandbox timeouts occur.
- **Demo Fixtures:** Loads with sandbox defaults (`test_key_marchant0001`, PIN `1234`) and seeded wallet balances so all workflows are testable immediately without a backend database.

## Local Setup
```bash
npm install
npm run dev
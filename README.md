# Basket Lane AI

An enterprise-grade AI-powered e-commerce customer support platform. Basket Lane AI combines a React operations dashboard with a secure Node.js/Express REST API and MongoDB to deliver intent-aware chat support, order tracking, human-gated refund and return workflows, escalation management, a knowledge base, security monitoring, and analytics.

## Features

- **AI Support Chat** — intent classification (order tracking, refunds, cancellations, payments, products, returns, handoff, general), confidence scoring, order cards in chat, KB-grounded answers, suggested questions
- **Order Management** — search, tracking, timeline, status updates
- **Refund Management** — server-side eligibility checks, approve/reject/process lifecycle, full audit history, simulated payment execution (never real payments)
- **Returns & Cancellations** — request creation, eligibility, review workflow with order side-effects
- **Escalations** — priority levels, agent assignment, internal notes, resolve/reopen
- **Knowledge Base** — article CRUD with categories, tags, publish/draft states, search
- **Analytics** — real MongoDB aggregations: conversation trends, AI resolution rate, CSAT, refund/escalation breakdowns, CSV export
- **Security Monitoring** — prompt-injection detection, blocked actions, failed-auth and permission-violation events
- **Team & Settings** — admin user management, business/AI/refund/escalation configuration, notification preferences
- **RBAC** — `admin`, `agent`, and `customer` roles with server-side enforcement and per-customer data isolation

## Architecture

```
React SPA (Vite)  ──Axios/JWT──▶  Express REST API  ──▶  MongoDB (Mongoose)
   pages + contexts                  controllers → services → models
   centralized api client            JWT auth, Zod validation, rate limits,
   mock mode (opt-in)                helmet, CORS, audit + security events
```

- **Frontend** (`frontend/`): React 18 + TypeScript + Vite + Tailwind + shadcn-style UI + Recharts. All pages consume a single `AppStoreContext` backed by `services/backendApi.ts` (typed client with backend→frontend mappers). Mock mode remains available via `VITE_USE_MOCK_API=true`.
- **Backend** (`backend/`): layered `config / controllers / middleware / models / routes / services / validators / utils / types`.
- **AI pipeline**: customer message → prompt-injection screen → intent classifier → tool-permission layer (`executeTool` enforces role + approval + audit) → safe response persisted to the conversation.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, Lucide, React Router, Recharts, Axios, React Hook Form, Zod |
| Backend | Node.js 22, Express, TypeScript, Mongoose, JWT, bcryptjs, Zod, Helmet, Morgan |
| Database | MongoDB (local or Atlas) |
| Testing | Vitest + Supertest (backend), Vitest (frontend, optional) |

## Repository Structure

```text
BASKET LANE AI/
├── frontend/
│   └── src/
│       ├── components/        # Reusable UI (shadcn-style)
│       ├── context/           # AuthContext, AppStoreContext, ThemeContext
│       ├── lib/               # mockData (demo fallback), utils, validations
│       ├── pages/             # auth, dashboard, chat, orders, refunds,
│       │                      # returns, escalations, conversations,
│       │                      # knowledge-base, analytics, security, settings
│       ├── services/          # api.ts (axios), backendApi.ts, supportService.ts
│       └── types/             # shared TypeScript interfaces
├── backend/
│   └── src/
│       ├── config/            # env validation, database connection
│       ├── controllers/       # thin HTTP handlers
│       ├── middleware/        # auth, RBAC, validation, rate limiting, errors
│       ├── models/            # Mongoose schemas
│       ├── routes/            # Express routers
│       ├── seed/              # demo data seeder
│       ├── services/          # business logic + security/ (promptGuard,
│       │                      # toolPermissions, toolActions)
│       ├── tests/             # unit + integration suites
│       ├── types/             # enums & shared types
│       ├── utils/             # ApiError, helpers, asyncHandler, ownership
│       └── validators/        # Zod schemas
├── docs/                      # architecture & API notes
└── README.md
```

## Installation

### Prerequisites

- Node.js ≥ 20
- MongoDB running locally (`mongodb://127.0.0.1:27017`) or an Atlas connection string
- npm

### Backend

```bash
cd backend
cp .env.example .env          # then edit values (see Environment Variables)
npm install
npm run seed                  # populate demo data (optional but recommended)
npm run dev                   # http://localhost:5000
```

### Frontend

```bash
cd frontend
cp .env.example .env          # defaults already point at localhost:5000/api
npm install
npm run dev                   # http://localhost:5173
```

## Environment Variables

### `backend/.env`

| Variable | Default | Description |
|---|---|---|
| `NODE_ENV` | `development` | Environment mode |
| `PORT` | `5000` | API port |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/BasketLaneAI` | MongoDB connection string |
| `JWT_SECRET` | — | **Required.** Strong random secret for signing JWTs |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `CORS_ORIGIN` | `http://localhost:5173` | Comma-separated allowed origins |
| `AI_CONFIDENCE_ESCALATION_THRESHOLD` | `0.65` | Below this, AI escalates to a human |
| `REFUND_AUTO_ELIGIBILITY_MAX_DAYS` | `30` | Refund eligibility window |

### `frontend/.env`

| Variable | Default | Description |
|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost:5000/api` | Backend API base URL |
| `VITE_USE_MOCK_API` | `false` | Set `true` to run entirely on mock data |
| `VITE_GOOGLE_CLIENT_ID` | — | Google OAuth **Web** client ID (public, safe for frontend). Same value as backend `GOOGLE_CLIENT_ID` |

> Never commit `.env` files — only `.env.example` templates are tracked. The Google client ID is a public identifier, not a secret; the client **secret** is never needed (ID-token flow) and must never be committed.

## Google Sign-In Setup (one-time)

1. [Google Cloud Console](https://console.cloud.google.com/) → create/select a project
2. **APIs & Services → OAuth consent screen** → External → fill app name + support email
3. **APIs & Services → Credentials → Create Credentials → OAuth client ID** → type **Web application**
4. **Authorized JavaScript origins** (no redirect URIs needed — the ID-token flow is used):
   - `http://localhost:5199`, `http://localhost:5173`, `http://localhost:5174` for dev
   - your production domain (e.g. `https://app.example.com`) when deployed
5. Put the client ID in `frontend/.env` (`VITE_GOOGLE_CLIENT_ID`) and `backend/.env` (`GOOGLE_CLIENT_ID`), then restart both servers

The "Continue with Google" button renders Google's official account chooser, which lists every Google account signed into the browser plus "Use another account". First sign-in auto-creates an `agent` account — Google sign-in can never grant `admin`.

## Demo Credentials

Seeded by `npm run seed`:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@basketlane.ai` | `Admin@123` |
| Support Agent | `agent1@basketlane.ai` | `Agent@123` |
| Support Agent | `agent2@basketlane.ai` | `Agent@123` |

The login page has one-click demo presets for admin and agent.

## API Endpoints

Base path: `/api` — all routes require `Authorization: Bearer <JWT>` except auth and public KB reads.

| Domain | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `POST /auth/logout` |
| Orders | `GET /orders`, `GET /orders/:id`, `GET /orders/track/:orderId`, `POST /orders` (admin), `PATCH /orders/:id/status` |
| Conversations | `GET/POST /conversations`, `GET/PATCH /conversations/:id`, `POST /conversations/:id/messages`, `DELETE /conversations/:id/messages`, `POST /conversations/:id/escalate` |
| Refunds | `GET/POST /refunds`, `GET /refunds/:id`, `PATCH /refunds/:id/approve|reject|process` |
| Returns | `GET/POST /returns`, `GET /returns/:id`, `PATCH /returns/:id/review` |
| Escalations | `GET/POST /escalations`, `GET /escalations/:id`, `PATCH /:id/assign|resolve|reopen`, `POST /:id/notes` |
| Knowledge | `GET /knowledge`, `GET /knowledge/:id`, `POST/PATCH/DELETE /knowledge/:id` |
| Analytics | `GET /analytics/overview|conversations|ai-performance|refunds|escalations|orders` |
| Security | `GET /security`, `GET /security/stats`, `PATCH /security/:id/status` |
| Notifications | `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all` |
| Users | `GET /users/agents`, `GET /users` (admin), `PATCH/DELETE /users/:id` (admin) |
| Settings | `GET/PATCH /settings` |
| Health | `GET /`, `GET /health`, `GET /api/health` |

Standard response envelope: `{ "success": true, "data": ... }` with `pagination` on list endpoints; errors return `{ "success": false, "message": "..." }` with proper HTTP status codes.

## Python Assignment Agent (AZ4C Level 5)

The repository also contains a standalone Python implementation of the AZ4C Level 5 "AI Support Agent with Safe Actions" assignment, kept in the starter's exact layout at the repo root:

```text
support/agent.py      # handle(conversation, tools, approve) -> {"reply": str}
support/tools.py      # provided store tools (unchanged, per assignment rules)
llm.py                # optional OpenAI-compatible client (not required)
data/generate.py      # generates your personal orders.json + policy.json
tests/                # official sample tests + 30 custom conversations + extra tests
RESEARCH.md           # required research write-up
```

**Design:** a deterministic rules agent — no LLM in the loop. Intent detection (English + Hinglish), order-id resolution across multi-turn history, code-level refund policy checks (ownership, delivered status, refund window, amount bounds vs `amount_paid`/`manager_limit`), mandatory `approve()` → `request_refund()` sequencing, and human handoff for angry/abusive/suspicious/out-of-policy requests. Order notes and messages are treated strictly as data.

**Integration boundary:** the production Node.js backend (`backend/`) runs its own intent-classifier + tool-permission pipeline for the live dashboard. The Python agent is the evaluator-facing implementation of the same contract; both enforce "no refund without human approval" independently. The Python agent is invoked per-message by `handle()`; in a real deployment it could sit behind a small FastAPI/Express bridge calling the same policy checks — the business rules are identical either way.

### Run the Python agent

```bash
python data/generate.py --me <your-invitation-email>   # creates data/orders.json + policy.json (gitignored)
pip install -r requirements.txt                        # pytest only
python -m pytest                                       # 42 tests
```

## Database Setup

Mongoose models with validated schemas, indexes, unique constraints, and ObjectId references: `User`, `Customer`, `Product`, `Order`, `Conversation` (embedded `Message`s), `Refund`, `ReturnRequest`, `Escalation`, `KnowledgeArticle`, `SecurityEvent`, `AuditLog`, `Notification`, `AppSettings`.

```bash
cd backend
npm run seed     # drops & reseeds demo data
```

Data persists across restarts (verified by an automated disconnect/reconnect test).

## Testing

```bash
# Python assignment agent (repo root)
python -m pytest            # 42 tests: 5 official sample + 30 custom conversations + 7 extra

# Backend API
cd backend
npm test         # 81 tests: unit (promptGuard, toolPermissions, refundEligibility)
                 # + integration (api, security, persistence, notifications)
npm run typecheck
npm run build

# Frontend
cd frontend
npm run build    # tsc -b && vite build
```

## Security Model

- bcrypt password hashing (`passwordHash` never serialized)
- JWT auth with role middleware (`admin` / `agent` / `customer`)
- Customers are scoped to their own records; cross-customer access → 403 + `Unauthorized Access` security event
- Layered prompt-injection guard on customer messages **and** retrieved KB content (instruction override, secret exfiltration, cross-tenant requests, role spoofing, encoded payloads)
- AI actions flow through a tool-permission layer: role check → input validation → optional human approval → audit record. The AI can create *pending* refunds but can never approve them
- Zod validation on every input, Helmet headers, CORS allowlist, per-route rate limiters (auth/chat/global), `SecurityEvent` + `AuditLog` trails
- Admin self-registration is rejected — roles cannot be self-assigned

## Screenshots

> _Add screenshots of the dashboard, chat, refunds, and security pages here._

## Known Limitations

- AI "intelligence" is a deterministic intent classifier + KB matcher — no external LLM API key required; swapping in a real LLM is a future enhancement
- Refund execution is simulated (`SIM-REF-*` references), never a real payment
- Returns were added during integration; they are not part of the seeded demo volume
- Team-member creation registers a real user account with a temporary password — there is no invite/password-reset email flow
- Frontend has no automated test suite yet
- Rate limiting is in-memory (per-process); use Redis for multi-instance deployments

## Future Enhancements

- Real LLM provider integration (OpenAI/Anthropic) behind the existing tool-permission gateway
- WebSocket/SSE for live chat and agent dashboards
- Payment gateway webhook for real refund execution
- Email notifications for escalations and refund decisions
- Multi-tenancy (per-store isolation)
- Frontend component tests (Vitest + React Testing Library)
- Docker Compose / cloud deployment manifests

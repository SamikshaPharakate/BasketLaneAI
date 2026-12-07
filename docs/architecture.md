# Basket Lane AI — System Architecture

## 1. High-Level Architecture

Basket Lane AI is structured as an independently runnable monorepo separating the React SPA (`frontend/`) and the Express REST API (`backend/`).

```text
[ Customer / Support Agent / Admin Browser ]
                    │
                    ▼ HTTPS / JSON (JWT Bearer)
[ React + TypeScript + Vite Frontend ]
                    │
                    ▼ REST API (/api/v1/*)
[ Express + TypeScript Backend ]
  ├── Auth & RBAC Middleware (JWT + Role Guard)
  ├── Security Guardrails (Prompt Injection Filter, Input Validation, Rate Limiter)
  ├── Domain Services (Orders, Refunds, Returns, Escalations, KB, Analytics, Team)
  └── Modular AI Agent Service
        ├── Intent Classifier & Confidence Scorer
        ├── Knowledge Base Retriever
        ├── Safe Tool Executor (Read-Only vs. Approval-Gated Actions)
        └── Human Escalation Router
                    │
                    ▼ Mongoose ODM
[ MongoDB Atlas ]
```

## 2. Safety & Human-in-the-Loop Policy

1. **Read-Only Autonomous Actions:** Looking up order status, checking delivery tracking, searching the knowledge base, and computing refund eligibility may execute automatically after customer verification.
2. **Approval-Gated Sensitive Actions:** Issuing refunds, approving returns/cancellations past policy thresholds, or modifying account/team permissions MUST create a pending approval request for a human support agent or admin. The AI never executes irreversible financial mutations directly.
3. **Prompt Injection & Security Monitoring:** Inbound chat payloads are inspected for instruction-override attempts, role spoofing, and unauthorized tool invocation attempts. Suspicious events are blocked/sanitized and logged to the Security Monitoring module.

## 3. Monorepo Directory Layout

### `frontend/`
- `src/components/ui/` — Reusable primitive components (shadcn/ui style)
- `src/components/layout/` — App shell, responsive sidebar, top header, theme toggle
- `src/components/common/` — Data tables, status badges, empty/error/loading states, confirmation dialogs
- `src/pages/` — Feature pages mapped to the 12 core modules:
  - `auth/` (Login, Register / Access)
  - `dashboard/` (Admin Dashboard)
  - `chat/` (Customer Support Chat)
  - `orders/` (Order Tracking)
  - `refunds/` (Refund Management)
  - `returns/` (Return & Cancellation Management)
  - `escalations/` (Human Escalation Queue)
  - `conversations/` (Conversation Management)
  - `knowledge-base/` (Knowledge Base)
  - `analytics/` (AI Analytics)
  - `security/` (Security Monitoring)
  - `settings/` (Settings & Team Management)
- `src/context/` — Auth, Theme, and App state providers
- `src/hooks/` — Custom React hooks
- `src/services/` — Axios API client & typed service modules
- `src/types/` — Shared TypeScript domain interfaces
- `src/lib/` — Utilities, Zod schemas, constants

### `backend/`
- `src/config/` — Environment validation, DB connection, CORS/security config
- `src/types/` — TypeScript interfaces and Express request extensions
- `src/models/` — Mongoose schemas (User, Order, Conversation, Message, RefundRequest, ReturnRequest, Escalation, KnowledgeArticle, SecurityEvent, AuditLog, Settings)
- `src/middleware/` — JWT verification, RBAC authorization, Zod request validation, rate limiting, centralized error handler
- `src/controllers/` — HTTP request/response handlers per domain module
- `src/routes/` — Express v1 API route definitions
- `src/services/` — Business logic services
  - `src/services/ai/` — Intent classifier, KB retriever, confidence scorer, safe tool executor, response generator, escalation service
  - `src/services/security/` — Prompt injection detector, PII/output sanitizer, audit logger
- `src/seed/` — Realistic e-commerce & support seed scripts
- `src/utils/` — Helpers (async handler, API error classes, token/hash utilities)
- `tests/` — Supertest & unit test suites

## 4. Design Tokens

| Token | Hex | Usage |
|---|---|---|
| Midnight Navy | `#101828` | Primary dark text, dark sidebar/surface |
| Deep Indigo | `#4338CA` | Primary brand actions, active navigation |
| Electric Violet | `#7C3AED` | AI badges, accents, highlights |
| Soft Lavender | `#EEF2FF` | Subtle active fills, AI callouts |
| Background | `#F8FAFC` | Light mode canvas background |
| Success | `#16A34A` | Approved, delivered, healthy status |
| Warning | `#F59E0B` | Pending approval, medium confidence |
| Error | `#DC2626` | Rejected, escalated, security alert |
| White | `#FFFFFF` | Cards, elevated surfaces |

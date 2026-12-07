# Basket Lane AI — Intelligent E-commerce Customer Support Agent

An enterprise-grade AI-powered e-commerce customer support platform featuring intent classification, RAG-style knowledge-base retrieval, order tracking, policy-checked refund/return/cancellation workflows with human-in-the-loop approval, prompt-injection defense, and full operational analytics.

## Repository Structure

```text
BASKET LANE AI/
├── frontend/               # React + TypeScript + Vite + Tailwind + shadcn/ui
├── backend/                # Node.js + Express + TypeScript + Mongoose REST API
├── docs/                   # Architecture, API contracts, security, & setup docs
├── README.md
└── .gitignore
```

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Lucide React, React Router, Recharts, Axios, React Hook Form, Zod
- **Backend:** Node.js, Express.js, TypeScript, JWT, bcrypt, Mongoose
- **Database:** MongoDB Atlas
- **AI Layer:** Modular intent classification, KB retrieval, confidence scoring, safe tool execution, human escalation
- **Testing:** Vitest, React Testing Library, Jest / Supertest

## Development Phases

1. **Phase 1 — Frontend:** UI shell, design system, auth views, and all 12 core module interfaces with validated forms and state handling.
2. **Phase 2 — Backend:** Express + TypeScript REST API, JWT auth, RBAC middleware, and module controllers/services.
3. **Phase 3 — Database:** MongoDB Atlas connection, Mongoose schemas, validation, and realistic seed data.
4. **Phase 4 — AI Agent:** Modular AI pipeline (intent classifier, KB retriever, confidence scorer, safe tool gateway, escalation engine).
5. **Phase 5 — Integration:** End-to-end frontend-to-backend integration replacing mock boundaries with live API calls.
6. **Phase 6 — Security:** Prompt injection detection, input/output sanitization, rate limiting, audit logging, and strict RBAC enforcement.
7. **Phase 7 — Testing:** Frontend unit/component tests (Vitest + RTL) and backend API/security tests (Supertest).
8. **Phase 8 — Documentation & Deployment:** Complete setup guides, API docs, environment templates, and deployment readiness.

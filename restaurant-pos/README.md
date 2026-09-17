# Enterprise Restaurant Billing & POS Management System

## Folder Structure

```
restaurant-pos/
├── apps/
│   ├── backend/                  # Node.js + Express + TypeScript API server
│   │   ├── src/
│   │   │   ├── modules/          # Domain modules (auth, orders, billing, etc.)
│   │   │   ├── middleware/       # Express middleware (auth, rate-limit, error)
│   │   │   ├── utils/            # Utility functions (logger, helpers, pdf, printer)
│   │   │   ├── config/           # App configuration (db, redis, jwt, mail)
│   │   │   ├── types/            # TypeScript type definitions
│   │   │   ├── jobs/             # Background jobs (cron, queues)
│   │   │   ├── sockets/          # Socket.IO event handlers
│   │   │   └── services/         # Shared services (email, sms, storage)
│   │   ├── prisma/               # Prisma schema and migrations
│   │   └── tests/                # Backend unit & integration tests
│   │
│   ├── frontend/                 # React + TypeScript + Vite + Tailwind
│   │   ├── src/
│   │   │   ├── components/       # Reusable UI components
│   │   │   ├── pages/            # Route-level page components
│   │   │   ├── hooks/            # Custom React hooks
│   │   │   ├── store/            # Zustand/Redux state management
│   │   │   ├── services/         # API service layer (axios)
│   │   │   ├── utils/            # Frontend utilities
│   │   │   ├── types/            # Frontend TypeScript types
│   │   │   └── styles/           # Global styles and Tailwind config
│   │   └── public/               # Static assets
│   │
│   └── kitchen-display/          # Kitchen Display System (KDS) app
│       └── src/
│
├── packages/
│   ├── shared/                   # Shared business logic between apps
│   ├── ui-kit/                   # Shared UI component library
│   └── types/                    # Shared TypeScript types/interfaces
│
├── database/
│   ├── migrations/               # SQL migration files
│   ├── seeds/                    # Database seed data
│   └── backups/                  # Database backup files
│
├── docs/
│   ├── api/                      # Swagger/OpenAPI documentation
│   ├── architecture/             # System architecture diagrams
│   └── deployment/               # Deployment guides
│
├── deployment/
│   ├── docker/                   # Docker compose files
│   ├── nginx/                    # Nginx configuration
│   └── ssl/                      # SSL certificates
│
├── scripts/
│   ├── db/                       # Database scripts (backup, restore, seed)
│   ├── deploy/                   # Deployment automation scripts
│   └── backup/                   # Backup automation scripts
│
├── tests/
│   ├── unit/                     # Unit tests
│   ├── integration/              # Integration tests
│   └── e2e/                      # End-to-end tests
│
├── assets/                       # Global assets (logos, icons, fonts)
├── logs/                         # Application log files
├── uploads/                      # User uploaded files
└── config/
    └── environments/             # Environment-specific configs (.env files)
```

## Quick Start

```bash
# Install dependencies
npm install

# Setup environment
cp config/environments/.env.example .env

# Run database migrations
npm run db:migrate

# Seed database
npm run db:seed

# Start development
npm run dev
```

## Tech Stack
- Frontend: React 18 + TypeScript + Vite + Tailwind CSS
- Backend: Node.js + Express + TypeScript
- Database: MySQL + Prisma ORM
- Cache: Redis
- Real-time: Socket.IO
- Auth: JWT + Refresh Tokens
- Docs: Swagger UI

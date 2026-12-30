# 📌 PinIt

A full-stack digital notice board for colleges, clubs and teams — centralizing announcements, deadlines, documents and reminders in a secure, collaborative workspace.

**React · Node.js · Express · PostgreSQL · Sequelize · Socket.IO · Tailwind CSS**

## Preview

![Notice Board](docs/screenshots/notice-board.png)

<details>
<summary>Mobile Preview</summary>

![Mobile View](docs/screenshots/mobile.png)

</details>

## Key Features

- **Multi-workspace Management** — Private workspaces with expiring invitation links.
- **Role-Based Access Control** — Owner, Admin, Publisher and Member permissions.
- **Smart Notice Board** — Scheduled publishing, expiration, priorities, tags and search.
- **Real-Time Notifications** — Socket.IO-powered updates and automated reminders.
- **Personal Dashboard** — Bookmarks, calendar, read tracking and upcoming deadlines.
- **Secure File Sharing** — Validated uploads and authorized downloads.
- **Administration** — Publisher approvals, member management and audit logs.
- **Responsive UI** — Mobile-friendly interface with light and dark themes.

## Performance & Testing

| Metric | Result |
|---|---:|
| Lighthouse Mobile Performance | **100/100** |
| Backend Line Coverage | **97.64%** |
| API Workflow Checks | **120/120 Passed** |
| Playwright E2E Tests | **3/3 Passed** |
| Dependency Security Audit | **0 Known Vulnerabilities** |
| Burst Load Test | **500/500 Successful Requests** |
| Peak Observed Throughput | **167 req/sec** |
| Load Test Failure Rate | **0%** |
| Desktop Largest Contentful Paint | **0.45s** |

> Results from controlled local benchmarks using PostgreSQL, synthetic data and automated browser testing. These do not represent guaranteed production capacity.

## Engineering Highlights

- **44 REST API routes** with server-side authorization.
- **12 relational database models** and **20 database indexes**.
- **4 permission levels** with workspace-level data isolation.
- **15-second background scheduler** for publishing and reminders.
- JWT authentication, HTTP-only cookies and bcrypt password hashing.
- Socket.IO event-driven updates with automatic polling fallback.
- Request validation, rate limiting and protected file access.
- Automated integration and browser testing through GitHub Actions.

## Architecture

```mermaid
flowchart LR
    A[React Frontend] --> B[Express REST API]
    B --> C[Auth & RBAC]
    C --> D[Sequelize ORM]
    D --> E[(PostgreSQL)]
    F[Background Scheduler] --> E
    F --> G[Socket.IO]
    B --> G
    G --> A
```

PinIt follows a **modular monolithic architecture** with separated frontend and backend layers, centralized middleware, reusable services and relational database design.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Redux Toolkit, Tailwind CSS, Vite |
| Backend | Node.js, Express, REST API |
| Database | PostgreSQL, Sequelize ORM |
| Authentication | JWT, bcrypt, HTTP-only Cookies |
| Real-Time | Socket.IO |
| Testing | Node Test Runner, Playwright |
| DevOps | Docker Compose, GitHub Actions |

## Getting Started

**Prerequisites:** Node.js 22+, PostgreSQL and npm.

### 1. Clone the repository

```bash
git clone https://github.com/RahulVts007/PinIt.git
cd PinIt
```

### 2. Start the database

Use an existing PostgreSQL instance or Docker:

```bash
docker compose up -d db
```

### 3. Start the backend

```bash
cd backend
npm ci
```

Copy `.env.example` to `.env` and configure the database URL and JWT secret.

```bash
npm run dev
```

### 4. Start the frontend

In a separate terminal:

```bash
cd frontend
npm ci
npm run dev
```

Visit **http://localhost:5173**.

## Roadmap

- [ ] Google OAuth and password recovery
- [ ] Email and browser push notifications
- [ ] Cloud-based attachment storage
- [ ] Offline PWA support
- [ ] Horizontal scaling

## Author

**Rahul Vats**

[GitHub](https://github.com/RahulVts007) · [Repository](https://github.com/RahulVts007/PinIt)
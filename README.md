# 📌 PinIt

A private digital notice board for colleges, clubs, and teams. PinIt keeps notices, deadlines, attachments, and personal reminders in one place instead of scattered across group chats.

## What it does

- Create multiple private workspaces or join one via an invite code/link.
- Owners and admins manage members, permissions, publisher requests, and invitations. New invitation codes expire after seven days.
- Publishers create and edit their own notices. Owners and admins can moderate all notices and pin important ones.
- Categorize notices, tag them, assign priority and deadlines, schedule publication, and set expiration.
- Search across permitted workspaces, filter by category, bookmark notices privately, and mark notices as read.
- Attach up to three PDF/PNG/JPEG files per notice (5 MB each); access is checked before downloads.
- View a monthly calendar, upcoming deadlines, and personal reminders. A background job sends in-app notifications when reminders are due.
- Receive notifications when notices are published and when publisher requests are approved or declined.
- See recent administrative actions and read counts. Transfer ownership, remove members, leave or delete a workspace.
- Responsive Tailwind CSS UI, day/night theme, keyboard-accessible dialogs, and user profile/password settings.

## Screenshots

Actual screenshots from the automated browser test (with test data).

![Notice board](docs/screenshots/notice-board.png)

<details>
<summary>Mobile view</summary>

![Mobile saved notices](docs/screenshots/mobile.png)

</details>

## Stack

| Layer | Technology |
|---|---|
| UI | React 18, React Router, Vite, Tailwind CSS, Lucide |
| Client data | Axios, Redux Toolkit (authentication), component state |
| API | Express, Node.js JavaScript (ES modules) |
| Database | PostgreSQL, Sequelize |
| Authentication | bcrypt, signed JWT in HTTP-only cookie |
| Real-time | Socket.IO |
| Tests | Node test runner, Playwright |

## Run locally

Requirements: Node.js 22.12+ recommended (Node.js 20.19+ also works), npm and PostgreSQL 16 or compatible. Docker Desktop is optional, for a local database.

```bash
git clone https://github.com/RahulVts007/PinIt.git
cd PinIt
```

If using the delivered repository ZIP, extract it and open the extracted folder instead. The clone needs the upgraded commits, not the old remote HEAD.

### 1. PostgreSQL

Either start your own PostgreSQL instance and create an empty database named `pinit`, **or** use the optional Compose file:

```bash
docker compose up -d db
```

### 2. Backend

```bash
cd backend
npm ci
```

Copy `.env.example` to `.env` (PowerShell: `Copy-Item .env.example .env`). Edit its values:

```dotenv
DATABASE_URL=postgres://postgres:postgres@localhost:5432/pinit
JWT_SECRET=use-a-random-secret-at-least-32-characters
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
DB_SSL=false
TRUST_PROXY_HOPS=0
```

Generate a secret with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
Use your actual PostgreSQL username/password and database. Never commit real secrets.

```bash
npm run dev
```

The backend checks the database, applies the repeatable schema upgrade, and listens on port 5000. Check `http://localhost:5000/api/health`.

### 3. Frontend

In another terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open **http://localhost:5173**. Create your own account; no fake demo account or seed credentials are required.
Vite proxies the API and WebSocket traffic, so the cookie remains first-party.

### First-use walkthrough

1. Register and create a workspace. You are its owner.
2. Open workspace **Settings**, copy the invite code/link.
3. In another browser profile, register a second account and join with the code.
4. Request publisher access from **Members**. Approve the request from the owner's Members tab.
5. Publish a notice and observe it on the second account. Bookmark it or set a personal reminder.
6. Check the notification and calendar pages. Try changing your role, editing the notice, and deleting it.

## Architecture

```mermaid
flowchart LR
  A[React pages / Tailwind UI] --> B[Axios REST client]
  B --> C[Express API]
  C --> D[Session and membership checks]
  D --> E[Route handlers and shared services]
  E --> F[(PostgreSQL via Sequelize)]
  G[15-second job scheduler] --> F
  G --> H[Socket.IO refresh events]
  E --> H
  H --> A
```

The code is intentionally a single backend and single frontend, rather than microservices. REST is the source of truth: Socket.IO sends a small refresh signal to the affected user's authenticated room, then the UI fetches current data with the normal permission checks. A 30-second refresh provides a fallback. Socket messages contain no notice content.

- `backend/config/`: PostgreSQL connection and schema upgrade.
- `backend/models/`: Sequelize model definitions and associations.
- `backend/middleware/`: session verification, organization roles, validation, throttling, safe errors.
- `backend/routes/`: REST route handlers. Small groups of related operations are kept together.
- `backend/services/`: notifications, audit logging and scheduler.
- `backend/tests/`: API workflow tests against a dedicated PostgreSQL database.
- `frontend/src/pages/`: sign-in, overview, workspace and personal views.
- `frontend/src/components/`: shared UI, notice forms/cards, app navigation.
- `frontend/src/api/`: shared Axios client; no hardcoded API host in components.
- `frontend/src/redux/`: signed-in user state; auth comes from the server.
- `frontend/tests/`: browser workflow tests.

### Data model

| Table | Relationship / purpose |
|---|---|
| Users | Identity, bcrypt password hash, token version |
| Organizations | Workspace owner, name, description, invite code and expiration |
| OrganizationMembers | Many-to-many workspace membership; unique (organizationId, userId) |
| Posts | Workspace notices, creator, category, priority, publication/expiration/deadline |
| PostTags | Many tags per notice |
| Attachments | File metadata and bytes, linked to a notice |
| Bookmarks | Private unique (userId, postId) |
| NoticeReads | Unique user/notice read receipt |
| Reminders | Personal due date and completion/notification status |
| Notifications | Personal notification inbox |
| RoleRequests | Pending publisher requests, one per member/workspace |
| AuditLogs | Administrative action and actor |

Attachments are stored as PostgreSQL bytes for simple local deployment; for a larger installation, use private object storage and signed downloads with the same authorization checks. Signature checks and size limits are not a substitute for malware scanning.

### Permissions

| Action | Owner | Admin | Publisher | Member |
|---|---|---|---|---|
| View published notices, bookmark, reminders | Yes | Yes | Yes | Yes |
| Create/edit own notices | Yes | Yes | Yes | No |
| Edit/delete other notices, pin | Yes | Yes | No | No |
| Approve publishers, manage invitations | Yes | Yes | No | No |
| Assign admin/remove another admin | Yes | No | No | No |
| Manage members/settings | Yes | Yes* | No | No |
| Transfer ownership/delete workspace | Yes | No | No | No |

*Admins cannot remove or change the owner or another admin.

### API reference

All paths start with `/api`. Authentication uses the session cookie; all workspace endpoints check membership. List endpoints for posts, members, requests, reminders, notifications and audit logs accept `page` (25 items).

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /auth/register, /auth/login, /auth/logout | Session management |
| GET/PATCH | /auth/profile | Read/update profile |
| POST | /auth/change-password | Change password and invalidate older tokens |
| GET/POST | /organizations | List/create workspaces |
| POST | /organizations/join | Join with code |
| GET/PATCH/DELETE | /organizations/:id | Details, update, delete |
| GET | /organizations/:id/members | Members |
| PATCH/DELETE | /organizations/:id/members/:userId | Change role/remove |
| POST | /organizations/:id/invite, /leave, /transfer | Regenerate invite, leave, transfer |
| POST | /organizations/:id/request-publisher | Request publishing rights |
| GET/PATCH | /organizations/:id/requests, /:requestId | List/decide requests |
| GET | /organizations/:id/audit | Admin activity |
| GET | /posts/search, /posts/organization/:organizationId | Browse/search authorized notices |
| POST | /posts | Create or schedule |
| GET/PATCH/DELETE | /posts/:id | Read/edit/delete notice |
| PUT | /posts/:id/bookmark, /read | Save or record read |
| GET | /posts/:id/reads | Admin read count |
| POST | /posts/:id/attachments | Upload multipart field `file` |
| GET/DELETE | /posts/:id/attachments/:attachmentId | Download/delete |
| GET/POST | /reminders | Personal list/create |
| GET | /reminders/calendar?from=...&to=... | Monthly date range |
| PATCH | /reminders/:id/complete | Complete/reopen |
| DELETE | /reminders/:id | Delete |
| GET | /notifications | Inbox and unread count |
| PATCH | /notifications/:id/read, /read-all | Mark read |
| DELETE | /notifications/:id | Delete own |
| GET | /health | Health check |

## Security and database upgrades

The server never trusts a role supplied by the UI. Membership is checked for every organization and notice action, including search and attachments. Sessions are signed, HTTP-only, SameSite=Lax, secure in production and expire after one day. Password change and sign-out invalidate older session tokens. Mutating cross-site requests are rejected. User-facing errors do not contain SQL or stack traces. Request limits and safe link schemes are enforced.

Existing deployments should **back up their database first**, then deploy the new application. The upgrade adds new columns, tables, enum values, indexes, removes duplicate membership rows and promotes each existing organization creator to owner. Old notice types are retained in storage; edit a legacy notice to choose a new category. Older invite codes stay valid until regenerated. No automatic destructive `sync({ alter: true })` is used. The upgrade runs at startup and is idempotent; run one instance during upgrade.

## Testing

Create a separate database named `pinit_test`, never use a live database. PowerShell:

```powershell
cd backend
$env:DATABASE_URL="postgres://postgres:postgres@localhost:5432/pinit_test"
$env:JWT_SECRET="test-only-secret-at-least-32-characters"
npm test
```

The API test registers separate users, checks both authorized and unauthorized requests, verifies notices/search/tags, attachments, invitations, role changes, ownership transfer, bookmarks/read counts, automatic notifications, scheduled publishing, reminders, profile and password handling. It uses the actual PostgreSQL database. Regression assertions cover oversized uploads (HTTP 413), Unicode filename upload/download, duplicate request messages, saved publication dates, scheduler timing and per-client signup rate limiting.

Build and run the browser suite:

```bash
cd frontend
npm run build
npx playwright install chromium
```

Start the backend on port 5000 using a **disposable development database**. From frontend run:

```bash
npm run test:e2e
```

The browser tests create test accounts/workspaces, exercise the UI and check desktop/mobile navigation. The regression workflow keeps notice detail and reminder dialogs open during reads, Socket.IO refreshes and the 30-second background poll on both workspace and saved-notice pages. It also edits a scheduled publication and saves a reminder for a past deadline. It does not test every browser/OS combination. Use `E2E_URL` for a different server URL or `CHROMIUM_PATH` for a local Chromium executable. GitHub Actions runs build, API checks and the browser workflow on pushes and pull requests.

## Deployment

Build frontend (`cd frontend && npm ci && npm run build`), install backend dependencies (`cd backend && npm ci --omit=dev`), then run the backend via `npm start`. The backend serves `frontend/dist` and handles SPA routes, API and Socket.IO on the same origin. Configure your platform's PostgreSQL URL, random JWT secret, port and public `FRONTEND_URL`; set `NODE_ENV=production`. Use HTTPS and `DB_SSL=true` where supported, with valid database TLS certificates. Use a persistent PostgreSQL database and backup policy.

### Reverse proxy and rate limits

- Direct/local server: leave `TRUST_PROXY_HOPS=0` (the default).
- If exactly one trusted reverse proxy is between every client and the application, set `TRUST_PROXY_HOPS=1`. For more proxies, set the exact number of hops in the deployment topology.
- Only enable this when direct access to the backend is blocked and the trusted proxy sanitizes forwarded headers. Different-length or untrusted routes can allow clients to spoof their IP; do not guess the hop count. Check the actual hosting configuration before enabling it.

This is a single-instance application. A multi-instance deployment needs shared rate-limit storage, Socket.IO adapters, shared session/event strategy, and an operational plan for scheduler ownership. Rate limits are per IP; tune them carefully for shared campus networks.

## Notice behavior

- Initial loads and filter/page changes show a loader. Automatic refreshes and actions refresh quietly, preserving open dialogs and unsaved reminder inputs while the notice remains on the displayed page.
- Edit an unpublished notice with **Include scheduled / expired** enabled to change its publication time. Clear the schedule to publish immediately. A published notice cannot be scheduled again.
- The reminder dialog uses a sufficiently future deadline when available; otherwise it suggests one hour from now. Users can change this to any valid future time.
- File uploads over the 5 MB limit return a clear size error; new uploads preserve UTF-8 names. Existing incorrectly stored names are not automatically rewritten.
- Attempting to join an existing membership or send a duplicate pending publisher request returns a specific conflict message.

## Deliberate limits / next steps

- Email verification, password recovery, Google OAuth, email/browser push and offline PWA are not implemented yet. In-app alerts are implemented.
- Invitation possession grants membership; manual approval is implemented for publishing rights, not for joining.
- A notice can link to external resources, but PinIt does not fetch or inspect those links.
- Reminder and publishing processing runs every 15 seconds while the backend is online. Due reminders are caught up after restart. Expired notices are hidden, not deleted automatically.
- No external file-storage credentials, mail service or production deployment is included.
- Calendar range queries return a maximum of 500 notices and 500 reminders per month, with a visible truncation warning.

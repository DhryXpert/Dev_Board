# Dev Board — Engineering Audit & v2.0+ Roadmap

> Comprehensive product, security, scalability, and developer-experience roadmap for transforming **Dev Board** from a v1.0.0 MERN MVP into a production-grade, distributed agile engineering platform.
>
> Initial MVP milestones (v1.0.0) are archived in [`Docs/TODO.md`](./Docs/TODO.md). Active engineering tasks below are organized by priority (`P0` Critical Hardening -> `P1` Core Architecture & Differentiators -> `P2` Advanced Capabilities).

---

## Completed Baseline (v1.0.0)

- [x] Stateless JWT authentication with `bcryptjs` password hashing (`server/controllers/authcontroller.js`)
- [x] Project workspaces CRUD and collaborator membership management (`server/controllers/projectController.js`)
- [x] Ticket CRUD, priority/status lifecycle, and user assignment (`server/controllers/ticketController.js`)
- [x] Interactive Kanban drag-and-drop board (`@hello-pangea/dnd`) with optimistic status updates and Grid view switcher
- [x] Threaded ticket comments with author attribution and deletion (`server/controllers/commentController.js`)
- [x] Multi-criteria client filtering and keyword search
- [x] Custom confirmation dialog (`DeleteAlert`), global toast manager, and dark/light theme persistence
- [x] Serverless production deployment on Vercel (Frontend + Express API) with MongoDB Atlas connection caching and Vercel Speed Insights

---

## 1. Security, Data Integrity & Critical Audit Fixes (P0)

> Findings identified during codebase audit of `server/` and `client/` that must be resolved before scaling traffic or onboarding external teams.

### 1.1 Authorization & Data Consistency Fixes

- [x] **Enforce membership check on `GET /api/projects/:id`** (`server/controllers/projectController.js`)
  - [x] Verify requester is either `project.owner` or present in `project.teamMembers`; return `403 Forbidden` otherwise
- [x] **Validate ticket assignee belongs to workspace** (`server/controllers/ticketController.js`)
  - [x] Verify `assignee` ObjectId is either `project.owner` or in `project.teamMembers` inside `createTicket`, `updateTicket`, and `assignTicket`
- [x] **Implement cascading deletes with MongoDB transactions**
  - [x] Delete all associated `Ticket` and `Comment` records when deleting a project (`deleteProject`)
  - [x] Delete all associated `Comment` records when deleting a ticket (`deleteTicket`)
  - [x] Wrap multi-collection deletes in `mongoose.startSession()` transactions with automatic rollback on failure
- [x] **Enforce User Role permissions on API & UI**
  - [x] Block `viewer` role from mutating projects, tickets, or comments across backend controllers (currently `User.role` supports `"viewer"` in schema without route restrictions)

### 1.2 Input Validation, Sanitization & API Hardening

- [ ] **Add MongoDB ObjectId validation middleware**
  - [ ] Validate `:id`, `:projectId`, `:ticketId`, and `:memberId` route params via `mongoose.Types.ObjectId.isValid()` and return `400 Bad Request` instead of `500` CastErrors
- [ ] **Prevent Regular Expression Denial of Service (ReDoS)**
  - [ ] Escape special regex characters in the `search` query parameter inside `getTicketsByProject` (`server/controllers/ticketController.js`) or migrate to MongoDB `$text` index search
- [ ] **Add declarative schema validation**
  - [ ] Introduce `zod` or `express-validator` schemas for auth, project, ticket, and comment request bodies
- [ ] **Harden Express HTTP & Abuse Protections** (`server/server.js`)
  - [ ] Install and configure `helmet` for secure HTTP response headers
  - [ ] Replace wildcard `cors()` with an explicit `ALLOWED_ORIGINS` allowlist driven by environment variables
  - [ ] Add rate limiting on `/api/auth/login` and `/api/auth/register` (serverless-compatible store via Upstash Redis or in-memory fallback)
  - [ ] Implement a centralized Express global error-handling middleware with standardized JSON error payloads

### 1.3 Frontend Reliability & UI Consistency

- [ ] **Replace browser-native confirmation dialog** (`client/src/pages/Dashboard.jsx`)
  - [ ] Replace `window.confirm` in `handleDeleteProject` with the reusable `DeleteAlert` modal component
- [ ] **Fix theme color inconsistency on route guard** (`client/src/components/ProtectedRoute.jsx`)
  - [ ] Update loading screen background (`bg-slate-950`) and spinner accent (`border-indigo-500`) to use dark/light theme tokens and `#00A0C8`
- [ ] **Add global HTTP 401 session-expiry interceptor** (`client/src/api/axios.js`)
  - [ ] Intercept `401 Unauthorized` responses, clear stale tokens from `localStorage`, show an informational toast, and redirect cleanly to `/login`
- [ ] **Add React Error Boundaries & data fetch recovery**
  - [ ] Wrap main routes in an `ErrorBoundary` fallback screen
  - [ ] Display structured error states with a "Retry" button on `Dashboard.jsx` and `ProjectDetails.jsx` instead of failing silently to console

---

## 2. Database Scalability & Core Issue Architecture (P1)

> Structural improvements for sub-50ms queries at scale, accurate Kanban ordering, and industry-standard issue identification.

### 2.1 Persistent Kanban Ordering (Fractional Indexing)

- [ ] **Add position ordering to `Ticket` schema** (`server/models/Ticket.js`)
  - [ ] Add `position` field (`Number` midpoint or LexoRank `String`) indexed per project and status column
- [ ] **Support intra-column reordering** (`client/src/pages/ProjectDetails.jsx` & `server/controllers/ticketController.js`)
  - [ ] Remove early return in `handleDragEnd` when `destination.droppableId === source.droppableId`
  - [ ] Compute new `position` in $O(1)$ using adjacent neighbor midpoints (`(prevPos + nextPos) / 2`) so each drag triggers only a single document write
  - [ ] Add automatic column rebalancing routine if floating-point precision gap drops below threshold

### 2.2 Indexing, Server-Side Filtering & Pagination

- [ ] **Add compound MongoDB indexes**
  - [ ] `Ticket`: `{ projectId: 1, status: 1, position: 1 }`, `{ projectId: 1, assignee: 1 }`, `{ projectId: 1, priority: 1 }`
  - [ ] `Ticket`: Text index on `{ title: "text", description: "text" }`
  - [ ] `Comment`: `{ ticketId: 1, createdAt: 1 }`
  - [ ] `Project`: `{ owner: 1 }`, `{ teamMembers: 1 }`
- [ ] **Wire frontend search and filters to server-side query API**
  - [ ] Connect `ProjectDetails.jsx` filter controls (`search`, `status`, `priority`, `assignee`, `sort`) to existing backend query parameters on `/api/tickets/project/:projectId`
  - [ ] Add `300ms` debounce hook (`useDebounce`) for keyword search input
  - [ ] Expose sorting options (`Newest`, `Oldest`, `Priority Weight`) in the Project Details toolbar
- [ ] **Add pagination support**
  - [ ] Implement cursor-based or page-based pagination (`?page=1&limit=25`) on `GET /api/projects` and `GET /api/tickets/project/:projectId`

### 2.3 Human-Readable Ticket Keys (`DEV-101`)

- [ ] **Add workspace project keys and atomic ticket counters**
  - [ ] Add `key` (2-6 uppercase chars, e.g., `DEV`) and `ticketCounter` (`Number`, default `0`) to `Project` schema
  - [ ] Add `issueNumber` and formatted `issueKey` (e.g., `DEV-14`) to `Ticket` schema with unique index on `{ projectId: 1, issueNumber: 1 }`
  - [ ] Atomically increment `ticketCounter` using `Project.findByIdAndUpdate(..., { $inc: { ticketCounter: 1 } })` on ticket creation
- [ ] **Display issue keys across the UI**
  - [ ] Render copyable `issueKey` badges on `KanbanTicketCard`, `TicketCard`, and the edit modal header
  - [ ] Support deep-linking directly to a ticket modal via URL (`/projects/:projectId/issues/:issueKey`)

---

## 3. Real-Time Collaboration & Audit Engine (P1)

> Distributed system design features enabling live multi-user collaboration and complete change traceability.

### 3.1 Live Multi-User Board Synchronization

- [ ] **Design serverless-compatible real-time event layer**
  - [ ] Integrate WebSockets (`socket.io` + Redis adapter) or managed Pub/Sub (`Pusher` / `Ably` / Server-Sent Events for Vercel serverless)
  - [ ] Authenticate socket/channel handshakes using the user's JWT and authorize project room subscriptions
- [ ] **Broadcast board & ticket mutations in real time**
  - [ ] Emit scoped room events on `ticket:created`, `ticket:updated`, `ticket:moved`, `ticket:deleted`, and `comment:added`
  - [ ] Reconcile incoming remote events into React state cleanly (ignoring self-originated duplicate mutations via client mutation ID)
- [ ] **Live Board Presence Indicators**
  - [ ] Display active viewers currently inspecting a project board in the `ProjectDetails` header

### 3.2 Immutable Activity Log & Change History

- [ ] **Create `ActivityLog` Mongoose schema & service**
  - [ ] Track `projectId`, `ticketId`, `actor`, `action` (`CREATED`, `STATUS_CHANGED`, `PRIORITY_CHANGED`, `ASSIGNED`, `COMMENTED`, `EDITED`), `metadata` (`{ from, to }`), and `createdAt`
  - [ ] Capture status transition timestamps (`inProgressAt`, `completedAt`) on `Ticket` to support accurate engineering cycle-time calculations
- [ ] **Build Activity Timeline UI**
  - [ ] Add "Activity" tab alongside "Comments" inside the ticket detail modal
  - [ ] Add a collapsible Project Activity Feed drawer showing recent team actions across the board

---

## 4. Agile Sprints & Engineering Analytics (P1)

> Elevate issue tracking from a continuous Kanban stream to iterative sprint planning and metric-driven engineering execution.

### 4.1 Sprints / Cycles & Backlog Workflow

- [ ] **Create `Sprint` schema and API endpoints**
  - [ ] Fields: `projectId`, `name`, `goal`, `startDate`, `endDate`, `status` (`planned`, `active`, `completed`)
  - [ ] Endpoints: `POST /api/sprints`, `GET /api/sprints/project/:projectId`, `PATCH /api/sprints/:id/start`, `PATCH /api/sprints/:id/complete`
- [ ] **Extend `Ticket` schema for Agile estimation**
  - [ ] Add `sprintId` (nullable for Backlog items), `storyPoints` (`1, 2, 3, 5, 8, 13`), and `issueType` (`Feature`, `Bug`, `Task`, `Chore`)
- [ ] **Build Backlog & Sprint Planning View**
  - [ ] Add dedicated `Backlog` route (`/projects/:projectId/backlog`) alongside the Active Sprint Board
  - [ ] Support moving issues between Backlog and Planned/Active Sprints
  - [ ] Handle incomplete ticket rollover prompts when completing a sprint

### 4.2 Analytics & Engineering Metrics Dashboard

- [ ] **Build MongoDB aggregation pipeline endpoints** (`GET /api/projects/:id/analytics`)
  - [ ] Compute Average Cycle Time (`In Progress` -> `Done`), Lead Time (`Created` -> `Done`), Sprint Velocity (story points completed per sprint), and Workload Distribution per assignee
- [ ] **Build Analytics Dashboard UI** (`/projects/:projectId/analytics`)
  - [ ] Sprint Burndown Chart (ideal vs. remaining story points)
  - [ ] Weekly Throughput & Cycle Time Trend Chart
  - [ ] Assignee Workload Breakdown & Priority Distribution visualizations
- [ ] **Cross-Project Personal View**
  - [ ] Add a "My Issues" page (`/my-issues`) in `AppLayout` sidebar aggregating tickets assigned to or created by the logged-in user across all workspaces

---

## 5. Rich Issue Experience & Developer Productivity (P2)

### 5.1 Enhanced Ticket Fields & Subtasks

- [ ] **Markdown Descriptions & Code Blocks**
  - [ ] Support GitHub-Flavored Markdown (`react-markdown` + sanitization) in ticket descriptions and comments with Edit/Preview tabs
- [ ] **Subtasks & Checklists**
  - [ ] Embed `subtasks: [{ title, completed, _id }]` in `Ticket` schema
  - [ ] Display compact progress indicator (`3/5`) on Kanban and Grid cards
- [ ] **Labels, Due Dates & Issue Links**
  - [ ] Add project-configurable colored Labels/Tags (`Backend`, `Frontend`, `API`, `Hotfix`)
  - [ ] Add `dueDate` field with overdue badge highlighting
  - [ ] Support relational ticket links (`blocks`, `blocked_by`, `relates_to`)

### 5.2 Direct-to-Cloud File & Screenshot Attachments

- [ ] **Presigned Cloud Upload Pipeline**
  - [ ] Add `POST /api/uploads/presign` endpoint generating short-lived upload signatures for Cloudinary or AWS S3 (avoiding serverless body-size limits on Vercel)
  - [ ] Validate MIME types (images, PDFs, `.log`/`.json` files) and enforce max file size limits
- [ ] **Attachment UI & Lightbox**
  - [ ] Add drag-and-drop attachment dropzone and preview thumbnails inside the Ticket Modal
  - [ ] Allow deleting attachments with authorization checks and cloud asset cleanup

### 5.3 Mentions, Notifications & Email Invitations

- [ ] **User `@Mentions` & Notification Center**
  - [ ] Create `Notification` schema (`recipient`, `actor`, `type`, `projectId`, `ticketId`, `message`, `isRead`, `createdAt`)
  - [ ] Trigger notifications on ticket assignment, comment on authored/assigned ticket, and `@mention`
  - [ ] Add Notification Bell dropdown in `AppLayout` navbar with unread badge counter and "Mark all as read"
- [ ] **Consent-Based Email Project Invitations**
  - [ ] Create `Invite` schema with cryptographically random hashed token, role, and 7-day expiration
  - [ ] Send invitation emails via Resend or Nodemailer instead of adding users silently without confirmation
  - [ ] Build `/invites/:token` acceptance flow for both existing and newly registering users

### 5.4 Keyboard-First Ergonomics & Bundle Optimization

- [ ] **Global Command Palette (`Ctrl+K` / `Cmd+K`)**
  - [ ] Build modal command palette for instant switching between projects, jumping to tickets, creating a new issue, or toggling theme
- [ ] **Board Keyboard Shortcuts**
  - [ ] Add shortcuts (`C` to open Create Ticket modal, `/` to focus search input, `?` to view shortcut cheatsheet)
- [ ] **Code Splitting & Bundle Optimization** (`client/src/App.jsx`)
  - [ ] Lazy-load route pages (`Dashboard`, `ProjectDetails`, `Analytics`, `Backlog`) via `React.lazy()` + `Suspense` to reduce initial client JS bundle size below 250 kB

---

## 6. Authentication Lifecycle & Project-Level RBAC (P2)

### 6.1 Refresh Token Rotation & Account Management

- [ ] **Short-Lived Access Token + Rotating Refresh Token**
  - [ ] Issue 15-minute access JWT and 7-day `HttpOnly; Secure; SameSite=Strict` refresh token cookie
  - [ ] Store refresh token hashes in database to support server-side session revocation and token reuse detection
  - [ ] Add `POST /api/auth/refresh` and `POST /api/auth/logout` endpoints with silent refresh queuing in Axios interceptor
- [ ] **Account Recovery & Profile Management**
  - [ ] Add email verification and Forgot/Reset Password flow with single-use time-bound tokens
  - [ ] Build User Profile & Security Settings page (`/settings`) to update name, avatar, password, and active sessions

### 6.2 Workspace-Scoped RBAC

- [ ] **Refactor `Project.teamMembers` to role-aware membership objects**
  - [ ] Schema structure: `{ user: ObjectId, role: "owner" | "admin" | "developer" | "viewer", joinedAt: Date }`
  - [ ] Create `requireProjectRole(["owner", "admin", "developer"])` authorization middleware
  - [ ] Expose role selector dropdown in the Team Members management modal

---

## 7. Automated Testing, Observability & DevOps (P1)

> Engineering rigor and verification standards required for production confidence and collaborative open-source maintenance.

### 7.1 Automated Testing Pyramid

- [ ] **Backend Integration Tests (`Jest` + `Supertest`)**
  - [ ] Configure `mongodb-memory-server` test harness for isolated database execution
  - [ ] Write test suites covering Auth flows, Project RBAC guards, Ticket filtering/search, Cascade Deletes, and Input Validation edge cases
  - [ ] Enforce minimum 80% controller/middleware line coverage in CI
- [ ] **Frontend Unit & Component Tests (`Vitest` + React Testing Library)**
  - [ ] Test `KanbanBoard` rendering, `TicketBadges`, `CommentSection`, filter composition, and `AuthContext` guards
- [ ] **End-to-End Tests (`Playwright`)**
  - [ ] Automate critical happy paths: Register -> Create Project -> Create Ticket -> Drag Across Columns -> Post Comment -> Filter Search

### 7.2 CI/CD, Tooling & Containerization

- [ ] **GitHub Actions CI Pipeline** (`.github/workflows/ci.yml`)
  - [ ] Run ESLint checks, Vite production build verification, backend integration tests, and dependency vulnerability audits (`npm audit`) on every PR and push to `main`
- [ ] **Repository Tooling Standards**
  - [ ] Add root Prettier config and `husky` + `lint-staged` pre-commit hooks across `client/` and `server/`
  - [ ] Add Issue Templates and Pull Request Template in `.github/`
- [ ] **Containerized Local Environment**
  - [ ] Add multi-stage `Dockerfile` for `client` and `server`
  - [ ] Add root `docker-compose.yml` spinning up Frontend, Backend, MongoDB, and Redis with a single `docker compose up` command

### 7.3 Observability, API Docs & Caching

- [ ] **OpenAPI 3.0 / Swagger Documentation**
  - [ ] Document all REST endpoints, auth schemes, and schemas using Swagger/OpenAPI spec exposed at `/api/docs`
- [ ] **Structured Logging & Telemetry**
  - [ ] Replace `console.log`/`console.error` in `server/` with structured JSON logging (`pino`) and per-request correlation IDs
  - [ ] Add deep health-check endpoint (`GET /api/health`) verifying database ping latency, uptime, and runtime environment
- [ ] **Serverless Caching Layer**
  - [ ] Integrate Upstash Redis caching for read-heavy endpoints (project metadata, analytics aggregations) with deterministic cache invalidation on writes

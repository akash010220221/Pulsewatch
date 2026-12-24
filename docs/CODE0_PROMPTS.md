# Code0 prompts

Run these in order in CodeZero chat. Read each diff, test it, fill in `CODE0_LOG.md`, then commit.

## 1. Plan (Planned mode)
> Read this repository. PulseWatch is a MERN uptime monitor with incident tracking. Users sign up, log in and add URLs. The server checks each active URL every minute, opens one incident after 3 consecutive failures and resolves it on recovery. Users can acknowledge incidents. The dashboard shows uptime %, response times, MTTA and MTTR, and there is a public status page. Propose Mongoose models with indexes, API routes, React pages and a phased task list. Use plain JavaScript and keep the existing structure and Docker Compose setup. Do not write code until I approve.

## 2. Login
> Implement signup, login, logout and current-user routes using bcrypt and a JWT in an httpOnly, SameSite cookie. Validate input with Zod and rate limit login and signup. Read JWT_SECRET from the environment, fail at startup if it is missing, and update compose.yaml and .env.example. Every later query must be scoped to the logged-in user.

## 3. Monitor API
> Implement create, list, read, update, pause and delete for monitors using routes, controllers and services. Validate with Zod. Accept only http and https URLs. Return 404 when a monitor belongs to another user.

## 4. Checker and incidents
> Implement the background checker with node-cron: run every minute, use a 10 second timeout, limit concurrency and never let runs overlap. Save status and response time, and expire old checks with a TTL index. After 3 consecutive failures open one incident, and enforce one open incident per monitor with a partial unique index. Resolve it on recovery. Block private, loopback and link-local addresses, including after DNS resolution and on redirects. Add an environment setting that allows private addresses for local testing only.

## 5. Dashboard and status page
> Build the React pages: login, signup, dashboard, monitor detail with a response-time chart, incident list with acknowledge, and the public status page. Use React Router, TanStack Query and Recharts. Handle loading, empty and error states. The public page must not expose monitor URLs or user details.

## 6. Tests (Test Writer)
> Write Vitest and Supertest tests for login, monitor validation, access between two users, opening an incident after exactly 3 failures, no duplicate incidents, and recovery. Use mongodb-memory-server.

## 7. Review (Security Reviewer, then Bug Hunter)
> Review authentication, access control and the URL checker for security problems and bugs. List findings with file and line, and how to reproduce each. Do not change code yet.

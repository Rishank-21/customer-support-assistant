# AI Customer Support System

A full-stack customer support assistant that routes queries to specialized AI agents (`support`, `order`, `billing`), stores conversation history, and supports both standard and streaming replies.

## Features

- Multi-agent routing with Gemini-powered orchestration
- Tool-backed domain agents for order, billing, and support use cases
- Conversation persistence with PostgreSQL + Prisma
- Real-time typing/message events with Socket.IO
- Streaming response endpoint for incremental assistant output
- React + Vite frontend with conversation history and agent selection

## Tech Stack

- Frontend: React, TypeScript, Vite, Socket.IO Client
- Backend: Node.js, TypeScript, Hono, Socket.IO
- Database: PostgreSQL (Prisma Postgres), Prisma ORM
- AI: Google Gemini (`@google/generative-ai`)

## Project Structure

```text
.
|-- frontend/
|-- backend/
|   |-- prisma/
|   |-- src/
|-- README.md
```

## Prerequisites

- Node.js 18+
- npm
- PostgreSQL (or `npx prisma dev` local Prisma Postgres)
- Gemini API key

## Quick Start

### 1. Install dependencies

```powershell
cd backend
npm i
cd ..\frontend
npm i
```

### 2. Start local database (Prisma Postgres)

Open a terminal in `backend/` and run:

```powershell
npx prisma dev
```

Copy the `DATABASE_URL` and `SHADOW_DATABASE_URL` values printed in the terminal.

### 3. Configure environment variables

Create/update `backend/.env`:

```env
DATABASE_URL="postgres://..."
SHADOW_DATABASE_URL="postgres://..."
GEMINI_API_KEY="your_gemini_api_key"
```

### 4. Generate Prisma client, migrate, and seed

```powershell
cd backend
npx prisma generate
npx prisma migrate dev --name init
npx tsx prisma/seed.ts
```

### 5. Run backend

```powershell
cd backend
npm run dev
```

Backend runs at `http://localhost:3000`.

### 6. Run frontend

```powershell
cd frontend
npm run dev
```

Frontend runs at `http://localhost:5173` and proxies `/api` + `/health` to backend.

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/chat/messages` | Send a normal chat message |
| `POST` | `/api/chat/messages/stream` | Send a message and stream response |
| `GET` | `/api/conversations` | List conversations |
| `GET` | `/api/conversations/:id` | Get conversation messages |
| `DELETE` | `/api/conversations/:id` | Delete a conversation |
| `GET` | `/api/agents` | List available agents |
| `GET` | `/api/agents/:type/capabilities` | Get capabilities for one agent |
| `GET` | `/health` | Health check |

## Available Agents

- `support`: FAQs, troubleshooting, conversation history
- `order`: order status, tracking, cancellations
- `billing`: payments, refunds, invoices

## Useful Scripts

### Backend (`backend/package.json`)

- `npm run dev` - start backend in watch mode
- `npm run start` - start backend once

### Frontend (`frontend/package.json`)

- `npm run dev` - start Vite dev server
- `npm run build` - production build
- `npm run preview` - preview build

## Notes

- Rate limiting is applied to `/api/chat/*`.
- Socket.IO server expects frontend origin `http://localhost:5173`.
- Seed data includes sample conversations, FAQ entries, order/payment records.

## Troubleshooting

- `DATABASE_URL is not set`: verify `backend/.env` exists and has valid values.
- Prisma migration issues: run `npx prisma generate` before `npx prisma migrate dev`.
- Frontend cannot hit API: confirm backend is running on `http://localhost:3000`.
- Missing AI responses: verify `GEMINI_API_KEY` is set correctly.

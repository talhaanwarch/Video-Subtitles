# Video Subtitles – Frontend

React + TypeScript + Vite + Tailwind UI for the Video Subtitles system. Connects to the existing Node backend and Python AI services.

## Requirements
- Node.js 18+

## Quick start
```bash
cd frontend
npm install
# Create env file (adjust API base if needed)
echo "VITE_APP_NAME=Video Subtitles AI" > .env
echo "VITE_API_BASE_URL=http://localhost:4000" >> .env

npm run dev
```

- Dev server: http://localhost:5173
- Backend default: http://localhost:4000

## Scripts
- npm run dev – start dev server
- npm run build – production build
- npm run preview – preview production build

## Environment variables
- VITE_APP_NAME – App display name
- VITE_API_BASE_URL – Backend base URL (e.g. http://localhost:4000)

## Tech stack
- React 18, TypeScript, Vite
- Tailwind CSS
- React Router
- TanStack Query (React Query)
- Zustand (auth store)
- Axios
- Zod + React Hook Form

## Project structure
```
frontend/
├─ index.html
├─ vite.config.ts
├─ tsconfig*.json
├─ src/
│  ├─ App.tsx
│  ├─ main.tsx
│  ├─ index.css
│  ├─ components/           # Navbar, ProtectedRoute, cards, table, etc.
│  ├─ pages/                # Landing, Login, Register, Dashboard
│  ├─ services/             # API client functions
│  ├─ lib/                  # axios instance, queryClient, config
│  ├─ hooks/                # useAuth
│  ├─ store/                # auth store (Zustand)
│  └─ types/                # API types
```

## Routing
- / – Landing
- /auth/login – Login
- /auth/register – Register
- /dashboard – Protected; requires auth

## API integration
Uses the backend endpoints from the main project:
- Auth: POST /api/auth/register, POST /api/auth/login, POST /api/auth/logout, GET /api/auth/me
- Analytics: GET /api/analytics/summary
- Upload: POST /api/video/upload (multipart)
- History: GET /api/video/artifacts?page=1&limit=10
- Status: GET /api/video/status/:videoId (polled for processing)
- Artifact URL: GET /api/video/artifact/:id/url

## Notes
- vite.config.ts proxies /api and /health to VITE_API_BASE_URL during dev.
- Auth token is stored in a persisted Zustand store; Authorization: Bearer <token> is attached via Axios interceptor.

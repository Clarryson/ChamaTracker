# Chama Tracker Frontend

Green-themed React + TypeScript + Tailwind CSS frontend for **Chama Tracker**, built against the NestJS REST API specification (`/api/v1`).

## Quick Start

```bash
cd frontend
npm install
npm run dev
```

The dev server starts at `http://localhost:5173` and proxies `/api` to `http://localhost:3000`.

### Environment Variables

Copy `.env.example` to `.env` if you want to point directly to a custom API URL:

```env
VITE_API_URL=http://localhost:3000/api/v1
```

## Scripts

- `npm run dev` — Start Vite development server
- `npm run typecheck` — Run TypeScript compiler checks (`tsc --noEmit`)
- `npm run build` — Build production bundle (`dist/`)
- `npm run preview` — Preview production build locally

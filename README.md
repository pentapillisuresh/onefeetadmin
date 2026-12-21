# Updated local CAD demo

**Start with [CAD-DEMO-SETUP.md](CAD-DEMO-SETUP.md)** for the current setup, real DXF import, no-key map, and fixed OTP. Older instructions below are retained as background. Do not overwrite the new backend routes with legacy patches.

# 1Feet Admin Dashboard

React 18 JSX + Vite + Tailwind CSS, split into independent pages and components. Uses the REST endpoints of the earlier **plotsview-style-mysql-backend** package, not mock data.

## Install

```bash
npm install
cp .env.example .env      # On Windows: copy .env.example .env
npm run dev
```

Set `VITE_API_URL=http://localhost:4000/api`, `VITE_SOCKET_URL=http://localhost:4000` and optionally `VITE_GOOGLE_MAPS_API_KEY` in `.env`.

The MySQL backend needs its own `.env`, migrations and successful `npm run dev` at port 4000. First login uses the admin account created from backend environment settings; updating those settings will not automatically change a previously created account.

## Pages

- `/login`: Super Admin only, real `/auth/login` and `/auth/me` requests
- `/dashboard`: aggregate counts and recent ventures
- `/companies`: company review and status changes
- `/ventures`: create, edit, search, submit, review, publish, archive
- `/ventures/:id`: details, workflow links
- `/plots`: plot records, prices, availability updates
- `/layouts`: versioned layout records and submission/publishing
- `/map-studio`: optional Google Satellite map, coordinates, existing GeoJSON polygons **(read-only geometry)**
- `/documents`: document upload/download and CAD job list
- `/enquiries`, `/site-visits`, `/bookings`: workflow management
- `/reports`, `/notifications`, `/audit-logs`, `/settings`

## Important integration limits

- No fabricated database records or dashboard statistics.
- MySQL backend CAD upload does **not** convert DWG/DXF into geometry. Map Studio shows polygons after another service imports validated geometry.
- No true drawing/splitting/merging CAD tools until the backend gains corresponding version-aware APIs.
- The MySQL backend's earlier public GeoJSON route is public by default. Customer layout login-gating requires the previously provided backend protection patch (or equivalent middleware).
- Google Maps requires a restricted browser key and Maps JavaScript API billing enabled.
- The health button assumes `/api/health` exists, as in the earlier backend.
- Session uses sessionStorage token for development. Production deployment should use a hardened authentication lifecycle, rate limiting and XSS defenses.
- Full live MySQL integration test has **not** been run in this environment.

## Source tree

```text
src/
  App.jsx                  # Routes and auth gate
  api.js                   # Axios + bearer token
  components/ui.jsx        # Common table/form/modal/status components
  layouts/AdminShell.jsx   # Responsive 1Feet sidebar/header
  pages/                   # One file per admin page
  pages/MapStudio.jsx      # Satellite preview and location editor
  pages/Settings.jsx       # API and integration diagnostics
  lib/geo.js               # Geometry utilities
```

## API contracts confirmed against existing backend

`/api/auth/login`, `/api/auth/me`, `/api/manage/dashboard`, `/api/manage/companies`, `/api/manage/ventures`, `/api/manage/ventures/:id`, `/api/manage/ventures/:ventureId/plots`, `/api/manage/ventures/:ventureId/layouts`, `/api/manage/documents`, `/api/manage/enquiries`, `/api/manage/site-visits`, `/api/manage/bookings`, `/api/manage/reports`, `/api/manage/notifications`, `/api/manage/audit-logs`.

## Security note

Rotate admin/MySQL credentials displayed in screenshots. Keep all backend secrets in backend `.env` only. The Google Maps frontend key should be domain/API-restricted.

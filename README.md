# Booking widget

Small appointment-booking widget. Express + React, TypeScript end-to-end.

## Run

```bash
npm install
npm run dev:server    # in one terminal — starts the API on :3000
npm run dev:client    # in another — starts the React app (default :5173, proxies /api -> :3000)
```

Open the Local URL Vite prints (usually http://localhost:5173). If that port is already in use, Vite picks the next free port (e.g. :5174).

```bash
npm test              # needs the API running on :3000
npm run typecheck
npm run lint
```

## Notes

Earlier reports covered double-booking races, past slots in the list, and wrong confirmation times across timezones. Those paths have been tightened in the server and client; see the test suite for the guarded behaviors.

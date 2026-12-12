# SPCT ALUMNI

DCWD web app — React 19, TypeScript, Vite, Ant Design 5.

## Run it

```bash
npm install
cp .env.example .env.development   # then set the Supabase keys (or VITE_API_BASE_URL_DEV)
npm run dev
```

The public site is at `http://localhost:5173/spct/alumni/`.

- **With Supabase** (`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` set): the database is in
  `supabase/`. Set it up with `supabase/README.md` ("Connect the app"). Staff sign in at
  `/spct/alumni/auth` with an emailed link.
- **Without:** the app runs on built-in sample data, and the DCWD portal signs staff in through
  `/spct/alumni/auth?token=<token>` and `account/me`.

## Scripts

| Command | Does |
| --- | --- |
| `npm run dev` | dev server with hot reload |
| `npm run build` | type-check, then build into `build/` |
| `npm run build:staging` | the same with `.env.staging` |
| `npm run lint` | ESLint |
| `npm test` | Vitest |
| `npm run preview` | serve the built app |

The app is served under `/spct/alumni/`; deploy `build/` there.

See `CLAUDE.md` for the architecture and conventions.

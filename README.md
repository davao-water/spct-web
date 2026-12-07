# SPCT ALUMNI

DCWD web app — React 19, TypeScript, Vite, Ant Design 5.

## Run it

```bash
npm install
cp .env.example .env.development   # then set VITE_API_BASE_URL_DEV
npm run dev
```

Open `http://localhost:5173/spct/alumni/auth?token=<token>`. The app has no login form: the
DCWD portal hands over the token, and the app loads the signed-in account from `account/me`.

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

// Prints fresh server keys for one environment. Run: node scripts/spct-keys.ts
// Put them in that environment's secret store only (never in a VITE_ variable, never in git).
// Every environment (local cloud-dev, staging, production) gets its own set.
import { randomBytes, toB64url } from "../supabase/functions/_shared/spct/crypto.ts";

const key = () => toB64url(randomBytes(32));
console.log(`SPCT_GATEWAY_SECRET=${key()}`);
console.log(`SPCT_LOOKUP_KEY=${key()}`);
console.log(`SPCT_ENCRYPTION_KEY=v1:${key()}`);
console.log(`# Password for the spct_api database login (see PROGRESS.md, "Cloud development project"):`);
console.log(`SPCT_API_DB_PASSWORD=${toB64url(randomBytes(24))}`);

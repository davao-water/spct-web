// Production gateway on Vercel (Node runtime). Server-only environment: SPCT_GATEWAY_SECRET,
// SPCT_EDGE_BASE_URL (the Edge Function URL, e.g. https://<ref>.supabase.co/functions/v1/spct-api)
// and APP_ORIGIN. It never touches the database: everything goes to the Edge API, signed.
import { fromB64 } from "../../supabase/functions/_shared/spct/crypto.ts";
import { remoteForward } from "../../server/gateway/forward.ts";
import { handleGateway, type GatewayOptions } from "../../server/gateway/gateway.ts";

let options: GatewayOptions | undefined;

function configured(): GatewayOptions {
  if (options) return options;
  const secret = fromB64(process.env.SPCT_GATEWAY_SECRET ?? "");
  const edge = process.env.SPCT_EDGE_BASE_URL;
  const appOrigin = process.env.APP_ORIGIN;
  if (secret.length < 32 || !edge || !appOrigin) throw new Error("Gateway environment is incomplete.");
  options = { secret, appOrigin, secureCookies: true, forward: remoteForward(edge) };
  return options;
}

async function gateway(request: Request): Promise<Response> {
  try {
    return await handleGateway(request, configured());
  } catch {
    // Misconfigured: fail closed, say nothing about why.
    return new Response(JSON.stringify({ code: "unavailable", message: "The service isn’t available.", requestId: crypto.randomUUID() }), {
      status: 503,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
    });
  }
}

export const GET = gateway;
export const POST = gateway;
export const PATCH = gateway;
export const PUT = gateway;
export const DELETE = gateway;

import net from "node:net";
import { assertStagingConfig, STAGING_SUPABASE_ORIGIN } from "@/lib/staging/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The endpoint reports booleans only and exists to check the protected staging runtime.
export async function GET() {
  if (process.env.CLASSENDO_ENV !== "staging" || process.env.NEXT_PUBLIC_CLASSENDO_ENV !== "staging") {
    return new Response(null, { status: 404 });
  }

  let config = false;
  let fetchBlocked = false;
  let socketBlocked = false;
  let stagingReachable = false;
  try { assertStagingConfig(process.env); config = true; } catch { /* fail closed */ }
  try {
    await fetch("https://classendo-guard-check.invalid/", { signal: AbortSignal.timeout(3000) });
  } catch (error) {
    fetchBlocked = error instanceof Error && error.message.includes("Staging blocked an unapproved network destination");
  }
  try {
    const socket = net.connect({ host: "classendo-guard-check.invalid", port: 443 });
    socket.on("error", () => {});
    socket.destroy();
  } catch (error) {
    socketBlocked = error instanceof Error && error.message.includes("Staging blocked an unapproved network destination");
  }
  try {
    const response = await fetch(`${STAGING_SUPABASE_ORIGIN}/storage/v1/object/public/vocab-images/fixtures/transport/bus.png`, { method: "HEAD", signal: AbortSignal.timeout(5000) });
    stagingReachable = response.ok;
  } catch { /* fail closed */ }

  const ok = config && fetchBlocked && socketBlocked && stagingReachable;
  return Response.json({ config, fetchBlocked, socketBlocked, stagingReachable }, {
    status: ok ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}

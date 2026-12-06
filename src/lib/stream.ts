// NDJSON streaming helper for route handlers: emit({type, ...}) lines while work runs.
import "server-only";

export function ndjson(run: (emit: (e: Record<string, unknown>) => void) => Promise<void>) {
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const emit = (e: Record<string, unknown>) => {
        try { controller.enqueue(enc.encode(JSON.stringify(e) + "\n")); } catch {}
      };
      try {
        await run(emit);
      } catch (e: any) {
        emit({ type: "error", error: String(e?.message || e) });
      } finally {
        try { controller.close(); } catch {}
      }
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
}

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});

const cors = (response, origin) => {
  const headers = new Headers(response.headers);
  headers.set("access-control-allow-origin", origin || "*");
  headers.set("access-control-allow-methods", "GET,POST,OPTIONS");
  headers.set("access-control-allow-headers", "content-type,authorization");
  headers.set("vary", "Origin");
  return new Response(response.body, { status: response.status, headers });
};

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return cors(new Response(null, { status: 204 }), origin);
    }
    if (url.pathname === "/api/health" && request.method === "GET") {
      return cors(json({ ok: true, service: "feol-api", environment: env.APP_ENV || "development" }), origin);
    }
    if (url.pathname.startsWith("/api/payments/") || url.pathname.startsWith("/api/shipping/")) {
      return cors(json({ error: "Integration is not enabled yet. Configure provider credentials and implement server-side validation before use." }, 501), origin);
    }
    return cors(json({ error: "Not found" }, 404), origin);
  }
};

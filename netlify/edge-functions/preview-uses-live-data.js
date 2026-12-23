// Deploy previews and branch deploys normally get their own copy of the database,
// so cards made while testing never showed up in the live /admin page or counter
// (only the Google backup got them). On those deploys, every request that reads or
// writes site data is passed on to the live site instead, so testing a preview
// updates the real /admin list, counter, templates and orders.
// Production (and local `netlify dev`) handle the requests themselves as usual.
const LIVE_SITE = "https://trashtalkrecyclingstation.netlify.app";
const PROXY_CONTEXTS = new Set(["deploy-preview", "branch-deploy"]);
const HOP_HEADERS = ["host", "connection", "content-length", "accept-encoding", "x-forwarded-host", "x-forwarded-for", "x-nf-request-id"];

export default async (request, context) => {
  if (!PROXY_CONTEXTS.has(context.deploy && context.deploy.context)) return;
  // Never forward a request that has already been forwarded once.
  if (request.headers.get("x-tt-preview-proxy")) return;

  const url = new URL(request.url);
  const target = new URL(url.pathname + url.search, LIVE_SITE);
  if (target.host === url.host) return;

  const headers = new Headers(request.headers);
  HOP_HEADERS.forEach((h) => headers.delete(h));
  headers.set("x-tt-preview-proxy", "1");

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const upstream = await fetch(target, {
    method: request.method,
    headers,
    body: hasBody ? await request.arrayBuffer() : undefined,
    redirect: "manual",
  });

  const outHeaders = new Headers(upstream.headers);
  outHeaders.delete("content-encoding");
  outHeaders.delete("content-length");
  outHeaders.set("x-tt-data-source", "live-site");
  return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: outHeaders });
};

export const config = {
  path: [
    "/api/counter",
    "/api/log-conversation",
    "/api/upload-to-drive",
    "/api/admin/*",
    "/api/public/*",
    "/api/leads",
    "/api/orders",
    "/api/templates",
    "/tpl-img/*",
    "/tpl-orig/*",
    "/c/*",
  ],
};

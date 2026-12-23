// Hands the browser a short-lived (10 minute) Azure Speech pass for the microphone
// button, so the real key never leaves the server.
//   POST /api/speech-token -> { token, region }
const REGION = "southeastasia"; // must match the region of the Azure Speech resource

export default async (req) => {
  // Only this site's own pages may ask for a pass.
  const origin = req.headers.get("origin");
  let sameSite = false;
  try {
    sameSite = new URL(origin).host === new URL(req.url).host;
  } catch {
    // Missing or malformed origin: refused below.
  }
  if (!sameSite) return Response.json({ error: "Forbidden" }, { status: 403 });

  const key = process.env.API_KEY_AZZURE;
  if (!key) {
    console.error("speech-token: API_KEY_AZZURE is not set");
    return Response.json({ error: "unavailable" }, { status: 503 });
  }

  try {
    const resp = await fetch(`https://${REGION}.api.cognitive.microsoft.com/sts/v1.0/issueToken`, {
      method: "POST",
      headers: { "Ocp-Apim-Subscription-Key": key },
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok) throw new Error(`Azure answered ${resp.status}`);
    return Response.json({ token: await resp.text(), region: REGION }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("speech-token failed", err && err.message ? err.message : err);
    return Response.json({ error: "unavailable" }, { status: 502 });
  }
};

export const config = {
  path: "/api/speech-token",
  method: "POST",
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] },
};

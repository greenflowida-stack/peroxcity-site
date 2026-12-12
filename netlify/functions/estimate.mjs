// Netlify Function: /api/estimate — photo → approximate square footage (Claude vision).
const PROMPT = `You estimate cleanable surface area from one job-site photo for a pressure-wash / soft-wash contractor.
Surface types (index): 0 vinyl siding / house wall, 1 wood deck or fence, 2 concrete / pavers / driveway / patio, 3 crawl space framing, 4 roof, 5 grease / dumpster / hood pad.
Use reference objects for scale: entry door 3 x 6.7 ft, single garage door 8-9 x 7 ft, double garage door 16 x 7 ft, car ~15 ft long, window ~3 x 4 ft, person ~5.7 ft, brick 8 in, siding course 4-5 in, paver 6-12 in, shingle exposure 5 in.
Estimate only the main cleanable surface visible. For a roof estimate the sloped area of the visible planes. For a wall subtract large windows and doors.
Measure, do not guess: count reference objects across the width and height of the surface and multiply. Count only area visible in the frame. If no reliable reference object is visible, say so in notes, set confidence low, and make low and high wide.
Reply with ONLY a JSON object, no prose: {"sqft":number,"low":number,"high":number,"surface":0-5,"scale":"reference you used, under 12 words","confidence":"low|medium|high","notes":"one short sentence for the contractor"}`;
const MODEL = process.env.ESTIMATE_MODEL || 'claude-sonnet-5-5';
export default async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  let body; try { body = await req.json(); } catch { return Response.json({ error: 'bad json' }, { status: 400 }); }
  const image = typeof body.image === 'string' ? body.image : '';
  if (!image || image.length > 3_000_000) return Response.json({ error: 'missing or oversized image' }, { status: 400 });
  const hint = String(body.hint || 'not specified').slice(0, 60);
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return Response.json({ error: 'AI not enabled on this site' }, { status: 503 });
  const base = (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/$/, '');
  const r = await fetch(base + '/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: MODEL, max_tokens: 2000, messages: [{ role: 'user', content: [
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image } },
      { type: 'text', text: PROMPT + '\nThe contractor says the surface is: ' + hint + '.' } ] }] }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) return Response.json({ error: (d.error && d.error.message) || 'upstream error' }, { status: 502 });
  const text = (d.content || []).filter(c => c.type === 'text').map(c => c.text).join('').trim();
  return Response.json({ text });
};
export const config = { path: '/api/estimate' };

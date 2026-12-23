// Netlify Function: /api/oxi-webhook — receives AgentPhone webhooks for Oxi (the PeroXcity phone agent)
// and files each finished call or inbound text as a lead in the "oxi-lead" Netlify form.
// Netlify then emails the lead to the CRM inbox (Forms > oxi-lead > Form notifications).
//
// Setup: put the webhook's signing secret (AgentPhone dashboard) in the site env var AGENTPHONE_WEBHOOK_SECRET.
// Without it every delivery is refused, and AgentPhone retries for several hours, so nothing is lost.
import { createHmac, timingSafeEqual } from 'node:crypto';

const FORM = 'oxi-lead';
const MAX_AGE_SECONDS = 300;          // AgentPhone: reject timestamps more than 5 minutes off
const MAX_TRANSCRIPT = 20000;
const SUMMARY_MODEL = process.env.LEAD_SUMMARY_MODEL || 'claude-haiku-5-5';
const SUMMARY_PROMPT = 'You write the lead note for a sales desk from a phone call transcript between Oxi (an AI phone agent for PeroXcity cleaner) and a caller. ' +
  'Use only facts stated in the transcript; leave out anything not said; never guess. ' +
  'Reply with ONLY a JSON object: {"headline":"at most 12 words: who called and what they want","summary":"2 to 4 short plain sentences covering, when stated: caller name, pro or homeowner, company, surface and job size, product interest, ZIP or state, callback number, timeline, and the next step"}';

// AgentPhone does not always send a summary. When it is missing, write one from the transcript with the site's
// AI key. Any failure or slow reply returns null and the lead is filed with the caller's own words instead.
async function summarize(transcript) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key || !transcript) return null;
  const base = (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/$/, '');
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 12000);
  try {
    const r = await fetch(base + '/v1/messages', {
      method: 'POST', signal: stop.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: SUMMARY_MODEL, max_tokens: 2000, system: SUMMARY_PROMPT, messages: [{ role: 'user', content: 'TRANSCRIPT\n' + transcript.slice(0, 12000) }] }),
    });
    if (!r.ok) return null;
    const d = await r.json();
    const text = (d.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
    const m = text.match(/\{[\s\S]*\}/); if (!m) return null;
    const j = JSON.parse(m[0]);
    const headline = String(j.headline || '').replace(/\s+/g, ' ').trim().slice(0, 110), summary = String(j.summary || '').trim().slice(0, 900);
    return headline && summary ? { headline, summary } : null;
  } catch { return null; } finally { clearTimeout(timer); }
}

function signatureOk(secret, timestamp, rawBody, header) {
  const sent = String(header || '').replace(/^sha256=/, '').trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(sent)) return false;
  const want = createHmac('sha256', secret).update(timestamp + '.' + rawBody).digest('hex');
  return timingSafeEqual(Buffer.from(sent, 'hex'), Buffer.from(want, 'hex'));
}

function easternTime(iso) {
  const d = new Date(iso || Date.now());
  if (isNaN(d)) return String(iso || '');
  return d.toLocaleString('en-US', { timeZone: 'America/New_York', dateStyle: 'medium', timeStyle: 'short' }) + ' ET';
}
function duration(sec) { const s = Math.max(0, Math.round(Number(sec) || 0)); return Math.floor(s / 60) + ' min ' + (s % 60) + ' sec'; }

// One lead record per event we care about; null for everything else.
function toLead(evt) {
  const d = evt.data || {}, test = evt.test ? '[TEST] ' : '';
  if (evt.event === 'agent.call_ended') {
    const inbound = d.direction !== 'outbound', caller = inbound ? d.from : d.to;
    const lines = Array.isArray(d.transcript) ? d.transcript.map(t => (t.role === 'agent' ? 'Oxi: ' : 'Caller: ') + String(t.content || '')) : [];
    return {
      subject: test + 'Oxi call: ' + (caller || 'unknown number') + (d.summary ? ' — ' + String(d.summary).slice(0, 90) : ''),
      type: inbound ? 'Inbound call' : 'Outbound call', phone: caller || '', when: easternTime(d.endedAt || evt.timestamp),
      duration: duration(d.durationSeconds), summary: d.summary || '', sentiment: d.userSentiment || '',
      _caller: caller || 'unknown number', _test: test, _said: lines.filter(l => l.startsWith('Caller: ')).map(l => l.slice(8).trim()).filter(Boolean).join(' '),
      outcome: d.callSuccessful === true ? 'Call completed its goal' : d.callSuccessful === false ? 'Call did not complete its goal' : '',
      ended_by: d.disconnectionReason || '', transcript: lines.join('\n').slice(0, MAX_TRANSCRIPT), reference: d.callId || '',
    };
  }
  if (evt.event === 'agent.message' && evt.channel !== 'voice' && d.direction !== 'outbound') {
    const media = [].concat(d.mediaUrls || [], d.mediaUrl || []).filter(Boolean);
    const history = Array.isArray(evt.recentHistory) ? evt.recentHistory.map(h => (h.direction === 'inbound' ? 'Them: ' : 'Oxi: ') + String(h.content || '')) : [];
    return {
      subject: test + 'Oxi text: ' + (d.from || 'unknown number') + ' — ' + String(d.message || '(no text)').slice(0, 90),
      type: 'Text (' + (evt.channel || 'sms') + ')', phone: d.from || '', when: easternTime(d.receivedAt || evt.timestamp),
      duration: '', summary: String(d.message || '') + (media.length ? '\n\nAttachments:\n' + media.join('\n') : ''), sentiment: '', outcome: '', ended_by: '',
      transcript: history.join('\n').slice(0, MAX_TRANSCRIPT), reference: d.conversationId || d.messageId || '',
    };
  }
  return null;
}

export default async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const secret = process.env.AGENTPHONE_WEBHOOK_SECRET;
  if (!secret) return Response.json({ error: 'webhook secret not configured' }, { status: 503 });

  const raw = await req.text();
  const ts = req.headers.get('x-webhook-timestamp') || '';
  const age = Math.abs(Date.now() / 1000 - Number(ts));
  if (!ts || !(age <= MAX_AGE_SECONDS) || !signatureOk(secret, ts, raw, req.headers.get('x-webhook-signature'))) {
    return Response.json({ error: 'bad signature' }, { status: 401 });
  }

  let evt; try { evt = JSON.parse(raw); } catch { return Response.json({ error: 'bad json' }, { status: 400 }); }
  const lead = toLead(evt);
  // Anything that is not a finished call or an inbound text is acknowledged and dropped. The empty reply also
  // means that if a live voice turn ever arrives here, it is ignored rather than answered.
  if (!lead) return new Response(null, { status: 204 });

  if (evt.event === 'agent.call_ended' && !lead.summary) {
    const ai = lead._said ? await summarize(lead.transcript) : null;   // nothing to summarize if the caller never spoke
    if (ai) { lead.summary = ai.summary; lead.subject = lead._test + 'Oxi call: ' + lead._caller + ' — ' + ai.headline; }
    else if (lead._said) { lead.summary = 'Caller said: ' + lead._said.slice(0, 600); lead.subject = lead._test + 'Oxi call: ' + lead._caller + ' — ' + lead._said.slice(0, 80); }
    else lead.summary = '(caller did not speak)';
  }
  delete lead._caller; delete lead._test; delete lead._said;

  const body = new URLSearchParams({ 'form-name': FORM, ...lead, delivery: req.headers.get('x-webhook-id') || '' });
  const site = process.env.URL || new URL(req.url).origin;
  const r = await fetch(site + '/', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'PeroXcity-Oxi-Lead/1.0 (Netlify Function)' }, body: body.toString() });
  // A non-2xx here makes AgentPhone retry, so a lead is not lost if the form post fails.
  if (!r.ok) return Response.json({ error: 'could not file lead', status: r.status }, { status: 502 });
  return Response.json({ ok: true });
};

export const config = { path: '/api/oxi-webhook' };

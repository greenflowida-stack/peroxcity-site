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
// The lead is described in the CRM's own terms (Streak "Prospect Pipeline" fields, see CRM-FIELDS.md):
// Stage, Priority A/B/C, Account Type, City/State, Lead Source, Estimated Value, Notes.
const SUMMARY_PROMPT = 'You write the CRM entry for a sales desk from a phone call transcript between Oxi (an AI phone agent for PeroXcity cleaner) and a caller. ' +
  'Use only facts stated in the transcript; leave a field as an empty string when it was not said; never guess. ' +
  'priority: "A" = a verifiable sales inquiry: the caller says what they want to clean or buy AND gives something to follow up with (a name, company, callback number, email, or ZIP/state). ' +
  '"B" = some real information but not enough to act on confidently, or a non-sales matter (order problem, vendor, question only). "C" = wrong number or nothing usable. ' +
  'stage: for priority A use "Contractor Qualified" if they are a pro, contractor or business, "Homeowner Qualified" if they are a homeowner or DIY, and "Prospect" if they did not say which. For B and C use "Lead". ' +
  'account_type: "Contractor", "Distributor", "Dealer" or "Hybrid" only if the caller said so; empty for homeowners and when unknown. ' +
  'estimated_value: a dollar figure only when the caller named a product and a quantity, using these prices: concentrate kit $99 for one, $178 for two, $79 each for three or more; ready-to-use gallon $29; ready-to-use 5-gallon pail $129. Otherwise empty. ' +
  'Reply with ONLY a JSON object: {"priority":"A|B|C","stage":"...","name":"caller name and company when stated","account_type":"...","city_state":"city, state or ZIP when stated","estimated_value":"...","headline":"at most 12 words: who called and what they want","notes":"2 to 4 short plain sentences covering, when stated: pro or homeowner, surface and job size, product interest, callback number, timeline","next_step":"one short instruction for the sales rep, naming the person and the number to use when stated; empty string if there is nothing to do"}';
const STAGES = ['Lead', 'Prospect', 'Contractor Qualified', 'Homeowner Qualified'];
const ACCOUNT_TYPES = ['Contractor', 'Distributor', 'Dealer', 'Hybrid'];
const MIN_CALLER_WORDS = 4;           // fewer than this is treated as a hang-up, with no AI call

// Reads the transcript with the site's AI key and returns the CRM fields, a headline and a next step.
// Any failure or slow reply returns null and the lead is filed with the caller's own words instead.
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
    const clean = (v, n) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, n);
    const pick = (v, list) => list.find(x => x.toLowerCase() === clean(v, 40).toLowerCase()) || '';
    const headline = clean(j.headline, 110), notes = String(j.notes || '').trim().slice(0, 900);
    if (!headline || !notes) return null;
    const priority = pick(j.priority, ['A', 'B', 'C']) || 'B';
    return { headline, notes, priority, stage: pick(j.stage, STAGES) || (priority === 'A' ? 'Prospect' : 'Lead'),
      name: clean(j.name, 120), account_type: pick(j.account_type, ACCOUNT_TYPES), city_state: clean(j.city_state, 80),
      estimated_value: clean(j.estimated_value, 20), next_step: clean(j.next_step, 240) };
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
      stage: '', priority: '', name: '', account_type: '', city_state: '', estimated_value: '', next_step: '', lead_source: 'Oxi phone call',
      type: inbound ? 'Inbound call' : 'Outbound call', phone: caller || '', when: easternTime(d.endedAt || evt.timestamp),
      duration: duration(d.durationSeconds), notes: d.summary || '', sentiment: d.userSentiment || '',
      _caller: caller || 'unknown number', _test: test, _said: lines.filter(l => l.startsWith('Caller: ')).map(l => l.slice(8).trim()).filter(Boolean).join(' '),
      outcome: d.callSuccessful === true ? 'Call completed its goal' : d.callSuccessful === false ? 'Call did not complete its goal' : '',
      ended_by: d.disconnectionReason || '', transcript: lines.join('\n').slice(0, MAX_TRANSCRIPT), reference: d.callId || '',
    };
  }
  if (evt.event === 'agent.message' && evt.channel !== 'voice' && d.direction !== 'outbound') {
    const media = [].concat(d.mediaUrls || [], d.mediaUrl || []).filter(Boolean);
    const history = Array.isArray(evt.recentHistory) ? evt.recentHistory.map(h => (h.direction === 'inbound' ? 'Them: ' : 'Oxi: ') + String(h.content || '')) : [];
    return {
      subject: test + '[B · Lead] Oxi text: ' + (d.from || 'unknown number') + ' — ' + String(d.message || '(no text)').slice(0, 90),
      stage: 'Lead', priority: 'B', next_step: 'Reply to this text or call ' + (d.from || 'the sender') + '.', lead_source: 'Oxi text message', type: 'Text (' + (evt.channel || 'sms') + ')', phone: d.from || '', when: easternTime(d.receivedAt || evt.timestamp),
      duration: '', notes: String(d.message || '') + (media.length ? '\n\nAttachments:\n' + media.join('\n') : ''), sentiment: '', outcome: '', ended_by: '',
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

  if (evt.event === 'agent.call_ended') {
    // Hang-ups: Priority C, Stage Lead, no AI call. Everything else is read by the AI and placed in the CRM's terms.
    const words = lead._said ? lead._said.split(/\s+/).filter(Boolean).length : 0;
    let headline;
    if (words < MIN_CALLER_WORDS) {
      lead.priority = 'C'; lead.stage = 'Lead'; headline = 'Hung up after the greeting';
      lead.notes = words ? 'Caller hung up after the greeting. All they said: "' + lead._said + '"' : 'Caller hung up after the greeting without speaking.';
    } else {
      const ai = await summarize(lead.transcript);
      if (ai) {
        headline = ai.headline; lead.notes = lead.notes || ai.notes;
        for (const k of ['priority', 'stage', 'name', 'account_type', 'city_state', 'estimated_value', 'next_step']) lead[k] = ai[k];
      } else {
        lead.priority = 'B'; lead.stage = 'Lead'; headline = (lead.notes || lead._said).slice(0, 80);
        lead.notes = lead.notes || 'Caller said: ' + lead._said.slice(0, 600);
        lead.next_step = 'Read the transcript and call ' + lead._caller + ' back if it is a sales inquiry.';
      }
    }
    lead.subject = lead._test + '[' + lead.priority + ' · ' + lead.stage + '] Oxi call: ' + lead._caller + ' — ' + headline;
  }
  delete lead._caller; delete lead._test; delete lead._said;

  const filled = Object.fromEntries(Object.entries(lead).filter(([, v]) => String(v || '').trim()));   // blank rows are left out of the email
  const body = new URLSearchParams({ 'form-name': FORM, ...filled, delivery: req.headers.get('x-webhook-id') || '' });
  const site = process.env.URL || new URL(req.url).origin;
  const r = await fetch(site + '/', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'PeroXcity-Oxi-Lead/1.0 (Netlify Function)' }, body: body.toString() });
  // A non-2xx here makes AgentPhone retry, so a lead is not lost if the form post fails.
  if (!r.ok) return Response.json({ error: 'could not file lead', status: r.status }, { status: 502 });
  return Response.json({ ok: true });
};

export const config = { path: '/api/oxi-webhook' };

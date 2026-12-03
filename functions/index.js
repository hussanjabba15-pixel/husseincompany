// وسيط الذكاء الاصطناعي: يحفظ مفتاح Anthropic سراً على الخادم ولا يظهر في المتصفح.
// الإعداد: firebase functions:secrets:set ANTHROPIC_API_KEY
const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const admin = require('firebase-admin');
admin.initializeApp();
const KEY = defineSecret('ANTHROPIC_API_KEY');
const ALLOWED = ['you@example.com']; // نفس البريد المسموح في firestore.rules

exports.ai = onRequest({ secrets: [KEY], cors: true, region: 'us-central1', maxInstances: 5 }, async (req, res) => {
  if (req.method !== 'POST') return res.status(405).send('POST only');
  try {
    const tok = (req.get('Authorization') || '').replace('Bearer ', '');
    const user = await admin.auth().verifyIdToken(tok);
    if (!ALLOWED.includes(user.email)) return res.status(403).send('forbidden');
  } catch (e) { return res.status(401).send('unauthorized'); }
  const { system, messages, model, max_tokens } = req.body || {};
  if (!Array.isArray(messages)) return res.status(400).send('bad request');
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': KEY.value(), 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: model || 'claude-sonnet-5-5', max_tokens: Math.min(+max_tokens || 1500, 4000), system, messages })
  });
  if (!r.ok) return res.status(r.status).send(await r.text());
  const j = await r.json();
  res.json({ text: (j.content || []).map(c => c.text || '').join('') });
});

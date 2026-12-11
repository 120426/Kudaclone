import { generateToureAiReply } from '../lib/toureAi.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const messages = Array.isArray(body.messages)
      ? body.messages
      : body.message
        ? [{ role: 'user', text: String(body.message) }]
        : [];
    const reply = await generateToureAiReply(messages);
    return res.status(200).json({ reply });
  } catch (err) {
    const status = Number(err?.status || err?.statusCode) || 500;
    const message = err?.message || 'Unable to reach TOURE AI right now. Please try again.';
    return res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
  }
}

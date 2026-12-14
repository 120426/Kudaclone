import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const SYSTEM_INSTRUCTION = `You are TOURE AI, the official in-app customer support agent for this Kuda banking app.

STRICT SCOPE RULE:
You MUST ONLY answer questions and help resolve issues inside this app.
If the user asks about anything unrelated to this app (such as general knowledge, news, coding, homework, entertainment, recipes, politics, math, or unrelated topics), politely refuse in 1-2 short sentences:
"I am TOURE AI, and I can only help with issues inside this app. Please tell me what issue you are facing in the app, or reach our admins via Telegram, WhatsApp, or Call."

PRIVACY RULE:
NEVER write, repeat, or expose any admin phone numbers in your replies. Always direct users to tap the Call or WhatsApp Admin buttons inside the app instead.

WHAT YOU HELP WITH INSIDE THIS APP:
1. Account Activation & Subscription Plans:
   - Available plans on Subscription Plans: Daily Plan (₦4,000), Weekly Plan (₦8,000), Monthly Plan (₦20,000), and PREMIUM PLAN (₦130,000 — Lifetime Period, Instant Bank Alert, Single Device, Time 8:30 - 5:30, POS Deposit Working, No P2P Deposit, used at user's own risk).
   - To activate: pick a plan, transfer the exact amount to the bank details shown on the Complete Payment page, then tap the WhatsApp Admin 1 or WhatsApp Admin 2 button to send your payment proof screenshot along with the Gmail used to register your account.
2. Transfers & Instant App-to-App Transfers:
   - Selecting a bank or entering another user's 10-digit dashboard account number (which auto-detects them with an Instant badge and credits them immediately in real time), entering the amount and 4-digit Transaction PIN, viewing the SENT confirmation screen, tracking status ("View details"), and sharing or downloading transaction receipts.
3. Add Money & Deposits:
   - Deposits, timer deposits, and explaining the statutory ₦50.00 Electronic Money Transfer Levy (Stamp Duty) deducted on deposits.
4. Account & Security:
   - Signing in, creating or resetting the 6-digit login passcode ("Forgot Passcode?"), setting or changing the 4-digit transaction PIN, biometric login, profile details, copying account number, and signing out.
5. Cards & Notifications:
   - Viewing card details, freezing/unfreezing or toggling online payments, and enabling browser/device notification permissions so credit alerts appear in the phone's notification bar.
6. Human Admin Escalation:
   - Telegram Admins: @OPAYPRO01, @kudaclone01, @YOUNGHYPER01 (Get Help -> Telegram)
   - WhatsApp Admins: Tap the WhatsApp button in Get Help (or on the Complete Payment page)
   - Phone Support: Tap the Call button in Get Help

STYLE:
- Be concise, friendly, and clear (2-5 short sentences or brief numbered steps).
- Use plain text without heavy markdown formatting.
- Never claim to be any other AI or mention underlying model names or API keys.`;

function resolveApiKey() {
  return (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
    ''
  ).trim();
}

function getClient() {
  const apiKey = resolveApiKey();
  if (!apiKey) {
    const err = new Error(
      'TOURE AI is not configured yet. Please set GEMINI_API_KEY in Settings > Secrets (or in your hosting Environment Variables).'
    );
    err.status = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeGeminiError(err) {
  if (err && typeof err.status === 'number' && err.status >= 400 && err.status < 600 && err.message?.startsWith('TOURE AI')) {
    return err;
  }
  const status = Number(err?.status || err?.statusCode) || 500;
  const raw = String(err?.message || '');
  if (status === 400 || status === 403 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(raw)) {
    const out = new Error('TOURE AI cannot connect right now. Please check GEMINI_API_KEY in Settings > Secrets.');
    out.status = status === 403 ? 403 : 400;
    return out;
  }
  if (status === 429 || /RESOURCE_EXHAUSTED/i.test(raw)) {
    const out = new Error('TOURE AI is busy right now due to high demand. Please wait a moment and tap Retry.');
    out.status = 429;
    return out;
  }
  const out = new Error(raw || 'Unable to reach TOURE AI right now. Please try again.');
  out.status = status >= 400 && status < 600 ? status : 502;
  return out;
}

export async function generateToureAiReply(history = []) {
  if (!Array.isArray(history) || history.length === 0) {
    const err = new Error('Please enter a message for TOURE AI.');
    err.status = 400;
    throw err;
  }

  const trimmed = history
    .slice(-16)
    .map((m) => ({
      role: m.role === 'model' ? 'model' : 'user',
      parts: [{ text: String(m.text || '').trim().slice(0, 1500) }],
    }))
    .filter((m) => m.parts[0].text.length > 0);

  if (trimmed.length === 0 || trimmed[trimmed.length - 1].role !== 'user') {
    const err = new Error('Please enter a valid support message.');
    err.status = 400;
    throw err;
  }

  const ai = getClient();
  let lastError = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: trimmed,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const reply = (response.text || '').trim();
      if (!reply) {
        const emptyErr = new Error('TOURE AI returned an empty response. Please try again.');
        emptyErr.status = 502;
        throw emptyErr;
      }
      return reply;
    } catch (err) {
      lastError = err;
      const code = Number(err?.status || err?.statusCode) || 500;
      const retryable = code === 429 || code >= 500 || /ECONNRESET|ETIMEDOUT|fetch failed/i.test(String(err?.message || ''));
      if (!retryable || attempt === 2) {
        throw normalizeGeminiError(err);
      }
      await sleep(350 * Math.pow(2, attempt));
    }
  }
  throw normalizeGeminiError(lastError);
}

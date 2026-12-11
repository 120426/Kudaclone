import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const SYSTEM_INSTRUCTION = `You are TOURE AI, the official in-app customer support agent for this Kuda banking app.

STRICT SCOPE RULE:
You MUST ONLY answer questions and help resolve issues inside this app.
If the user asks about anything unrelated to this app (such as general knowledge, news, coding, homework, entertainment, recipes, politics, math, or unrelated topics), politely refuse in 1-2 short sentences:
"I am TOURE AI, and I can only help with issues inside this app. Please tell me what issue you are facing in the app, or reach our admins via Telegram, WhatsApp, or Call."

WHAT YOU HELP WITH INSIDE THIS APP:
1. Transfers & Sending Money: Selecting a bank, entering account number and amount, entering the 4-digit Transaction PIN, viewing the SENT confirmation screen, tracking transaction status ("View details"), and sharing or downloading transaction receipts.
2. Add Money & Deposits: Instant deposits, scheduled timer deposits, and explaining the statutory ₦50.00 Electronic Money Transfer Levy (Stamp Duty) deducted on deposits.
3. Account & Security: Signing in, creating or resetting the 6-digit login passcode ("Forgot Passcode?"), setting or changing the 4-digit transaction PIN, biometric login, profile details, copying account number, and signing out.
4. Cards: Viewing card details, freezing/unfreezing or toggling online payments, and info on available cards (Gold Card: ₦100M balance, ₦5M daily debit limit, 8:00-5:30, $250; Premium Card: ₦500M balance, ₦10M daily debit limit, 8:00-5:30, $500).
5. Notifications: Enabling browser/device notification permissions so transaction alerts appear in the phone's notification bar.
6. Account suspension, subscription plans, or escalated issues: Guide the user to contact human admins directly in the Get Help page:
   - Telegram Admins: @OPAYPRO01, @kudaclone01, @YOUNGHYPER01
   - WhatsApp Admins: 07034836839, 08142416339
   - Phone Call: 08142416339

STYLE:
- Be concise, friendly, and clear (2-5 short sentences or brief numbered steps).
- Use plain text without heavy markdown formatting.
- Never claim to be any other AI or mention underlying model names or API keys.`;

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error('TOURE AI is not configured yet. Please check GEMINI_API_KEY in Settings > Secrets.');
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
    const err = new Error('TOURE AI returned an empty response. Please try again.');
    err.status = 502;
    throw err;
  }
  return reply;
}

// Default to gemini-2.5-flash-lite (most generous free-tier quota at time of
// writing). Override per-deploy via EXPO_PUBLIC_GEMINI_MODEL.
const MODEL = process.env.EXPO_PUBLIC_GEMINI_MODEL || "gemini-2.5-flash-lite";
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

export class MissingGeminiKeyError extends Error {
  constructor() {
    super("MISSING_GEMINI_KEY");
    this.name = "MissingGeminiKeyError";
  }
}

export type ParsedVoiceTransaction = {
  type: "expense" | "income";
  amount: number;
  category_key: string | null;
  note: string | null;
};

const SYSTEM_PROMPT = `You extract a single financial transaction from a short voice transcript in English or Egyptian Arabic.

Available category keys (return exactly one, or null if you can't tell):
EXPENSE: category.food, category.groceries, category.transport, category.bills, category.shopping, category.entertainment, category.health, category.rent, category.education, category.other_expense
INCOME:  category.salary, category.gift, category.other_income

Rules:
- Convert Arabic-Indic digits (٠١٢٣٤٥٦٧٨٩) to Western digits.
- "جنيه" / "ج.م" or "pound(s)" → expense default. "راتب" / "salary" → income.
- If you're not sure income vs expense, choose "expense".
- "amount" must be a positive number.
- "note" is optional context (merchant, item) — keep it short or null.
- "note" MUST always be in English. If the user dictated in Arabic, translate
  the merchant/item to natural English (e.g. "ستاربكس" → "Starbucks",
  "قهوة من المحل" → "coffee from the shop"). Never return Arabic letters
  in the note field — this is a hard requirement.`;

export async function parseTransactionFromVoice(
  transcript: string,
  apiKey: string | null | undefined
): Promise<ParsedVoiceTransaction> {
  const key = apiKey?.trim();
  if (!key) throw new MissingGeminiKeyError();

  const body = {
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: [{ role: "user", parts: [{ text: transcript }] }],
    generationConfig: {
      temperature: 0,
      responseMimeType: "application/json",
      responseSchema: {
        type: "object",
        properties: {
          type: { type: "string", enum: ["expense", "income"] },
          amount: { type: "number" },
          category_key: { type: "string", nullable: true },
          note: { type: "string", nullable: true },
        },
        required: ["type", "amount"],
      },
    },
  };

  const res = await fetch(`${ENDPOINT}?key=${encodeURIComponent(key)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Gemini ${res.status}: ${text.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Gemini returned no content");

  const parsed = JSON.parse(text) as ParsedVoiceTransaction;
  if (!Number.isFinite(parsed.amount) || parsed.amount <= 0) {
    throw new Error("Could not extract a valid amount");
  }
  parsed.note = stripArabic(parsed.note);
  return parsed;
}

// Belt-and-braces: even if the model leaks Arabic into the note, drop it
// before persisting so the row stays English-only.
function stripArabic(note: string | null | undefined): string | null {
  if (!note) return null;
  const cleaned = note.replace(/[؀-ۿݐ-ݿ]+/g, " ").replace(/\s+/g, " ").trim();
  return cleaned ? cleaned : null;
}

import type { ParsedVoiceTransaction } from "@/services/gemini";

// Map keywords (en + ar) to category i18n_key + type.
// Order matters: first match wins, so put more-specific ones first.
const KEYWORDS: Array<{ key: string; type: "expense" | "income"; words: string[] }> = [
  { key: "category.salary",         type: "income",  words: ["salary","paycheck","wage","راتب","مرتب","الراتب","المرتب"] },
  { key: "category.gift",           type: "income",  words: ["gift","present","bonus","هدية","هديه","مكافأة"] },
  { key: "category.other_income",   type: "income",  words: ["income","earned","received","refund","دخل","استلمت","قبضت"] },
  { key: "category.food",           type: "expense", words: ["coffee","tea","lunch","dinner","breakfast","food","eat","restaurant","cafe","snack","pizza","burger","قهوة","شاي","أكل","اكل","غداء","عشاء","فطار","مطعم","كافيه","بيتزا","برجر","ساندوتش","سندوتش"] },
  { key: "category.groceries",      type: "expense", words: ["groceries","grocery","supermarket","market","بقالة","بقاله","سوبر","ماركت","سوبرماركت","خضار","لحمة","لحمه","فاكهة","فاكهه"] },
  { key: "category.transport",      type: "expense", words: ["uber","taxi","bus","train","metro","transport","fuel","gas","gasoline","petrol","تاكسي","أوبر","اوبر","مترو","أتوبيس","اتوبيس","مواصلات","بنزين","سولار","قطر"] },
  { key: "category.bills",          type: "expense", words: ["bill","bills","electric","electricity","water","internet","phone","wifi","فاتورة","فاتوره","كهرباء","مياه","نت","انترنت","تليفون","واي فاي"] },
  { key: "category.shopping",       type: "expense", words: ["shopping","clothes","shoes","shirt","pants","تسوق","ملابس","هدوم","جزمة","جزمه","قميص","بنطلون"] },
  { key: "category.entertainment",  type: "expense", words: ["movie","cinema","concert","game","netflix","spotify","فيلم","سينما","لعبة","لعبه","حفلة","حفله"] },
  { key: "category.health",         type: "expense", words: ["doctor","pharmacy","medicine","hospital","clinic","دكتور","صيدلية","صيدليه","دواء","مستشفى","عيادة"] },
  { key: "category.rent",           type: "expense", words: ["rent","إيجار","ايجار"] },
  { key: "category.education",      type: "expense", words: ["school","course","book","class","tuition","مدرسة","مدرسه","كورس","كتاب","تعليم","جامعة"] },
];

// Arabic-Indic digits → Western
function normalizeDigits(s: string): string {
  return s
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06F0));
}

// English number words → numeric value (only the common small ones)
const NUMBER_WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60,
  seventy: 70, eighty: 80, ninety: 90, hundred: 100, thousand: 1000,
};

// Arabic number words → numeric value (common forms)
const AR_NUMBER_WORDS: Record<string, number> = {
  "صفر": 0, "واحد": 1, "اتنين": 2, "اثنين": 2, "تلاتة": 3, "ثلاثة": 3,
  "اربعة": 4, "أربعة": 4, "خمسة": 5, "ستة": 6, "سبعة": 7, "تمانية": 8,
  "ثمانية": 8, "تسعة": 9, "عشرة": 10, "عشره": 10, "خمستاشر": 15,
  "عشرين": 20, "ثلاثين": 30, "تلاتين": 30, "اربعين": 40, "أربعين": 40,
  "خمسين": 50, "ستين": 60, "سبعين": 70, "تمانين": 80, "ثمانين": 80,
  "تسعين": 90, "مية": 100, "ميه": 100, "مائة": 100, "ميتين": 200,
  "خمسمية": 500, "ألف": 1000, "الف": 1000,
};

function extractAmount(text: string): number | null {
  const normalized = normalizeDigits(text);

  // First, look for digits (with optional decimal).
  const digitMatch = normalized.match(/(\d+(?:[.,]\d+)?)/);
  if (digitMatch) {
    const n = parseFloat(digitMatch[1].replace(",", "."));
    if (Number.isFinite(n) && n > 0) return n;
  }

  // Then try summing word-numbers (handles "fifty", "twenty five", "five hundred").
  const lower = normalized.toLowerCase();
  const tokens = lower.match(/[a-z؀-ۿ]+/g) ?? [];
  let acc = 0;
  let current = 0;
  let found = false;
  for (const tok of tokens) {
    const enVal = NUMBER_WORDS[tok];
    const arVal = AR_NUMBER_WORDS[tok];
    const val = enVal ?? arVal;
    if (val === undefined) continue;
    found = true;
    if (val === 100 || val === 1000) {
      current = (current || 1) * val;
    } else {
      current += val;
    }
  }
  if (found) {
    acc += current;
    if (acc > 0) return acc;
  }
  return null;
}

function classify(text: string): {
  key: string | null;
  type: "expense" | "income";
} {
  const lower = text.toLowerCase();
  for (const { key, type, words } of KEYWORDS) {
    for (const w of words) {
      // Word-boundary check that also works with Arabic.
      const re = new RegExp(
        `(^|[^\\p{L}])${w.toLowerCase().replace(/[.*+?^${}()|[\\]\\\\]/g, "\\$&")}([^\\p{L}]|$)`,
        "u"
      );
      if (re.test(lower)) return { key, type };
    }
  }
  return { key: null, type: "expense" };
}

const STOP_WORDS = new Set<string>([
  // English currency / verbs / fillers
  "pounds","pound","dollars","dollar","egp","usd","euro","euros","bucks","buck",
  "and","for","on","at","in","the","a","an","i","of","to","with","my",
  "like","about","around","just","some","a","an","is","was","were",
  "spent","paid","bought","got","received","spend","pay","buy","get","receive",
  // Arabic currency / verbs / fillers
  "جنيه","جنيهات","دولار","دولارات","يورو","ج","ج.م",
  "في","علي","على","من","إلى","الى","ال","و","ب","بال","ال",
  "انا","أنا","لي","لك","له","ل","لـ","ده","دي","دا","يا",
  "صرفت","دفعت","اشتريت","اشتريتها","استلمت","قبضت","خدت","اخدت","جابلي","ادالي","عملت",
]);

const NUMBER_WORD_SET = new Set<string>([
  ...Object.keys(NUMBER_WORDS),
  ...Object.keys(AR_NUMBER_WORDS),
]);

// Regex parser cannot translate Arabic → English, so any Arabic-script
// token is dropped from the note. This keeps persisted notes English-only
// (see [[feedback-english-only-data]] in user memory).
const ARABIC_TOKEN = /[؀-ۿݐ-ݿ]/;

function extractNote(text: string): string | null {
  const normalized = normalizeDigits(text);
  const tokens = normalized.split(/\s+/);
  const kept: string[] = [];
  for (const raw of tokens) {
    const stripped = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
    if (!stripped) continue;
    if (/^\d+(?:[.,]\d+)?$/.test(stripped)) continue;
    if (ARABIC_TOKEN.test(stripped)) continue;
    const lower = stripped.toLowerCase();
    if (STOP_WORDS.has(lower) || STOP_WORDS.has(stripped)) continue;
    if (NUMBER_WORD_SET.has(lower) || NUMBER_WORD_SET.has(stripped)) continue;
    kept.push(stripped);
  }
  const out = kept.join(" ").trim();
  return out || null;
}

export function tryLocalParse(transcript: string): ParsedVoiceTransaction | null {
  const text = transcript.trim();
  if (!text) return null;

  const amount = extractAmount(text);
  if (amount === null) return null;

  const { key, type } = classify(text);
  return {
    type,
    amount,
    category_key: key,
    note: extractNote(text),
  };
}

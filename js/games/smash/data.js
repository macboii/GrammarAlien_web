const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

const FALLBACK_DATA = [
  { sentence: "She goes to the market every day", isCorrect: true,  explanation: "'Goes' is correct — third-person singular needs -s in present tense." },
  { sentence: "He went to school yesterday",      isCorrect: true,  explanation: "'Went' is correct — past tense of 'go'." },
  { sentence: "I want to buy an umbrella",        isCorrect: true,  explanation: "'An' is correct — use 'an' before vowel sounds." },
  { sentence: "She is married to a doctor",       isCorrect: true,  explanation: "'Married to' is correct — not 'married with'." },
  { sentence: "I have two children",              isCorrect: true,  explanation: "'Children' is correct — irregular plural of 'child'." },
  { sentence: "She go to the market every day",   isCorrect: false, explanation: "'Go' → 'goes': third-person singular requires -s in present tense." },
  { sentence: "I go to school yesterday",         isCorrect: false, explanation: "'Go' → 'went': 'yesterday' requires past tense." },
  { sentence: "I want to buy a umbrella",         isCorrect: false, explanation: "'A' → 'an': use 'an' before vowel sounds." },
  { sentence: "She is married with a doctor",     isCorrect: false, explanation: "'With' → 'to': the correct phrase is 'married to'." },
  { sentence: "I have two childs",                isCorrect: false, explanation: "'Childs' → 'children': 'child' has an irregular plural." },
];

export async function loadData() {
  if (SUPABASE_URL && SUPABASE_KEY) {
    try {
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/grammarsmash_sentences?select=sentence,is_correct,explanation&order=created_at.asc&limit=1000`,
        { headers: { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}` } }
      );
      if (res.ok) {
        const rows = await res.json();
        if (Array.isArray(rows) && rows.length >= 10) {
          return rows.map(r => ({ sentence: r.sentence, isCorrect: r.is_correct, explanation: r.explanation }));
        }
      }
    } catch (_) {}
  }

  try {
    const res = await fetch('/data/grammar.json');
    if (res.ok) return await res.json();
  } catch (_) {}

  return FALLBACK_DATA;
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

const FALLBACK_DATA = [
  { sentence: "She go to the market every day",  explanation: "'Go' → 'goes': third-person singular requires -s.",       wrongIndex: 1, correct: "goes"     },
  { sentence: "I go to school yesterday",        explanation: "'Go' → 'went': 'yesterday' requires past tense.",          wrongIndex: 1, correct: "went"     },
  { sentence: "I want to buy a umbrella",        explanation: "'A' → 'an': use 'an' before vowel sounds.",                wrongIndex: 5, correct: "an"       },
  { sentence: "She is married with a doctor",    explanation: "'With' → 'to': the correct phrase is 'married to'.",       wrongIndex: 3, correct: "to"       },
  { sentence: "I have two childs",               explanation: "'Childs' → 'children': 'child' has an irregular plural.",  wrongIndex: 3, correct: "children" },
  { sentence: "He don't like spicy food",        explanation: "'Don't' → 'doesn't': third-person singular needs doesn't.", wrongIndex: 1, correct: "doesn't" },
  { sentence: "He work hard every single day",   explanation: "'Work' → 'works': third-person singular needs -s.",        wrongIndex: 1, correct: "works"    },
  { sentence: "She has much friends at school",  explanation: "'Much' → 'many': use many with countable nouns.",          wrongIndex: 2, correct: "many"     },
];

function extractCorrectWord(explanation) {
  const m = explanation?.match(/'([^']+)'\s*(?:→|->)\s*'([^']+)'/);
  return m ? m[2] : null;
}

export async function loadPangData() {
  if (SUPABASE_URL && SUPABASE_KEY) {
    try {
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/grammarsmash_sentences?select=sentence,explanation,wrong_index&is_correct=eq.false&wrong_index=not.is.null&order=created_at.asc&limit=1000`,
        { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } }
      );
      if (res.ok) {
        const rows = await res.json();
        if (Array.isArray(rows) && rows.length >= 5) {
          return rows.map(r => ({
            sentence:   r.sentence,
            explanation: r.explanation,
            wrongIndex: r.wrong_index,
            correct:    extractCorrectWord(r.explanation),
          }));
        }
      }
    } catch (_) {}
  }
  return FALLBACK_DATA;
}

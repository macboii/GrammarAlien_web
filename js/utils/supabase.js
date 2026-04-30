const URL = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

function headers() {
  return {
    'Content-Type': 'application/json',
    'apikey': KEY,
    'Authorization': `Bearer ${KEY}`,
  };
}

export async function submitScore(nickname, score, game = 'smash') {
  if (!URL || !KEY || score <= 0) return;
  try {
    await fetch(`${URL}/rest/v1/grammarsmash_leaderboard`, {
      method: 'POST',
      headers: { ...headers(), 'Prefer': 'resolution=merge-duplicates' },
      body: JSON.stringify({ nickname, score, game }),
    });
  } catch {
    // silent fail — 네트워크 오류가 게임 흐름 중단 금지
  }
}

export async function loadLeaderboard(game = 'smash') {
  if (!URL || !KEY) return [];
  try {
    const res = await fetch(
      `${URL}/rest/v1/grammarsmash_leaderboard?game=eq.${game}&order=score.desc&limit=50`,
      { headers: headers() }
    );
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

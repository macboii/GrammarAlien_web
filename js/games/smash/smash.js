import { navigate } from '../../router.js';
import { storage } from '../../utils/storage.js';
import { submitScore, loadLeaderboard } from '../../utils/supabase.js';
import { GrammarSmash } from './engine.js';
import { loadData } from './data.js';

const GAME_HTML = `
  <button class="game-back" id="btn-back">← Hub</button>
  <div class="game-wrap">
    <div class="canvas-container" id="canvas-container">
      <canvas id="canvas" width="600" height="400"></canvas>

      <div id="hud">
        <span id="hud-score">Score: 0</span>
        <span id="hud-level">Lv0</span>
        <span id="hud-combo"></span>
        <span id="hud-best">Best: 0</span>
      </div>

      <div id="result">
        <div id="result-cols">

          <div id="result-left">
            <div id="nickname-section">
              <p class="nickname-label">🏆 Enter your name for the leaderboard (once):</p>
              <div class="nickname-row">
                <input id="nickname-input" type="text" maxlength="20" placeholder="Your name" autocomplete="off" />
                <button id="btn-submit-nick">Submit</button>
              </div>
            </div>
            <div id="leaderboard-section">
              <p class="lb-title">🏆 Leaderboard</p>
              <p id="lb-rank-msg"></p>
              <div id="lb-list"></div>
            </div>
          </div>

          <div id="result-right">
            <div class="fail-reason">
              <p class="fail-label"></p>
              <p class="fail-sentence"></p>
              <p class="fail-explanation"></p>
            </div>
            <p class="score-msg"></p>
            <p class="best-msg"></p>
            <p class="combo-msg"></p>
            <p class="level-msg"></p>
            <div id="review-list"></div>
          </div>

        </div>
        <p class="cta-msg">TextBoi fixes this instantly ⚡</p>
        <div class="result-buttons">
          <a id="btn-textboi" href="https://textboi.ai" target="_blank" rel="noopener">Try TextBoi →</a>
          <button id="btn-next-game">🔥 Next: GrammarPang</button>
          <button id="btn-replay">Play Again</button>
        </div>
        <p class="tip"></p>
      </div>
    </div>
  </div>
`;

export async function mountSmash(container) {
  container.innerHTML = GAME_HTML;

  document.getElementById('btn-back').addEventListener('click', () => {
    game?.destroy();
    navigate('/');
  });

  document.getElementById('btn-next-game').addEventListener('click', () => {
    game?.destroy();
    navigate('/play/pang');
  });

  const best = storage.getBest('smash');
  document.getElementById('hud-best').textContent = `Best: ${best}`;

  const data = await loadData();
  const canvas = document.getElementById('canvas');

  const game = new GrammarSmash(canvas, data, {
    storage,
    submitScore,
    loadLeaderboard,
    onDestroy: () => game?.destroy(),
  });
}

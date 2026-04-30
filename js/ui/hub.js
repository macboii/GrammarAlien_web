import { navigate } from '../router.js';

const GAMES = [
  {
    key: 'smash',
    title: 'GrammarSmash',
    emoji: '🔫',
    desc: 'Shoot WRONG sentences. Dodge the correct ones.',
    path: '/play/smash',
    active: true,
  },
  {
    key: 'pang',
    title: 'GrammarPang',
    emoji: '💥',
    desc: 'Hit sentences to break them into words. Clear them all.',
    path: '/play/pang',
    active: true,
  },
  {
    key: 'bobble',
    title: 'GrammarBobble',
    emoji: '🫧',
    desc: 'Match grammar bubbles before they fill the screen.',
    path: '/play/bobble',
    active: false,
  },
];

export function renderHub(container) {
  container.innerHTML = `
    <div class="hub">
      <header class="hub-header">
        <h1 class="hub-title">Grammar<span class="accent">Alien</span></h1>
        <p class="hub-sub">English grammar. Game speed.</p>
      </header>
      <div class="game-grid">
        ${GAMES.map(g => `
          <button
            class="game-card ${g.active ? '' : 'coming-soon'}"
            data-path="${g.path}"
            ${g.active ? '' : 'disabled'}
            aria-label="${g.title}${g.active ? '' : ' (coming soon)'}"
          >
            <span class="card-emoji">${g.emoji}</span>
            <h2 class="card-title">${g.title}</h2>
            <p class="card-desc">${g.desc}</p>
            ${g.active ? '' : '<span class="badge">Coming Soon</span>'}
          </button>
        `).join('')}
      </div>
      <footer class="hub-footer">
        <a href="https://textboi.ai" target="_blank" rel="noopener">TextBoi ↗</a>
      </footer>
    </div>
  `;

  container.querySelectorAll('.game-card:not([disabled])').forEach(btn => {
    btn.addEventListener('click', () => navigate(btn.dataset.path));
  });
}

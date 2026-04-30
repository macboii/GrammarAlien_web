const CANVAS_WIDTH  = 600;
const CANVAS_HEIGHT = 400;
const GROUND_Y      = 368;
const PLAYER_SPEED  = 5;
const BULLET_SPEED  = 10;
const BASE_FALL     = 70;
const MAX_FALL      = 200;
const TOKEN_GRAVITY = 80;

const LEVEL_THRESHOLDS = [0, 5, 12, 21, 32, 45, 60, 77, 96, 117, 140];

const GAME_STATE = Object.freeze({
  INIT: 'INIT', RUNNING: 'RUNNING', FAIL: 'FAIL', RESULT: 'RESULT',
});

const TIPS = [
  'Tip: TextBoi fixes grammar with Ctrl+C+C',
  'Tip: TextBoi works in any text field',
  'Tip: TextBoi supports 30+ languages',
];

const FAIL_LABELS = {
  'shot-correct-word': '❌ You shot a correct word!',
  'wrong-missed':      '💨 A wrong word hit the floor!',
  'correct-missed':    '💨 A correct word hit the floor!',
  'sentence-missed':   '💨 You missed the sentence!',
};

// ── Player ──────────────────────────────────────────────

class Player {
  constructor() {
    this.width  = 44;
    this.height = 28;
    this.x = CANVAS_WIDTH / 2 - 22;
    this.y = GROUND_Y - this.height;
    this.dir = 0;
  }

  update(dt) {
    this.x = Math.max(0, Math.min(
      CANVAS_WIDTH - this.width,
      this.x + this.dir * PLAYER_SPEED * dt * 60
    ));
  }

  draw(ctx) {
    const cx = this.x + this.width / 2;
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(this.x, this.y, this.width, this.height);
    ctx.fillStyle = '#86efac';
    ctx.fillRect(cx - 4, this.y - 10, 8, 10);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(this.x + 6,               this.y + this.height, 8, 5);
    ctx.fillRect(this.x + this.width - 14, this.y + this.height, 8, 5);
  }

  get centerX() { return this.x + this.width / 2; }
}

// ── Bullet ──────────────────────────────────────────────

class Bullet {
  constructor(x, y) { this.x = x; this.y = y; this.active = true; }

  update(dt) {
    this.y -= BULLET_SPEED * dt * 60;
    if (this.y < -12) this.active = false;
  }

  draw(ctx) {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(this.x - 2, this.y, 4, 12);
  }
}

// ── FallingSentence (pre-split) ──────────────────────────

class FallingSentence {
  constructor(item, fallSpeed) {
    this.item      = item;
    this.width     = Math.min(item.sentence.length * 7.2 + 24, CANVAS_WIDTH - 40);
    this.height    = 34;
    this.x         = Math.max(10, (CANVAS_WIDTH - this.width) / 2);
    this.y         = -this.height;
    this.fallSpeed = fallSpeed;
    this.hit       = false;
  }

  update(dt) { this.y += this.fallSpeed * dt; }

  draw(ctx) {
    ctx.fillStyle = '#7c3aed';
    ctx.beginPath();
    ctx.roundRect(this.x, this.y, this.width, this.height, 5);
    ctx.fill();

    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText('SHOOT ↑', this.x + this.width - 6, this.y + 11);

    ctx.fillStyle = '#fff';
    ctx.font = '12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(this._clip(ctx, this.item.sentence, this.width - 70), this.x + 8, this.y + 26);
  }

  _clip(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    while (ctx.measureText(text + '…').width > maxW && text.length > 0) text = text.slice(0, -1);
    return text + '…';
  }

  isOffScreen()     { return this.y > CANVAS_HEIGHT; }
  collidesBullet(b) {
    return b.x >= this.x && b.x <= this.x + this.width &&
           b.y >= this.y && b.y <= this.y + this.height;
  }
}

// ── WordToken (post-split) ──────────────────────────────

class WordToken {
  constructor(word, isWrong, x, y, vx, vy) {
    this.word    = word;
    this.isWrong = isWrong;
    this.x  = x;
    this.y  = y;
    this.vx = vx;
    this.vy = vy;
    this.w  = Math.max(word.length * 7 + 20, 36);
    this.h  = 26;
    this.hit = false;
    this.shakeTimer = 0;
  }

  update(dt) {
    this.vy += TOKEN_GRAVITY * dt;
    this.x  += this.vx * dt;
    this.y  += this.vy * dt;
    this.shakeTimer += dt;

    if (this.x < 0)                     { this.x = 0;                     this.vx =  Math.abs(this.vx) * 0.8; }
    if (this.x + this.w > CANVAS_WIDTH) { this.x = CANVAS_WIDTH - this.w; this.vx = -Math.abs(this.vx) * 0.8; }
  }

  isOffScreen()     { return this.y + this.h >= GROUND_Y; }
  collidesBullet(b) {
    return b.x >= this.x && b.x <= this.x + this.w &&
           b.y >= this.y && b.y <= this.y + this.h;
  }

  draw(ctx) {
    const shake = this.isWrong ? Math.sin(this.shakeTimer * 14) * 1.5 : 0;
    const bx = this.x + shake;

    ctx.fillStyle = this.isWrong ? '#b91c1c' : '#374151';
    ctx.beginPath();
    ctx.roundRect(bx, this.y, this.w, this.h, 4);
    ctx.fill();

    if (this.isWrong) {
      ctx.strokeStyle = 'rgba(255,100,100,0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, this.y, this.w, this.h, 4);
      ctx.stroke();
    }

    ctx.fillStyle = '#fff';
    ctx.font = this.isWrong ? 'bold 11px monospace' : '11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(this.word, bx + this.w / 2, this.y + 17);

    if (this.isWrong) {
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 1;
      const tw = ctx.measureText(this.word).width;
      ctx.beginPath();
      ctx.moveTo(bx + this.w / 2 - tw / 2, this.y + 20);
      ctx.lineTo(bx + this.w / 2 + tw / 2, this.y + 20);
      ctx.stroke();
    }
  }
}

// ── StarField ───────────────────────────────────────────

class StarField {
  constructor() {
    this.stars = [
      ...StarField._gen(70, 0.7,  22,  0.22, '#c7d2fe'),
      ...StarField._gen(40, 1.3,  55,  0.50, '#e0e7ff'),
      ...StarField._gen(18, 2.1, 115,  0.85, '#ffffff'),
    ];
  }

  static _gen(n, size, speed, alpha, color) {
    return Array.from({ length: n }, () => ({
      x: Math.random() * CANVAS_WIDTH,
      y: Math.random() * CANVAS_HEIGHT,
      size, speed, alpha, color,
    }));
  }

  update(dt) {
    for (const s of this.stars) {
      s.y += s.speed * dt;
      if (s.y > CANVAS_HEIGHT + s.size) { s.y = -s.size; s.x = Math.random() * CANVAS_WIDTH; }
    }
  }

  draw(ctx) {
    for (const s of this.stars) {
      ctx.globalAlpha = s.alpha;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

// ── SoundManager ────────────────────────────────────────

class SoundManager {
  constructor() { this._ctx = null; }

  _ensure() {
    if (!this._ctx) this._ctx = new AudioContext();
    if (this._ctx.state === 'suspended') this._ctx.resume();
  }

  _tone(freq, dur, type = 'square', vol = 0.2) {
    this._ensure();
    const osc = this._ctx.createOscillator();
    const gain = this._ctx.createGain();
    osc.connect(gain); gain.connect(this._ctx.destination);
    osc.type = type; osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, this._ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this._ctx.currentTime + dur);
    osc.start(); osc.stop(this._ctx.currentTime + dur);
  }

  _sweep(f1, f2, dur, type = 'square', vol = 0.2) {
    this._ensure();
    const osc = this._ctx.createOscillator();
    const gain = this._ctx.createGain();
    osc.connect(gain); gain.connect(this._ctx.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(f1, this._ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(f2, this._ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol, this._ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this._ctx.currentTime + dur);
    osc.start(); osc.stop(this._ctx.currentTime + dur);
  }

  resume()   { this._ensure(); }
  shoot()    { this._sweep(900, 200, 0.09, 'square', 0.14); }
  split()    { this._sweep(200, 500, 0.15, 'sawtooth', 0.20); setTimeout(() => this._sweep(500, 300, 0.1, 'sine', 0.15), 80); }
  hitWrong() { this._sweep(300, 180, 0.1, 'sawtooth', 0.28); setTimeout(() => this._tone(440, 0.08, 'sine', 0.18), 65); }
  clear()    { [392, 494, 587, 740].forEach((f, i) => setTimeout(() => this._tone(f, 0.10, 'sine', 0.20), i * 55)); }
  fail()     { this._sweep(440, 110, 0.4, 'sawtooth', 0.32); setTimeout(() => this._tone(80, 0.5, 'sawtooth', 0.28), 260); }
  combo()    { [392, 494, 587, 740].forEach((f, i) => setTimeout(() => this._tone(f, 0.09, 'sine', 0.18), i * 55)); }
  levelUp()  { [262, 330, 392, 523, 659].forEach((f, i) => setTimeout(() => this._tone(f, 0.13, 'sine', 0.22), i * 65)); }
}

// ── FloatingScore ───────────────────────────────────────

class FloatingScore {
  constructor(x, y, text, color) { this.x = x; this.y = y; this.text = text; this.color = color; this.life = 1.0; }
  update(dt) { this.y -= 60 * dt; this.life -= dt * 1.8; }
  isDead()    { return this.life <= 0; }
  draw(ctx) {
    ctx.globalAlpha = Math.max(0, this.life);
    ctx.fillStyle = this.color;
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(this.text, this.x, this.y);
    ctx.globalAlpha = 1;
  }
}

// ── GrammarPang ─────────────────────────────────────────

export class GrammarPang {
  constructor(canvas, data, { storage, submitScore, loadLeaderboard }) {
    this.canvas = canvas;
    this.ctx    = canvas.getContext('2d');
    this.data   = data;
    this._storage         = storage;
    this._submitScore     = submitScore;
    this._loadLeaderboard = loadLeaderboard;

    this._reset();
    this.starField = new StarField();
    this.sound     = new SoundManager();
    this._bindInput();
    this.setState(GAME_STATE.INIT);
  }

  _reset() {
    this.score          = 0;
    this.fallSpeed      = BASE_FALL;
    this.player         = new Player();
    this.bullets        = [];
    this.sentence       = null;
    this.wordTokens     = [];
    this.floatingScores = [];
    this.history        = [];
    this.combo          = 0;
    this.maxCombo       = 0;
    this.level          = 0;
    this.nextSpawnIn    = 0.5;
    this.shuffled       = this._shuffle([...this.data]);
    this.dataIndex      = 0;
    this.currentItem    = null;
    this.failSentence   = null;
    this.failReason     = null;
    this.animFrameId    = null;
  }

  // ── State machine ──

  setState(newState) {
    this.state = newState;
    if (newState === GAME_STATE.INIT)    this._drawIntro();
    if (newState === GAME_STATE.RUNNING) this._startLoop();
    if (newState === GAME_STATE.FAIL)    this._onFail();
    if (newState === GAME_STATE.RESULT)  this._showResult();
  }

  _drawIntro() {
    const ctx = this.ctx;
    ctx.fillStyle = '#0a0a18';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    this.starField.draw(ctx);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#a78bfa';
    ctx.font = 'bold 28px monospace';
    ctx.fillText('GrammarPang', CANVAS_WIDTH / 2, 60);
    ctx.fillStyle = '#9ca3af';
    ctx.font = '12px monospace';
    ctx.fillText('Shoot the sentence. Clear only the WRONG word.', CANVAS_WIDTH / 2, 90);

    this._drawIntroTable(ctx);

    ctx.fillStyle = '#6b7280';
    ctx.font = '11px monospace';
    ctx.fillText('← → or mouse to move   ·   Space or click to shoot', CANVAS_WIDTH / 2, 315);
    ctx.fillStyle = '#a78bfa';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('Press Space or Click to Start', CANVAS_WIDTH / 2, 370);
  }

  _drawIntroTable(ctx) {
    const rows = [
      ['',               '🔴 WRONG word',  '⚪ CORRECT word'],
      ['Shoot word',     '+3 pts',          'FAIL'],
      ['Hit floor',      'FAIL',            'FAIL'],
      ['Shoot sentence', '→ Splits!',       ''],
    ];
    const colX = [115, 300, 470];
    rows.forEach((row, ri) => {
      const y = 148 + ri * 36;
      row.forEach((cell, ci) => {
        const isHeader = ri === 0 || ci === 0;
        ctx.fillStyle = isHeader ? '#d1d5db'
          : cell === 'FAIL'      ? '#f87171'
          : cell.includes('+')   ? '#4ade80'
          : cell === '→ Splits!' ? '#a78bfa'
          : '#9ca3af';
        ctx.font = isHeader ? 'bold 11px monospace' : '11px monospace';
        ctx.textAlign = ci === 0 ? 'right' : 'center';
        ctx.fillText(cell, colX[ci], y);
      });
    });
  }

  _startLoop() {
    this.sound.resume();
    let last = performance.now();
    const loop = (now) => {
      if (this.state !== GAME_STATE.RUNNING) return;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      this.update(dt);
      this.draw(this.ctx);
      this.animFrameId = requestAnimationFrame(loop);
    };
    this.animFrameId = requestAnimationFrame(loop);
  }

  _onFail() {
    cancelAnimationFrame(this.animFrameId);
    this.draw(this.ctx);
    setTimeout(() => this.setState(GAME_STATE.RESULT), 300);
  }

  // ── Result screen ──

  async _showResult() {
    const isNewRecord = this._storage.setBest('pang', this.score);
    const best = this._storage.getBest('pang');

    document.querySelector('.fail-label').textContent       = FAIL_LABELS[this.failReason] ?? '';
    document.querySelector('.fail-sentence').textContent    = `"${this.failSentence?.sentence ?? ''}"`;
    document.querySelector('.fail-explanation').textContent = `→ ${this.failSentence?.explanation ?? ''}`;
    document.querySelector('.score-msg').textContent        = `Score: ${this.score}`;
    document.querySelector('.best-msg').textContent         = isNewRecord ? '🔥 New Record!' : `Best: ${best}`;
    if (isNewRecord) document.querySelector('.best-msg').classList.add('flash');
    document.querySelector('.combo-msg').textContent = this.maxCombo >= 2 ? `Max combo: x${this.maxCombo}` : '';
    document.querySelector('.level-msg').textContent = this.level > 0 ? `Level reached: Lv${this.level}` : '';
    document.querySelector('.tip').textContent       = TIPS[Math.floor(Math.random() * TIPS.length)];
    document.getElementById('hud-best').textContent  = `Best: ${best}`;
    this._renderReview();
    document.getElementById('result').classList.add('visible');

    const nickname = this._storage.getNickname();
    if (!nickname) {
      const sec = document.getElementById('nickname-section');
      sec.style.display = 'flex';
      const input = document.getElementById('nickname-input');
      input.value = '';
      input.focus();
      document.getElementById('btn-submit-nick').onclick = () => this._onNicknameSubmit();
      input.onkeydown = (e) => { if (e.key === 'Enter') this._onNicknameSubmit(); };
    } else {
      await this._doSubmitAndShow(nickname);
    }
  }

  _onNicknameSubmit() {
    const input = document.getElementById('nickname-input');
    const name  = input.value.trim().slice(0, 20);
    if (!name) { input.focus(); return; }
    this._storage.setNickname(name);
    document.getElementById('nickname-section').style.display = 'none';
    this._doSubmitAndShow(name);
  }

  async _doSubmitAndShow(nickname) {
    if (this.score > 0) await this._submitScore(nickname, this.score, 'pang');
    const rows = await this._loadLeaderboard('pang');
    this._renderLeaderboard(rows, nickname);
    document.getElementById('leaderboard-section').style.display = 'flex';
  }

  _renderLeaderboard(rows, nickname) {
    const list = document.getElementById('lb-list');
    list.innerHTML = '';
    let myRank = -1;
    rows.forEach((row, i) => {
      const isMe = row.nickname === nickname && myRank === -1;
      if (isMe) myRank = i + 1;
      const div = document.createElement('div');
      div.className = 'lb-row' + (isMe ? ' lb-me' : '');
      div.innerHTML = `<span class="lb-rank-num">#${i + 1}</span><span>${row.nickname}</span><span class="lb-score-val">${row.score}</span>`;
      list.appendChild(div);
    });
    document.getElementById('lb-rank-msg').textContent = myRank > 0 ? `You are #${myRank} on the leaderboard` : '';
    if (myRank > 0) setTimeout(() => list.children[myRank - 1]?.scrollIntoView({ block: 'nearest' }), 50);
  }

  _renderReview() {
    const el = document.getElementById('review-list');
    el.innerHTML = '';
    this.history.slice(-5).forEach(item => {
      const row = document.createElement('div');
      row.className = 'review-row';
      row.innerHTML = `
        <span class="review-icon">❌</span>
        <div class="review-body">
          <p class="review-sentence">${item.sentence}</p>
          <p class="review-exp">${item.explanation}</p>
        </div>`;
      el.appendChild(row);
    });
  }

  _restart() {
    document.getElementById('result').classList.remove('visible');
    document.getElementById('nickname-section').style.display    = 'none';
    document.getElementById('leaderboard-section').style.display = 'none';
    document.getElementById('lb-list').innerHTML = '';
    document.getElementById('lb-rank-msg').textContent = '';
    document.querySelector('.best-msg').classList.remove('flash');
    this._reset();
    document.getElementById('hud-score').textContent = 'Score: 0';
    document.getElementById('hud-level').textContent = 'Lv0';
    document.getElementById('hud-combo').textContent = '';
    this.setState(GAME_STATE.RUNNING);
  }

  // ── Input ──

  _bindInput() {
    this._onKey   = e => this._handleKey(e);
    this._onKeyUp = e => this._handleKeyUp(e);
    this._onClick = e => this._handleClick(e);
    this._onTouch = e => this._handleTouch(e);
    document.addEventListener('keydown',  this._onKey);
    document.addEventListener('keyup',   this._onKeyUp);
    this.canvas.addEventListener('click',      this._onClick);
    this.canvas.addEventListener('touchstart', this._onTouch, { passive: false });
    document.getElementById('btn-replay').addEventListener('click', () => this._restart());
  }

  _handleKey(e) {
    if (e.code === 'ArrowLeft')  this.player.dir = -1;
    if (e.code === 'ArrowRight') this.player.dir =  1;

    const inNickInput = document.activeElement?.id === 'nickname-input';

    if (e.code === 'Space' && !inNickInput) {
      e.preventDefault();
      if (this.state === GAME_STATE.INIT)    this.setState(GAME_STATE.RUNNING);
      if (this.state === GAME_STATE.RUNNING) this._shoot();
      if (this.state === GAME_STATE.RESULT)  this._restart();
    }

    if (e.code === 'Enter') {
      if (inNickInput) { this._onNicknameSubmit(); return; }
      if (this.state === GAME_STATE.RESULT) this._restart();
    }
  }

  _handleKeyUp(e) {
    if (e.code === 'ArrowLeft'  && this.player.dir === -1) this.player.dir = 0;
    if (e.code === 'ArrowRight' && this.player.dir ===  1) this.player.dir = 0;
  }

  _handleClick(e) {
    if (this.state === GAME_STATE.INIT) { this.setState(GAME_STATE.RUNNING); return; }
    if (this.state !== GAME_STATE.RUNNING) return;
    const rect   = this.canvas.getBoundingClientRect();
    const clickX = (e.clientX - rect.left) * (CANVAS_WIDTH / rect.width);
    this.player.x = Math.max(0, Math.min(CANVAS_WIDTH - this.player.width, clickX - this.player.width / 2));
    this._shoot();
  }

  _handleTouch(e) {
    e.preventDefault();
    const touch = e.touches[0];
    if (!touch) return;
    if (this.state === GAME_STATE.INIT) { this.setState(GAME_STATE.RUNNING); return; }
    if (this.state !== GAME_STATE.RUNNING) return;
    const rect   = this.canvas.getBoundingClientRect();
    const touchX = (touch.clientX - rect.left) * (CANVAS_WIDTH / rect.width);
    this.player.x = Math.max(0, Math.min(CANVAS_WIDTH - this.player.width, touchX - this.player.width / 2));
    this._shoot();
  }

  // ── Game logic ──

  _shoot() {
    this.bullets.push(new Bullet(this.player.centerX, this.player.y - 10));
    this.sound.shoot();
  }

  _nextItem() {
    const item = this.shuffled[this.dataIndex % this.shuffled.length];
    this.dataIndex++;
    if (this.dataIndex % this.shuffled.length === 0) this.shuffled = this._shuffle([...this.data]);
    return item;
  }

  _shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  _spawnIfReady(dt) {
    if (this.sentence !== null || this.wordTokens.length > 0) return;
    this.nextSpawnIn -= dt;
    if (this.nextSpawnIn > 0) return;

    const item = this._nextItem();
    this.currentItem = item;
    this.sentence    = new FallingSentence(item, this.fallSpeed);
    this.nextSpawnIn = 0;
  }

  _splitSentence(sentence) {
    const words      = sentence.item.sentence.split(' ');
    const wrongIndex = Math.min(sentence.item.wrongIndex ?? 0, words.length - 1);
    const gap        = 4;
    const tokenWidths = words.map(w => Math.max(w.length * 7 + 20, 36));
    const totalW     = tokenWidths.reduce((s, w) => s + w, 0) + gap * (words.length - 1);

    let x = (CANVAS_WIDTH - totalW) / 2;
    if (x < 5) x = 5;
    if (x + totalW > CANVAS_WIDTH - 5) x = CANVAS_WIDTH - totalW - 5;

    return words.map((word, i) => {
      const tw    = tokenWidths[i];
      const vx    = (Math.random() - 0.5) * 40;
      const token = new WordToken(word, i === wrongIndex, x, sentence.y, vx, sentence.fallSpeed);
      x += tw + gap;
      return token;
    });
  }

  _processBulletHits() {
    for (const b of this.bullets) {
      if (!b.active) continue;

      // bullet vs falling sentence
      if (this.sentence && !this.sentence.hit && this.sentence.collidesBullet(b)) {
        b.active = false;
        this.sentence.hit = true;
        this.sound.split();
        if (this.history.length < 8) this.history.push(this.sentence.item);
        this.wordTokens = this._splitSentence(this.sentence);
        this.sentence   = null;
        continue;
      }

      // bullet vs word tokens
      for (const t of this.wordTokens) {
        if (t.hit || !t.collidesBullet(b)) continue;
        b.active = false;
        t.hit    = true;
        if (!t.isWrong) {
          this.failSentence = this.currentItem;
          this.failReason   = 'shot-correct-word';
          this.sound.fail();
          this.setState(GAME_STATE.FAIL);
          return true;
        }
        this._addScore(3, t.x + t.w / 2, t.y);
        this.sound.hitWrong();
        break;
      }
    }
    return false;
  }

  _checkFloor() {
    // word tokens hitting floor
    for (const t of this.wordTokens) {
      if (t.hit || !t.isOffScreen()) continue;
      this.failSentence = this.currentItem;
      this.failReason   = t.isWrong ? 'wrong-missed' : 'correct-missed';
      this.sound.fail();
      this.setState(GAME_STATE.FAIL);
      return true;
    }
    // whole sentence fell past floor
    if (this.sentence && !this.sentence.hit && this.sentence.isOffScreen()) {
      this.failSentence = this.sentence.item;
      this.failReason   = 'sentence-missed';
      this.sound.fail();
      this.setState(GAME_STATE.FAIL);
      return true;
    }
    return false;
  }

  _checkClear() {
    if (this.wordTokens.length === 0) return;
    const active      = this.wordTokens.filter(t => !t.hit);
    if (active.length === 0) return;
    const wrongActive = active.filter(t => t.isWrong);
    if (wrongActive.length > 0) return;

    // All WRONG words gone — auto-remove remaining CORRECT words
    active.forEach(t => { t.hit = true; });
    const cy = Math.min(...active.map(t => t.y));
    this._addScore(5, CANVAS_WIDTH / 2, cy - 10);
    this.floatingScores.push(new FloatingScore(CANVAS_WIDTH / 2, cy - 35, '✓ CLEARED!', '#22d3ee'));
    this.sound.clear();
    this.nextSpawnIn = 1.0;
  }

  _addScore(points, x, y) {
    this.score += points;
    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this._checkLevelUp();
    this.fallSpeed = Math.min(BASE_FALL + this.level * 12 + this.score * 1.5, MAX_FALL);
    document.getElementById('hud-score').textContent = `Score: ${this.score}`;
    document.getElementById('hud-combo').textContent = this.combo >= 2 ? `x${this.combo}` : '';
    this.floatingScores.push(new FloatingScore(x, y, `+${points}`, '#4ade80'));
    if (this.combo % 5 === 0) {
      this.fallSpeed = Math.min(this.fallSpeed + 20, MAX_FALL);
      this.floatingScores.push(new FloatingScore(x, y - 28, `🔥 x${this.combo} COMBO`, '#facc15'));
      this.sound.combo();
    }
  }

  _checkLevelUp() {
    let newLevel = 0;
    for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
      if (this.score >= LEVEL_THRESHOLDS[i]) newLevel = i;
    }
    if (newLevel <= this.level) return;
    this.level = newLevel;
    document.getElementById('hud-level').textContent = `Lv${this.level}`;
    this.floatingScores.push(new FloatingScore(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 20, `⬆ Lv${this.level}`, '#22d3ee'));
    this.sound.levelUp();
  }

  update(dt) {
    this.starField.update(dt);
    this.player.update(dt);
    this._spawnIfReady(dt);

    if (this.sentence) this.sentence.update(dt);
    this.wordTokens.forEach(t => t.update(dt));
    this.bullets.forEach(b => b.update(dt));

    if (this._processBulletHits()) return;
    if (this._checkFloor())        return;
    this._checkClear();

    this.bullets    = this.bullets.filter(b => b.active);
    this.wordTokens = this.wordTokens.filter(t => !t.hit);
    this.floatingScores.forEach(f => f.update(dt));
    this.floatingScores = this.floatingScores.filter(f => !f.isDead());
  }

  draw(ctx) {
    ctx.fillStyle = '#0a0a18';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    this.starField.draw(ctx);
    ctx.strokeStyle = '#374151'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, GROUND_Y); ctx.lineTo(CANVAS_WIDTH, GROUND_Y); ctx.stroke();

    if (this.sentence) this.sentence.draw(ctx);
    this.wordTokens.forEach(t => t.draw(ctx));
    this.bullets.forEach(b => b.draw(ctx));
    this.player.draw(ctx);
    this.floatingScores.forEach(f => f.draw(ctx));
  }

  destroy() {
    cancelAnimationFrame(this.animFrameId);
    document.removeEventListener('keydown',  this._onKey);
    document.removeEventListener('keyup',   this._onKeyUp);
    this.canvas.removeEventListener('click',      this._onClick);
    this.canvas.removeEventListener('touchstart', this._onTouch);
  }
}

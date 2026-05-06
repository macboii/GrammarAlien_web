const CANVAS_WIDTH  = 600;
const CANVAS_HEIGHT = 400;
const GROUND_Y      = 368;
const HUD_TOP_H     = 20;
const PLAYER_SPEED  = 160;       // px/s

const BALL_GRAVITY  = 320;       // px/s²
const BALL_BOUNCE_Y = 0.80;
const BALL_BOUNCE_X = 0.88;

const TOKEN_GRAVITY = 300;       // px/s²
const WORD_BOUNCE_Y = 0.84;      // high bounce — tokens jump above player
const WORD_BOUNCE_X = 0.82;

const INVINCIBLE_DURATION = 1.5; // s, after player gets hit

const BULLET_SPEED  = 480;       // px/s
const SLOW_DURATION = 0.25;      // s
const SLOW_SCALE    = 0.20;

const GAME_STATE = Object.freeze({
  INIT: 'INIT', STAGE_INTRO: 'STAGE_INTRO',
  RUNNING: 'RUNNING', STAGE_CLEAR: 'STAGE_CLEAR',
  GAME_OVER: 'GAME_OVER', RESULT: 'RESULT',
});

// ── Player ────────────────────────────────────────────────

class Player {
  constructor() {
    this.w    = 44; this.h = 28;
    this.x    = CANVAS_WIDTH / 2 - 22;
    this.y    = GROUND_Y - this.h;
    this.dirX = 0;
  }

  get cx() { return this.x + this.w / 2; }

  update(dt) {
    this.x += this.dirX * PLAYER_SPEED * dt;
    this.x  = Math.max(0, Math.min(CANVAS_WIDTH - this.w, this.x));
  }

  draw(ctx) {
    const cx = this.cx;
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(this.x, this.y, this.w, this.h);
    ctx.fillStyle = '#86efac';
    ctx.fillRect(cx - 4, this.y - 10, 8, 10);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(this.x + 6,           this.y + this.h, 8, 5);
    ctx.fillRect(this.x + this.w - 14, this.y + this.h, 8, 5);
  }
}

// ── Bullet ────────────────────────────────────────────────

class Bullet {
  constructor(x, y) {
    this.x = x; this.y = y; this.active = true;
  }

  update(dt) {
    this.y -= BULLET_SPEED * dt;
    if (this.y < -16) this.active = false;
  }

  draw(ctx) {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(this.x - 2, this.y, 4, 12);
  }
}

// ── SentenceBall ──────────────────────────────────────────

class SentenceBall {
  constructor(item, ballSpeed) {
    this.item = item;
    this.w    = Math.min(Math.max(item.sentence.length * 7 + 32, 120), CANVAS_WIDTH - 40);
    this.h    = 36;
    this.x    = Math.max(10, Math.random() * (CANVAS_WIDTH - this.w - 20));
    this.y    = 40 + Math.random() * 70;
    const spd = ballSpeed * (0.75 + Math.random() * 0.5);
    this.vx   = (Math.random() < 0.5 ? 1 : -1) * spd;
    this.vy   = ballSpeed * (0.4 + Math.random() * 0.4);
    this.hit  = false;
  }

  get cx() { return this.x + this.w / 2; }

  update(dt) {
    this.vy += BALL_GRAVITY * dt;
    this.x  += this.vx * dt;
    this.y  += this.vy * dt;

    if (this.y < HUD_TOP_H) {
      this.y  = HUD_TOP_H;
      this.vy = Math.abs(this.vy) * BALL_BOUNCE_Y;
    }
    if (this.x < 0) {
      this.x  = 0;
      this.vx = Math.abs(this.vx) * BALL_BOUNCE_X;
    }
    if (this.x + this.w > CANVAS_WIDTH) {
      this.x  = CANVAS_WIDTH - this.w;
      this.vx = -Math.abs(this.vx) * BALL_BOUNCE_X;
    }
    if (this.y + this.h >= GROUND_Y) {
      this.y  = GROUND_Y - this.h;
      this.vy = -Math.abs(this.vy) * BALL_BOUNCE_Y;
    }
  }

  collidesBullet(b) {
    return b.x >= this.x - 4 && b.x <= this.x + this.w + 4 &&
           b.y >= this.y      && b.y <= this.y + this.h;
  }

  draw(ctx) {
    ctx.fillStyle = '#1e3a5f';
    ctx.beginPath(); ctx.roundRect(this.x, this.y, this.w, this.h, 6); ctx.fill();
    ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(this.x, this.y, this.w, this.h, 6); ctx.stroke();
    ctx.fillStyle = '#e2e8f0'; ctx.font = '11px monospace'; ctx.textAlign = 'left';
    ctx.fillText(this._clip(ctx, this.item.sentence, this.w - 16), this.x + 8, this.y + 23);
    ctx.lineWidth = 1;
  }

  _clip(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    while (ctx.measureText(text + '…').width > maxW && text.length > 0) text = text.slice(0, -1);
    return text + '…';
  }
}

// ── WordToken ─────────────────────────────────────────────

class WordToken {
  constructor(word, state, correctWord, x, y, vx, vy) {
    this.word        = word;
    this.state       = state;         // 'WRONG' | 'FIXING' | 'CORRECT'
    this.correctWord = correctWord;
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.w           = Math.max(word.length * 7 + 20, 36);
    this.h           = 26;
    this.hit         = false;
    this.shakeTimer  = 0;
    this.prevY       = y;
    this._sentenceId   = null;
    this._sentenceItem = null;
    // CORRECT tokens fade & disappear so they don't clog the screen forever
    this.life = state === 'CORRECT' ? 12 + Math.random() * 6 : Infinity;
  }

  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }

  update(dt) {
    if (this.life !== Infinity) {
      this.life -= dt;
      if (this.life <= 0) { this.hit = true; return; }
    }

    this.prevY  = this.y;
    this.vy    += TOKEN_GRAVITY * dt;
    this.x     += this.vx * dt;
    this.y     += this.vy * dt;
    if (this.state === 'WRONG') this.shakeTimer += dt;

    if (this.x < 0)                     { this.x = 0;               this.vx =  Math.abs(this.vx) * WORD_BOUNCE_X; }
    if (this.x + this.w > CANVAS_WIDTH) { this.x = CANVAS_WIDTH - this.w; this.vx = -Math.abs(this.vx) * WORD_BOUNCE_X; }
    if (this.y < HUD_TOP_H)             { this.y = HUD_TOP_H;        this.vy =  Math.abs(this.vy) * WORD_BOUNCE_Y; }
    if (this.y + this.h >= GROUND_Y)    { this.y = GROUND_Y - this.h; this.vy = -Math.abs(this.vy) * WORD_BOUNCE_Y; }
  }

  collidesBullet(b) {
    return b.x >= this.x && b.x <= this.x + this.w &&
           b.y >= this.y && b.y <= this.y + this.h;
  }

  becomeFixing() {
    this.state = 'FIXING';
    this.word  = this.correctWord || this.word;
    this.w     = Math.max(this.word.length * 7 + 20, 36);
  }

  draw(ctx) {
    const fadeAlpha = this.life !== Infinity && this.life < 2.5 ? this.life / 2.5 : 1;
    if (fadeAlpha < 1) ctx.globalAlpha = fadeAlpha;

    const shake = this.state === 'WRONG' ? Math.sin(this.shakeTimer * 14) * 1.5 : 0;
    const bx    = this.x + shake;

    ctx.fillStyle = this.state === 'WRONG'  ? '#b91c1c'
                  : this.state === 'FIXING' ? '#78350f'
                  : '#374151';
    ctx.beginPath(); ctx.roundRect(bx, this.y, this.w, this.h, 4); ctx.fill();

    if (this.state === 'WRONG') {
      ctx.strokeStyle = 'rgba(255,100,100,0.55)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(bx, this.y, this.w, this.h, 4); ctx.stroke();
    } else if (this.state === 'FIXING') {
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.5;
      ctx.shadowBlur = 8; ctx.shadowColor = '#f59e0b';
      ctx.beginPath(); ctx.roundRect(bx, this.y, this.w, this.h, 4); ctx.stroke();
      ctx.shadowBlur = 0;
    }

    ctx.fillStyle  = this.state === 'FIXING' ? '#fbbf24' : '#fff';
    ctx.font       = this.state === 'CORRECT' ? '11px monospace' : 'bold 11px monospace';
    ctx.textAlign  = 'center';
    ctx.fillText(this.word, bx + this.w / 2, this.y + 17);

    if (this.state === 'WRONG') {
      const tw = ctx.measureText(this.word).width;
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx + this.w / 2 - tw / 2, this.y + 20);
      ctx.lineTo(bx + this.w / 2 + tw / 2, this.y + 20);
      ctx.stroke();
    }

    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  }
}

// ── StarField ─────────────────────────────────────────────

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
      x: Math.random() * CANVAS_WIDTH, y: Math.random() * CANVAS_HEIGHT,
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
      ctx.globalAlpha = s.alpha; ctx.fillStyle = s.color;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

// ── SoundManager ──────────────────────────────────────────

class SoundManager {
  constructor() { this._ctx = null; }

  _ensure() {
    if (!this._ctx) this._ctx = new AudioContext();
    if (this._ctx.state === 'suspended') this._ctx.resume();
  }

  _tone(freq, dur, type = 'square', vol = 0.2) {
    this._ensure();
    const osc = this._ctx.createOscillator(); const gain = this._ctx.createGain();
    osc.connect(gain); gain.connect(this._ctx.destination);
    osc.type = type; osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, this._ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this._ctx.currentTime + dur);
    osc.start(); osc.stop(this._ctx.currentTime + dur);
  }

  _sweep(f1, f2, dur, type = 'square', vol = 0.2) {
    this._ensure();
    const osc = this._ctx.createOscillator(); const gain = this._ctx.createGain();
    osc.connect(gain); gain.connect(this._ctx.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(f1, this._ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(f2, this._ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol, this._ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this._ctx.currentTime + dur);
    osc.start(); osc.stop(this._ctx.currentTime + dur);
  }

  resume()     { this._ensure(); }
  shoot()      { this._sweep(900, 200, 0.09, 'square',   0.14); }
  split()      { this._sweep(200, 500, 0.15, 'sawtooth', 0.20); setTimeout(() => this._sweep(500, 300, 0.10, 'sine', 0.15), 80); }
  fix()        { this._sweep(400, 700, 0.12, 'sine',     0.22); }
  hitWrong()   { this._sweep(300, 180, 0.10, 'sawtooth', 0.28); setTimeout(() => this._tone(440, 0.08, 'sine', 0.18), 65); }
  damage()     { this._sweep(220,  80, 0.30, 'sawtooth', 0.30); }
  stageClear() { [330, 392, 494, 587].forEach((f, i) => setTimeout(() => this._tone(f, 0.12, 'sine', 0.20), i * 60)); }
  perfect()    { [262, 330, 392, 523, 659, 784].forEach((f, i) => setTimeout(() => this._tone(f, 0.14, 'sine', 0.22), i * 60)); }
  fail()       { this._sweep(440, 110, 0.40, 'sawtooth', 0.32); setTimeout(() => this._tone(80, 0.5, 'sawtooth', 0.28), 260); }
  combo()      { [392, 494, 587, 740].forEach((f, i) => setTimeout(() => this._tone(f, 0.09, 'sine', 0.18), i * 55)); }
}

// ── FloatingScore ─────────────────────────────────────────

class FloatingScore {
  constructor(x, y, text, color) {
    this.x = x; this.y = y; this.text = text; this.color = color; this.life = 1.0;
  }

  update(dt) { this.y -= 60 * dt; this.life -= dt * 1.8; }
  isDead()    { return this.life <= 0; }

  draw(ctx) {
    ctx.globalAlpha = Math.max(0, this.life);
    ctx.fillStyle = this.color; ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center';
    ctx.fillText(this.text, this.x, this.y);
    ctx.globalAlpha = 1;
  }
}

// ── GrammarPang ───────────────────────────────────────────

export class GrammarPang {
  constructor(canvas, data, { storage, submitScore, loadLeaderboard }) {
    this.canvas           = canvas;
    this.ctx              = canvas.getContext('2d');
    this.allData          = data;
    this._storage         = storage;
    this._submitScore     = submitScore;
    this._loadLeaderboard = loadLeaderboard;
    this.stages           = [];
    this.starField        = new StarField();
    this.sound            = new SoundManager();
    this._bindInput();
    this._loadStages();
  }

  async _loadStages() {
    try {
      const res = await fetch('/data/stages.json');
      if (res.ok) this.stages = await res.json();
    } catch (_) {}
    if (!this.stages.length) this.stages = this._fallbackStages();
    this._resetGame();
    this.setState(GAME_STATE.INIT);
  }

  _fallbackStages() {
    return [1, 2, 3].map(s => ({
      stage: s, sentenceCount: 1, totalSentences: 3, ballSpeed: 55 + s * 10,
    }));
  }

  _resetGame() {
    this.currentStage = 1;
    this.score        = 0;
    this.combo        = 0;
    this.maxCombo     = 0;
    this.perfectCount = 0;
    this.failSentence = null;
    this.failReason   = null;
    this.animFrameId  = null;
    this._resetStage();
  }

  _resetStage() {
    const def              = this.stages.find(s => s.stage === this.currentStage) ?? this.stages[this.stages.length - 1];
    this.stageDef          = def;
    this.hp                = 3;
    this.stageScore        = 0;
    this.stageCorrectHits  = 0;
    this.sentencesSpawned  = 0;
    this.sentencesCleared  = 0;
    this.timeScale         = 1.0;
    this.slowTimer         = 0;
    this.invincibleTimer   = 0;
    this.player            = new Player();
    this.bullets           = [];
    this.sentenceBalls     = [];
    this.wordTokens        = [];
    this.floatingScores    = [];
    this.stageQueue        = this._pickSentences(def.totalSentences);
  }

  _pickSentences(n) {
    const pool     = this.allData.filter(d => d.wrongIndex != null);
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const result   = [];
    while (result.length < n) result.push(shuffled[result.length % shuffled.length]);
    return result;
  }

  // ── State machine ─────────────────────────────────────

  setState(newState) {
    this.state = newState;
    if (newState === GAME_STATE.INIT)        this._drawIntro();
    if (newState === GAME_STATE.STAGE_INTRO) this._startStageIntro();
    if (newState === GAME_STATE.RUNNING)     this._startLoop();
    if (newState === GAME_STATE.STAGE_CLEAR) this._onStageClear();
    if (newState === GAME_STATE.GAME_OVER)   this._onGameOver();
    if (newState === GAME_STATE.RESULT)      this._showResult();
  }

  _drawIntro() {
    cancelAnimationFrame(this.animFrameId);
    const ctx = this.ctx;
    ctx.fillStyle = '#0a0a18'; ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    this.starField.draw(ctx);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#a78bfa'; ctx.font = 'bold 28px monospace';
    ctx.fillText('GrammarPang', CANVAS_WIDTH / 2, 56);
    ctx.fillStyle = '#9ca3af'; ctx.font = '12px monospace';
    ctx.fillText('Shoot sentence balls. Fix the WRONG word.', CANVAS_WIDTH / 2, 80);

    const rows = [
      ['',                  '🔴 WRONG word',     '⚪ CORRECT word'],
      ['Shoot (1st hit)',   '→ shows fix +1',    'HP -1'],
      ['Shoot (2nd hit)',   '+2 pts, cleared',   '—'],
      ['Shoot sentence',   '→ splits!',          ''],
      ['Touches player',   'HP -1',              'HP -1'],
    ];
    const colX = [124, 310, 462];
    rows.forEach((row, ri) => {
      const y = 128 + ri * 30;
      row.forEach((cell, ci) => {
        const hdr = ri === 0 || ci === 0;
        ctx.fillStyle = hdr ? '#d1d5db'
          : cell.startsWith('HP')                 ? '#f87171'
          : cell.startsWith('+') || cell.startsWith('→') ? '#4ade80'
          : '#9ca3af';
        ctx.font      = hdr ? 'bold 10px monospace' : '10px monospace';
        ctx.textAlign = ci === 0 ? 'right' : 'center';
        ctx.fillText(cell, colX[ci], y);
      });
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = '#6b7280'; ctx.font = '11px monospace';
    ctx.fillText('← → move   ·   Space / tap to shoot', CANVAS_WIDTH / 2, 308);
    ctx.fillStyle = '#a78bfa'; ctx.font = 'bold 13px monospace';
    ctx.fillText('Press Space or Click to Start', CANVAS_WIDTH / 2, 365);
  }

  _startStageIntro() {
    cancelAnimationFrame(this.animFrameId);
    this.overlayTimer = 0.9;
    let last = performance.now();
    const ctx = this.ctx;

    const tick = (now) => {
      if (this.state !== GAME_STATE.STAGE_INTRO) return;
      const dt = Math.min((now - last) / 1000, 0.05); last = now;
      this.overlayTimer -= dt;
      this.starField.update(dt);
      ctx.fillStyle = '#0a0a18'; ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      this.starField.draw(ctx);
      ctx.fillStyle = 'rgba(10,10,24,0.70)'; ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#a78bfa'; ctx.font = 'bold 32px monospace';
      ctx.fillText(`Stage ${this.stageDef.stage}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 16);
      ctx.fillStyle = '#64748b'; ctx.font = '13px monospace';
      const ballWord = this.stageDef.sentenceCount > 1 ? 'balls' : 'ball';
      ctx.fillText(`${this.stageDef.sentenceCount} ${ballWord}  ·  Speed ${this.stageDef.ballSpeed}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 16);
      if (this.overlayTimer <= 0) { this.setState(GAME_STATE.RUNNING); return; }
      this.animFrameId = requestAnimationFrame(tick);
    };
    this.animFrameId = requestAnimationFrame(tick);
  }

  _startLoop() {
    this.sound.resume();
    const count = Math.min(this.stageDef.sentenceCount, this.stageQueue.length);
    for (let i = 0; i < count; i++) this._spawnBall();

    if (this.sentenceBalls.length === 0 && this.stageQueue.length === 0) {
      this.setState(GAME_STATE.STAGE_CLEAR);
      return;
    }

    let last = performance.now();
    const loop = (now) => {
      if (this.state !== GAME_STATE.RUNNING) return;
      const dt = Math.min((now - last) / 1000, 0.05); last = now;
      this.update(dt);
      this.draw(this.ctx);
      this.animFrameId = requestAnimationFrame(loop);
    };
    this.animFrameId = requestAnimationFrame(loop);
  }

  _spawnBall() {
    if (this.stageQueue.length === 0) return;
    const item = this.stageQueue.shift();
    this.sentenceBalls.push(new SentenceBall(item, this.stageDef.ballSpeed));
    this.sentencesSpawned++;
  }

  _spawnIfReady() {
    if (this.stageQueue.length === 0) return;
    const active = this.sentenceBalls.filter(b => !b.hit).length;
    if (active < this.stageDef.sentenceCount) this._spawnBall();
  }

  _onStageClear() {
    cancelAnimationFrame(this.animFrameId);
    const perfect = this.stageCorrectHits === 0;
    if (perfect) { this.stageScore = Math.floor(this.stageScore * 1.5); this.perfectCount++; }
    this.score += this.stageScore;

    this.overlayTimer = perfect ? 2.0 : 1.4;
    let last = performance.now();
    const ctx = this.ctx;

    const tick = (now) => {
      if (this.state !== GAME_STATE.STAGE_CLEAR) return;
      const dt = Math.min((now - last) / 1000, 0.05); last = now;
      this.overlayTimer -= dt;
      this.starField.update(dt);
      ctx.fillStyle = '#0a0a18'; ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      this.starField.draw(ctx);
      ctx.fillStyle = 'rgba(10,10,24,0.72)'; ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#22d3ee'; ctx.font = 'bold 28px monospace';
      ctx.fillText(`Stage ${this.stageDef.stage} Clear!`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 20);
      if (perfect) {
        ctx.fillStyle = '#facc15'; ctx.font = 'bold 20px monospace';
        ctx.fillText('PERFECT  ×1.5', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 14);
      }
      ctx.fillStyle = '#4ade80'; ctx.font = '14px monospace';
      ctx.fillText(`+${this.stageScore} pts`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + (perfect ? 42 : 16));

      if (this.overlayTimer <= 0) {
        if (this.currentStage >= this.stages.length) { this.setState(GAME_STATE.RESULT); return; }
        this.currentStage++;
        this._resetStage();
        this.setState(GAME_STATE.STAGE_INTRO);
        return;
      }
      this.animFrameId = requestAnimationFrame(tick);
    };
    this.animFrameId = requestAnimationFrame(tick);
    perfect ? this.sound.perfect() : this.sound.stageClear();
  }

  _onGameOver() {
    cancelAnimationFrame(this.animFrameId);
    this.draw(this.ctx);
    setTimeout(() => this.setState(GAME_STATE.RESULT), 350);
  }

  // ── Result Screen ─────────────────────────────────────

  async _showResult() {
    const isNewRecord = this._storage.setBest('pang', this.score);
    const best        = this._storage.getBest('pang');
    const complete    = this.currentStage > this.stages.length;

    document.querySelector('.fail-label').textContent =
      complete                                  ? '🏆 All Stages Complete!'
      : this.failReason === 'shot-correct-word' ? '❌ You shot a correct word!'
      : this.failReason === 'player-hit-correct'? '💥 A correct word hit you!'
      : '💥 A ball hit you!';
    document.querySelector('.fail-sentence').textContent    = this.failSentence ? `"${this.failSentence.sentence}"` : '';
    document.querySelector('.fail-explanation').textContent = this.failSentence ? `→ ${this.failSentence.explanation}` : '';
    document.querySelector('.score-msg').textContent        = `Score: ${this.score}`;
    document.querySelector('.best-msg').textContent         = isNewRecord ? '🔥 New Record!' : `Best: ${best}`;
    if (isNewRecord) document.querySelector('.best-msg').classList.add('flash');
    document.querySelector('.combo-msg').textContent        = this.maxCombo >= 2 ? `Max combo: ×${this.maxCombo}` : '';
    document.querySelector('.level-msg').textContent        = `Stage reached: ${this.currentStage}` + (this.perfectCount > 0 ? `  ·  Perfect: ${this.perfectCount}` : '');
    document.querySelector('.tip').textContent              = 'Tip: TextBoi fixes grammar with Ctrl+C+C';
    document.getElementById('hud-best').textContent         = `Best: ${best}`;
    document.getElementById('result').classList.add('visible');

    const nickname = this._storage.getNickname();
    if (!nickname) {
      document.getElementById('nickname-section').style.display = 'flex';
      const input = document.getElementById('nickname-input');
      input.value = ''; input.focus();
      document.getElementById('btn-submit-nick').onclick = () => this._onNicknameSubmit();
      input.onkeydown = e => { if (e.key === 'Enter') this._onNicknameSubmit(); };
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
    const list = document.getElementById('lb-list'); list.innerHTML = '';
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
  }

  _restart() {
    document.getElementById('result').classList.remove('visible');
    document.getElementById('nickname-section').style.display    = 'none';
    document.getElementById('leaderboard-section').style.display = 'none';
    document.getElementById('lb-list').innerHTML       = '';
    document.getElementById('lb-rank-msg').textContent = '';
    document.querySelector('.best-msg').classList.remove('flash');
    this._resetGame();
    this.setState(GAME_STATE.STAGE_INTRO);
  }

  // ── Input ─────────────────────────────────────────────

  _bindInput() {
    this._onKey      = e => this._handleKey(e);
    this._onKeyUp    = e => this._handleKeyUp(e);
    this._onClick    = e => this._handleClick(e);
    this._onTouch    = e => this._handleTouch(e);
    this._onTouchEnd = e => this._handleTouchEnd(e);
    this._touchState = { left: false, right: false };
    document.addEventListener('keydown',       this._onKey);
    document.addEventListener('keyup',         this._onKeyUp);
    this.canvas.addEventListener('click',      this._onClick);
    this.canvas.addEventListener('touchstart', this._onTouch,    { passive: false });
    this.canvas.addEventListener('touchend',   this._onTouchEnd, { passive: false });
    document.getElementById('btn-replay').addEventListener('click', () => this._restart());
  }

  _handleKey(e) {
    if (e.code === 'ArrowLeft')  { if (this.player) this.player.dirX = -1; }
    if (e.code === 'ArrowRight') { if (this.player) this.player.dirX =  1; }
    const inNick = document.activeElement?.id === 'nickname-input';
    if (e.code === 'Space' && !inNick) {
      e.preventDefault();
      if      (this.state === GAME_STATE.INIT)    this.setState(GAME_STATE.STAGE_INTRO);
      else if (this.state === GAME_STATE.RUNNING) this._shoot();
      else if (this.state === GAME_STATE.RESULT)  this._restart();
    }
    if (e.code === 'Enter') {
      if (inNick) { this._onNicknameSubmit(); return; }
      if (this.state === GAME_STATE.RESULT) this._restart();
    }
  }

  _handleKeyUp(e) {
    if (!this.player) return;
    if ((e.code === 'ArrowLeft'  && this.player.dirX === -1) ||
        (e.code === 'ArrowRight' && this.player.dirX ===  1)) this.player.dirX = 0;
  }

  _handleClick(e) {
    if (this.state === GAME_STATE.INIT)    { this.setState(GAME_STATE.STAGE_INTRO); return; }
    if (this.state !== GAME_STATE.RUNNING) return;
    const rect   = this.canvas.getBoundingClientRect();
    const clickX = (e.clientX - rect.left) * (CANVAS_WIDTH / rect.width);
    if (this.player) this.player.x = Math.max(0, Math.min(CANVAS_WIDTH - this.player.w, clickX - this.player.w / 2));
    this._shoot();
  }

  _handleTouch(e) {
    e.preventDefault();
    if (this.state === GAME_STATE.INIT) { this.setState(GAME_STATE.STAGE_INTRO); return; }
    if (this.state !== GAME_STATE.RUNNING || !this.player) return;
    const rect  = this.canvas.getBoundingClientRect();
    const scale = CANVAS_WIDTH / rect.width;
    for (const t of e.changedTouches) {
      const tx = (t.clientX - rect.left) * scale;
      if      (tx < CANVAS_WIDTH / 3)       this._touchState.left  = true;
      else if (tx > CANVAS_WIDTH * 2 / 3)   this._touchState.right = true;
      else                                   this._shoot();
    }
    this._applyTouch();
  }

  _handleTouchEnd(e) {
    e.preventDefault();
    this._touchState = { left: false, right: false };
    for (const t of e.touches) {
      const rect  = this.canvas.getBoundingClientRect();
      const tx    = (t.clientX - rect.left) * (CANVAS_WIDTH / rect.width);
      if      (tx < CANVAS_WIDTH / 3)      this._touchState.left  = true;
      else if (tx > CANVAS_WIDTH * 2 / 3)  this._touchState.right = true;
    }
    this._applyTouch();
  }

  _applyTouch() {
    if (!this.player) return;
    if      (this._touchState.left)  this.player.dirX = -1;
    else if (this._touchState.right) this.player.dirX =  1;
    else                              this.player.dirX =  0;
  }

  // ── Game Logic ────────────────────────────────────────

  _shoot() {
    if (!this.player) return;
    this.bullets.push(new Bullet(this.player.cx, this.player.y));
    this.sound.shoot();
  }

  _splitBall(ball) {
    const words      = ball.item.sentence.split(' ');
    const wrongIndex = Math.min(ball.item.wrongIndex ?? 0, words.length - 1);
    const correctWord = ball.item.correct ?? words[wrongIndex];
    const n          = words.length;
    const gap        = 4;
    const widths     = words.map(w => Math.max(w.length * 7 + 20, 36));
    const totalW     = widths.reduce((s, w) => s + w, 0) + gap * (n - 1);
    const sid        = Math.random();
    let x            = Math.max(5, Math.min((CANVAS_WIDTH - totalW) / 2, CANVAS_WIDTH - totalW - 5));

    return words.map((word, i) => {
      const spread = n > 1 ? (i - (n - 1) / 2) / Math.max((n - 1) / 2, 1) : 0;
      const vx     = spread * 130 + (Math.random() - 0.5) * 80;
      // Launch tokens strongly upward so first bounce clears the player height
      const vy     = -(this.stageDef.ballSpeed * 2.2 + 100 + Math.random() * 60);
      const state  = i === wrongIndex ? 'WRONG' : 'CORRECT';
      const token  = new WordToken(word, state, state === 'WRONG' ? correctWord : word, x, ball.y, vx, vy);
      token._sentenceId   = sid;
      token._sentenceItem = ball.item;
      x += widths[i] + gap;
      return token;
    });
  }

  _processBulletHits() {
    for (const b of this.bullets) {
      if (!b.active) continue;

      let hitBall = false;
      for (const ball of this.sentenceBalls) {
        if (ball.hit || !ball.collidesBullet(b)) continue;
        b.active = false; ball.hit = true; hitBall = true;
        this.sound.split();
        this.wordTokens.push(...this._splitBall(ball));
        this._spawnIfReady();
        break;
      }
      if (hitBall) continue;

      for (const t of this.wordTokens) {
        if (t.hit || !t.collidesBullet(b)) continue;
        b.active = false;

        if (t.state === 'CORRECT') {
          t.hit = true;
          this._takeDamage(t, 'shot-correct-word');
          if (this.state !== GAME_STATE.RUNNING) return true;

        } else if (t.state === 'WRONG') {
          t.becomeFixing();
          this._addScore(1, t.cx, t.y);
          this._triggerSlowMo();
          this.sound.fix();

        } else if (t.state === 'FIXING') {
          t.hit = true;
          this.sentencesCleared++;
          this._addScore(2, t.cx, t.y);
          this.sound.hitWrong();
          this._checkStageClear();
          if (this.state !== GAME_STATE.RUNNING) return true;
        }
        break;
      }
    }
    return false;
  }

  _checkPlayerCollisions() {
    if (!this.player || this.invincibleTimer > 0) return false;
    const p = this.player;

    for (const ball of this.sentenceBalls) {
      if (ball.hit) continue;
      if (p.x < ball.x + ball.w && p.x + p.w > ball.x &&
          p.y < ball.y + ball.h && p.y + p.h > ball.y) {
        this._takeDamage(null, 'player-hit', ball.item);
        this.invincibleTimer = INVINCIBLE_DURATION;
        if (this.state !== GAME_STATE.RUNNING) return true;
        return false;
      }
    }

    for (const t of this.wordTokens) {
      if (t.hit) continue;
      if (p.x < t.x + t.w && p.x + p.w > t.x &&
          p.y < t.y + t.h && p.y + p.h > t.y) {
        const reason = t.state === 'CORRECT' ? 'player-hit-correct' : 'player-hit';
        this._takeDamage(t, reason);
        this.invincibleTimer = INVINCIBLE_DURATION;
        if (this.state !== GAME_STATE.RUNNING) return true;
        return false;
      }
    }

    return false;
  }

  _checkStageClear() {
    const allSpawned = this.sentencesSpawned >= this.stageDef.totalSentences && this.stageQueue.length === 0;
    const noBalls    = this.sentenceBalls.filter(b => !b.hit).length === 0;
    const noWrong    = this.wordTokens.filter(t => !t.hit && (t.state === 'WRONG' || t.state === 'FIXING')).length === 0;
    const allCleared = this.sentencesCleared >= this.stageDef.totalSentences;
    if (allSpawned && noBalls && noWrong && allCleared) this.setState(GAME_STATE.STAGE_CLEAR);
  }

  _takeDamage(token, reason, sentenceItem = null) {
    this.combo = 0;
    this.stageCorrectHits++;
    this.hp -= 1;
    const sx = token ? token.cx : CANVAS_WIDTH / 2;
    const sy = token ? token.y  : 200;
    this.floatingScores.push(new FloatingScore(sx, sy, '-1 HP', '#f87171'));
    this.failReason   = reason;
    this.failSentence = sentenceItem ?? (token ? token._sentenceItem : null);
    if (this.hp <= 0) { this.sound.fail(); this.setState(GAME_STATE.GAME_OVER); }
    else this.sound.damage();
  }

  _triggerSlowMo() {
    this.timeScale = SLOW_SCALE;
    this.slowTimer = SLOW_DURATION;
  }

  _addScore(pts, x, y) {
    this.stageScore += pts;
    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    document.getElementById('hud-score').textContent = `Score: ${this.score + this.stageScore}`;
    document.getElementById('hud-combo').textContent = this.combo >= 2 ? `×${this.combo}` : '';
    this.floatingScores.push(new FloatingScore(x, y, `+${pts}`, '#4ade80'));
    if (this.combo % 5 === 0) {
      this.floatingScores.push(new FloatingScore(x, y - 28, `🔥 ×${this.combo} COMBO`, '#facc15'));
      this.sound.combo();
    }
  }

  // ── Update / Draw ─────────────────────────────────────

  update(dt) {
    if (this.invincibleTimer > 0) this.invincibleTimer -= dt;

    if (this.slowTimer > 0) {
      this.slowTimer -= dt;
      if (this.slowTimer <= 0) this.timeScale = 1.0;
    }
    const sdt = dt * this.timeScale;

    this.starField.update(dt);
    this.player.update(dt);
    this.sentenceBalls.forEach(b => b.update(sdt));
    this.wordTokens.forEach(t => t.update(sdt));
    this.bullets.forEach(b => b.update(dt));

    if (this._processBulletHits())     return;
    if (this._checkPlayerCollisions()) return;
    this._checkStageClear();

    this.bullets       = this.bullets.filter(b => b.active);
    this.sentenceBalls = this.sentenceBalls.filter(b => !b.hit);
    this.wordTokens    = this.wordTokens.filter(t => !t.hit);
    this.floatingScores.forEach(f => f.update(dt));
    this.floatingScores = this.floatingScores.filter(f => !f.isDead());
  }

  draw(ctx) {
    ctx.fillStyle = '#0a0a18'; ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    this.starField.draw(ctx);

    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, GROUND_Y); ctx.lineTo(CANVAS_WIDTH, GROUND_Y); ctx.stroke();

    this.sentenceBalls.forEach(b => b.draw(ctx));
    this.wordTokens.forEach(t => t.draw(ctx));
    this.bullets.forEach(b => b.draw(ctx));
    // Flash player during invincibility
    if (this.invincibleTimer <= 0 || Math.sin(this.invincibleTimer * 30) > 0) {
      this.player.draw(ctx);
    }
    this.floatingScores.forEach(f => f.draw(ctx));
    this._drawHud(ctx);

    if (this.timeScale < 1.0) {
      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    }
  }

  _drawHud(ctx) {
    ctx.fillStyle = 'rgba(10,10,24,0.82)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, HUD_TOP_H);

    ctx.textAlign = 'left'; ctx.fillStyle = '#9ca3af'; ctx.font = '10px monospace';
    ctx.fillText(`Stage ${this.currentStage}  ·  ${this.sentencesCleared}/${this.stageDef?.totalSentences ?? 0}`, 8, 13);

    ctx.textAlign = 'center'; ctx.fillStyle = '#e2e2f0'; ctx.font = 'bold 11px monospace';
    ctx.fillText(`Score: ${this.score + (this.stageScore ?? 0)}`, CANVAS_WIDTH / 2, 13);

    ctx.textAlign = 'right'; ctx.fillStyle = '#6b7280'; ctx.font = '10px monospace';
    ctx.fillText(`Best: ${this._storage.getBest('pang')}`, CANVAS_WIDTH - 8, 13);

    const hp     = this.hp ?? 3;
    const hearts = '♥'.repeat(Math.max(0, hp)) + '♡'.repeat(Math.max(0, 3 - hp));
    ctx.textAlign = 'left'; ctx.fillStyle = '#ef4444'; ctx.font = 'bold 13px monospace';
    ctx.fillText(hearts, 8, CANVAS_HEIGHT - 8);
  }

  destroy() {
    cancelAnimationFrame(this.animFrameId);
    document.removeEventListener('keydown', this._onKey);
    document.removeEventListener('keyup',   this._onKeyUp);
    this.canvas.removeEventListener('click',      this._onClick);
    this.canvas.removeEventListener('touchstart', this._onTouch);
    this.canvas.removeEventListener('touchend',   this._onTouchEnd);
  }
}

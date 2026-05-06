# GrammarPang — 구현 명세서 v2

> 이 문서가 engine.js 재구현의 단일 소스오브트루스다.
> Super Pang 스타일 볼 물리 + 2-Hit 오답 교정 메카닉.

---

## 1. 상태 머신

```
INIT
 │ Space / Click
 ▼
STAGE_INTRO  ← 0.8초, "Stage N" 오버레이 (자동 전환)
 │
 ▼
RUNNING ─────────────────────────────────┐
 │ HP = 0                모든 WRONG 소멸 │
 ▼                                       ▼
GAME_OVER                          STAGE_CLEAR ← 1.2초
 │                                       │ stage < 10   stage = 10
 ▼                                       │                  ▼
RESULT                                   ▼               RESULT
                                 STAGE_INTRO(stage+1)
```

**규칙:**
- 재시작(Play Again): stage=1, STAGE_INTRO부터
- 상태 전환은 `setState(state, payload?)` 단일 경로만

---

## 2. 클래스 구조

```
GrammarPang
 ├── state: GameState
 ├── currentStage: number (1–10)
 ├── hp: number (0–3)
 ├── score: number
 ├── combo: number / maxCombo: number
 ├── stagePerfect: boolean       (이번 스테이지 HP 손실 없음 여부)
 ├── timeScale: number           (slow motion: 0.2 / 정상: 1.0)
 ├── slowTimer: number
 │
 ├── Player
 ├── SentenceBall[]              (분열 전 문장 볼)
 ├── WordToken[]                 (분열 후 단어 볼)
 ├── Bullet[]
 ├── FloatingScore[]
 ├── StarField
 └── SoundManager
```

---

## 3. 물리 상수

```js
const CANVAS_WIDTH   = 600;
const CANVAS_HEIGHT  = 400;
const GROUND_Y       = 368;
const PLAYER_SPEED   = 160;       // px/s

const GRAVITY        = 380;       // px/s²  (볼 공통)
const BALL_BOUNCE_Y  = 0.72;      // 바닥/천장 반사 감쇠
const BALL_BOUNCE_X  = 0.85;      // 벽 반사 감쇠
const WORD_BOUNCE_Y  = 0.65;      // 단어 볼 바닥 반사
const WORD_BOUNCE_X  = 0.80;      // 단어 볼 벽 반사

const BULLET_SPEED   = 480;       // px/s
const SLOW_DURATION  = 0.25;      // 초
const SLOW_SCALE     = 0.2;       // timeScale 배수
```

---

## 4. Player 클래스

```js
class Player {
  x, y
  vx = 0
  w = 44, h = 28
  onGround = true
  dirX = 0    // -1 / 0 / 1
}
```

- 좌우 이동만 (`← →`). 점프·사다리 없음
- 항상 GROUND_Y - h 위치에 고정 (지면 전용)

---

## 5. SentenceBall 클래스

문장 전체를 하나의 공으로 표현. 분열 전까지 화면을 튕기며 이동.

```js
class SentenceBall {
  item        // grammar.json 항목
  x, y        // 좌상단 기준
  vx, vy      // 초기 속도
  w           // Math.min(sentence.length * 7.2 + 32, 340)
  h = 38
  hit = false
}
```

### 초기 스폰

```js
// 스테이지 시작 시 N개 생성
// 화면 상단 영역에 배치, 겹치지 않도록 x 분산
spawnBalls(stageDef) {
  const n = stageDef.sentenceCount;
  const items = pickRandomItems(n);  // grammar.json에서 N개
  return items.map((item, i) => {
    const x = 30 + (i / n) * (CANVAS_WIDTH - 370);
    const y = 40 + Math.random() * 80;  // y: 40~120 (상단 영역)
    const speed = stageDef.ballSpeed;
    return new SentenceBall(item, x, y,
      (Math.random() < 0.5 ? 1 : -1) * (speed * 0.6 + Math.random() * speed * 0.4),
      speed * 0.3  // 초기 아래 방향 속도
    );
  });
}
```

### 물리 업데이트

```js
update(dt, ts) {  // ts = timeScale
  this.vy += GRAVITY * dt * ts;
  this.x  += this.vx * dt * ts;
  this.y  += this.vy * dt * ts;

  // 좌우 벽 반사
  if (this.x < 0)               { this.x = 0;              this.vx =  Math.abs(this.vx) * BALL_BOUNCE_X; }
  if (this.x + this.w > WIDTH)  { this.x = WIDTH - this.w; this.vx = -Math.abs(this.vx) * BALL_BOUNCE_X; }

  // 바닥 반사 (GROUND_Y)
  if (this.y + this.h >= GROUND_Y) {
    this.y  = GROUND_Y - this.h;
    this.vy = -Math.abs(this.vy) * BALL_BOUNCE_Y;
    // 바닥 터치 → HP -1
    hp--;  onGroundHit();
  }

  // 천장 반사
  if (this.y < 0) { this.y = 0; this.vy = Math.abs(this.vy) * BALL_BOUNCE_Y; }
}
```

### 렌더링

```
┌──────────────────────────────────────────┐
│ ⚡ SENTENCE                              │  ← 배경 #1e3a5f (파란 계열, 문장 볼 전용)
│  He go to school yesterday              │  ← 문장 텍스트 (흰색)
└──────────────────────────────────────────┘
```

- 테두리: cyan `#22d3ee`, 두께 2px
- 볼임을 강조하기 위해 `borderRadius` 16px

---

## 6. WordToken 클래스 (2-Hit 메카닉 핵심)

```js
class WordToken {
  word          // 원본 단어 (오답)
  correctWord   // 정답 단어 (item.correct)
  isWrong       // boolean
  state         // 'WRONG' | 'FIXING' | 'CORRECT'
  x, y, vx, vy
  w, h = 32
  frozenTimer = 0
  shakePhase  = 0  // WRONG shake 애니메이션용
}
```

### 분열 시 초기 속도

```js
// SentenceBall이 총알에 맞을 때
splitIntoTokens(ball, stageDef) {
  const words = ball.item.sentence.split(' ');
  const n     = words.length;
  return words.map((word, i) => {
    const spread = (i - (n - 1) / 2) / Math.max(n - 1, 1);  // -0.5 ~ +0.5
    return new WordToken({
      word,
      correctWord: ball.item.correct,
      isWrong: i === ball.item.wrongIndex,
      state: i === ball.item.wrongIndex ? 'WRONG' : 'CORRECT',
      x: ball.x + (ball.w / n) * i,
      y: ball.y,
      vx: spread * 200 + (Math.random() - 0.5) * 80,
      vy: -(stageDef.ballSpeed * 0.8 + Math.random() * 60),
    });
  });
}
```

### 상태별 총알 히트 처리

```js
onBulletHit(token) {
  if (token.state === 'WRONG') {
    token.state = 'FIXING';
    token.word  = token.correctWord;  // 텍스트 교체
    addScore(1, token.x, token.y);
    floatingText('→ ' + token.correctWord, '#f59e0b');
    sound.fix();
    triggerSlowMo();
    return;
  }
  if (token.state === 'FIXING') {
    token.hit = true;  // 소멸
    addScore(2, token.x, token.y);
    combo++;
    sound.hitWrong();
    return;
  }
  if (token.state === 'CORRECT') {
    hp--;  // 패널티
    token.hit = true;
    stagePerfect = false;
    sound.damage();
    floatingText('HP -1', '#ef4444');
  }
}
```

### 물리 업데이트

```js
update(dt, ts) {
  if (frozenTimer > 0) { frozenTimer -= dt; return; }

  this.vy += GRAVITY * dt * ts;
  this.x  += this.vx * dt * ts;
  this.y  += this.vy * dt * ts;

  // 좌우 벽 반사
  if (this.x < 0)              { this.x = 0;             this.vx =  Math.abs(this.vx) * WORD_BOUNCE_X; }
  if (this.x + this.w > WIDTH) { this.x = WIDTH - this.w; this.vx = -Math.abs(this.vx) * WORD_BOUNCE_X; }

  // 바닥 → HP -1
  if (this.y + this.h >= GROUND_Y) {
    this.hit = true;
    hp--;  stagePerfect = false;
    sound.damage();
  }

  // WRONG shake 애니메이션
  if (this.state === 'WRONG') this.shakePhase += dt * 8;
}

get drawX() {
  return this.state === 'WRONG'
    ? this.x + Math.sin(this.shakePhase) * 2
    : this.x;
}
```

### 상태별 렌더링

| 상태 | 배경색 | 텍스트 | 테두리 | 라벨 |
|------|--------|--------|--------|------|
| WRONG | `#7f1d1d` | 원본 단어 | `#ef4444` 빨강 | `WRONG` |
| FIXING | `#78350f` | 정답 단어 | `#f59e0b` amber glow | `→ FIXED` |
| CORRECT | `#1e293b` | 단어 | `#475569` 슬레이트 | `CORRECT` |

FIXING 상태: `ctx.shadowBlur = 12; ctx.shadowColor = '#f59e0b'`으로 glow 효과

---

## 7. 데이터 구조

### stages.json

```json
[
  {
    "stage": 1,
    "sentenceCount": 1,
    "totalSentences": 3,
    "ballSpeed": 55
  },
  {
    "stage": 2,
    "sentenceCount": 1,
    "totalSentences": 4,
    "ballSpeed": 65
  },
  {
    "stage": 3,
    "sentenceCount": 2,
    "totalSentences": 4,
    "ballSpeed": 70
  },
  {
    "stage": 4,
    "sentenceCount": 2,
    "totalSentences": 5,
    "ballSpeed": 80
  },
  {
    "stage": 5,
    "sentenceCount": 3,
    "totalSentences": 5,
    "ballSpeed": 90
  },
  {
    "stage": 6,
    "sentenceCount": 3,
    "totalSentences": 6,
    "ballSpeed": 100
  },
  {
    "stage": 7,
    "sentenceCount": 4,
    "totalSentences": 6,
    "ballSpeed": 110
  },
  {
    "stage": 8,
    "sentenceCount": 4,
    "totalSentences": 7,
    "ballSpeed": 120
  },
  {
    "stage": 9,
    "sentenceCount": 5,
    "totalSentences": 7,
    "ballSpeed": 135
  },
  {
    "stage": 10,
    "sentenceCount": 5,
    "totalSentences": 8,
    "ballSpeed": 150
  }
]
```

- `sentenceCount`: 스테이지 시작 시 동시에 튕기는 문장 볼 수
- `totalSentences`: 스테이지 클리어까지 처리할 총 문장 수 (분열 → 클리어 후 새 볼 추가)
- `ballSpeed`: 문장 볼 기준 속도 (px/s)

### STAGE_CLEAR 판정

```js
// 스테이지 내 모든 WRONG 토큰이 CLEARED 상태가 되면
const allWrongCleared = wordTokens.every(t => !t.isWrong || t.hit);
const sentencesProcessed = clearedSentences >= stageDef.totalSentences;
if (allWrongCleared && sentencesProcessed) setState('STAGE_CLEAR');
```

---

## 8. Slow Motion

WRONG 토큰을 FIXING으로 전환하는 순간 0.25초 슬로우 — 교정 텍스트가 잘 보이도록.

```js
triggerSlowMo() {
  timeScale  = SLOW_SCALE;   // 0.2
  slowTimer  = SLOW_DURATION; // 0.25초
}

// update() 상단에서:
if (slowTimer > 0) {
  slowTimer -= dt;
  if (slowTimer <= 0) timeScale = 1.0;
}
```

---

## 9. HUD 레이아웃

```
┌─────────────────────────────────────────────────┐
│  Stage 3  │  Score: 42  │  Best: 80             │  y=12
├─────────────────────────────────────────────────┤
│                                                 │
│             [게임 플레이 영역]                    │
│                                                 │
├─────────────────────────────────────────────────┤
│  ♥ ♥ ♡  │  Sentences: 2/5                      │  y=380
└─────────────────────────────────────────────────┘
```

- HP 하트: `♥` `#ef4444`, 잃은 하트 `♡` `#374151`
- Sentences: 처리 완료 / 스테이지 총 문장 수

---

## 10. STAGE_CLEAR / PERFECT

```
STAGE_CLEAR 진입 시:
  1. if stagePerfect: stageScore *= 1.5
  2. FloatingText "Stage N Clear!" (cyan, 1.0초)
  3. if stagePerfect: FloatingText "PERFECT! ×1.5" (0.5초 추가)
  4. 1.5초 후 → stage < 10 ? STAGE_INTRO(stage+1) : RESULT
```

---

## 11. GAME_OVER / RESULT

**Result Screen 표시 항목:**
```
❌ GAME OVER  (또는 🏆 COMPLETE! — 10스테이지 완주 시)

Score: 84          Best: 120
Stage reached: 5   Max combo: x3
Perfect stages: 1

[Try TextBoi →]  [🫧 Next: GrammarBobble]  [Play Again]
```

**failReason 타입:**
- `'shot-correct'`  — CORRECT 토큰 격추로 HP 0
- `'floor-hit'`     — 토큰 바닥 통과로 HP 0

---

## 12. 사운드 이벤트

| 이벤트 | 메서드 | 특성 |
|--------|--------|------|
| 총 발사 | `shoot()` | 기존 동일 |
| 문장 볼 분열 | `split()` | 중음 burst |
| WRONG → FIXING (1타) | `fix()` | 상승 sine sweep (교정!) |
| FIXING → CLEARED (2타) | `hitWrong()` | pop + tone |
| CORRECT 격추 (HP -1) | `damage()` | 저음 thud |
| Stage Clear | `stageClear()` | 4음 ascending |
| PERFECT | `perfect()` | 5음 jingle |
| GAME_OVER | `fail()` | 기존 동일 |

---

## 13. 렌더링 순서

```
1. 배경 (#0a0a18)
2. StarField
3. SentenceBall[]  (분열 전 문장 볼)
4. WordToken[]     (WRONG: shake, FIXING: glow, CORRECT: 일반)
5. Bullet[]
6. Player
7. FloatingScore[]
8. HUD
9. Slow motion vignette (흰색, alpha 0.03)
10. STAGE_INTRO / STAGE_CLEAR overlay
```

---

## 14. 파일 변경 목록

| 파일 | 작업 |
|------|------|
| `js/games/pang/engine.js` | 전면 재작성 (이 명세서 기준) |
| `js/games/pang/pang.js` | HUD HTML (HP 하트 + Sentences 카운터) |
| `js/games/pang/data.js` | 변경 없음 (`/api/sentences` 사용) |
| `data/stages.json` | sentenceCount/ballSpeed 구조로 재생성 |

---

## 15. 구현 순서 (권장)

```
1. data/stages.json 생성 (10스테이지)
2. SentenceBall 렌더링 + 볼 물리 (중력 + 4벽 반사)
3. 총알 → SentenceBall 히트 → WordToken 분열
4. WordToken 볼 물리 (바닥 HP 감소)
5. WordToken 2-Hit 메카닉 (WRONG → FIXING → CLEARED)
6. CORRECT 토큰 격추 HP 페널티
7. STAGE_CLEAR 판정
8. HP 0 → GAME_OVER
9. Slow Motion (FIXING 전환 시)
10. PERFECT 보너스
11. Result Screen
12. 사운드
13. 모바일 터치
```

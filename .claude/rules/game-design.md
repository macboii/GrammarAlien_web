# Game Design Rules

## 게임 철학

- "생각"이 아니라 "반응" 기반 게임플레이
- 1판 목표 = 10~15초 (너무 길면 안 됨)
- 즉시 시작, 즉시 실패, 즉시 재시작 (메뉴 없음)
- 페이지 로드 후 클릭/스페이스 한 번으로 바로 시작
- 결과 화면이 핵심 전환 포인트 — 다음 게임으로 자연스럽게 유도

## 게임 목록 & URL

| 게임 | URL | 상태 |
|------|-----|------|
| GrammarSmash | `/play/smash` | Chrome Extension에서 이식 |
| GrammarPang | `/play/pang` | Phase 2 구현 |
| GrammarBobble | `/play/bobble` | Phase 3 구현 |

## GrammarPang 메카닉 (Super Pang + Ladder + Grammar + Power-ups)

**한 줄 설명**: "Super Pang의 공 분열" + 사다리 이동 + HP 시스템 + 무기 파워업

### 스테이지 구조

| 챕터 | 스테이지 | 특징 |
|------|---------|------|
| Chapter 1 | 1–10 | 튜토리얼. WRONG 1개, 느린 속도 |
| Chapter 2 | 11–20 | 문장 2–3개 동시 등장, 바운스 증가, WRONG 1–2개 |
| Chapter 3 | 21–30 | 빠른 속도, 장애물 등장, 무기 활용 필수 |

- MVP: 10 스테이지, 정식: 30 스테이지
- 스테이지 데이터는 `data/stages.json` (stageDef 배열)

### 플레이어 조작

- `← →` : 좌우 이동
- `↑ ↓` : 사다리 오르내리기
- `Space` / 클릭 : 현재 무기 발사
- **점프 없음** — 컨트롤 단순화, 모바일 적합

### 맵 구조물

| 구조물 | 역할 |
|--------|------|
| 플랫폼 | 플레이어가 서서 쏘는 위치 |
| 사다리 | 수직 이동 경로 |
| 장애물 | 총알 차단, 단어 반사 (Chapter 3 등장) |

### 게임 루프

```
Stage Start
→ 문장 1–3개 등장 (낙하)
→ 총알 히트 → 단어들로 분열 + 바운스 물리
→ WRONG 단어(🔴) 격추 → 스테이지 내 모든 토큰 제거 + 점수 +3
→ CORRECT 단어(⚪) 격추 → HP -1
→ 단어 바닥 닿음 → HP -1
→ HP = 0 → GAME_OVER
→ 모든 문장 제거 → STAGE_CLEAR → 다음 스테이지
```

### 충돌 규칙

| 상황 | WRONG 단어 (🔴) | CORRECT 단어 (⚪) |
|------|----------------|-----------------|
| 총알로 맞추면 | ✅ +3점, 전체 토큰 소멸 | ❌ HP -1 |
| 바닥 닿음 | ❌ HP -1 | ❌ HP -1 |

- 문장(분해 전) 맞추면 → 단어들로 분열 (점수 없음)
- WRONG 1개 격추 시 해당 문장의 **모든 토큰** (CORRECT 포함) 자동 소멸

### HP 시스템

- 초기 HP = 3
- CORRECT 단어 격추 / 바닥 닿음 → HP -1
- HP = 0 → GAME_OVER
- 하드모드 옵션: HP = 1 (즉사)
- HUD에 HP 하트 아이콘으로 표시

### 무기 파워업

파워업은 문장 분해 시 10–20% 확률 드랍, 5–10초 유지.

| 무기 | 이름 | 효과 |
|------|------|------|
| 기본 | Basic | 단일 탄환, 정확도 중요 |
| 🔴 | Laser | 직선 관통, 여러 단어 동시 제거 |
| 💣 | Bomb | 범위 내 모든 단어 제거 (WRONG/CORRECT 구분 없음) |
| ⚡ | Spread | 3발 동시 발사 (부채꼴) |
| ❄️ | Freeze | 단어 움직임 일시 정지 (3초) |

> Bomb은 문법 판단 없이 제거 → 학습보다 위기탈출용

### 보너스 시스템

- **콤보**: 연속 WRONG 격추마다 +1, 5콤보마다 FloatingText `🔥 xN COMBO`
- **PERFECT 보너스**: 스테이지 전체에서 CORRECT 단어 한 번도 안 맞추면 → 점수 1.5×
- **Slow Motion**: WRONG 단어 격추 순간 0.3초 슬로우 (체감 강화)

### WRONG 단어 시각 식별

색맹 대비: 색상 + 시각 효과 병행 필수

- 색상: WRONG=🔴 빨강 (`#b91c1c`), CORRECT=⚪흰 (`#374151`)
- 추가: WRONG 단어에 밑줄 + shake 애니메이션 (sin 진동)

### 데이터 구조

`grammar.json`의 `wrongIndex` 필드 → 분해 시 해당 인덱스 단어가 WRONG 토큰.

```js
const tokens = sentence.split(' ');
tokens.map((word, i) => ({
  word,
  isWrong: i === item.wrongIndex,
}));
```

### 학습 포인트

```
"He go to school yesterday" → 분해
  He(⚪)  go(🔴)  to(⚪)  school(⚪)  yesterday(⚪)
```
`go`만 격추해야 스테이지 클리어. 다른 단어 맞추면 HP -1.
→ **몸으로 문법 오류를 배움**

### 상태 머신 (Pang 전용 확장)

```
INIT → RUNNING → STAGE_CLEAR → RUNNING(다음 스테이지)
                             → RESULT (30스테이지 완료)
              → GAME_OVER   → RESULT
```

> GrammarSmash의 `FAIL` 상태 대신 `GAME_OVER` (HP 0) + `STAGE_CLEAR` 사용

## GrammarBobble 메카닉

- Puzzle Bobble 스타일
- 문법적으로 맞는 단어끼리 연결(매칭)하면 제거
- 발사체: 단어 버블
- 연결 가능한 단어가 없으면 쌓임 → 한계선 도달 시 FAIL

## 상태 머신 규칙

모든 게임은 아래 상태만 가짐:

```
INIT → RUNNING → FAIL → RESULT → RESTART(→ RUNNING)
```

- `INIT`: 인트로 화면 표시 (규칙 테이블 + 조작법). Space/클릭으로 RUNNING 진입
- 재시작(Play Again)은 INIT을 거치지 않고 곧바로 RUNNING
- 상태 전환은 반드시 `setState(newState)` 함수를 통해서만
- 상태 바깥에서 직접 변수 변경 금지

## GrammarSmash 게임 규칙 (Shooter)

- 플레이어: 화면 하단 중앙, ← → 키 / 마우스로 좌우 이동
- 문장들이 화면 상단에서 낙하
- Space / 클릭 → 총알 발사 (위쪽)

| 상황 | 오답 문장 (빨강 WRONG) | 정답 문장 (초록 CORRECT) |
|------|----------------------|------------------------|
| 총알로 맞추면 | ✅ 점수 +2 | ❌ 즉시 FAIL |
| 플레이어가 부딪히면 | ❌ 즉시 FAIL | ✅ 점수 +3 (먹기) |
| 바닥 통과(놓치면) | ❌ 즉시 FAIL | ❌ 즉시 FAIL |

## 레벨 시스템 (Lv0–Lv10)

```js
const LEVEL_THRESHOLDS = [0, 5, 12, 21, 32, 45, 60, 77, 96, 117, 140];
```

- 점수가 임계값을 넘을 때마다 레벨 업 (`_checkLevelUp()`은 `_addScore()` 내에서 호출)
- 레벨 업 시: 청록색 `⬆ LvN` FloatingText + `levelUp()` 사운드
- HUD에 현재 레벨 상시 표시 (`#hud-level`, cyan `#22d3ee`)
- Result Screen에 "Level reached: LvN" 표시

## 난이도 곡선

- 레벨과 점수가 함께 낙하 속도를 결정 — 레벨 업 시 체감 점프
- 속도 상한선 필수 (무한 증가 금지)

```js
// 낙하 속도: 레벨 기여 + 점수 기여
fallSpeed = Math.min(BASE_FALL + level * 15 + score * 2, MAX_FALL)

// 스폰 쿨다운: 레벨이 올라갈수록 빠르게 좁아짐
spawnCooldown = Math.max(2.5 - level * 0.15 - score * 0.02, 0.8)
```

## 플래시 메카닉

스폰 직후 1.2초간 문장이 초록↔빨강으로 교차 점멸 (7Hz). 색상만으로 정답/오답을 판단할 수 없는 상태.

- 낙하 속도: 플래시 중 `fallSpeed * 0.5` (50% 감속 — 유저 판단 시간 확보)
- 라벨: `CORRECT`/`WRONG` 대신 `⚡ x2` 표시
- 플래시 중 올바른 행동 (오답 격추 / 정답 접촉) → **2배 점수** (`+4` / `+6`) + `⚡ x2` FloatingText
- 플래시 중 FAIL 케이스는 동일한 FAIL 규칙 적용 (추가 감점 없음)
- 1.2초 경과 후: 색상 고정(정답=초록, 오답=빨강), 라벨 표시, 정상 속도 및 점수로 복귀

## 콤보 시스템

- 연속 성공(오답 격추 or 정답 접촉)마다 `combo` +1
- 5콤보마다 fallSpeed 추가 부스트 + `🔥 xN COMBO` FloatingText 표시
- 게임 종료(FAIL) 시 콤보는 자동 종료 — 별도 리셋 불필요
- Result Screen에 **최대 콤보** 수치 표시

```js
combo++;
if (combo % 5 === 0) {
  fallSpeed = Math.min(fallSpeed + 20, MAX_FALL);
  // FloatingText: `🔥 x${combo} COMBO`
}
maxCombo = Math.max(maxCombo, combo);
```

## Best Score / New Record

- Best Score는 `localStorage.grammarSmashBest`에 저장
- 신기록 갱신 시 Result Screen에 `🔥 New Record!` 플래시 애니메이션
- "한 번 더" 유도가 목적

## 사운드 시스템

- **Web Audio API** 사용 — 오디오 파일 0개, 코드로 합성
- `AudioContext`는 첫 사용자 인터랙션 후 resume (브라우저 자동 정지 정책 대응)
- 오프라인 동작·CSP 정책 모두 충족

| 이벤트 | 메서드 | 특성 |
|--------|--------|------|
| 총 발사 | `shoot()` | 하강 square sweep |
| 오답 격추 +2 | `hitWrong()` | pop + 후속 tone |
| 정답 접촉 +3 | `eatCorrect()` | 상승 sine sweep |
| FAIL | `fail()` | 하강 sawtooth + 저음 |
| 5콤보 | `combo()` | 4음 arpeggio |
| 레벨 업 | `levelUp()` | 5음 ascending jingle |

## 배경

- `StarField` 클래스: 3레이어(멀리·중간·가까이) 별들이 아래로 흘러 상승 비행감 연출
- 가장 빠른 별에 motion streak (상향 궤적) 적용
- `draw()` / `update()` — 인트로 화면에도 동일하게 표시

## Canvas 크기

- `CANVAS_WIDTH = 600`, `CANVAS_HEIGHT = 400`, `GROUND_Y = 368`
- 반응형: Canvas 자체 크기는 고정, 래퍼에 CSS `zoom` 속성으로만 조절 (`transform: scale` 금지 — layout 반영 안 돼 클리핑 발생)

## Result Screen 규칙

- 게임 종료 후 0.3초 딜레이 후 표시
- TextBoi CTA 항상 표시 (조건부 숨김 금지)
- "Play Again"은 Space로도 동작
- 최고 점수는 `localStorage`에 저장
- **"다음 게임" 유도 버튼 필수** — 게임별 순서: Smash → Pang → Bobble → Smash
  ```
  🔥 Next Challenge:
  → GrammarPang
  [ Play Next ]
  ```

## FAIL 원인 설명 (필수)

FAIL 발생 시 Result Screen에 원인 문장과 영어 설명을 반드시 표시한다.

**표시 형식:**
```
❌ You shot a correct sentence!
  "She goes to the market every day"
  → 'Goes' is correct — third-person singular needs -s.

또는

💨 You missed a wrong sentence!
  "She go to the market every day"
  → 'Go' → 'goes': third-person singular needs -s.
```

**구현 규칙:**
- FAIL 유발 문장 객체를 `game.failSentence`에 저장해 Result Screen에 전달
- `failReason`: `'shot-correct'` | `'missed-wrong'`
- `explanation` 필드는 `grammar.json` / Supabase에서 로드 (하드코딩 금지)
- 설명 영역은 Result Screen의 고정 영역 — 항상 표시, 빈 경우 없음

## 접근성

- 마우스 클릭/터치로도 총알 발사 (모바일 지원 필수)
- 색맹 대비: 정답/오답 구분에 색상 외 텍스트 레이블 병행

## 데이터 구조

**로딩 순서** (`main.js`): Supabase → 로컬 `grammar.json` → 하드코딩 fallback

**Supabase 테이블** (`grammarsmash_sentences`, textBoi-us 프로젝트):

| 컬럼 | 타입 | 설명 |
|------|------|------|
| sentence | text | 문장 |
| is_correct | boolean | 정답 여부 |
| explanation | text | 영어 설명 (필수) |
| category | text | 카테고리 (선택) |

- JS 매핑: `is_correct` → `isCorrect`, `explanation` 그대로 사용
- 로딩 시 10개 미만이면 로컬 fallback으로 전환
- `explanation` 필드 필수 — Result Screen에 항상 표시됨

**비율 규칙**: 정답 : 오답 ≈ 1:2 (정답이 너무 많으면 게임 불가)

# Web Policy

## 배포 환경

- **도메인**: grammaralien.com
- **호스팅**: Cloudflare Pages (1순위) — Vercel 가능하나 Cloudflare 권장
- **DNS**: Cloudflare
- **빌드**: Vite (`npm run build` → `dist/`)
- **Supabase**: textBoi-us 프로젝트 (`azgplnfczforimmtpznx`) — 랭킹용, 선택적
- **Analytics**: PostHog — 선택적

## Cloudflare Worker 프록시 (Supabase 키 완전 비노출)

Vite 클라이언트 앱에서 `import.meta.env.VITE_*`는 빌드 시 번들에 문자열로 삽입되어
브라우저 DevTools에서 노출된다. 이를 방지하기 위해 Cloudflare Worker를 API 프록시로 사용한다.

```
브라우저 → /api/* (Cloudflare Worker) → Supabase
                  ↑ SUPABASE_KEY는 Worker 내부 Secret만 존재
```

### 파일 구조

```
workers/supabase-proxy.js   ← Worker 스크립트
wrangler.toml               ← Worker 라우팅 설정
```

### Worker 엔드포인트

| 메서드 | 경로 | Supabase 대상 |
|--------|------|---------------|
| GET | `/api/sentences` | `grammarsmash_sentences` |
| GET | `/api/leaderboard?game=smash` | `grammarsmash_leaderboard` |
| POST | `/api/submit-score` | `grammarsmash_leaderboard` (upsert) |

### Worker Secret 등록 (CLI)

```bash
# 소스코드/빌드 번들에 절대 포함되지 않음
wrangler secret put SUPABASE_URL
wrangler secret put SUPABASE_KEY
```

### 프론트엔드 패턴 변경

```js
// Before (키 번들에 포함됨)
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
fetch(`${SUPABASE_URL}/rest/v1/grammarsmash_sentences`, { headers: { apikey: KEY } });

// After (키 브라우저에서 완전 비노출)
fetch('/api/sentences');
```

- `js/utils/supabase.js` — 모든 Supabase 호출을 `/api/*` 상대경로로 교체
- `js/games/smash/data.js` — `/api/sentences` 사용
- `import.meta.env.VITE_SUPABASE_*` 변수 전부 제거
- Cloudflare Pages 환경변수의 `VITE_SUPABASE_*`도 제거 (Worker Secret으로 대체)

### 로컬 개발

```bash
wrangler dev   # Worker 로컬 서버 (기본 8787 포트)
```

로컬에서 `/api/*` 호출이 없으면 `grammar.json` fallback 사용 — 의도된 동작

### CORS 설정

Worker에서 `Access-Control-Allow-Origin: https://grammaralien.com` 헤더 명시
개발 환경에서는 `localhost` 추가 허용

## 환경변수

**Cloudflare Pages** (빌드 타임 변수 — Vite 번들에 포함):
- Supabase 관련 변수 없음 (Worker Secret으로 이동)
- 필요 시 `VITE_POSTHOG_KEY` 등 공개해도 무방한 값만

**Cloudflare Worker Secrets** (런타임 — 브라우저 비노출):
```
SUPABASE_URL   https://azgplnfczforimmtpznx.supabase.co
SUPABASE_KEY   <anon key>
```

- `.env.local`은 `.gitignore`에 포함 — 절대 커밋 금지
- 로컬 개발 시 Worker 없으면 `grammar.json` fallback(39개) 사용 — 의도된 동작

## CSP (Content Security Policy)

- `eval()` 사용 금지
- `new Function()` 사용 금지
- 인라인 이벤트 핸들러 금지 (`onclick=""` 등)
- Phaser.js는 로컬 번들로 포함 (CDN 로드 금지)
- 외부 CDN 스크립트 로드 금지 (Worker 프록시 사용으로 Supabase 직접 fetch도 제거)

## 라우팅 전략

- **SPA (해시 라우터)** — `/#/play/smash` 형식
- Cloudflare Pages `_redirects` 파일로 SPA fallback 처리:
  ```
  /*  /index.html  200
  ```
- 또는 path 라우터 (`/play/smash`) + `_redirects` 조합

## 스토리지 정책

| 항목 | 저장소 |
|------|--------|
| Best Score (게임별) | `localStorage.grammarSmash_best`, `grammarPang_best` 등 |
| 닉네임 | `localStorage.grammarAlien_nickname` |
| 리더보드 | Supabase `grammarsmash_leaderboard` |

- `chrome.storage` 사용 금지 (웹 환경)
- 모든 `chrome.*` API 사용 금지

## Supabase 연동

- SDK 없이 `fetch()` REST API 직접 호출 (CDN 로드 금지 정책 유지)
- 네트워크 실패 시 silent fail — 게임 흐름 절대 중단 금지
- **쿼리 시 `&limit=1000` 필수** — PostgREST 서버 기본값에 의존하면 행 수 잘릴 수 있음
- **스팸/점수 조작 방지 구조** (DB 레벨):
  - `UNIQUE(nickname)` — 닉네임당 행 1개
  - `keep_best_score` BEFORE INSERT 트리거 — 기존 닉네임이면 더 높은 점수만 UPDATE
  - `score CHECK (0~1000)` — 비정상 점수 차단

## 성능 요구사항

| 항목 | 목표 |
|------|------|
| 초기 로딩 | < 2초 (Cloudflare CDN) |
| FPS | 60 유지 |
| 번들 크기 | < 500KB (Phaser 포함) |
| 모바일 지원 | 터치 입력 필수 |

## 배포 체크리스트

**빌드/배포**
- [ ] `npm run build` 오류 없음
- [ ] `.env.local` 커밋되지 않음 확인
- [ ] Cloudflare Pages 환경변수 설정 확인
- [ ] `_redirects` SPA fallback 파일 포함 확인
- [ ] grammaralien.com HTTPS 접속 확인
- [ ] 모바일 브라우저에서 터치 플레이 확인

**SEO**
- [ ] `index.html` title 50-60자
- [ ] `index.html` description 150-160자
- [ ] `<link rel="canonical">` 설정 확인
- [ ] `og:image` 파일 존재 (`public/og.png`, 1200×630)
- [ ] `og:image:width`/`height`/`alt` 태그 포함
- [ ] JSON-LD (`WebSite` + `Organization`) `<head>` 포함 확인
- [ ] `public/robots.txt` 존재 + AI 크롤러 Allow 확인
- [ ] `public/sitemap.xml` 존재
- [ ] `public/llms.txt` 존재 + 게임 목록 최신화

## SEO — Metadata (`index.html`)

SPA(해시 라우터) 구조이므로 크롤러가 인식하는 페이지는 `index.html` 하나뿐. 모든 SEO는 이 파일에 집중한다.

### 필수 태그 전체

```html
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">

  <!-- Title: 50-60자 엄수 -->
  <title>GrammarAlien — Shoot Wrong Sentences, Learn Grammar</title>

  <!-- Description: 150-160자, 키워드 포함, 중복 금지 -->
  <meta name="description" content="Shoot wrong sentences, dodge the right ones. 3 grammar games that teach English through fast-paced action. Play free on any device.">

  <!-- Canonical: 절대 URL, 누락 금지 -->
  <link rel="canonical" href="https://grammaralien.com/">

  <!-- OG -->
  <meta property="og:type" content="website">
  <meta property="og:title" content="GrammarAlien — Shoot Wrong Sentences, Learn Grammar">
  <meta property="og:description" content="Shoot wrong sentences, dodge the right ones. 3 grammar games that teach English through fast-paced action. Play free on any device.">
  <meta property="og:url" content="https://grammaralien.com">
  <meta property="og:image" content="https://grammaralien.com/og.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="GrammarAlien — Grammar Games">
  <meta property="og:locale" content="en_US">
  <meta property="og:site_name" content="GrammarAlien">

  <!-- Twitter Card -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="GrammarAlien — Shoot Wrong Sentences, Learn Grammar">
  <meta name="twitter:description" content="Shoot wrong sentences, dodge the right ones. 3 grammar games that teach English through fast-paced action.">
  <meta name="twitter:image" content="https://grammaralien.com/og.png">
</head>
```

**규칙:**
- `og:image` fallback: `/og.png` 없으면 빈 태그 두지 않고 기본 이미지 경로 유지
- `og:image` 크기: 1200×630 (SNS 표준)
- title 형식: `{게임 설명} — GrammarAlien` (브랜드는 뒤에)

## SEO — JSON-LD

`index.html` `<head>` 내 인라인 `<script type="application/ld+json">` 삽입.

### WebSite (홈 페이지)

```html
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": "https://grammaralien.com/#website",
  "name": "GrammarAlien",
  "url": "https://grammaralien.com",
  "description": "Browser-based English grammar games",
  "inLanguage": "en-US",
  "publisher": {
    "@type": "Organization",
    "@id": "https://grammaralien.com/#organization",
    "name": "GrammarAlien",
    "url": "https://grammaralien.com",
    "logo": {
      "@type": "ImageObject",
      "url": "https://grammaralien.com/favicon.png"
    }
  }
}
</script>
```

### Organization (E-E-A-T + LLM 엔티티 인식)

```html
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": "https://grammaralien.com/#organization",
  "name": "GrammarAlien",
  "url": "https://grammaralien.com",
  "description": "Free browser-based English grammar learning games",
  "knowsAbout": [
    "English grammar learning",
    "Educational games",
    "ESL teaching",
    "Grammar exercises"
  ],
  "audience": {
    "@type": "EducationalAudience",
    "educationalRole": "student"
  }
}
</script>
```

**규칙:**
- `@id` URI 고정 (`/#website`, `/#organization`) — JSON-LD 엔티티 연결 키
- `knowsAbout` 배열이 LLM(ChatGPT, Claude, Perplexity)의 엔티티 인식에 사용됨

## LLM SEO (GEO)

ChatGPT, Claude, Perplexity 등 AI 검색 엔진 최적화.

### `public/llms.txt`

LLM 크롤러용 사이트 개요 파일 (`robots.txt`의 LLM 버전). `public/llms.txt`에 정적 파일로 배치 → `https://grammaralien.com/llms.txt` 접근.

```txt
# GrammarAlien — https://grammaralien.com
> Free browser-based English grammar learning games

## About
GrammarAlien teaches English grammar through fast-paced browser games.
Players shoot grammatically wrong sentences and dodge correct ones.

## Games
- GrammarSmash (/play/smash): Falling sentence shooter. Shoot WRONG sentences, dodge CORRECT ones.
- GrammarPang (/play/pang): Sentences split into words on hit. Shoot only the WRONG words.
- GrammarBobble (/play/bobble): Puzzle Bobble style. Match grammatically related word bubbles.

## Target Audience
English learners (ESL/EFL), students, teachers looking for grammar practice tools.

## Tech
Vanilla JS + Phaser.js + Canvas. No login required. Free to play.
```

**규칙:**
- 게임 추가 시 llms.txt도 동기화 (수동 업데이트)
- 설명은 LLM이 인용할 수 있도록 명확한 단문 위주

## Sitemap + Robots

### `public/sitemap.xml`

SPA 해시 라우터이므로 크롤러가 인식하는 URL은 루트 하나뿐. 게임 URL(`/#/play/smash`)은 크롤러에 노출 안 됨.

```xml
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://grammaralien.com/</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>
```

### `public/robots.txt`

```txt
User-agent: *
Allow: /
Disallow: /admin

# AI crawlers — explicitly allowed
User-agent: GPTBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

Sitemap: https://grammaralien.com/sitemap.xml
```

**규칙:**
- AI 크롤러 명시적 허용 — LLM 검색 노출에 필요
- `/admin` 경로 생기면 Disallow 유지

## 배포 체크리스트 (SEO 포함)

| 시기 | 방식 |
|------|------|
| 초기 | AdSense (허브 페이지, 게임 화면 제외) |
| 중기 | 프리미엄 모드 (광고 제거, 추가 게임) |
| 장기 | 영어 학습 플랫폼화 |

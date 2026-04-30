웹 게임을 Cloudflare Pages에 배포하라.

## 1단계: 빌드 검증

```bash
npm run build
```

빌드 실패 시 오류를 출력하고 중단한다.

## 2단계: 안전 체크

아래 항목을 확인한다. 문제 발견 시 경고 후 중단한다:

- `.env.local`이 `.gitignore`에 포함되어 있는지
- `dist/` 폴더가 `.gitignore`에 포함되어 있는지
- `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` 하드코딩 없음
- `dist/_redirects` 파일이 존재하는지 (`/*  /index.html  200` — SPA fallback)

## 3단계: CDN 참조 검사

`index.html`, `js/*.js`에서 외부 URL 참조 확인:
- Phaser.js가 로컬 번들로 포함되어 있는지
- Supabase URL 제외한 외부 CDN `src=` / `import(` 발견 시 경고 (중단하지 않음)

## 4단계: Cloudflare Pages 배포

Git push로 자동 배포가 연결된 경우:
```bash
git push origin main
```

수동 배포가 필요한 경우:
```bash
npx wrangler pages deploy dist --project-name grammaralien
```

wrangler CLI가 없으면:
```bash
npm i -g wrangler
npx wrangler pages deploy dist --project-name grammaralien
```

## 5단계: 배포 확인

배포 완료 후 아래를 출력한다:
- 배포된 프리뷰 URL
- grammaralien.com 도메인이 연결된 경우 해당 URL

## 완료 후

배포 URL을 한 줄로 출력한다. 그 외 설명은 추가하지 않는다.

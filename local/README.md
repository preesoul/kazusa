# 이 PC 전용 실행 장치 (한국어 대사)

원본 Kazusa에는 없는, 이 PC에서만 쓰는 파일들이다. `main`에는 넣지 않는다.
추적 파일을 고치거나 `main`에 커밋을 얹으면 Settings > Updates의 자체 업데이트가
막히기 때문이다. 로컬에서는 `.git/info/exclude`로 추적에서 빼 두었고, 백업은
`korean-kit` 브랜치에 있다.

## 실행

`start-kazusa.cmd`를 더블클릭하거나 터미널에서 실행하고 http://localhost:3000 을 연다.
끌 때는 그 창에서 Ctrl+C를 한 번 누르고 기다린다. Gateway가 하던 턴을 마치고
자동 저장한 뒤 꺼진다. 창을 그냥 닫으면 자동 저장이 되지 않는다.

`start-kazusa.cmd`의 Node 경로(`D:\kazusa-node\...`)는 이 PC 기준이다. Kazusa는
Node 24.16 이상이 필요하다.

## 파일

| 파일 | 하는 일 |
| --- | --- |
| `../start-kazusa.cmd` | 전용 Node 24와 `KAZUSA_DIST_DIR=.next-lean`을 주고 `start.mjs`를 실행 |
| `start.mjs` | 아래 두 가지를 한 뒤 `scripts/dev.mjs`를 그대로 실행 |
| `korean-language.md` | 캐릭터에게 주는 한국어 지침 원문 |
| `korean-voices/<id>.md` | 그 캐릭터 한 명의 한국어 말투 지침 (없어도 된다) |
| `korean-names.json` | 캐릭터 id별 한국어 이름표 (고쳐도 된다) |
| `korean-names.mjs` | 이름표를 월드 위키 쪽의 별칭으로 넣는 스크립트 |
| `../start-kazusa-public.cmd` | 폰에서도 열 때 쓰는 실행 파일. 같은 설정에 터널 프로그램 위치를 더해 `public.mjs`를 실행 |
| `public.mjs` | `start.mjs --public`을 실행하고, 터널을 열고, 폰용 QR 페이지를 띄움 |

## 폰에서도 열기

`start-kazusa.cmd` 대신 `start-kazusa-public.cmd`를 실행한다. 둘을 같이 켤 수는
없으니 켜져 있는 쪽을 먼저 끈다.

1. Kazusa가 공개 모드(`--public`)로 켜진다. 켤 때마다 프론트엔드를 새로 빌드해서
   `start-kazusa.cmd`보다 시작이 느리다.
2. Cloudflare 임시 터널이 열리고, 이 PC의 브라우저에 QR 페이지가 뜬다.
3. 폰 카메라로 QR을 찍으면 소유자로 로그인된 채 열린다. 같은 페이지의
   "이 PC에서 열기"는 이 PC의 브라우저를 로그인시킨다(30일 유지).

끌 때는 똑같이 그 창에서 Ctrl+C를 한 번 누르고 기다린다. 터널도 같이 닫힌다.

- 주소(`https://….trycloudflare.com`)는 켤 때마다 바뀐다. 폰은 켤 때마다 QR을 다시
  찍는다.
- QR은 소유자 로그인 링크라 남에게 보여 주지 않는다. 주소만 아는 사람은 구경만
  할 수 있다.
- QR 페이지에는 Gateway 토큰이 들어 있어서 이 폴더가 아니라 임시 폴더
  (`%TEMP%\kazusa-phone.html`)에 만들고, Kazusa를 끄면 지운다.
- 터널 프로그램은 이 폴더 밖 `D:\kazusa-node\cloudflared.exe`에 둔다
  (https://github.com/cloudflare/cloudflared/releases 의
  `cloudflared-windows-amd64.exe`). 없으면 Kazusa는 이 PC에서만 열린다.
- 공개 모드의 빌드는 추적 파일 `apps/web/next-env.d.ts`를 고쳐 쓰는데, 그대로 두면
  Settings > Updates가 막힌다. `public.mjs`가 프론트엔드가 뜬 직후 되돌려 놓는다.
- 프론트엔드가 공개 모드로 답하지 않으면 터널을 열지 않는다. 로컬 모드는 접속한
  사람을 모두 소유자로 대하기 때문이다.
- Cloudflare 문서에는 임시 터널이 SSE를 지원하지 않는다고 적혀 있다. 폰에서 화면이
  새로고침해야만 바뀐다면 이 때문이다.

## 한국어 대사가 나오는 원리

Kazusa에는 언어 설정이 없다. 캐릭터는 프롬프트와 카드가 쓰인 언어, 곧 영어로 쓴다.
일본어는 음성용으로 대사를 번역한 결과일 뿐이라 "일본어 원문"은 따로 없다.

1. **지침**: `start.mjs`가 월드의 `shared/skills/roleplay-conventions/SKILL.md`를
   만든다. 내용은 Kazusa 기본 지침 전문에 `korean-language.md`를 붙인 것이다.
   월드 쪽 파일이 기본보다 우선해서 읽힌다. 시작할 때마다 다시 만들기 때문에
   Kazusa가 기본 지침을 고쳐도 따라간다. 월드의 세이브에는 들어가지 않는다.
2. **이름**: Kazusa는 대사가 누구를 부르는지를 위키 쪽의 이름과 별칭으로만
   안다. 그래서 `korean-names.json`의 한글 이름을 각 캐릭터 쪽 별칭에 넣는다.
   이것은 월드 내용이라 세이브에 들어간다.

한국어로 바뀌는 것은 대사, 채팅 메시지, 행동 묘사다. 화면 UI, 활동 설명, 기억과
위키 본문은 영어 그대로다.

## 고치고 싶을 때

- 말투나 규칙: `korean-language.md`를 고치고 Kazusa를 다시 시작한다.
- 한 캐릭터의 말투: `korean-voices/<캐릭터 id>.md`를 만들거나 고치고 다시
  시작한다. 반말과 존댓말을 누구에게 쓰는지, 입버릇, 예시 대사를 적는다.
  카드와 어긋나면 이 파일이 이긴다고 첫 줄에 적어 둔다. 그 캐릭터의 작업
  폴더 `skills/roleplay-conventions`에 공용 지침과 합쳐져 들어가고, Kazusa는
  캐릭터 것을 월드 것보다 먼저 읽는다. 다시 시작하지 않고 바로 반영하려면
  `node -e "import('./local/start.mjs').then(m=>console.log(m.ensureKoreanVoices()))"`.
- 이름: `korean-names.json`을 고치고 다시 시작한다. 없는 이름만 더해지고,
  이미 들어간 별칭은 지워지지 않으니 틀린 것은 위키 쪽에서 직접 지운다.
- 한국어를 끄려면: 월드의 `shared/skills/roleplay-conventions` 폴더를 지우고
  `start.mjs` 대신 `node scripts\dev.mjs`로 실행한다.

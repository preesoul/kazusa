# 이 PC의 Kazusa

이 폴더 하나에 Kazusa를 돌리는 데 필요한 것이 다 들어 있다. Windows에 따로 설치한 것은 없다.

## 켜기

| 실행 파일 | 쓰임 |
| --- | --- |
| `start-kazusa-public.cmd` | 이 PC와 폰에서 같이 쓴다. 터널을 열고 QR 페이지를 띄운다. |
| `start-kazusa.cmd` | 이 PC에서만 쓴다. 터널도 로그인도 없다. |

둘을 같이 켤 수는 없다. 켜져 있는 쪽을 먼저 끈다.

**처음 실행**은 10~20분쯤 걸린다. Kazusa를 내려받고, 필요한 것들을 설치하고, 화면을 빌드한다.
검은 창을 닫지 말고 기다린다. 두 번째부터는 빌드만 해서 몇 분이면 된다.

`start-kazusa-public.cmd`로 켜면 준비가 끝났을 때 브라우저에 페이지가 하나 열린다.

1. **이 PC에서 열기**를 누르면 이 PC의 브라우저가 소유자로 로그인된 채 Kazusa가 열린다.
   처음에는 설정 안내가 나온다. 월드, 처음 활동할 캐릭터, 내가 플레이할 인물, 모델 키 순서다.
2. **폰**은 그 페이지의 QR을 카메라로 찍는다. 소유자로 로그인된 채 열린다.

## 끄기

검은 창에서 Ctrl+C를 한 번 누르고 기다린다. 하던 턴을 마치고 월드를 저장한 뒤 꺼진다.
`Terminate batch job (Y/N)?`이 나오면 Y를 누른다. 창을 그냥 닫으면 저장되지 않는다.

## 폰에서 쓸 때 알아 둘 것

- 주소(`https://….trycloudflare.com`)는 켤 때마다 바뀐다. 폰은 켤 때마다 QR을 다시 찍는다.
- QR은 소유자 로그인 링크다. 남에게 보여 주지 않는다. 주소만 아는 사람은 구경만 할 수 있다.
- 이 PC가 켜져 있고 Kazusa가 돌고 있는 동안만 폰에서 열린다.
- Cloudflare 문서에는 이 임시 터널이 SSE를 지원하지 않는다고 적혀 있다. 폰 화면이
  새로고침해야만 바뀐다면 이 때문이다.
- 터널이 열리지 않으면 페이지에 QR 없이 "이 PC에서 열기"만 나온다. Kazusa는 이 PC에서
  그대로 쓸 수 있다.

## 폴더

| 폴더 | 내용 |
| --- | --- |
| `kazusa\` | Kazusa 본체. 처음 실행 때 원본 저장소에서 받아 온다. 월드는 `kazusa\apps\kazusa\world\`에 있다. |
| `kazusa\local\` | 한국어 대사 설정과 폰 런처. 고칠 때는 여기 것을 고친다. 설명은 그 안의 `README.md`에 있는데, 실행 파일 이름과 `D:\kazusa-node` 같은 경로는 다른 PC 기준이니 이 문서를 따른다. |
| `kit\` | 처음 실행 때 쓰는 설치 스크립트와 `local\`의 원본. |
| `node\` | 이 폴더 전용 Node 24.24.0. |
| `tools\` | 터널 프로그램 `cloudflared.exe`와, Windows에 Git이 없을 때만 쓰는 Git. |

## 업데이트

Kazusa 화면의 Settings > Updates에서 한다. `kazusa\`는 원본 저장소의 `main`을 그대로 받은
것이고 `local\`은 추적에서 빼 두었기 때문에 자체 업데이트가 막히지 않는다.

## 안 될 때

- **`Something already answers on port 3000`**: Kazusa가 이미 켜져 있거나 다른 프로그램이
  3000번 포트를 쓰고 있다. 그쪽을 끄고 다시 실행한다.
- **설치나 내려받기에서 멈춤**: 인터넷 연결을 확인하고 다시 실행한다. 이어서 진행한다.
- **창이 바로 닫히지 않고 오류가 보임**: 그 내용을 Claude에게 그대로 보여 주면 된다.

## 지우기

이 폴더를 통째로 지우면 된다. 월드(`kazusa\apps\kazusa\world\`)도 함께 지워진다.

## 들어 있는 프로그램의 출처

| 프로그램 | 받은 곳 | SHA-256 |
| --- | --- | --- |
| Node 24.24.0 | github.com/actions/node-versions (`node-24.24.0-win32-x64.7z`) | `23e742e29e794ede11b18fbfec2fa126c858ffbefa202f3e50da5f7c1bea91e8` |
| Git 2.56.1.2 (MinGit) | github.com/git-for-windows/git (`MinGit-2.56.1.2-64-bit.zip`) | `e9a9cad9be796c049d2bf709aadb728d85615011675b8e0c67548bda66f30d28` |
| cloudflared 2026.12.2 | github.com/cloudflare/cloudflared (`cloudflared-windows-amd64.exe`) | `6957105acaf646bd45a85f651057bde93738a7124dc41d6324f8abfe530a7264` |

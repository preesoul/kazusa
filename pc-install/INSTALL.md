# 새 PC에 통째로 설치하기

`local/`의 한국어 키트와 폰 런처를, Kazusa가 아직 없는 PC에서 폴더 하나로 쓰는 방법이다.
`README.md`는 그렇게 만든 폴더에 넣어 두는 사용 설명서다.

폴더를 하나 만들고(예: `Kazusa`) 그 안을 이렇게 채운다.

| 넣을 것 | 어디서 |
| --- | --- |
| `start-kazusa.cmd`, `start-kazusa-public.cmd`, `README.md` | 이 폴더의 것 그대로 |
| `kit\bootstrap.mjs` | 이 폴더의 `kit/bootstrap.mjs` |
| `kit\local\` | 이 브랜치의 `local/` 전체 |
| `node\` | Windows용 Node 24.16 이상을 풀어서. `node\node.exe`, `node\npm.cmd`가 바로 보여야 한다 |
| `tools\cloudflared.exe` | https://github.com/cloudflare/cloudflared/releases 의 `cloudflared-windows-amd64.exe` |
| `tools\git\` | Windows에 Git이 없을 때만. Git for Windows의 MinGit을 풀어서 |

`start-kazusa-public.cmd`를 실행하면 `kit\bootstrap.mjs`가 Kazusa를 `kazusa\`에 받아 오고,
`kit\local\`을 `kazusa\local\`에 얹고, 의존성을 설치한 뒤 `local\public.mjs`로 넘긴다.
`kazusa\local\`에 이미 있는 파일은 덮어쓰지 않는다.

Windows에서 실제로 실행해 확인한 적은 아직 없다. 스크립트는 Linux에서 Node 24로, Kazusa
화면은 공개 모드로 빌드해 확인했다.

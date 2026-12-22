@echo off
rem Kazusa on this PC only (no tunnel, no sign-in). Double-click to start.
rem   node\    this folder's own Node 24 (Kazusa refuses older ones)
rem   tools\   cloudflared (the tunnel), and a Git used only if Windows has none
rem   kit\     bootstrap.mjs: gets Kazusa on the first start, then runs it
rem   kazusa\  Kazusa itself, made by the first start
rem KAZUSA_DIST_DIR is the build folder the tracked apps\web\next-env.d.ts names;
rem with the default one, Next rewrites that file and the Updates page in Settings refuses.
rem Stop with Ctrl+C once and wait: running turns finish and the world is saved.
setlocal
set "PATH=%~dp0node;%PATH%;%~dp0tools\git\cmd"
set "KAZUSA_DIST_DIR=.next-lean"
cd /d "%~dp0"
node kit\bootstrap.mjs local %*
if errorlevel 1 pause

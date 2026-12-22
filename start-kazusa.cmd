@echo off
rem Starts Kazusa on this machine. Same as "npm run dev", with three things of its own:
rem  1. its own Node 24 (the system Node is 22, which Kazusa refuses);
rem  2. KAZUSA_DIST_DIR=.next-lean, the build folder the tracked apps\web\next-env.d.ts
rem     names. With the default (.next) Next rewrites that file, and Settings > Updates
rem     then refuses to update ("This copy has changes of its own");
rem  3. local\start.mjs, which makes characters write in Korean (see that file).
rem Extra arguments pass through, e.g. start-kazusa.cmd --public
rem Stop with Ctrl+C once and wait: the Gateway lets running turns finish and autosaves.
set "PATH=D:\kazusa-node\node-v24.24.0-win-x64;%PATH%"
set "KAZUSA_DIST_DIR=.next-lean"
cd /d "%~dp0"
node local\start.mjs %*

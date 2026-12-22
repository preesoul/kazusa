@echo off
rem Starts Kazusa for this PC and a phone at once. start-kazusa.cmd, plus:
rem  1. Kazusa's public mode (--public): a built frontend where everyone watches
rem     and whoever signs in with the Gateway token is the owner;
rem  2. a Cloudflare quick tunnel to it (KAZUSA_CLOUDFLARED below), whose address
rem     is new at every start;
rem  3. a page on this PC with a QR code that signs the phone in as the owner.
rem All three are local\public.mjs; see that file and local\README.md.
rem Not together with start-kazusa.cmd: stop that one first.
rem Stop with Ctrl+C once and wait: the Gateway lets running turns finish and autosaves.
set "PATH=D:\kazusa-node\node-v24.24.0-win-x64;%PATH%"
set "KAZUSA_DIST_DIR=.next-lean"
set "KAZUSA_CLOUDFLARED=D:\kazusa-node\cloudflared.exe"
cd /d "%~dp0"
node local\public.mjs %*

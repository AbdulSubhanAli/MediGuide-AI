@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 24 first. & pause & exit /b 1)
node build.mjs || (pause & exit /b 1)
set "LISTEN_ALL=0"
set "PORT=8787"
echo Open http://127.0.0.1:8787/ in your browser after the server starts.
node server/main.mjs
if errorlevel 1 pause

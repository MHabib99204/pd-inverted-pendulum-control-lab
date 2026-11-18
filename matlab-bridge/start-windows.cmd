@echo off
setlocal
cd /d "%~dp0.."
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 22.13 or newer is required. Install the current Node.js LTS release, then run this file again.
  pause
  exit /b 1
)
node -e "const v=process.versions.node.split('.').map(Number);if(v[0]<22||(v[0]===22&&v[1]<13))process.exit(1)"
if errorlevel 1 (
  echo Please update Node.js to version 22.13 or newer.
  pause
  exit /b 1
)
echo Starting the local MATLAB bridge. Keep this window open.
echo Open http://127.0.0.1:8765/ in Chrome or Edge after the server starts.
node --experimental-strip-types matlab-bridge\server.mjs
pause

@echo off
setlocal
cd /d "%~dp0atelier"
echo.
echo   Workbench Atelier - Candlelit Productivity Sanctuary
echo   ------------------------------------------------------
echo   Starting local server at http://127.0.0.1:5173 ...
echo   Your browser will open automatically once ready.
echo   Keep this window open while using the app (Ctrl+C to stop).
echo   ------------------------------------------------------
echo.
call pnpm exec vite --host 127.0.0.1 --port 5173 --open
if errorlevel 1 (
  echo.
  echo   [!] Server stopped with an error. See the message above.
  pause
)

@echo off
setlocal enableextensions
cd /d "%~dp0"

echo ============================================
echo   Swara - local dev (Architonix Labs LLP)
echo ============================================
echo.

rem --- Ensure pnpm is available (via Corepack if needed) ---
where pnpm >nul 2>nul
if errorlevel 1 (
  echo [setup] pnpm not found - enabling via Corepack...
  call corepack enable >nul 2>nul
  call corepack prepare pnpm@10.20.0 --activate
  where pnpm >nul 2>nul
  if errorlevel 1 (
    echo.
    echo [error] pnpm is still unavailable. Install Node 24+ and run: corepack enable
    exit /b 1
  )
)

rem --- Install workspace dependencies on first run ---
if not exist "node_modules" (
  echo [setup] Installing dependencies ^(first run^)...
  call pnpm install
  if errorlevel 1 goto :error
)

rem --- Build the core package: the web app imports @swara/core from its dist/ ---
echo [build] Compiling @swara/core...
call pnpm build:core
if errorlevel 1 goto :error

rem --- Launch the Vite dev server ---
echo.
echo [run] Starting Swara at http://localhost:5173
echo       Press Ctrl+C to stop.
echo.
start "" http://localhost:5173
call pnpm dev
goto :eof

:error
echo.
echo [error] Setup failed - see the output above.
exit /b 1

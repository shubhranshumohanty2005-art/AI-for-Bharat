@echo off
setlocal enabledelayedexpansion
title CreditSetu Lite — Firebase Auth + Firestore Launcher

echo ============================================================
echo   CreditSetu Lite v1.2.0 — Local Emulator + App Launcher
echo ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js is not installed or not on PATH. Install Node.js 20+ LTS first.
  pause
  exit /b 1
)

where java >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Java JDK 17+ is required for Firebase Emulators. Install Java and retry.
  pause
  exit /b 1
)

where firebase >nul 2>nul
if errorlevel 1 (
  echo [INFO] Installing firebase-tools globally...
  call npm install -g firebase-tools
  if errorlevel 1 (
    echo [ERROR] Failed to install firebase-tools.
    pause
    exit /b 1
  )
)

if not exist "node_modules" (
  echo [INFO] Installing npm dependencies...
  call npm install
  if errorlevel 1 (
    echo [ERROR] npm install failed.
    pause
    exit /b 1
  )
)

if not exist ".env.local" (
  if exist ".env.example" (
    echo [INFO] Creating .env.local from .env.example for local emulator mode...
    copy /Y ".env.example" ".env.local" >nul
    >> ".env.local" echo.
    >> ".env.local" echo # Auto-configured by run.bat for Local Emulator Mode
    >> ".env.local" echo USE_FIREBASE_EMULATOR=true
    >> ".env.local" echo NEXT_PUBLIC_USE_FIREBASE_EMULATOR=true
    >> ".env.local" echo FIREBASE_PROJECT_ID=ai-for-bharat-8dee3
    >> ".env.local" echo NEXT_PUBLIC_FIREBASE_PROJECT_ID=ai-for-bharat-8dee3
    >> ".env.local" echo NEXT_PUBLIC_FIREBASE_API_KEY=emulator-local-api-key
    >> ".env.local" echo NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=ai-for-bharat-8dee3.firebaseapp.com
    >> ".env.local" echo NEXT_PUBLIC_FIREBASE_APP_ID=1:641959013915:web:emulator
    >> ".env.local" echo FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
    >> ".env.local" echo FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
    >> ".env.local" echo NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
    >> ".env.local" echo NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
  )
)

set "NO_PROXY=127.0.0.1,localhost"
set "no_proxy=127.0.0.1,localhost"
set "USE_FIREBASE_EMULATOR=true"
set "NEXT_PUBLIC_USE_FIREBASE_EMULATOR=true"
set "FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099"
set "FIRESTORE_EMULATOR_HOST=127.0.0.1:8080"

echo [INFO] Starting Firebase Emulators (Auth :9099, Firestore :8080, UI :4000)...
start "CreditSetu Firebase Emulators" cmd /c "firebase emulators:start --project ai-for-bharat-8dee3"

echo [INFO] Waiting for Firestore Emulator on 127.0.0.1:8080...
powershell -NoProfile -Command "for ($i=0; $i -lt 45; $i++) { try { $c = New-Object System.Net.Sockets.TcpClient('127.0.0.1', 8080); $c.Close(); exit 0 } catch { Start-Sleep -Seconds 1 } } exit 1"
if errorlevel 1 (
  echo [WARN] Firestore Emulator did not respond within 45s; continuing anyway...
)

echo [INFO] Seeding local emulator test fixtures (users, claims, Firestore collections)...
call npm run seed:test

echo.
echo [INFO] Starting Next.js dev server at http://localhost:3000 ...
echo        Emulator UI available at http://127.0.0.1:4000
echo.
call npm run dev

@echo off
setlocal
cd /d "%~dp0"

set "NODE_DIR=C:\Users\1214771\Downloads\node-v26.13.1-win-x64\node-v26.13.1-win-x64"
if exist "%NODE_DIR%\node.exe" (
  set "PATH=%NODE_DIR%;%PATH%"
)

echo ==============================================================
echo   WINDING WORKS — Local Wi-Fi Co-Op Host Launcher
echo ==============================================================
echo.

if not exist "client\dist\index.html" (
  echo [1/2] Building Client PWA...
  call npm --prefix client run build
  if errorlevel 1 (
    echo Client build failed!
    pause
    exit /b 1
  )
)

if not exist "server\dist\server\src\index.js" (
  echo [2/2] Building Server...
  call npm --prefix server run build
  if errorlevel 1 (
    echo Server build failed!
    pause
    exit /b 1
  )
)

echo If phones/tablets on Wi-Fi cannot connect, allow Node.js / TCP Port 3000
echo on Private Networks in Windows Defender Firewall.
echo.
node server\dist\server\src\index.js
pause

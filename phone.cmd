@echo off
cd /d "%~dp0"
chcp 65001 >nul
if exist "%LOCALAPPDATA%\Programs\node-v24.24.0-win-x64\node.exe" set "PATH=%LOCALAPPDATA%\Programs\node-v24.24.0-win-x64;%PATH%"
node phone.mjs
if errorlevel 1 pause

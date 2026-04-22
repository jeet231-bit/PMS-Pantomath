@echo off
title Booting PMS Reporting System
echo ==========================================
echo Starting PMS Reporting System Services...
echo ==========================================
echo.

:: 1. Launch the Backend Server in a dedicated window
echo Booting Backend (Data Engine)...
start "PMS Backend Database Engine" cmd /k "cd backend && echo Starting Python Uvicorn... && python -m uvicorn main:app --reload"

:: 2. Launch the Frontend Server in a dedicated window
echo Booting Frontend (Web UI)...
start "PMS Web Interface" cmd /k "cd frontend && echo Starting React Vite Server... && npm run dev"

echo.
echo Both servers have been launched in separate secure windows!
echo Feel free to close this launch window.
echo.
pause

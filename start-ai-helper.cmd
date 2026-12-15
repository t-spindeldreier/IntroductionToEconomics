@echo off
rem Starts the AI helper for the stage (AI feedback via KI:connect). Leave the window open during class.
cd /d "%~dp0"
node scripts\ai-helper.mjs
pause

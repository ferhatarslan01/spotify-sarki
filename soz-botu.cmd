@echo off
cd /d "%~dp0"
chcp 65001 >nul
set HF_HUB_OFFLINE=1
echo Videolari videolar klasorune koyun. Ciktilar: preview\soz-botu
echo Durdurmak icin Ctrl+C.
".venv\Scripts\python.exe" "tools\localLyricsBot.py" --watch
pause

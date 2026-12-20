@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -Command ". 'E:\OvisOCR3\env.ps1'; $env:MPLCONFIGDIR='E:\OvisOCR3\cache\matplotlib'; $env:PYTHONUTF8='1'; & 'E:\OvisOCR3\runtime\proof\Scripts\python.exe' connect.py"
pause

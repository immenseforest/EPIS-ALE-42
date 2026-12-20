@echo off
cd /d "%~dp0"
title EPIS-ALE-42
set "PORT=4242"
set "EPIS_HOME="
node --preserve-symlinks-main refresh.cjs
if errorlevel 1 pause

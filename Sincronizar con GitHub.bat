@echo off
rem Doble clic: deja esta carpeta IGUAL a lo que hay en GitHub (mico2m/Coronda, rama main).
rem Sirve cuando GitHub Desktop dice que hay cambios que "chocan" con los de GitHub.
rem Antes guarda TODO lo que tengas distinto en un respaldo (git stash), asi no se pierde nada:
rem   para recuperarlo:  git stash list   y   git stash apply stash@{0}
rem No toca servidor\datos (cuentas, lotes, mundo) ni las copias .blend1 de Blender.
cd /d "%~dp0"
title Coronda - Sincronizar con GitHub
set "GIT=git"
where git >nul 2>nul
if not errorlevel 1 goto tengo_git
set "GIT="
for /d %%D in ("%LOCALAPPDATA%\GitHubDesktop\app-*") do if exist "%%D\resources\app\git\cmd\git.exe" set "GIT=%%D\resources\app\git\cmd\git.exe"
if not defined GIT if exist "C:\Program Files\Git\cmd\git.exe" set "GIT=C:\Program Files\Git\cmd\git.exe"
if not defined GIT (
  echo No encuentro git. Instala Git ^(git-scm.com^) o GitHub Desktop.
  pause
  exit /b
)
:tengo_git
echo Esto deja la carpeta igual a GitHub. Lo que tengas distinto queda guardado en un respaldo (git stash).
choice /c SN /m "Seguir"
if errorlevel 2 exit /b
"%GIT%" fetch origin main
if errorlevel 1 (
  echo No se pudo hablar con GitHub. Revisa la conexion.
  pause
  exit /b
)
"%GIT%" stash push --include-untracked -m "respaldo antes de sincronizar"
"%GIT%" checkout main
"%GIT%" reset --hard origin/main
echo.
echo Listo: la carpeta quedo igual a GitHub.
echo Si habia cambios tuyos quedaron en el respaldo: git stash list
pause

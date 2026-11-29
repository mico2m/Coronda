@echo off
rem Doble clic: abre el GESTOR DEL SERVIDOR (lotes, jugadores, mundo) en esta PC. Si el servidor no esta prendido, lo prende.
rem No hace falta cuenta: el gestor solo funciona desde esta misma PC (nunca por el enlace de tus amigos).
rem Para apagar el servidor: cerra la ventana "Servidor de Coronda (no cerrar)".
cd /d "%~dp0"
title Coronda - Gestion del servidor
where node >nul 2>nul
if errorlevel 1 (
  echo No se encontro Node.js. Instalalo desde https://nodejs.org ^(version LTS^) y volve a abrir este archivo.
  pause
  exit /b
)
curl -s -f -o nul http://localhost:8080/__coronda/estado
if errorlevel 1 (
  echo Prendiendo el servidor del juego...
  start "Servidor de Coronda (no cerrar)" cmd /k node servidor\coronda-server.mjs
  timeout /t 3 /nobreak >nul
)
start "" http://localhost:8080/gestion
echo.
echo Listo: se abrio el Gestor del servidor en el navegador ^(http://localhost:8080/gestion^).
echo Si tu servidor usa otro puerto (servidor\config.json), cambialo en este archivo.
timeout /t 8 >nul

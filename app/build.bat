@echo off
rem Golem TTS Live - build da casca nativa Windows (Neutralinojs)
rem criado por Pedrao_PH
rem Uso: clique duas vezes neste arquivo (precisa de Node.js + internet na 1a vez)
setlocal
cd /d "%~dp0"

echo == Instalando o neu (ferramenta do Neutralinojs) ==
call npm install
if errorlevel 1 goto :erro

echo == Baixando binarios do Neutralinojs + cliente JS ==
call npx neu update
if errorlevel 1 goto :erro

echo == Gerando o build ==
call npx neu build --release
if errorlevel 1 goto :erro

echo == Organizando a entrega do Windows em dist-windows\ ==
if not exist dist-windows mkdir dist-windows
copy /Y "dist\GolemTTS\GolemTTS-win_x64.exe" "dist-windows\GolemTTS.exe" >nul
if errorlevel 1 goto :erro
copy /Y "dist\GolemTTS\resources.neu" "dist-windows\resources.neu" >nul
if errorlevel 1 goto :erro

echo.
echo Pronto! Entrega em dist-windows\:
dir dist-windows
echo.
echo Para instalar: copie GolemTTS.exe e resources.neu para a pasta do
echo Golem TTS (a mesma do server.js, ex.: %%USERPROFILE%%\GolemTTS).
pause
exit /b 0

:erro
echo.
echo Algo deu errado no build. Veja a mensagem acima.
pause
exit /b 1

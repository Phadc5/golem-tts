#!/usr/bin/env bash
# Golem TTS Live — build da casca nativa Windows (Neutralinojs)
# criado por Pedrão_PH
# Uso: ./build.sh   (precisa de Node.js + internet na primeira vez)
set -euo pipefail
cd "$(dirname "$0")"

echo "== Instalando o neu (ferramenta do Neutralinojs) =="
npm install

echo "== Baixando binarios do Neutralinojs + cliente JS =="
npx neu update

echo "== Gerando o build (Windows, Linux e Mac) =="
npx neu build --release

echo "== Organizando a entrega do Windows em dist-windows/ =="
mkdir -p dist-windows
cp -f dist/GolemTTS/GolemTTS-win_x64.exe dist-windows/GolemTTS.exe
cp -f dist/GolemTTS/resources.neu dist-windows/resources.neu

echo ""
echo "Pronto! Entrega em dist-windows/:"
ls -lh dist-windows/
echo ""
echo "Para instalar: copie GolemTTS.exe e resources.neu para a pasta do"
echo "Golem TTS no Windows (a mesma do server.js, ex.: %USERPROFILE%\\GolemTTS)."

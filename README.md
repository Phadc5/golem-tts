# Golem TTS Live — chat da live em voz alta

Criado por **Pedrão_PH**. Grátis e de código aberto (licença MIT).

O Golem TTS lê o chat da **Twitch** e do **TikTok** em voz alta durante a
live, com voz e tom diferentes por plataforma, filtros anti-spam, overlays
para OBS (alerta, chat, meta, enquete), pontos/sorteio pelo chat e controle
opcional do OBS. Não pede login, senha nem chave de nenhuma plataforma:
na Twitch lê o chat público de forma anônima e no TikTok só precisa do
@ público com a live no ar.

## Download (Windows) — Golem TTS Live 0.5.3

O Golem TTS Live lê o chat da Twitch e do TikTok em voz alta durante a
live (voz e tom diferentes por plataforma, filtros anti-spam, overlays
para OBS, pontos/sorteio pelo chat e controle opcional do OBS), sem pedir
login, senha nem chave de nenhuma plataforma.

**Download público do instalador (versão 0.5.3, com `GolemTTS.exe`)** —
baixe as 3 partes da pasta [download/](download/):
[parte 1 de 3](download/GolemTTS-0.5.3-Instalador.zip.b64.parte1de3),
[parte 2 de 3](download/GolemTTS-0.5.3-Instalador.zip.b64.parte2de3) e
[parte 3 de 3](download/GolemTTS-0.5.3-Instalador.zip.b64.parte3de3)
(links diretos em
`https://raw.githubusercontent.com/Phadc5/golem-tts/main/download/` +
nome do arquivo).

O instalador vai codificado em base64 (`.zip.b64`, em partes pelo limite
de tamanho da publicação), o mesmo formato dos pacotes de atualização
deste repositório, porque a integração de publicação só aceita arquivos
de texto. Para instalar, no PowerShell, na pasta onde as partes foram
baixadas:

```powershell
$b64 = (Get-Content -Raw GolemTTS-0.5.3-Instalador.zip.b64.parte1de3) + (Get-Content -Raw GolemTTS-0.5.3-Instalador.zip.b64.parte2de3) + (Get-Content -Raw GolemTTS-0.5.3-Instalador.zip.b64.parte3de3)
[IO.File]::WriteAllBytes("$PWD\GolemTTS-0.5.3-Instalador.zip", [Convert]::FromBase64String($b64))
Get-FileHash GolemTTS-0.5.3-Instalador.zip -Algorithm SHA256
```

SHA-256 do zip decodificado (confira antes de usar):

```text
df26b3b8a2c8ccade71afd686c0161b10d15922295cfdf32b8943d99e3017165
```

Depois extraia o zip e dê dois cliques em `Instalar Golem TTS.bat`.
Mudanças no sistema: o instalador copia o app para
`%USERPROFILE%\GolemTTS`, cria o atalho "Golem TTS" na Área de Trabalho
e, só se faltar, instala o Node.js LTS gratuito via `winget` (e a
biblioteca do TikTok via npm). Nada além disso. Para desinstalar: feche o
app, apague `%USERPROFILE%\GolemTTS` e o atalho; o Node.js pode ser
removido em Configurações > Aplicativos. Política de privacidade:
[PRIVACY.md](PRIVACY.md). Code signing policy:
[CODE_SIGNING_POLICY.md](CODE_SIGNING_POLICY.md) (seção abaixo).

## Estrutura deste repositório

- `src/` — o motor do aplicativo (Node.js): `server.js`, interface
  (`index.html`, `overlay.html`), módulos em `src/lib/` e testes em
  `src/tests/`. É este código que roda no PC de quem usa.
- `app/` — a casca nativa Windows (janela própria, bandeja do sistema),
  feita com [Neutralinojs](https://neutralino.js.org/) sobre o WebView2.
- `atualizacao.json` + `atualizacoes/` — o fluxo de atualização automática
  do aplicativo instalado. O app confere o manifesto, baixa o pacote
  `.zip.b64`, valida tamanho e SHA-256 e só então atualiza, preservando o
  `config.json` de quem usa. **Não apague nem altere esses arquivos na mão.**
- `.github/workflows/build.yml` — o workflow de build conferível (testes
  + zip do payload + casca Windows `GolemTTS.exe` como artefatos do
  GitHub Actions), ativado pelo mantenedor. Ele não publica release nem
  mexe no manifesto de atualização. (`build-workflow.yml`, na raiz, é a
  cópia de referência do mesmo workflow.)
- `download/` — o instalador público da versão atual (zip codificado em
  base64, com `GolemTTS.exe`), descrito na seção Download acima.
- `PRIVACY.md` — política de privacidade do aplicativo.
- `CODE_SIGNING_POLICY.md` — política de assinatura de código do projeto.

Versão do código em `src/`: **0.5.3** (a mesma do pacote de atualização
atual), com uma correção pequena em `src/lib/update.js` feita logo depois
do pacote 0.5.3 (trava contra decodificar o pacote em dobro).

## Como rodar a partir do código-fonte

Requer [Node.js](https://nodejs.org/) 22 ou mais novo (grátis).

```bat
cd src
npm install
npm start
```

Depois abra `http://localhost:4322` no navegador, confira o canal da
Twitch e o @ do TikTok, salve e aperte **Ligar leitura**. Use fone de
ouvido para a voz não voltar pelo microfone.

Testes (offline, sem live; extraia as imagens da seção abaixo antes,
porque um dos testes confere a rota do ícone):

```bat
cd src
npm test
```

### Imagens (logo e foto)

Os arquivos binários de imagem (`golem-192.png`, `golem-512.png`,
`golem-icone.png`, `golem-foto.jpg`, `golem.ico`) não ficam versionados
aqui; eles já vão dentro do pacote público de atualização. Sem eles o
motor roda, mas a logo/foto padrão não aparece. Para completar a pasta
`src/`, extraia as imagens do pacote atual:

```powershell
# na raiz do repositório clonado, no PowerShell:
$b64 = Get-Content -Raw atualizacoes\GolemTTS-0.5.3.zip.b64
[IO.File]::WriteAllBytes("$PWD\pacote.zip", [Convert]::FromBase64String($b64))
Expand-Archive pacote.zip -DestinationPath pacote-extraido -Force
Copy-Item pacote-extraido\golem-*.png, pacote-extraido\golem-foto.jpg, pacote-extraido\golem.ico src\
```

(O nome do arquivo muda com a versão; confira a versão atual em
`atualizacao.json`.)

### Casca nativa Windows (`app/`)

Precisa de Node.js e internet na primeira vez (baixa a ferramenta `neu` e
os binários do Neutralinojs, tudo grátis). No Windows, clique duas vezes
em `app\build.bat`; no Linux/Mac, rode `./app/build.sh`. A entrega fica
em `app/dist-windows/` (`GolemTTS.exe` + `resources.neu`), para copiar
para a mesma pasta do `server.js`. Os ícones da casca vêm das imagens do
pacote, como explicado em `app/resources/icons/LEIA-ME.md`; o cliente
`resources/js/neutralino.js` é baixado pelo próprio `neu update` e por
isso também não fica versionado.

## Windows SmartScreen: "O Windows protegeu o seu PC"

Enquanto o executável não tiver assinatura digital reconhecida, o Windows
pode mostrar o aviso azul do SmartScreen ao abrir o instalador/app pela
primeira vez. Isso acontece com qualquer programa novo e gratuito sem
assinatura paga; não quer dizer que o arquivo esteja com vírus. Para
continuar:

1. Clique em **Mais informações**.
2. Clique em **Executar assim mesmo**.

O projeto está buscando assinatura de código gratuita para projetos de
código aberto (SignPath Foundation) para reduzir esse aviso — ver
`CODE_SIGNING_POLICY.md`. Até lá, baixe somente deste repositório oficial
e confira o SHA-256 do pacote, como abaixo.

## Conferir o SHA-256 do pacote atual

Pacote de atualização atual: **versão 0.5.3**
(`atualizacoes/GolemTTS-0.5.3.zip.b64`, que é o zip codificado em base64).

SHA-256 do **zip decodificado** (o mesmo valor que está em
`atualizacao.json` e que o próprio aplicativo valida antes de atualizar):

```text
43a840800f5fb3bf75b2ec88d3b7ad657e9b4256c82446f13af474f37857f4ab
```

Para conferir na mão, no PowerShell, na raiz do repositório clonado:

```powershell
$b64 = Get-Content -Raw atualizacoes\GolemTTS-0.5.3.zip.b64
[IO.File]::WriteAllBytes("$PWD\pacote.zip", [Convert]::FromBase64String($b64))
Get-FileHash pacote.zip -Algorithm SHA256
```

O resultado precisa ser exatamente o código acima. Se for diferente, não
use o arquivo e avise pelo repositório.

## Privacidade

Política completa: [PRIVACY.md](PRIVACY.md).

- Nenhuma chave, senha ou token fica neste repositório.
- As configurações de quem usa (canais, vozes e, se a pessoa configurar,
  a senha do websocket do OBS dela) ficam só no `config.json` do PC dela,
  que nunca é enviado para cá nem exportado pelo app.
- Para funcionar, o app se conecta ao chat público da Twitch, à live
  pública do TikTok e ao serviço gratuito de vozes do Microsoft Edge;
  sem internet para esse serviço, ele cai para a voz local do sistema.

## Code signing policy

Free code signing provided by [SignPath.io](https://about.signpath.io/),
certificate by [SignPath Foundation](https://signpath.org/).

Status: the application to the SignPath Foundation free code-signing
program for open-source projects is in preparation; signing is not yet
active and current downloads are unsigned (see the SmartScreen note
above). The attribution above is the policy that applies to releases
signed under that program once approved.

- Authors (committers): [Phadc5](https://github.com/Phadc5) (Pedrão_PH)
- Reviewers: [Phadc5](https://github.com/Phadc5) (Pedrão_PH) — every
  change proposed by non-committers is reviewed by the maintainer before
  merging.
- Approvers: [Phadc5](https://github.com/Phadc5) (Pedrão_PH) — every
  signing request is approved manually, one by one, after checking the
  version, source commit and SHA-256. No automatic signing approval.

Committers and reviewers: [Phadc5](https://github.com/Phadc5).
Approvers: [Phadc5](https://github.com/Phadc5).

Full policy: [CODE_SIGNING_POLICY.md](CODE_SIGNING_POLICY.md).
Privacy policy: [PRIVACY.md](PRIVACY.md) — this program will not transfer
any information to other networked systems unless specifically requested
by the user or the person installing or operating it.

## Licença

MIT — ver o arquivo `LICENSE`. Copyright (c) 2026 Pedrão_PH.

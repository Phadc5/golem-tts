<div align="center">

# 🔴🟣 GOLEM TTS 🟣🔴

### 🗣️ O leitor de chat das lives do Golem — o chat da Twitch e do TikTok lido em voz alta, na hora

**Você joga. Ele lê. Uma voz para cada plataforma, para saber de onde veio só de ouvir.**

![Versão atual](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FPhadc5%2Fgolem-tts%2Fmain%2Fatualizacao.json&query=%24.version&label=vers%C3%A3o%20atual&color=dc2626&style=for-the-badge)
![Plataforma](https://img.shields.io/badge/plataforma-Windows-7c3aed?style=for-the-badge)
![Atualização](https://img.shields.io/badge/atualiza%C3%A7%C3%A3o-autom%C3%A1tica-16a34a?style=for-the-badge)

<sub>🔄 O selo de versão acima lê direto do `atualizacao.json` deste repositório: quando sai versão nova, ele mostra a nova sozinho, sem precisar editar esta página.</sub>

### ✍️ criado por **Pedrão_PH**

<img src="imagens/golem-tts.svg" alt="Tela real do Golem TTS" width="920">

<sub>📸 Tela real do aplicativo, do jeito que ele abre no computador.</sub>

</div>

---

## 📌 Índice

- [🆕 Novidades da versão atual](#-novidades-da-versão-atual)
- [🎯 O que é](#-o-que-é)
- [📸 Telas do aplicativo](#-telas-do-aplicativo)
- [👥 Para quem é](#-para-quem-é)
- [✨ Recursos detalhados](#-recursos-detalhados)
- [⬇️ Como instalar](#️-como-instalar)
- [🔄 Como funciona a atualização automática](#-como-funciona-a-atualização-automática)
- [🛡️ Aviso do Windows na primeira instalação](#️-aviso-do-windows-na-primeira-instalação-smartscreen)
- [❓ Perguntas frequentes](#-perguntas-frequentes)
- [✍️ Crédito](#️-crédito)

---

<!-- AUTO:NOVIDADES:INICIO -->
## 🆕 Novidades da versão atual — 0.5.3

> 🤖 Esta seção se atualiza sozinha: um robô lê o `atualizacao.json` deste repositório de hora em hora (e na hora em que sai versão nova) e reescreve as novidades aqui. A versão de hoje é a do selo no topo.

### 🔧 O que foi arrumado e bugs corrigidos na 0.5.3

- 👋 **Primeira abertura mais clara e sem travar**: o assistente de primeira vez aparece só na primeira vez — não fica voltando a cada abertura.
- 🔗 **Colar o link inteiro do canal agora funciona**: pode colar o endereço completo da Twitch/TikTok que ele entende, sem precisar recortar só o nome.
- 📦 **Biblioteca do TikTok completa no pacote**, com a instalação dela conferida — menos chance de a leitura do TikTok falhar por arquivo faltando.

> 💡 Na versão anterior chegou o **modo Só TTS** (para quem usa outro OBS), os botões de copiar os links dos overlays para qualquer OBS, o controle do OBS externo e a escolha de saída de som separada.
<!-- AUTO:NOVIDADES:FIM -->

---

## 🎯 O que é

O **Golem TTS** acompanha o chat das lives do **Golem_Sinistro** e transforma cada mensagem em **voz**, durante a live, para o dono **não precisar parar de jogar para ler**.

O truque dele: **uma voz para a Twitch e outra para o TikTok**. Só de ouvir, você já sabe de onde a mensagem veio — sem olhar para a tela.

Ele conversa com o **Golem Studio** (o estúdio da live) e também funciona **sozinho, com outro OBS**. Faz parte do ecossistema Golem, junto do bot de Discord: cada aplicativo faz a sua parte e eles se falam.

> 💡 A ideia é simples: ligou a leitura, o chat inteiro passa a falar com você — mensagem, presente, seguidor novo e raid, tudo anunciado na hora.

## 👥 Para quem é

| 👤 Quem | 🎁 O que ganha |
|---|---|
| 🎮 Quem faz live jogando | Ouve o chat sem tirar o olho do jogo |
| 📱 Quem faz live no TikTok e na Twitch ao mesmo tempo | Os dois chats lidos juntos, cada um com a sua voz |
| 🎬 Quem usa o Golem Studio | Alertas e chat integrados na cena da live |
| 🖥️ Quem usa outro OBS | Modo Só TTS, com os links dos overlays para colar em qualquer OBS |
| 🆕 Quem está começando | Assistente de primeira vez guiando a configuração |

---

## ✨ Recursos detalhados

### 🗣️ Leitura do chat, do seu jeito

- 💬 **Twitch e TikTok** lidos em voz alta, com **voz diferente por plataforma**
- 🎚️ Escolha ler **só Twitch, só TikTok ou os dois** — vale na hora
- ⏸️ **Pausar a leitura**, pular a mensagem atual, **repetir a última** e limpar a fila
- 🤫 **Silêncio rápido** para calar tudo num clique
- 📋 **Últimas mensagens e fila** sempre visíveis, com contador sincronizado
- 💾 **Canais salvos**: salvou, reconecta sozinho; trocar de canal limpa a fila antiga

### 🎙️ Vozes

- 🌟 **10 vozes naturais** para escolher, separadas por plataforma
- 🎛️ **Velocidade, tom e volume** ajustáveis para cada voz
- 🎭 **Estilos de personagem**: grave, aguda, robô, vilão, herói, narrador e mais
- 👤 **Voz por pessoa**: aquela pessoa do chat sempre com a mesma voz
- ➕ **Adicionar voz por código**, além das que já vêm
- 🔊 **Saída de som separada**: a voz sai onde você quiser (fone, caixa, outro dispositivo)

### ⚙️ Tudo configurável

Cada recurso pode ser **ligado/desligado e aumentado/diminuído** — nada é empurrado goela abaixo:

| ⚙️ Ajuste | 🧭 Para quê |
|---|---|
| 📖 **Dicionário de pronúncia** | Ensinar como se fala uma palavra ou nome |
| ⭐ **Palavra de destaque** | Avisar quando uma palavra importante aparece no chat |
| ✅ **Lista de quem pode ou não ser lido** | Controle total de quem entra na leitura |
| 🛡️ **Só moderador/assinante** (Twitch) | Filtrar quem é lido quando o chat lota |
| 🎁 **Presente grande, seguidor novo e raid** | Anúncios especiais com som, na hora que acontece |
| 👋 **Boas-vindas e regulares** | Reconhecer quem sempre cola na live |
| 🔁 **Resumo ao voltar** | Saber o que rolou enquanto você estava fora |
| 🎤 **Esperar o dono falar** | Ele segura a leitura enquanto você está falando no microfone |
| ⌨️ **Atalhos globais** | Controlar a leitura sem sair do jogo |
| 📱 **Controle pelo celular** | Mexer na leitura pelo celular, na mesma rede Wi-Fi |
| 💾 **Presets e perfis** | Guardar conjuntos de ajustes e trocar num clique |
| 🧪 **Ensaio** | Testar tudo sem estar ao vivo |

### 🖼️ Overlays para a tela da live

- 🎨 **5 overlays prontos** para colar em qualquer OBS, com links para copiar
- 📐 Posição e tamanho ajustáveis
- 🔔 Alertas que aparecem na cena, no ritmo da leitura

### 🖥️ Modo Só TTS (para quem usa outro OBS)

- ✅ Usa **só a leitura do chat**, sem precisar do Golem Studio
- 🔗 Botões para **copiar os links dos 5 overlays** e colar no seu OBS
- 🎛️ **Controle do OBS externo** por WebSocket, com passo a passo — a senha fica **só no seu computador**

### 🎲 Diversão com o chat

- ⭐ **Pontos** para quem participa
- 🎁 **Sorteio** entre quem está no chat
- 📊 **Enquete** para o chat votar
- 🎡 **Roda** da sorte
- 📜 **Regras** do chat sempre à mão

### 💾 Backup sem medo

- 📦 **Exportar e importar** suas configurações
- 🔒 **Sem senhas nem chaves** no backup — só os ajustes

### 🤝 Ponte com o Golem Studio

O TTS conversa com o **Golem Studio**: chat, presentes e alertas entram na cena da live, e os alertas da leitura podem ser arrastados e redimensionados na prévia. Um aplicativo ajuda o outro — é o ecossistema Golem trabalhando junto.

---

## 📸 Telas do aplicativo

<div align="center">

<img src="imagens/tts-assistente.svg" alt="Tela real do Golem TTS: assistente de primeira vez" width="920">

<sub>👋 <b>Assistente de primeira vez</b> — escolha se usa o Golem Studio, outro OBS ou só o TTS, e ele já deixa tudo configurado do seu jeito.</sub>

<img src="imagens/tts-vozes.svg" alt="Tela real do Golem TTS: vozes da Twitch e do TikTok" width="920">

<sub>🎙️ <b>Vozes</b> — uma voz para a Twitch e outra para o TikTok, com estilos e prévia de cada uma.</sub>

<img src="imagens/tts-obs.svg" alt="Tela real do Golem TTS: overlays para OBS" width="920">

<sub>🖼️ <b>Overlays para OBS</b> — copie o link e cole no OBS (o nosso ou o de fora): tudo junto, só alerta, só chat, só meta, enquete/roda.</sub>

<img src="imagens/tts-diversao.svg" alt="Tela real do Golem TTS: pontos, sorteio, enquete e roda" width="920">

<sub>🎲 <b>Pontos, sorteio, enquete e roda</b> — diversão com o chat, tudo ligável e desligável.</sub>

</div>

---

## ⬇️ Como instalar

1. 📥 Baixe o **instalador do Golem TTS**
2. ▶️ Execute o instalador no seu Windows
3. 🛡️ Se aparecer a tela azul do Windows, siga o passo a passo do [aviso abaixo](#️-aviso-do-windows-na-primeira-instalação-smartscreen)
4. 🧭 Abra o **Golem TTS** e siga o **assistente de primeira vez**: canal da Twitch, @ do TikTok e vozes
5. 🗣️ Aperte **Ligar leitura** — e o chat começa a falar

> ✅ Depois da primeira instalação, **você não instala mais nada na mão**: as atualizações chegam sozinhas, como explicado a seguir.

## 🔄 Como funciona a atualização automática

Este repositório é o **canal oficial de atualização** do Golem TTS:

| 🔢 Passo | 🔄 O que acontece |
|---|---|
| 1️⃣ | Cada versão nova é publicada aqui: `atualizacao.json` (o manifesto, com versão, tamanho e código de conferência) + o pacote em `atualizacoes/` |
| 2️⃣ | O aplicativo lê o manifesto e **percebe sozinho** quando há versão nova |
| 3️⃣ | Clicando em **Atualizar** no aplicativo, ele baixa o pacote |
| 4️⃣ | Ele **confere o tamanho e o código** do pacote, aplica e **reabre sozinho** |
| 5️⃣ | Pronto: você já está na versão nova, sem baixar nem instalar arquivo na mão |

Quem já tem o aplicativo não precisa fazer nada além de abrir: atualizar os arquivos aqui atualiza o PC de quem tiver o app.

---

## 🛡️ Aviso do Windows na primeira instalação (SmartScreen)

Na primeira vez que o instalador é executado, o Windows pode mostrar a tela azul **"O Windows protegeu o computador"**, dizendo que o editor é desconhecido. Isso **não quer dizer que foi detectado vírus**: acontece porque o aplicativo ainda não tem assinatura digital paga, e o Windows desconfia de programa novo baixado da internet.

Eu tentei resolver isso do jeito certo, com a assinatura gratuita que existe para tirar essa janela, mas ela só é liberada para projeto que já tem reputação pública conhecida — e o Golem TTS ainda é novo, ainda não tem essa reputação. Por isso, por enquanto, essa parte não foi adiante.

Infelizmente, então, por enquanto é confiar em mim, **Pedrão_PH**. Se preferir conferir antes, pode mandar uma IA ou um antivírus analisar o pacote baixado daqui, para ver se tem vírus ou não — vai da preferência de cada um.

E um lembrete: este leitor de chat é produzido e atualizado por uma pessoa só — **é só eu, Pedrão_PH, que produzo e atualizo**. Então tenham paciência comigo: ele está crescendo, e cada atualização é feita com cuidado, uma de cada vez.

**Para continuar a instalação:**

1. Clique em **"Mais informações"**
2. Clique em **"Executar assim mesmo"**

> ✅ Isso só aparece na **primeira instalação**. As atualizações dentro do aplicativo não passam por essa tela.

---

## ❓ Perguntas frequentes

**Preciso da senha da Twitch ou do TikTok?**
Não. A leitura é só do chat público: canal da Twitch e @ do TikTok, sem senha nenhuma.

**Dá para ler só uma plataforma?**
Sim: só Twitch, só TikTok ou os dois — e a troca vale na hora.

**Funciona com outro OBS, sem o Golem Studio?**
Sim, no modo Só TTS: você copia os links dos 5 overlays e cola no seu OBS.

**Preciso baixar a versão nova toda vez?**
Não. O aplicativo percebe a versão nova por este repositório e, com um clique em Atualizar, aplica e reabre sozinho.

**A tela azul do Windows quer dizer que tem vírus?**
Não. É falta de assinatura digital paga e de reputação de programa novo — está explicado no aviso acima. Se quiser, mande uma IA ou antivírus analisar o pacote antes.

**Quem faz o Golem TTS?**
É só eu, Pedrão_PH, que produzo e atualizo — uma pessoa só, com paciência e uma atualização de cada vez.

---

<div align="center">

### 🔴🟣 GOLEM TTS 🟣🔴

**criado por Pedrão_PH** · para as lives do Golem_Sinistro

<sub>Versão atual: a do selo no topo desta página, lida direto do `atualizacao.json` · Atualização automática por este repositório</sub>

</div>

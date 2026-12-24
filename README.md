# Golem TTS

**Leitor de chat das lives do Golem** — um aplicativo de computador que lê em voz alta, durante a live, as mensagens do chat da Twitch e do TikTok, para o dono não precisar parar de jogar para ler.

**Versão atual: 0.5.3** · Criado por **Pedrão_PH**

## O que é

O Golem TTS acompanha o chat das lives do Golem_Sinistro e transforma cada mensagem em voz, com **uma voz para a Twitch e outra para o TikTok**, para saber de onde veio a mensagem só de ouvir. Ele conversa com o **Golem Studio** (o estúdio da live) e também funciona sozinho, com outro OBS. Faz parte do ecossistema Golem, junto do bot de Discord.

## Recursos principais

- **Leitura do chat da Twitch e do TikTok** em voz alta, com voz diferente por plataforma
- **10 vozes naturais** para escolher, com velocidade, tom e volume ajustáveis
- **Tudo configurável**: cada recurso pode ser ligado/desligado e aumentado/diminuído
- **Assistente de primeira vez**, para configurar sem se perder
- **Alertas e overlays para a tela da live** (5 overlays prontos para colar em qualquer OBS), com posição e tamanho ajustáveis
- **Modo Só TTS**: para quem usa outro OBS e só quer a leitura do chat, com os links dos overlays para copiar e controle do OBS externo
- **Saída de som separada**, para a voz sair onde a pessoa quiser
- **Dicionário de pronúncia**, voz por pessoa, palavra de destaque e lista de quem pode ou não ser lido
- **Pontos, sorteio, enquete e roda** para brincar com o chat durante a live
- **Backup e restauração** das configurações, sem senhas nem chaves

## Como funciona a atualização

Este repositório é o **canal de atualização** do Golem TTS:

- Cada versão nova é publicada aqui: `atualizacao.json` (o manifesto, com versão, tamanho e código de conferência) + `atualizacoes/GolemTTS-<versão>.zip.b64` (o pacote)
- O aplicativo lê o manifesto deste repositório e percebe sozinho quando há versão nova
- Clicando em atualizar no aplicativo, ele baixa, confere o tamanho e o código do pacote, aplica e reabre sozinho, sem precisar baixar nem instalar arquivo na mão
- Quem já tem o aplicativo não precisa fazer nada além de abrir: atualizar os arquivos aqui atualiza o PC de quem tiver o app

## Como instalar

A primeira instalação é feita pelo instalador do Golem TTS. Depois de instalado, todas as atualizações chegam sozinhas por este repositório, do jeito explicado acima.

### Aviso do Windows na primeira instalação (SmartScreen)

Na primeira vez que o instalador é executado, o Windows pode mostrar a tela azul **"O Windows protegeu o computador"**, dizendo que o editor é desconhecido. Isso **não quer dizer que foi detectado vírus**: acontece porque o aplicativo ainda não tem assinatura digital paga, e o Windows desconfia de programa novo baixado da internet.

Tentamos resolver isso do jeito certo, com a assinatura gratuita que existe para tirar essa janela, mas ela só é liberada para projeto que já tem reputação pública conhecida — e o Golem TTS ainda é novo, ainda não tem essa reputação. Por isso, por enquanto, essa parte não foi adiante.

Infelizmente, então, por enquanto é confiar em nós. Se preferir conferir antes, pode mandar uma IA ou um antivírus analisar o pacote baixado daqui, para ver se tem vírus ou não — vai da preferência de cada um.

E um lembrete: este leitor de chat é produzido e atualizado por uma pessoa só. Então tenham paciência com a gente: ele está crescendo, e cada atualização é feita com cuidado, uma de cada vez.

Para continuar a instalação:

1. Clique em **"Mais informações"**
2. Clique em **"Executar assim mesmo"**

Isso só aparece na primeira instalação. As atualizações dentro do aplicativo não passam por essa tela.

## Crédito

Criado por **Pedrão_PH**, para as lives do Golem_Sinistro.

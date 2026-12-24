# Golem TTS Live — chat da live em voz alta (grátis, sem chaves)

Lê o chat da **Twitch** e do **TikTok** em voz alta, com **voz e tom diferentes por
plataforma** (Twitch grave, TikTok aguda) + prefixo falado opcional
("Twitch. Fulano disse: …"), pra diferenciar sem olhar a tela.

- Twitch: leitura anônima do chat público — **sem login, sem senha, sem chave**.
- TikTok: biblioteca `tiktok-live-connector` (declarada no `package.json`; rode
  `npm install` nesta pasta uma vez para ela existir no pacote), só precisa do
  **@ público** e de live pública. **Nunca** pede senha do TikTok. Sem a
  biblioteca instalada, o card do TikTok avisa "biblioteca não instalada" e a
  Twitch continua funcionando.
- Voz: vozes naturais geradas no motor (serviço gratuito de leitura do Edge,
  sem chave) com reserva na voz do navegador/aparelho (`speechSynthesis`).
- Filtros: comandos `!...`, bots conhecidos, links viram "link", emoji removido,
  mensagem cortada em 220 caracteres, cooldown de 8s por usuário, duplicado ignorado
  por 60s, fila máxima de 20.

## Como usar (Windows)

Não precisa instalar nada na mão nem digitar comando.

1. Dê dois cliques no atalho **Golem TTS** da Área de Trabalho. Ele abre o app em
   janela própria, com a interface profissional (foto do canal, status por plataforma).
   Se o servidor ainda não estiver rodando, o atalho liga ele escondido antes.
2. Confira o **canal da Twitch** e o **@ do TikTok** nos campos e clique em
   **Salvar e reconectar os dois**: as duas plataformas conectam juntas, cada uma
   lendo o seu chat, e a foto/nome/status de cada card atualizam com o canal informado.
   Os nomes ficam salvos em `config.json` neste PC. Qualquer pessoa pode usar com o
   próprio canal — a foto do Golem é só o padrão inicial.
3. Escolha as vozes e aperte **▶ Ligar leitura**.
4. **Fone no ouvido**, senão a voz volta pelo microfone e ecoa na live.
5. Botão **Testar as duas vozes** confirma grave/aguda sem precisar de live.

### Ouvir no celular (live pelo celular, PC ligado na mesma Wi-Fi)

O servidor mostra no console um endereço tipo `http://192.168.0.10:4322`.
Abra esse endereço no navegador do celular, aperte Ligar leitura e deixe a aba aberta
(a tela tenta ficar acordada). Se o Windows perguntar no firewall, permita na rede privada.
O PC precisa ficar ligado rodando o servidor; quem fala é o celular.

### Trocar canal/@ ou porta

```bat
node server.js --twitch golem_sinistro --tiktok golem_sinistrotwitch --port 4322
```
Ou variáveis `TWITCH_CHANNEL`, `TIKTOK_USERNAME`, `PORT`, `HOST`.

## Controles na tela

- Ligar/pausar leitura, testar vozes, pular mensagem atual, limpar fila.
- Voz, tom e velocidade separados por plataforma; volume geral.
- Ligar/desligar prefixo falado, nome de quem mandou e bipzinho (grave/agudo).
- Ajustes salvos no navegador. Status de conexão Twitch/TikTok e últimas mensagens.

## Limites honestos

- **TikTok é não-oficial**: a biblioteca pode quebrar quando o TikTok muda algo, e só
  conecta com live pública no ar (fora de live fica tentando de novo a cada 60s).
- A qualidade/quantidade de vozes PT-BR depende do aparelho/navegador (Edge/Chrome no
  Windows costumam ter vozes boas; Android usa o TTS do sistema).
- O navegador exige um toque em "Ligar leitura" antes de falar (regra do navegador).
- Se o chat acelerar muito, a fila segura no máximo 20 e o anti-spam corta flood;
  mesmo assim pode atrasar — nesse caso, vale considerar ler só `!tts` (o filtro já
  suporta esse modo em `lib/filters.js`, opção `mode: 'command'`).
- Não é um app de loja: é um servidor local + interface aberta em janela de aplicativo pelo atalho. Pra virar app Android de verdade
  (sem PC), o caminho seria empacotar esta lógica (ex.: Capacitor) — não feito ainda.

## Testes

```bat
npm test
```
Cobre limpeza de texto, filtros, anti-spam, parser do chat Twitch,
engajamento/regras/enquete, versão de atualização, auth do OBS, prosódia das
vozes e as rotas de leitura do motor — tudo offline, sem live.

## Novidades da versão 0.4.0

- **Aplicativo nativo** (`GolemTTS.exe`): janela própria com barra de título no
  tema do app e ícone na bandeja, usando o motor do Edge (WebView2) — as vozes
  naturais em português continuam as mesmas. Sem barra de navegador.
- **Botão Atualizar** (Ajustes avançados → Atualização do aplicativo): confere
  versão nova nas releases públicas de `github.com/Phadc5/golem-tts`, baixa,
  valida tamanho + SHA-256, faz backup, atualiza por cima preservando
  `config.json` e reinicia o motor. Se o pacote não conferir, recusa e não
  mexe em nada.
- **Sons de presente e seguidor novo**, **atalhos** (Alt+P pausa/continua,
  Alt+N pula, Alt+L liga/desliga) e **fila esperta** (presente/seguidor/
  moderador/assinante passam na frente) — tudo com opção de desligar.

## Novidades da versão 0.5.2

- **Assistente de primeira vez**: ao abrir pela primeira vez, pergunta se você
  usa o **Golem Studio**, **outro OBS** ou **só o TTS, sem OBS**, e já deixa
  tudo configurado. Dá para refazer em Ajustes avançados → Como você usa o OBS?
- **Outro OBS**: links de overlay para copiar e colar em Fontes → + →
  Navegador, passo a passo do controle do OBS (Ferramentas → Configurações do
  servidor WebSocket) e **saída de som da voz** escolhível (faixa separada com
  cabo virtual gratuito, ex.: VB-Cable). A voz local do Windows (reserva, sem
  internet) sai sempre pela saída padrão.
- Colar o **link inteiro do canal** (twitch.tv/nome ou tiktok.com/@nome) nos
  campos de canal também funciona: o app pega só o nome.

## Novidades da versão 0.5.0

- **Overlay para OBS** (Ajustes avançados → Overlay para OBS): copie o endereço
  e cole no OBS em Fontes → + → Navegador. Endereços separados: `/overlay`
  (tudo), `/overlay/alerta`, `/overlay/chat`, `/overlay/meta`,
  `/overlay/enquete`. Alerta de presente/seguidor/raid, meta com barra,
  último evento, contadores, caixa de chat, enquete e roda — cada parte com
  ligar/desligar, tempo, tamanho, cor e posição.
- **Pontos locais** (!pontos, !top), **sorteio** entre quem comentou,
  **enquete** pelo chat (!voto número), **roda da sorte**, **regulares** e
  **relatório da live** exportável.
- **Regras**: presente/comando → som, trocar cena do OBS, mostrar/esconder
  fonte ou tecla F1–F12. Controle do OBS é opcional, vem desligado e usa o
  websocket do próprio OBS com a senha que a pessoa configurar (fica só no
  `config.json` deste PC, nunca é exportada).
- **Fila visível** com pular item a item, **repetir última fala** (Alt+R),
  **dicionário de pronúncia**, **esperar o dono parar de falar** (microfone,
  com permissão; use fone), **atalhos globais** Alt+P/N/L/M/R no Windows e
  **controle pelo celular** na rede local (opcional; ajustes continuam no PC).

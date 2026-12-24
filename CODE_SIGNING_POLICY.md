# Política de assinatura de código — Golem TTS Live

Criado por Pedrão_PH. Este documento descreve como o projeto Golem TTS
Live trata a assinatura digital dos seus executáveis Windows, seguindo o
modelo da [SignPath Foundation](https://signpath.org/), que assina
gratuitamente projetos de código aberto.

## Estado atual

A assinatura ainda **não** está ativa: o projeto está preparando o pedido
à SignPath Foundation. Até a aprovação, os executáveis podem disparar o
aviso do Windows SmartScreen ("Mais informações → Executar assim mesmo",
como explicado no README). Nenhum arquivo deste repositório deve ser
descrito como assinado antes de a assinatura estar de fato aplicada e
conferida.

## Papéis

- **Autor e mantenedor:** Pedrão_PH (conta GitHub `Phadc5`) — escreve o
  código, revisa o que entra no repositório e aprova cada pedido de
  assinatura.
- **Revisor/aprovador de assinatura:** Pedrão_PH. Nenhuma assinatura é
  pedida nem aprovada automaticamente; cada pedido passa por aprovação
  manual do mantenedor depois de conferir o que foi montado.
- **Colaboradores externos:** podem propor código por pull request, mas
  não têm acesso a pedir ou aprovar assinatura. Código de terceiros só é
  assinado depois de revisado e aceito no repositório pelo mantenedor.

## Regras

1. Só é assinado o que foi montado a partir do código-fonte público deste
   repositório (`Phadc5/golem-tts`), pelo processo de build conferível
   (`build-workflow.yml`, a ser ativado em `.github/workflows/build.yml` pelo mantenedor). Binário de origem desconhecida ou
   montado fora desse processo não é assinado.
2. A conta GitHub do mantenedor usa autenticação de dois fatores (2FA)
   ativada, e o acesso ao repositório e ao serviço de assinatura é só
   dele.
3. Nenhuma chave privada de assinatura fica neste repositório nem no PC
   do mantenedor: a chave fica com o serviço de assinatura (SignPath),
   conforme o modelo da fundação.
4. Cada pedido de assinatura é aprovado manualmente, um a um, depois de
   conferir versão, conteúdo do pacote e SHA-256. Não existe aprovação
   automática nem assinatura em lote sem conferência.
5. O manifesto de atualização (`atualizacao.json`) continua publicando o
   SHA-256 do pacote, e o aplicativo continua validando esse código antes
   de atualizar, com ou sem assinatura.
6. Se algum arquivo assinado for encontrado com problema, a versão é
   retirada do fluxo de atualização e o fato é registrado no repositório.

## Privacidade

O Golem TTS Live não coleta dados de quem usa: as configurações ficam no
`config.json` local do PC da pessoa (incluindo a senha do websocket do
OBS, se ela configurar, que nunca sai do PC dela). Para funcionar, o app
se conecta ao chat público da Twitch, à live pública do TikTok e ao
serviço gratuito de vozes do Microsoft Edge. Nenhuma chave, senha ou
token fica neste repositório.

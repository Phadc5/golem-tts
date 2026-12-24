# Ícones da casca

Os arquivos binários de ícone (`appIcon.png`, `trayIcon.png` e `golem.ico`)
não ficam versionados neste repositório. Eles são as imagens do Golem que já
vão dentro do pacote de atualização público
(`atualizacoes/GolemTTS-<versão>.zip.b64`, na raiz do repositório):

- `golem-512.png` do pacote → `appIcon.png` aqui
- `golem-192.png` do pacote → `trayIcon.png` aqui
- `golem.ico` do pacote → `golem.ico` aqui

O workflow de build (`build-workflow.yml` na raiz, depois de ativado em
`.github/workflows/build.yml`) faz essa extração sozinho antes de montar
a casca. Para montar na mão, decodifique o `.zip.b64` (base64 → zip),
extraia as imagens e copie com os nomes acima. Ver o passo a passo no
README principal.

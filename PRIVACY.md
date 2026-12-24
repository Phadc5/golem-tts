# Privacy policy — Golem TTS Live

Criado por Pedrão_PH. This policy describes what the Golem TTS Live
application (version 0.5.3) does with data. The application is free and
open source (MIT); its source code is in this repository
(`Phadc5/golem-tts`), so every statement below can be checked in the code.

## Summary

This program will not transfer any information to other networked systems
unless specifically requested by the user or the person installing or
operating it.

There is no account, no telemetry, no analytics, no advertising and no
server operated by the maintainer receiving user data. Settings (Twitch
channel, TikTok @, voices, filters and, only if the user configures it,
the password of the user's own OBS websocket) are stored only in
`config.json` on the user's own PC. That file is never uploaded to this
repository and is preserved (not overwritten) by updates.

## Network connections the user requests by using the app

- **Twitch** (`wss://irc-ws.chat.twitch.tv`): read-only, anonymous chat
  connection for the channel the user typed. No login, password, OAuth
  token or key is requested or sent. Twitch's own privacy policy applies
  to that connection.
- **TikTok**: the public live chat of the @ the user typed, through the
  open-source `tiktok-live-connector` library installed by the installer
  from npm. No TikTok login or password is requested. TikTok's privacy
  policy applies.
- **Microsoft Edge text-to-speech service**: when a chat message is read
  aloud with an online voice, the text of that message is sent to
  Microsoft's free Edge TTS endpoint to synthesize the audio. If the user
  selects a local system voice, or the service is unreachable, synthesis
  happens locally. Microsoft's privacy statement applies to that service.
- **decapi.me** and **unavatar.io**: small public lookups of the channel
  avatar/uptime for the channel/@ the user typed.
- **GitHub** (`raw.githubusercontent.com/Phadc5/golem-tts`): the app
  checks `atualizacao.json` for updates and, only when the user accepts
  an update, downloads the package and verifies its SHA-256 before
  applying it. GitHub's privacy statement applies.
- **OBS websocket (optional)**: only if the user enables it, the app
  connects to the OBS instance the user configured (normally on the same
  PC). The password the user types stays in the local `config.json`.
- **Installer**: if Node.js is missing, the installer installs the free
  Node.js LTS through Windows `winget`, and installs the TikTok library
  from the npm registry. Those downloads are governed by Microsoft's and
  npm's policies.

## Installation, system changes and uninstallation

The installer copies the application to `%USERPROFILE%\GolemTTS`,
creates a "Golem TTS" shortcut on the Desktop and, only if missing,
installs Node.js LTS via `winget`. It makes no other system changes.
To uninstall: close the app, delete `%USERPROFILE%\GolemTTS` and the
Desktop shortcut; Node.js can be removed in Windows Settings > Apps.

## Code signing policy

See the "Code signing policy" section of the [README](README.md) and
[CODE_SIGNING_POLICY.md](CODE_SIGNING_POLICY.md).

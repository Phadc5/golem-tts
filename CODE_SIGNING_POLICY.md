# Code signing policy — Golem TTS Live

Criado por Pedrão_PH.

Free code signing provided by [SignPath.io](https://about.signpath.io/),
certificate by [SignPath Foundation](https://signpath.org/).

Status: the application to the SignPath Foundation free code-signing
program for open-source projects is in preparation; signing is **not yet
active** and current downloads are unsigned (Windows SmartScreen may warn
on first run — see the README). The attribution above is the policy that
applies to releases signed under that program once approved. No file from
this repository should be described as signed until a signature is
actually applied and verified.

## Team roles

- Authors (committers): [Phadc5](https://github.com/Phadc5) (Pedrão_PH),
  the project maintainer, trusted to modify the source code in this
  repository (`Phadc5/golem-tts`) without additional review.
- Reviewers: [Phadc5](https://github.com/Phadc5) (Pedrão_PH). Every
  change proposed by non-committers (for example pull requests) is
  reviewed by the maintainer before it is merged; contributors cannot
  request or approve signing.
- Approvers: [Phadc5](https://github.com/Phadc5) (Pedrão_PH). Every
  signing request is approved manually, one by one, by the maintainer
  after checking the version, the source commit and the SHA-256 of the
  artifact. There is no automatic signing approval.

Committers and reviewers: [Phadc5](https://github.com/Phadc5).
Approvers: [Phadc5](https://github.com/Phadc5).

## Rules

1. Only artifacts built from the public source code of this repository
   (the verifiable GitHub Actions build in `.github/workflows/build.yml`) are signed. Binaries of unknown origin, or built
   outside that verifiable process, are never signed. Upstream
   open-source binaries are not signed with this project's certificate.
2. All team members must use multi-factor authentication for both
   SignPath and GitHub access. No private signing key is stored in this
   repository or on the maintainer's PC; signing is performed by the
   SignPath service under the SignPath Foundation certificate.
3. The update manifest (`atualizacao.json`) keeps publishing the SHA-256
   of each update package, and the application keeps verifying it before
   updating, with or without code signing.
4. The software announces its system changes in the README/installer
   (install folder, Desktop shortcut, and Node.js/ffmpeg via `winget`
   only if missing) and can be uninstalled as described in the README
   and [PRIVACY.md](PRIVACY.md).
5. If a signed file is ever found to be compromised or in violation of
   this policy, distribution of that version stops, the case is
   investigated with the SignPath Foundation, and revocation is
   requested if warranted.

## Privacy policy

See [PRIVACY.md](PRIVACY.md). In short: this program will not transfer
any information to other networked systems unless specifically requested
by the user or the person installing or operating it. The privacy
policies of the third-party services the application connects to at the
user's request are listed in [PRIVACY.md](PRIVACY.md).

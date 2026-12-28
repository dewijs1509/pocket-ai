# Licenties en open-sourcevermeldingen — POCKET AI

POCKET AI is een onafhankelijke fork van **PocketPal AI** (`a-ghorbani/pocketpal-ai`, MIT). De originele copyright- en licentievermeldingen zijn behouden in `LICENSE` en in de bronbestanden. POCKET AI is geen officiële PocketPal- of OpenCode-app.

## Hoofdlicentie

- **POCKET AI-wijzigingen:** MIT (zie `LICENSE`).
- **PocketPal AI (basis):** MIT, Copyright (c) PocketPal AI contributors.

## Directe dependencies van POCKET AI

| Pakket | Versie | Licentie |
| --- | --- | --- |
| `fflate` | 0.8.2 | MIT |
| `isomorphic-git` | 1.46.0 | MIT |
| `@noble/hashes` | 1.8.0 | MIT |

`isomorphic-git` gebruikt daarnaast permissieve transitieve dependencies: `pako` 1.0.11 (MIT AND Zlib), `pify` 4.0.1 (MIT), `diff3` 0.0.3 (MIT), `crc-32` 1.2.2 (Apache-2.0), `ignore` 5.3.2 (MIT), `async-lock` 1.6.0 (MIT), `minimisted` 2.0.1 (MIT), `simple-get` 4.0.1 (MIT) en `clean-git-ref` 2.0.1 (Apache-2.0). `@noble/hashes` heeft geen runtime-dependencies. Alle zijn MIT-compatibel; er is geen GPL/AGPL-code toegevoegd.

## Belangrijke bestaande dependencies (PocketPal)

| Pakket | Versie | Licentie |
| --- | --- | --- |
| `llama.rn` | 0.13.0-rc.11 | MIT |
| `whisper.rn` | 0.7.4 | MIT |
| `mobx` | 6.15.0 | MIT |
| `mobx-react` | 9.2.1 | MIT |
| `@react-navigation/native` | 7.5.1 | MIT |
| `@react-navigation/stack` | 7.12.1 | MIT |
| `react-native-svg` | 15.16.0 | MIT |
| `react-native-linear-gradient` | 2.8.3 | MIT |
| `react-native-share` | 12.2.0 | MIT |
| `react-native-keychain` | 10.0.0 | MIT |
| `@react-native-documents/picker` | 11.0.4 | MIT |
| `react-native-device-info` | 14.1.1 | MIT |
| `@dr.pogodin/react-native-fs` | 2.36.0 | MIT |
| `@pocketpalai/react-native-speech` | 2.11.4 | MIT |

## Technische referenties (geen code overgenomen)

- **OpenCode** (`anomalyco/opencode`) — alleen bestudeerd als inspiratie voor de workflow van de coding-agent. Er is geen OpenCode-code opgenomen en de app is geen OpenCode-runtime.
- **llama.cpp**, **Whisper.cpp**, **Ollama**, **Hugging Face** — gebruikt via bestaande `llama.rn`/`whisper.rn` en de Hugging Face-catalogus; geen broncode gekopieerd.

## Volledige dependencylijst

De volledige lijst met versies en licenties staat in `package.json` en in de `LICENSE`-bestanden van de pakketten in `node_modules`. Nieuwe dependencies moeten MIT-compatibel zijn (MIT, BSD-2/3-clause, Apache-2.0, ISC). GPL/AGPL-pakketten zijn niet toegevoegd.

## Merk en iconen

Het POCKET AI-merk, de P-letter in een violette diamant en de app-iconen in `scripts/app-icon/`, `ios/PocketPal/Images.xcassets/AppIcon.appiconset/` en `android/app/src/main/res/mipmap-*` zijn oorspronkelijk voor deze fork gemaakt en vallen onder de MIT-licentie van het project. De App Store- en Google Play-badges en upstream-merkvermeldingen in `docs/UPSTREAM_README.md` verwijzen naar PocketPal AI en niet naar POCKET AI.

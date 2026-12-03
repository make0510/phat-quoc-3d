# Phật Quốc 3D

[Tiếng Việt](README.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

**Author / project owner: [make0510](https://github.com/make0510).**

A collaborative 3D temple world: build community structures, explore the grounds, complete garden activities, drive vehicles and listen to Buddhist verse paraphrases. PostgreSQL persists world progress; Colyseus coordinates multiplayer sessions.

This public edition uses a **fictional procedural avatar**. Personal photographs, fitted face geometry, expression captures, player databases and private configuration are excluded. The owner's original local game is maintained separately.

## Stack and requirements

TypeScript, Three.js, Vite, Node.js, Colyseus and PostgreSQL 17. Application version **0.4.1**. Use Node **22.12+** (Node 24 recommended), pnpm **11.25.0**, Git and a WebGL2 browser. Network access is required during dependency installation. Playing does not require ElevenLabs or HeyGen credentials.

## Quick start

```sh
git clone https://github.com/make0510/phat-quoc-3d.git
cd phat-quoc-3d
npm install --global pnpm@11.25.0
pnpm install --frozen-lockfile
pnpm run setup
pnpm dev
```

Open **http://localhost:5173**. Setup creates a private `.env` with a random local database password and never overwrites an existing file. Native PostgreSQL listens on `127.0.0.1:55432`; the game server uses `127.0.0.1:2567`. Change `LOCAL_DATABASE_PORT` and `PORT` if another instance already runs. World data stays in `.data/postgres/`; stop with Ctrl+C.

Native PostgreSQL needs a compatible platform binary and a non-root account. Alternatively, run `docker compose up -d` after setup and configure `DATABASE_URL` in your private `.env` using your own database credentials.

## Validation and builds

```sh
pnpm run security:check
pnpm typecheck
pnpm test
pnpm build
pnpm test:integration
pnpm test:publication
pnpm test:migration
```

Integration tests use separate temporary databases. For the production build, configure `DATABASE_URL` then run `pnpm start`. `pnpm app:build` builds the macOS wrapper and requires macOS development tools.

## Contributing and branches

`main` is the tested stable baseline; `dev` is for development. Fork, create a feature branch and open a pull request against `dev`. Only the maintainer can accept changes into the upstream repository. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Ownership

No source-code license has been selected. No additional commercial-use or redistribution license is granted for original project-owned material. Applicable law and GitHub platform terms still apply. Third-party assets retain their own licenses; see [RIGHTS.md](RIGHTS.md), [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [asset provenance](docs/ASSET-RIGHTS.md). This is currently a source-available repository, not an OSI-licensed open-source release.

## Security scope

Localhost is the default. Administrative endpoints are disabled when `ADMIN_TOKEN` is empty. Do not expose the development server or a database directly to the Internet. Public deployment requires a separate review of TLS, authentication, CORS, backups, abuse controls and dependencies. Never put secrets in `VITE_*` variables.

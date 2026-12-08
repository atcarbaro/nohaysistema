# Vuelve Mañana

Ruwal's Spanish-language bureaucracy simulation for desktop browsers. The replayable MVP takes place over five shifts at Mesa de Partes. Decide what to do with bribes and orders from Benavides, pick one of three cards after each shift, pass the Friday audit and pay rent on Sunday. The Archive records each attempt and unlocks more cards for later runs.

## Run locally

Use Node.js 24 and the pnpm version pinned in `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the local address Vite prints. The production build caches the game on localhost or HTTPS after its first successful load. Saves and settings stay in IndexedDB for that browser and origin.

### Windows PowerShell

If the pnpm launcher selects Node.js 16 even though Node.js 24 is installed, use the installed Node executable to launch Vite directly from the project folder:

```powershell
& 'C:\Program Files\nodejs\node.exe' .\node_modules\vite\bin\vite.js --host 127.0.0.1
```

If dependencies are missing, run the pinned pnpm release through the Node.js 24 installation first:

```powershell
$env:Path = 'C:\Program Files\nodejs;' + $env:Path
& 'C:\Program Files\nodejs\npm.cmd' exec --yes --package=pnpm@10.28.1 -- pnpm install --frozen-lockfile
```

## Controls

Drag paper headings to rearrange the desk and use the rotation buttons to turn papers. Use **Cotejar** or Space to select two equivalent fields. With comparison off, select one field to check its regulation. Open the manual with **M**, question a marked finding with **Q**, use **1–4** to stamp and **Enter** to call the next ticket. Buttons expose the same controls to keyboard focus. Turn on the untimed mode in **Ajustes** to close a shift on demand.

## Verification

```sh
pnpm lint
pnpm format:check
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

Set `PLAYWRIGHT_CHANNEL` to `chrome` or `msedge` to use a locally installed browser.

- [Game design](docs/GDD.md)
- [Architecture and design assumptions](docs/ARCHITECTURE.md)
- [Content authoring](docs/CONTENT_GUIDE.md)
- [Implementation status](docs/IMPLEMENTATION_STATUS.md)
- [Art direction and image prompts](docs/ART_DIRECTION.md)
- [Asset notices](docs/ASSET_LICENSES.md)

# Self-hosting with Docker (personal, single user)

**English** · [Tiếng Việt](./self-host.md)

Run the whole app on your own machine from **one file**, `docker-compose.yml`: no `.env`, no account, and files are
stored directly on disk (`./data/files`). For the multi-user version on a VPS (with login), see
[deployment-guide.md](./deployment-guide.md) (in Vietnamese).

> **Security warning: local mode has NO login.** Anyone who can reach the port has full control (view and delete data,
> use your AI key). Compose only opens `127.0.0.1`. **Do not** change it to `0.0.0.0`, do not expose it to your LAN or
> the Internet, and do not put it behind a public reverse proxy or a tunnel (Cloudflare Tunnel, ngrok…). The app also
> rejects unknown Hosts (against DNS rebinding) and write requests from other sites (CSRF), but those are secondary
> layers, not a replacement for a login.

## Requirements

- Docker Engine (Linux) or Docker Desktop / OrbStack (macOS), Compose ≥ 2.17 (`docker compose version`).
  **Linux: Docker Engine ≥ 28.3.3.** Older versions may let machines on the same LAN reach the container directly even
  though the port is only bound to `127.0.0.1` (before 28.0), or expose localhost ports after a firewalld reload
  (CVE-2025-54388, 28.2.0–28.3.2). The app has no login, so the only protection is that the port is open to `127.0.0.1`
  only.
- RAM for Docker: **≥ 10 GB** (12 GB recommended) with the default 2 workers, or **≥ 6 GB** with `MTL_WORKERS=1` (see
  [Workers](#workers)). Docker Desktop gives its VM less RAM than the machine has. On macOS (and Windows with Hyper-V),
  change it in Settings → Resources → Memory. On Windows with WSL 2, see [RAM on Windows](#ram-on-windows-wsl-2). Disk: ~2 GB for the AI models, plus room for your images.
- Internet access: to pull the images, download the models the first time, and call the AI API when translating.
- The **Update now** button needs the Docker socket. **Rootless Docker on Linux** (no `/var/run/docker.sock`): set
  `MTL_DOCKER_SOCK=$XDG_RUNTIME_DIR/docker.sock` or `MTL_UPDATER=0`, otherwise `docker compose up -d` fails with a mount
  error. **Docker Desktop with Enhanced Container Isolation** blocks the updater: update by hand.
- Architecture: `linux/amd64` or `linux/arm64` (Apple Silicon runs the arm64 build). NVIDIA GPUs are not supported yet.
  Windows has not been officially tested (nor have in-app updates on Windows, see [Updating](#updating)).

### RAM on Windows (WSL 2)

With WSL 2, Docker Desktop has no Memory setting, and WSL may only use 50% of the machine's RAM by default: a 16 GB machine
leaves about 8 GB, which is not enough for 2 workers. Pick one:

- **At least 16 GB of RAM: give WSL more.** Run `notepad "$env:USERPROFILE\.wslconfig"`, add the two lines below and save
  (if there is already a `[wsl2]` section, only add the `memory` line):

  ```ini
  [wsl2]
  memory=12GB
  ```

  Then quit Docker Desktop, run `wsl --shutdown` (this stops every running WSL distribution) and open Docker Desktop again.
- **Less RAM: run 1 worker** (Docker still needs ≥ 6 GB). Put `MTL_WORKERS=1` in `.env` as described in
  [Customize](#customize-compose-environment-variables-all-optional), then run `docker compose up -d`.

## Install (3 commands)

Linux / macOS:

```bash
mkdir mtl && cd mtl
curl -fsSLO https://raw.githubusercontent.com/jhin1m/manga-web-translate/main/docker-compose.yml
docker compose up -d
```

Windows (PowerShell): type `curl.exe` exactly as shown and run one line at a time.

```powershell
mkdir mtl
cd mtl
curl.exe -fsSLO https://raw.githubusercontent.com/jhin1m/manga-web-translate/main/docker-compose.yml
docker compose up -d
```

On first start the workers download the models (~1–2 GB, sha256 checked). Follow along with
`docker compose logs -f worker` until each worker prints a line like `mtl-worker … mode=loop threads=…` (2 lines by
default). The web app already opens in the meantime; jobs only run once a worker is ready. The first time, both workers
download the models into `./data/models`: this is safe and only costs double the bandwidth once.

If `docker pull` reports `denied` / `unauthorized`, the GHCR image has not been made public yet (that is up to the
maintainer).

The interface language (English / Vietnamese) follows your browser. To change it, open **Settings** and use **Interface
language** in the left column. New series translate into that language by default, and AI notes are written in it too.

## Add an AI provider (required for translation)

Open <http://localhost:8080> → **Settings → Providers** and add a provider:

1. Pick **Anthropic** (already selected) and paste your API key. The name, the model `claude-haiku-5-5` and the prices
   are filled in for you; to change them, open **Customize name, models and prices**.
2. Click **Add provider**. You don't have to choose models by hand: AI steps left on **Auto** use the first suitable
   model in the order you added them (Translate: the first model; OCR and Proofread: the first model with Vision).

To pin a model, go to **Settings → Pipeline** and use the AI model field of each step (Read text, Translate,
Proofread). "Auto (model name)" shows the model currently in use. Changes save automatically.

With Anthropic, the worker cannot run Sonnet 5.5, Opus 5.5, Fable or Mythos yet, so the form and the API reject those
models.

Text detection, text cleaning and OCR run locally by default: they cost no tokens, and your key is only used for
translation and proofreading. If you choose AI OCR in the pipeline settings, the **OCR** step needs a model with Vision.

**New series default to English as the source language**; the series type only decides the page format. To translate raw
Korean, Japanese or Chinese, pick the language under "From" when you create the series (or later in the series
settings). Page-by-page series with a Japanese or English source are read right to left. Western comics in page format
therefore come out in the wrong order: switching the format to Vertical scroll only applies to chapters uploaded
afterwards, and vertical scroll stitches the images together and slices them again around the text areas.

## Updating

### Check your version

Click the avatar (top right): the last line of the menu reads `MTL v0.3.0`. A build you made yourself, not from a
Release, shows `MTL dev`.

### New version notice

The app asks GitHub whether there is a new version at most once a day, and only when you open the web app. The app
server sends the request, not your browser. It contains only your IP address and the User-Agent `mtl-selfhost`. When
there is a new version, the avatar gets a small dot (it goes away once you open the menu) and the menu shows **New
version vX.Y.Z · See what's new**. The result is remembered for 24 hours; to ask right away, click **Check for updates**
in the menu (from 0.5.0; repeated clicks within 30 seconds return the last result). On older versions, restart the `app`
container (Docker Desktop → Containers → `app` → Restart) and reopen the web app. To stop asking GitHub, set
`MTL_UPDATE_CHECK=0` (the same way as in [Turn off the update button](#turn-off-the-update-button)).

### Update now (from 0.3.0)

When the menu shows a new version, click **Update now**, then **Update**. The app then:

1. Downloads the new version while the app keeps running.
2. Stops the workers (waiting up to 90 seconds for running jobs), backs up the database, migrates it and starts again.
   The app can't be opened during this step.
3. Once the app is on the new version, the page waits for the updater to finish (up to 10 minutes) and reloads itself.

This takes a few minutes, longer on a slow connection. You cannot downgrade. If it fails, the dialog says why; the log is
in `docker logs mtl-local-update`. If the failure happens after the app is already on the new version (the last step),
the dialog says so and points you to the log. Clicking again within 60 seconds shows "An update was just attempted. Wait
a minute and try again."

The button only appears when `MTL_TAG` is not pinned, you use exactly one `docker-compose.yml` (no override file), the
`updater` service is running, and the app can reliably identify the data folder on your machine. Otherwise the menu shows
**How to update** with the commands to run by hand (this includes the case where the app cannot reliably identify the
data folder, code `path_mismatch`: it stops to be safe).

> **Windows**: in-app updates have not been tested on a real Windows machine. If the app can't confirm the path of the
> data folder, the button turns into **How to update** and you update by hand as below.
>
> **Linux**: in-app updates have not been tested on a real Linux machine.

### Security of the update button

- The `updater` service holds the Docker socket, which is equivalent to root / admin access on the machine (on Docker
  Desktop: to the VM and the shared folders). The `app` service (which processes images, ZIPs and fonts) does **not**
  have the socket.
- The updater opens no port. It only talks to `app` over the internal compose network, with a token in
  `data/secrets/updater-token`.
- The updater does exactly one thing: update to a newer official release (a prerelease is only accepted when it equals
  the app's `MTL_UPDATE_TARGET`, meant for the maintainer, and is newer than the running version), using the
  `ghcr.io/jhin1m/mtl*` images and the compose file of that exact tag on GitHub.
- If you don't want it, turn it off (next section).

### Turn off the update button

Put `MTL_UPDATER=0` in a `.env` file next to `docker-compose.yml`, then run `docker compose up -d`. The updater does not
run, the socket is not mounted, and the app does not call the updater. The menu still announces new versions (unless you
turned off `MTL_UPDATE_CHECK`) and shows the manual update commands.

To create or edit `.env`:

- Windows: run `notepad .env`, add the line `MTL_UPDATER=0` and save. Don't use `>` or `Out-File` in PowerShell: the file
  is saved as UTF-16 and Compose misreads it.
- Linux / macOS: `echo MTL_UPDATER=0 >> .env`.

### Update by hand

Use this when the updater is off, `MTL_TAG` is pinned, or your version has no updater yet. Run it in the folder that
contains `docker-compose.yml`.

Windows (PowerShell): type `curl.exe` exactly as shown and run one line at a time.

```powershell
curl.exe -fsSLO https://raw.githubusercontent.com/jhin1m/manga-web-translate/main/docker-compose.yml
docker compose pull
docker compose up -d
```

Linux / macOS:

```bash
curl -fsSLO https://raw.githubusercontent.com/jhin1m/manga-web-translate/main/docker-compose.yml
docker compose pull && docker compose up -d
```

The `curl` command downloads `docker-compose.yml` again because a new version may change that file too (for example, to
add the second worker). `pull` only fetches new images. The old file is overwritten, so don't edit it directly: customize
through environment variables or a `.env` file next to it (see below).

### First update from 0.2.0 or older

Those versions have no updater, so update by hand **once**:

```powershell
cd "C:\path\to\your\mtl-folder"
curl.exe -fsSLO https://raw.githubusercontent.com/jhin1m/manga-web-translate/main/docker-compose.yml
docker compose pull
docker compose up -d
docker compose ps
```

`docker compose ps` must list a running `updater` service. After that, use the button in the app. (Linux / macOS: use the
bash block above, then `docker compose ps`.)

### Update order and pinning a version

During an update (by hand or in the app), compose stops `jobs` + `worker` **before** recreating `app`, waits until `app`
has backed up the database and migrated it (healthy), and only then starts those two services again, so old code never
runs on the new schema (`depends_on … restart: true` in the compose file). For jobs in progress, the worker waits up to
90s for them to finish; after that the job is marked with an `internal` error (the server runs it again if it has
attempts left). Stopping the workers can therefore take up to ~100s. Only upgrades are supported, **not downgrades** (a
migrated database does not work with old code; to go back, restore the backup taken before the upgrade, see below).

To pin a version instead of `latest`: `MTL_TAG=1.2.3 docker compose up -d` (or put `MTL_TAG=1.2.3` in the `.env` file next
to `docker-compose.yml` so you don't have to type it again). On Windows, use the `.env` file (see
[Customize](#customize-compose-environment-variables-all-optional)). While a version is pinned the app hides **Update now** and only shows
the manual commands; to get the button back, remove the `MTL_TAG` line from `.env`.

## Customize (compose environment variables, all optional)

> **Windows**: the commands in this guide that look like `NAME=value docker compose …` only work in bash / zsh; PowerShell
> reports an error. Put the variable in a `.env` file next to `docker-compose.yml` instead: run `notepad .env`, add one line
> per variable (e.g. `MTL_WORKERS=1` or `MTL_PORT=9090`), save, then run `docker compose up -d`. To go back to the default,
> delete the line and run `docker compose up -d` again. Don't create the file with `>` or `Out-File`. This also works on
> Linux / macOS.

| Variable | Default | Meaning |
|---|---|---|
| `MTL_PORT` | `8080` | Port on your machine (always bound to `127.0.0.1`). If it is taken, change it, e.g. `MTL_PORT=9090 docker compose up -d` |
| `MTL_TAG` | `latest` | Image version |
| `MTL_ALLOWED_HOSTS` | (empty) | Extra host names (csv) allowed to call the API; only needed when a worker runs outside compose (see below) |
| `MTL_SKIP_BOOT_BACKUP` | (empty) | `1` = skip the database backup when `app` starts; only for when a `pg_dump` error blocks the app (see Troubleshooting) |
| `MTL_WORKERS` | `2` | Number of workers; each runs one job at a time and needs ~4.6 GB of RAM. Weaker machine → `MTL_WORKERS=1 docker compose up -d` (see [Workers](#workers)) |
| `MTL_THREADS` | (empty) | Text cleaning + OCR threads for **each** worker. Empty = CPU cores divided evenly by `MTL_WORKERS` |
| `MTL_UPDATE_CHECK` | `1` | `0` = don't ask GitHub about new versions (see [New version notice](#new-version-notice)) |
| `MTL_UPDATER` | `1` | Accepts only `0` or `1` (`false` / `no` make `docker compose` fail). `0` = don't run the `updater` service or mount the Docker socket (see [Turn off the update button](#turn-off-the-update-button)) |
| `MTL_DOCKER_SOCK` | `/var/run/docker.sock` | Path of the Docker socket mounted into `updater`. Rootless Docker: `$XDG_RUNTIME_DIR/docker.sock` |

Variables inside the image (already set by the compose file / image; you only need them when running by hand or in dev):

| Variable | Value in the image | Notes |
|---|---|---|
| `MTL_LOCAL_MODE` | `1` | Turns on local mode: no login, the local user is an admin, secrets are generated, files are stored on disk |
| `MTL_DATA_DIR` | `/data` | Root of `secrets/`, `files/`, `backups/`, `worker/`. The image sets `/data`; dev outside Docker leaves it unset = `<repo root>/.data` |
| `API_PORT` | `8080` | Local mode defaults to 8080 (the VPS version to 8787) |
| `SPA_DIR` | `/app/apps/web/dist` | The API also serves the built web app |
| `MTL_VERSION` | version number of the tag (`dev` for manual builds) | Version shown in the account menu; `dev` never asks GitHub |

## Data (`./data`, next to `docker-compose.yml`)

| Folder | Contents |
|---|---|
| `postgres/` | Postgres 17 database |
| `files/` | Original images, processed pages, exported ZIP / CBZ files (exports are deleted after 7 days) |
| `secrets/` | `better-auth-secret`, `secrets-key` (generated on first start, mode 600). **If you lose `secrets-key`, no saved AI key can be decrypted** → enter them again in Settings |
| `backups/` | Database dumps made automatically every time `app` starts |
| `worker/` | Worker token (written by the app, read-only for the workers) |
| `models/` | AI models downloaded by the workers (can be downloaded again, no backup needed) |

To back up, stop the app and copy the whole `./data` folder (you can leave out `models/`).

Linux / macOS:

```bash
docker compose stop
sudo cp -a data /somewhere/else/mtl-data-$(date +%F)    # Linux needs sudo: postgres/files/secrets/backups are all 0700
docker compose start
```

Windows (PowerShell), one line at a time. The copy lands next to your install folder with the date in its name; copy it to
another drive afterwards:

```powershell
docker compose stop
Copy-Item -Recurse -Force data "..\mtl-data-$(Get-Date -Format yyyy-MM-dd)"
docker compose start
```

## Automatic database backups + restore

Every time `app` starts (except the first time, when the database is empty) it creates
`data/backups/mtl-<UTC>-m<N>.dump` (`N` = number of applied migrations). It keeps the 5 newest dumps **plus** the newest
dump of each of the last 3 schema versions, so many restarts after an upgrade don't delete the pre-upgrade dump. If a
migration fails during an upgrade, `app` keeps restarting and the backup it just made is still there. If the image is
older than the database, `app` stops before backing up (it does not create a new dump on every restart).

To restore (replace `<file>` with the name of the dump).

Linux / macOS:

```bash
sudo ls -l data/backups          # pick a dump
docker compose stop app jobs worker
sudo cat data/backups/<file>.dump | docker compose exec -T postgres pg_restore --clean --if-exists --create -U mtl -d postgres
docker compose up -d
```

Windows (PowerShell), one line at a time. Don't use `cat … | docker compose exec`: PowerShell corrupts binary files.

```powershell
dir data\backups
docker compose stop app jobs worker
docker compose cp "data/backups/<file>.dump" postgres:/tmp/restore.dump
docker compose exec postgres pg_restore --clean --if-exists --create -U mtl -d postgres /tmp/restore.dump
docker compose exec postgres rm /tmp/restore.dump
docker compose up -d
```

`data/backups` (and `data/files`, `data/secrets`) have mode 700 and belong to uid 1000, which keeps other users of the
machine out. On Linux every command that reads them (`ls`, `cat`, `cp`) needs `sudo` unless your user is uid 1000; on
macOS (Docker Desktop) leave out `sudo`. `--create -d postgres` drops the `mtl` database completely and
recreates it from the dump. This is necessary when restoring a dump older than the current schema (with `--clean` alone,
tables from newer migrations stay behind and the next upgrade fails to migrate). Stop `app jobs worker` first (a database
with open connections can't be dropped).

To go back to an older version after a failed upgrade: restore the dump created while the old version was still running
(`m<N>` no higher than the old version's number of migrations) **and** pin `MTL_TAG=<old version>` before `up -d`. If you
pin the old version but forget to restore, `app` refuses to start (see Troubleshooting) instead of running old code on
the new schema. Database backups don't include images (`files/`); migrations don't touch images.

Postgres is pinned to major version 17. Moving to a new major version (18…) is a separate procedure (dump → change image
→ restore) and does not happen automatically.

## Workers

- The workers in the compose file use the `anthropic` provider; the key comes from Settings → Providers (stored encrypted
  in the database).
- **2 workers by default**: each worker runs one job at a time, so 2 jobs run in parallel. When several chapters are
  waiting, the 2 workers process 2 chapters at once, one each; the 3rd chapter starts when one of those two has no pages
  left waiting. If only one chapter is waiting, both workers work on it. The trade-off: with several chapters waiting, the
  one uploaded first takes about twice as long as it would with both workers, while the total time for all chapters stays
  the same. Exports, repeated cleaning of a page and OCR of a selected area go first, as soon as a worker finishes its
  current job.
  - `MTL_WORKERS=1`: chapters normally run one after another, in upload order.
  - Text cleaning + OCR run on the CPU, and the two workers share the cores (the log prints `threads=`). How much faster
    this is depends on the machine. On the machine we measured (arm64, 12 cores), text cleaning was ~2 times faster than
    with 1 worker. Machines with few cores gain less.
  - RAM: each worker loads its own models and peaks at ~4.6 GB, plus up to ~0.7 GB for the app + database (measured on
    arm64, 12 cores; ~9.8 GB in total, not counting what the Docker VM itself uses). If Docker has less than ~10 GB →
    `MTL_WORKERS=1 docker compose up -d` (needs ~6 GB). Put `MTL_WORKERS=1` in the `.env` file next to
    `docker-compose.yml` so you don't have to type it again.
  - Change the number of workers with `MTL_WORKERS`, not with `docker compose up --scale worker=N`. `--scale` doesn't
    change how threads are divided, so the workers compete for cores: slower, but nothing breaks.
  - Translating two chapters at once doubles the number of requests to the AI API, so rate limits (429) are more likely.
    When errors pile up, the server pauses that provider for 2 minutes and then continues; you don't need to do anything.
- **Queued chapters**: a chapter no worker has picked up yet shows "Queued" (with the number of chapters running) and
  starts by itself when a worker is free. "Waiting for a worker" means no worker has been seen in the last 3 minutes (on
  first start they are still downloading models, or they have stopped): check `docker compose logs -f worker`.
- **Worker token no longer valid**: the workers keep restarting. The worker log shows
  `token worker không hợp lệ hoặc đã bị thu hồi` (the API rejected the token), or a line starting with `token:` (the file
  `data/worker/token` is missing, empty, or has the wrong permissions or owner). The app manages this token itself; there
  is nothing for it in Settings. `app` only checks it and creates a new one when it starts → run
  `docker compose restart app worker`.
- **Workers outside compose**: the API rejects unknown Hosts. A worker running directly on the machine that calls
  `http://localhost:8080` needs nothing extra. A worker in another container that uses a different host name (e.g.
  `host.docker.internal`) needs that name in `MTL_ALLOWED_HOSTS` (e.g.
  `MTL_ALLOWED_HOSTS=host.docker.internal docker compose up -d`). Without it the worker gets 403, treats it as a temporary
  error and silently retries. The token is in `data/worker/token` (mode 600, owned by uid 1000; a worker running directly
  on Linux must run as uid 1000, or copy the token to a file of your own user:
  `sudo cat data/worker/token > ~/.mtl-token && chmod 600 ~/.mtl-token`). The port is only bound to `127.0.0.1`, so other
  machines can't call it.

## Uninstall

```bash
docker compose down --rmi all  # stop + remove the compose containers and images, keep ./data
docker rm -f mtl-local-update  # the container that runs updates is outside compose, so `down` leaves it (fails if you never updated in the app: ignore it)
sudo rm -rf data               # delete all data (cannot be undone); Linux needs sudo because of data/postgres
```

## Troubleshooting

- **View logs**: `docker compose logs -f app` (or `jobs`, `worker`, `postgres`); status: `docker compose ps`.
- **Translation fails partway** (e.g. 25 of 50 pages): later batches keep running, and at the end the chapter shows "N
  pages failed". Click **Retry N failed pages** at the top right: only the failed pages run again, finished pages stay as
  they are. Hover over the red chip to see the cause; for an API key error, fix the key in Settings first. Overload / 429
  errors from the AI provider are retried automatically (the page shows "Waiting on AI"); you don't need to click
  anything.
- **Port 8080 is taken** (`port is already allocated`, or the page that opens isn't the app):
  `MTL_PORT=9090 docker compose up -d`.
- **Permission error on `./data`** (Linux, `permission denied`): the containers `chown` their own folders to uid 1000 when
  they start. If you created the folders by hand as another user:
  `sudo chown -R 1000:1000 data/files data/secrets data/backups data/worker data/models` (don't touch `data/postgres`, it
  belongs to the Postgres user).
- **`app` is not healthy and the log shows a `pg_dump` error**: the app stops on purpose (it won't migrate without a
  backup). Look for the cause in the log; if you need it running urgently, use
  `MTL_SKIP_BOOT_BACKUP=1 docker compose up -d app` (and drop the variable afterwards).
- **`app` keeps restarting and the log says `DB đã ở schema m<X>, mới hơn bản app đang chạy`** (the database schema is
  newer than the running app): you are running an image older than the one that migrated the database (an old `MTL_TAG`
  pin, or an old version pulled by mistake). Your data has not been touched. Go back to the newer version (remove
  `MTL_TAG`, then `docker compose pull && docker compose up -d`), or restore a dump from the old version (see
  [Automatic database backups + restore](#automatic-database-backups--restore)) before `up -d`.
- **Workers keep restarting**: check `docker compose logs worker`. Failed model downloads (network) are retried
  automatically. The line `token worker không hợp lệ hoặc đã bị thu hồi`, or a line starting with `token:`, is a token
  problem (see [Workers](#workers)).
- **A worker restarts in the middle of a job** (the log prints the `mtl-worker … mode=loop` line again while a job is
  running, and `docker compose ps` may show `Restarting (137)`): usually it ran out of RAM and was OOM-killed. Give Docker
  more RAM or run one worker: `MTL_WORKERS=1 docker compose up -d`. On Windows, see
  [RAM on Windows](#ram-on-windows-wsl-2).
- **The web app says "Can't reach the server"**: `app` is not ready yet (it is migrating on first start or after an
  update). Wait, then click Retry.
- **Bubbles with only punctuation (`...!`) were wiped blank on pages processed earlier**: newer versions keep the original
  image for areas without letters or digits, but old pages need a **Rescan page** for this to apply.
- **An in-app update reports an error**: check `docker logs mtl-local-update`. If it failed before the restart step
  (download, checks), the app is still on the old version and `docker-compose.yml` has not changed: check your network and
  try again. If it failed after that step, `docker-compose.yml` is already the new version (the old one is in
  `docker-compose.yml.bak`, with the original file's owner and permissions). In that case run `docker compose up -d`, look
  at `docker compose logs app`, and read
  [Automatic database backups + restore](#automatic-database-backups--restore).
- **The menu says it can't update in the app** (the button is **How to update**, with a one-line reason): this install has
  no `updater` (old compose file, or `MTL_UPDATER=0`) / `updater` can't reach Docker (rootless: set `MTL_DOCKER_SOCK`) /
  `MTL_TAG` is pinned / you use a custom compose file or an override file / the app can't reliably identify the data folder
  (it stops to be safe) / Docker is too old. In every case: [update by hand](#update-by-hand).
- **After an in-app update, `docker compose up -d` recreates the containers**: this is normal, your data doesn't change.
- **`403` when opening the app by IP or machine name**: only `localhost` / `127.0.0.1` are allowed (against DNS rebinding).
  Open <http://localhost:8080> exactly.

## For the maintainer

1. Merge into `main` (the install and manual update links point to `docker-compose.yml` on `main`). Users download this
   file whenever they update, even while pinned to an old `MTL_TAG` → only merge compose changes together with a release
   tag that has a matching image, and keep the compose file working with older images (only add new variables, never make
   them required).
2. Write `docs/releases/vX.Y.Z.md` (first line `# vX.Y.Z — title`; it becomes the Release title) **before** pushing the
   official tag. If the file is missing, the Release uses generated notes (the `test` job prints a warning).
3. Push a prerelease tag, e.g. `git tag v0.3.0-rc.1 && git push origin v0.3.0-rc.1` → `release.yml` runs the tests and
   builds `ghcr.io/jhin1m/mtl:0.3.0-rc.1` and `ghcr.io/jhin1m/mtl-worker:0.3.0-rc.1`. Prereleases don't get `latest` and
   don't create a GitHub Release.
4. The first time an image exists: GitHub → Packages → `mtl` and `mtl-worker` → Package settings → change visibility to
   **Public** (private by default, so users' `pull` would report `denied`).
5. Test on a clean machine: `MTL_TAG=0.3.0-rc.1 docker compose up -d`, or `infra/selfhost-smoke.sh` with the rc image.
   Test the in-app update between two rc versions: `FROM=0.3.0-rc.1 TO=0.3.0-rc.2 infra/selfhost-update-smoke.sh` (the
   script sets `MTL_UPDATE_TARGET`, a maintainer-only variable that replaces the GitHub answer and allows a prerelease
   target; both tags must already be pushed; full usage is at the top of the script). If you changed the updater, the
   compose file or the entrypoint, test on Windows too.
6. Push the official tag `vX.Y.Z`. The workflow runs test → build images → promote (tags `X.Y` + `latest`) → create the
   GitHub Release, in that order. The Release is created only after promote, so users see the notice once `:latest` is
   ready.
7. If the compose file gains a variable, add it to the updater's variable restore table
   (`apps/api/src/updater/compose-vars.ts`); the `updater-compose-vars` test fails if you forget.
8. The "Update now" button refuses on purpose, before changing anything, when the new compose file:
   - adds, changes or removes a bind under `./data` of an existing service (checked both ways) → `path_mismatch`,
   - removes or renames a running service (a running service that is missing from the new file) → `invalid_compose`.

   Such a release must say in `docs/releases/vX.Y.Z.md` that it needs a manual update (commands in
   [Updating](#updating)). If it removes or renames a service, the `up` command in the notes must be
   `docker compose up -d --remove-orphans`; otherwise the old container keeps running the old image on a migrated
   database, and every later click on the button keeps reporting `invalid_compose`.

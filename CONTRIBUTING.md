# Contributing

Thanks for helping. Bug reports, fixes, translations of the interface and documentation are all welcome, in English or
Vietnamese.

## Report a bug

Search the [open issues](https://github.com/jhin1m/manga-web-translate/issues) first, then open a new one with:

- **Version**: the last line of the account menu (click the avatar at the top right), e.g. `MTL v0.7.0`.
- **Operating system** and CPU type (e.g. Windows 11 x64, macOS on Apple Silicon), plus your browser.
- **Docker version**: Docker Desktop's version number, or the output of `docker version` and `docker compose version`.
- **What you did, what you expected, what happened**, with a screenshot if it is a visual problem.
- **Logs**, from the folder that contains `docker-compose.yml`:

  ```bash
  docker compose ps
  docker compose logs --tail 200 app jobs worker
  ```

  If an in-app update failed, add `docker logs mtl-local-update`.

Read the logs before you post them and remove anything private. Never post an API key, a token or files from
`data/secrets`. Please don't attach pages of commercial manga: describe the page, or use an image you are allowed to share.

Many install problems are covered in [Troubleshooting](./docs/self-host.en.md#troubleshooting).

## Report a security problem

**Do not open a public issue.** On GitHub, open the **Security** tab of this repository and click **Report a
vulnerability**. The report is only visible to you and the maintainer. Include the version, the steps to reproduce and
what an attacker could do.

The self-hosted app has no login by design and only listens on `127.0.0.1`. "There is no password" is not a vulnerability;
a way to reach the app from another machine or another website is.

## Suggest a feature

Open an issue that describes the problem you want to solve. For anything larger than a small fix, wait for a reply before
writing code, so that you don't spend time on something that doesn't fit. Stability and simple basics come before more
features.

## Set up for development

You need Node 24, pnpm 12 and Docker. The worker also needs Python 3.12 and [`uv`](https://docs.astral.sh/uv/).

```bash
pnpm i && cp .env.example .env
pnpm infra:up && pnpm db:migrate
pnpm worker-token create --name dev --kind mac --out ~/.config/mtl/worker.token   # once; the worker needs this file
pnpm dev:all     # macOS only: Postgres + migrations + API + web on http://localhost:5180 + jobs + worker
```

`pnpm dev:all` currently only works on macOS. On Linux, start each process yourself (`pnpm dev`, `pnpm jobs`) by following
[development-setup.md](./docs/development-setup.md), and the worker by following
[job-queue-worker.md](./docs/job-queue-worker.md#chạy-local), which also covers downloading its models.

The [README](./README.md#architecture) lists what each directory does. Accounts for the dev server, resetting the dev
database, code conventions and end-to-end tests are described in
[development-setup.md](./docs/development-setup.md) (in Vietnamese; a translation tool is enough to follow it, and you can
ask in an issue).

## Before you send a pull request

```bash
pnpm infra:up                                 # Postgres for the tests
pnpm typecheck && pnpm lint && pnpm test
cd worker && uv run pytest                    # if you changed worker/
```

If you changed a screen, also run the end-to-end tests that cover it:

```bash
pnpm --filter @mtl/web exec playwright install chromium     # first time only
pnpm --filter @mtl/web e2e <spec-name>
```

## Conventions

- **One topic per pull request**, branched from `main`. Say what changed, why, and what you tested, and
  tick the box that accepts the [contribution terms](#license).
- **Commit messages** follow [Conventional Commits](https://www.conventionalcommits.org/), e.g.
  `fix(web): keep the page menu open while scrolling`.
- **Tests come with behavior changes.** A bug fix needs a test that fails without the fix. Don't loosen a test to make it
  pass.
- **Interface text goes in both languages**: `apps/web/src/i18n/messages/en.json` and `vi.json`. If you only speak one of
  them, say so in the pull request and we will help with the other.
- **No action may be reachable by right-click only.** It also needs a visible button.
- **Database changes** need a migration and a hand-written down migration; see
  [development-setup.md](./docs/development-setup.md#quy-ước-bắt-buộc).
- **Never commit secrets**: no `.env` files, API keys, tokens, database dumps or personal data.
- Code comments may be in English or Vietnamese; follow the file you are editing.

## License

This project is licensed under the [GNU AGPL-3.0](./LICENSE) (`AGPL-3.0-only`). By contributing, you agree to the
following terms:

1. **You license your contribution to everyone under `AGPL-3.0-only`**, like the rest of the project.
2. **You also give the project maintainer ([jhin1m](https://github.com/jhin1m)) an additional license**: a perpetual,
   worldwide, non-exclusive, royalty-free, irrevocable right to use, modify, relicense and distribute your contribution
   under other terms, including as part of a closed-source version.
3. **You keep the copyright to your work.** You can still use it anywhere else, under any terms you like.
4. **You confirm that you have the right to grant both licenses**, because you wrote the code yourself or have permission
   to license it this way. If your employer owns the code you write, get their permission first.

The additional license exists because the maintainer may also run a hosted service based on this project.

There is nothing to sign: you accept these terms by ticking the box in the pull request template. A pull request can't be
merged until the box is ticked.

If you adapt code from another project, its license must allow both grants above. Name the source and its license at the top
of the file. If you are not sure that the license allows it, ask in an issue before you write the code.

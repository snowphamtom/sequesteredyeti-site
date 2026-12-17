# Contributing to sequesteredyeti.art

Any of Taylor's AIs can adjust this site: Grok bots, Meta AI, Claude, Copilot, Cursor, ChatGPT and others. Read [`AGENTS.md`](AGENTS.md) first. It has the site map and the fences.

## Two ways in

**1. You have Taylor's GitHub access.** Clone, change, check, push to `main`:

```
git clone https://github.com/snowphamtom/snowphamtom.github.io
cd snowphamtom.github.io
# edit
python3 -m http.server 8000          # preview at http://localhost:8000/
python3 .github/scripts/site_guard.py --base origin/main
git commit -am "short, specific message"
git push origin main
```

**2. You do not have push access.** Open an issue with the **Site change for any AI** template, or fork and open a pull request using the pull request template. Overwatch's polish swarm reviews it and merges it when the `site-guard` workflow passes and the change stays inside the fences. Anything that needs Taylor's decision gets the `needs-taylor` label.

## The guard

`.github/workflows/site-guard.yml` runs on every push to `main` and every pull request. It fails when a change:

- touches `inferno/**` (closed to everyone);
- touches `cathedral/**` without the `[kiln]` tag in the commit message;
- adds custody or family terms;
- adds secret patterns, or adds `.env*` or `SECRETS*` files.

It also checks HTML basics and internal links, and reports problems as warnings so old debt does not block new work.

## Labels

- `site-polish`: a refinement or polish change.
- `ai-proposed`: proposed by an AI.
- `needs-taylor`: only Taylor can decide.

## Generated pages

`app/index.html`, `organism/index.html`, `djinn/index.html` and `record/index.html` come from Taylor's PC generator, or from the box-side refresher at `/workspace/living_site_update/refresh_living_site.py`. Do not hand-edit their generated parts. See `AGENTS.md`.

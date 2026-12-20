# Profile dashboard setup

The profile is a collection of animated, self-contained SVG images. Each has a dark and light version and a static completed state for visitors who prefer reduced motion. GitHub chooses the image through `<picture>`; the SVGs have no scripts, external links, or external assets. `README.md`, `profile/cards/`, and `profile/preview.html` are generated rather than hand-edited.

## Edit and preview

1. Install Node.js 22 or newer and run `npm ci` from the repository root.
2. Change profile text, technologies, featured projects and social destinations in [`config.json`](config.json). Use an HTTPS URL, `mailto:address@example.com`, or `null` to leave a tile visibly inactive. Instagram is unset intentionally. Public email and LinkedIn come from the portfolio.
3. Run `npm run render`, then `npm test`. Open [`preview.html`](preview.html) directly or run `npm run preview` and visit `http://127.0.0.1:4173/`. The **System**, **Dark** and **Light** links switch the preview without changing your OS settings.

The original [`avatar.jpg`](avatar.jpg) is copied byte-for-byte from the [portfolio's static hero fallback](https://github.com/Hamadellah/othmaneportfolio/blob/8127c89a02a8e2eebc5036aa5d56139d654dd530/public/portrait.jpg). Sharp crops and samples it into 40 by 40 squares. Don’t edit the source portfolio to replace it; update this repository’s image and provenance in `config.json`. Embedded JetBrains Mono subsets are covered by the [SIL Open Font License](JETBRAINS-MONO-LICENSE.txt). Tech marks use Simple Icons when available and text otherwise.

## Refresh the public snapshot

`npm run fetch` reads `GITHUB_TOKEN` (or the GitHub CLI's existing `GH_TOKEN` environment variable). The token is only used for GitHub GraphQL and is never written to generated files. If already signed in to `gh`, you can load the token without printing it:

```powershell
$env:GITHUB_TOKEN = gh auth token
npm run fetch
Remove-Item Env:\GITHUB_TOKEN
```

```bash
GITHUB_TOKEN="$(gh auth token)" npm run fetch
```

After a successful refresh, run `npm run render` again. Each snapshot has an explicit UTC through-date: it is not live. A failed fetch exits nonzero and leaves the verified snapshot untouched, so the displayed date remains the date actually verified. Without a snapshot, cards show unavailable, not fictional statistics.

| Card | What the numbers mean |
| --- | --- |
| Counters | Repositories and received stars across accessible owned public repos (including public forks), and the public follower count on the snapshot date. GitHub may count a repository it has blocked access to in the profile total; such repositories are excluded here. Commits, opened PRs and opened issues are GitHub-counted contributions to public repos, not lifetime totals or raw Git history. Activity queries cover the displayed 365 UTC days in four slices; the fetch fails rather than publishing when GitHub's per-slice 100-repository cap may have truncated a result. |
| Calendar | 365 UTC date cells from GitHub's anonymous public profile calendar, including today's partial count. It may include anonymized private activity if the owner publishes it on GitHub. Streaks are bounded by the displayed window; today may still be empty, and the outline marks the most recent longest run in a tie. GitHub's calendar eligibility rules and the anonymous profile view can differ from the three activity counters. |
| Languages | GitHub Linguist byte totals across owned public repos. Repositories and languages are paginated. Legend percentages show byte share to two decimal places; largest-remainder allocation makes the 1%-per-cell grid sum to 100 cells. Languages can have a nonzero byte share but zero allocated cells. |
| Projects | Never generates a link for a repo outside the verified public list. Config entries are priorities, listed in order, with a shared group to avoid featuring Industria twice. If HORA is not public, a verified public project takes its place. Names, primary languages, and stars come from GitHub; project summaries and tags may be supplied in config. |

## Publish after reviewing

Review the local diff and preview, then commit the intended files, push them yourself and merge the reviewed changes into the default branch when ready. Nothing in `npm run fetch`, `npm run render`, or `npm run preview` publishes to GitHub. The terminal sign-off displayed in the footer is decorative.

After you publish the workflow to `main`, it runs daily, on manual dispatch, and on dashboard configuration or generator changes. It attempts read requests with the built-in repository-scoped `GITHUB_TOKEN` unless you set an Actions repository secret named `PROFILE_READ_TOKEN`. The built-in installation token can be denied cross-repository profile data or return a narrower view than a user token; the job fails before rendering if GitHub returns an error or GraphQL omits an accessible public repository. If needed, set `PROFILE_READ_TOKEN` to a user token that can read the target's public GraphQL data (a classic PAT with only public access, no private `repo` scope, is sufficient in typical setups). Prefer a token with no access beyond public data. The workflow uses the built-in token with `contents: write` to push only actual generated changes. Repository rules must allow that bot push; a protected branch that disallows it will produce a failed workflow rather than bypass protections.

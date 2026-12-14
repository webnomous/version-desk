![Version Desk compares Astro 7.5.1 with the fourth of ten releases](cover.svg)

# Version Desk

If a project publishes several packages from one repository, its newest GitHub release can have very little to do with your dependency. Version Desk compares each npm version with several recent release tags and shows exactly what matched.

[Open the eight-package report](https://webnomous-covers.netlify.app/version-desk) · [Read the Markdown brief](example.md) · [See the input data](example.json)

**Disclosure.** Webnomous built this open-source demo for the [AgentAPIGate developer bounty](https://agentapigate.ai/bounties). We are applying for $25 in API credits. This [AgentAPIGate referral link](https://agentapigate.ai/?utm_source=bounty_webnomous) tracks visits and could earn us additional compensation if we qualify. The report opens without an account.

## Try it offline

Download this repository, then open `index.html`. Pick **astro**. The first tag belongs to a plugin. The fourth one matches `astro@7.5.1`. Choose **Check tags** to see two other packages from the same repository whose versions were absent from the ten records returned. You can follow their source links to investigate.

**Save brief** exports the whole snapshot, including any packages hidden by a filter. **Open report** accepts a local JSON file and replaces the current view only after validation. No file leaves the browser. The links to external sources open when you select them.

Rebuild the example using Node.js 22 or newer. No package manager or dependencies required. Output paths must be new.

```sh
node --test test.mjs
node desk.mjs open example.json report.html
node desk.mjs brief example.json notes.md
```

## Collect current records

First request the current USD estimate. The quote command makes three keyless calls to AgentAPIGate, sending the endpoint IDs and the number of packages. It does not send the package names.

```sh
node desk.mjs quote prettier vite
```

For a live collection, use a local secret manager to provide an AgentAPIGate key in `AAG_KEY`. The collector is deliberately limited to a developer account with promotional credit and zero deposited USD. Use a scoped key with a low cap when available. Keep auto-recharge off. Never put a key in an HTML file.

```sh
node desk.mjs collect fresh.json --max-usd 0.003 prettier vite
node desk.mjs open fresh.json fresh.html
```

Collection sends the package names and repository names to the gateway. Use only public names. A run accepts 1 to 16 distinct npm packages, including scoped names like `@astrojs/react`. Each run checks current quotes, promotional eligibility, the permitted request rate and available balance. The ceiling you set may be at most $0.10. The quote is an estimate. A price change after the check could increase the cost of the call already in flight. If the observed charge exceeds the quote, further calls stop.

## The three API calls

| Path on api.agentapigate.ai | Input | Information kept |
| --- | --- | --- |
| `GET /v1/registry/npm/package` | Public package name | Name, version, GitHub repository pair |
| `GET /v1/registry/npm/downloads` | Same name and `last-month` | Count and inclusive dates |
| `GET /v1/github/repo/releases` | The owner and repository from the first result | Tags and UTC update times |

The last call is skipped if there is no supported GitHub repository URL. The code requests up to 12 tags. It handles shorter results. The public report omits raw responses, release prose, contributor details and account information.

The [example run](run.txt) combined six packages and two more collected on 14 December 2026 between 04:23 and 04:25 UTC. All 24 data requests returned HTTP 200. Their reported cost totaled $0.012 in promotional credit. There were six matches. The example is frozen so the tests and report are reproducible.

## How to interpret a match

- The matching rules compare exact strings. A full or short package name followed by `@`, `-` or `/` and the version takes precedence. A `v` before the version is allowed. The fallback is the version with or without `v`.
- **Tag found** means a name matched. Short names or bare versions can coincide across packages in a shared repository. Confirm the release in context before relying on it.
- **Review tags** can indicate naming differences, a short sample, a repository move or a project that publishes without GitHub releases.
- Dates are updates to release records. Later edits can move those dates. The chart groups them into 41 intervals and uses logarithmic height for multiple records. The dot marks the group containing the match.
- Download counts cover all versions of a single package, including automated requests. They cannot measure users or adoption of a specific release.

## Source and license

`core.mjs` holds matching, validation and Markdown output. `collect.mjs` handles gateway access. `render.mjs` makes a standalone HTML file from the layout, CSS, browser code, local typefaces and an allowlisted snapshot. The command line and browser share the same matching code.

Built with Codex for Webnomous, LLC. The original software is [MIT licensed](LICENSE). Geist and Newsreader use the SIL Open Font License in [fonts](fonts). The Webnomous name and logo identify the publisher. No trademark rights are granted. Package names and registry data belong to their respective sources.

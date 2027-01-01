# Maré

[Português](README.pt-BR.md)

A Firefox and Zen extension that automatically tracks how long you listen to English on YouTube. The interface is in Brazilian Portuguese, and all data stays in your browser.

![Maré dashboard with fictional data](docs/img/painel.png)

<img src="docs/img/popup.png" width="320" alt="Popup showing that the current video is being counted">

## The interesting part: what language is playing?

The obvious answer is YouTube's automatic captions. It breaks on dubbed videos: a Portuguese video with auto-dubbing also carries an English caption track, so it would count as English.

Maré checks, in order:

1. The **audio track actually playing**, as reported by the player.
2. The automatic captions, only if the track has no language and there is exactly one caption language.
3. Your own rule for the channel. If nothing is known, it does not count.

## What counts

- Real time, not video time: 15 minutes at 1.5x is 10 minutes.
- Only while playing with sound. Paused, muted, buffering and ads are ignored.
- Background tabs count. Two tabs playing at once are never counted twice.

The dashboard shows totals, a 26-week activity map, hours per day, recent months, streak and top channels. You can fix or delete entries, and export or import a JSON backup.

## Privacy and security

- No server, analytics or external libraries.
- One permission (`storage`) and access to `www.youtube.com` only.
- Page text is never rendered as HTML, and imported backups are validated field by field.

## Run it

1. Clone this repository.
2. Open `about:debugging#/runtime/this-firefox` in Firefox 140 or newer.
3. Choose **Load Temporary Add-on** and pick `extensao/manifest.json`.

It is removed when the browser restarts. Export a backup first if you want to keep your data.

## Tests

Requires Node 22 or newer. There are no packages to install.

```bash
npm test                 # language, totals, streak and backup rules
npm run test:navegador   # drives a real browser on YouTube, takes a few minutes
```

The browser tests depend on live YouTube, so long ads can make one of them fail. Run that part again with `sh testes/todas.sh abas`.

## Structure

| Path | Role |
|---|---|
| `extensao/conteudo.js` | Reads the player once per second |
| `extensao/fundo.js` | Decides which tab counts, and is the only writer |
| `extensao/lib/` | Language and statistics rules, without browser APIs |
| `extensao/painel.*`, `extensao/popup.*` | Dashboard and popup |
| `testes/` | Unit tests and a small WebDriver BiDi driver |

## Known limits

- English and YouTube only. See the [roadmap](ROADMAP.md).
- It relies on YouTube player internals, which can change without notice.
- Videos without speech sometimes have English automatic captions and are counted. Mark the channel as "Nunca contar" (never count).

## How it was made

I defined the requirements and decisions and tested it in my own browser. I used Claude Code to write the code and tests.

[MIT](LICENSE)

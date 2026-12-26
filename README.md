# Whiff Upon a Star 🕯️✨

A sniff-and-guess party game for phones. Everyone smells the 10 numbered, wrapped candles
from the Magic Candle Company "Top 10 Small Candles" pack and drags the park favorite they
think each one smells like onto its number. When everyone has locked in, the host reveals
the answers on every phone at once, with each candle's off-brand label name and a fun title
for every score out of 10.

- **Players:** `https://candles.anglinvibes.app/`
- **Host:** `https://candles.anglinvibes.app/host` (set a PIN the first time; arrange which
  candle is in which numbered box, watch progress, and press reveal)
- Add `?room=something` to either link to run a separate game.

The New Year's version with Demeter scents lives in [`fragrance/`](fragrance/README.md).

## How it's built

- One Cloudflare Worker (`src/worker.js`) serves the static files in `public/` and runs a
  `GameRoom` Durable Object that keeps the box order, every player's guesses and the reveal
  state, and pushes live updates to every phone over a websocket.
- No build step: plain HTML, CSS and JavaScript modules in `public/`.
- Candle data, the answer bank and the score titles live in `public/data.js`.

## Deploying

Pushing to `main` runs `.github/workflows/deploy.yml`, which deploys with Wrangler using the
`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository secrets. Pull requests and
other branches only run a dry-run build check.

## Local development

```sh
npm install
npm run dev   # http://localhost:8787 and http://localhost:8787/host
```

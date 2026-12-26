# Auld Lang Sniff 🥂

The New Year's sequel to [Whiff Upon a Star](../README.md): the same sniff-and-guess party game,
with 10 scents from Demeter Fragrance Library. Players drag scent labels onto numbered bottles
and lock in. Each scent the host reveals drops the New Year's ball one notch, and the tenth
sets off the fireworks.

- **Players:** `https://fragrance.anglinvibes.app/`
- **Host:** `https://fragrance.anglinvibes.app/host` (the first PIN entered becomes the host PIN)
- Add `?room=something` to either link to run a separate game.

It is its own Cloudflare Worker (`fragrancegame`) with its own copy of the code, so changes here
can't affect the candle game. Scents, hints and score titles live in `public/data.js`.

## Deploying

Pushing changes in this folder to `main` runs `.github/workflows/deploy-fragrance.yml`, using the
same repository secrets as the candle game.

## Local development

From the repository root:

```sh
npm install
npm run dev:fragrance   # http://localhost:8787 and http://localhost:8787/host
```

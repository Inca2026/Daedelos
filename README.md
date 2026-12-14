# Daedelos // Beta — Project Package

## Contents
* `index.html` — Full standalone app with custom accounts, extra profile fields, custom themes, servers, DMs, WebRTC/PeerJS calling & screen sharing, and responsive mobile UI fixes.
* `workers.js` — Cloudflare Worker entry point that serves `index.html` directly (or falls back to an `ASSETS` binding if configured).
* `wrangler.toml` — Starter Worker configuration.

## How to Use
* **Cloudflare Worker (`workers.js`):** Paste the contents of `workers.js` into your Worker script in the Cloudflare dashboard or repository and deploy.
* **Static / GitHub Repo (`index.html`):** Place `index.html` at the root of your repository or inside your `public` folder depending on your build setup.

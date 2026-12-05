# Putting the Seatback API live

About 15 minutes, once. After that, every push to `main` that touches `app/` or `shared/` redeploys on its own (step 5).

## 1. Claude API key

In the Claude Console:
- Create an API key.
- Turn on web search for your organization (an admin setting). Without it, every request fails.
- Set a monthly spend limit. This is your worst case if the passcode leaks.

## 2. Fastly API token

In the Fastly control panel, create a personal API token with global scope (it needs to create a service and a secret store).

## 3. Run the deploy script on your Mac

You need Node and jq: `brew install node jq`. The Fastly CLI is optional; the script uses `npx` if it's missing.

```sh
git clone https://github.com/connerdowney/seatback.git
cd seatback/app
cat > .env <<'END'
FASTLY_API_TOKEN=...
ANTHROPIC_API_KEY=...
SEATBACK_PASSCODE=pick-something-memorable
END
bash scripts/deploy.sh
```

`.env` is gitignored. The script creates the `seatback` Compute service, the `api.anthropic.com` backend, the `seatback-connerdowney.edgecompute.app` domain and the `seatback` secret store, saves the key and passcode there, then uploads and activates the package. Run it again any time; it only fills in what's missing.

If the domain is already taken, add `SEATBACK_DOMAIN=another-name.edgecompute.app` to `.env`, and change `API_BASE` near the bottom of `web/index.html` to match.

## 4. Try it

Give it a minute to propagate, then open https://connerdowney.github.io/seatback/, enter a trip and your passcode. A run takes 20 to 60 seconds while Claude searches.

Quick checks if something's off:
- `curl https://seatback-connerdowney.edgecompute.app/` should answer "Seatback API".
- "The Claude API turned the request down": check the key and that web search is enabled.
- Cut off after about a minute: your Fastly account may have trial limits (60 second wall clock). Lower `MAX_SEARCHES` in `app/src/index.js` and redeploy.

## 5. Optional: deploy on push

In the GitHub repo, **Settings → Secrets and variables → Actions**, add `FASTLY_API_TOKEN`. The `Deploy API to Fastly` workflow then redeploys on every relevant push. Add `ANTHROPIC_API_KEY` or `SEATBACK_PASSCODE` there only when you want to rotate them.

## Changing the passcode

Put the new one in `.env` (or the GitHub secret) and run the script again.

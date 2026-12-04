# Deploying the Seatback viewer

The viewer is one static file, `index.html`, with everything else loaded over the network (Google Fonts) or embedded. No build step, no server, no API keys.

## GitHub Pages (automatic)

`.github/workflows/pages.yml` deploys on every push to `main`. It copies `web/` into the site and packages `SKILL.md`, `rubric.md`, `examples/` and `schema/` into `seatback-skill.zip`, which the "Download the skill" button links to.

One-time setup: in the repo, **Settings → Pages → Build and deployment → Source: GitHub Actions**. The site is then at `https://connerdowney.github.io/seatback/`.

If the page is served from `<username>.github.io`, the "View on GitHub" link in the footer automatically points at `github.com/<username>/seatback` — update that guess in `fixGithubLink()` if your repo is named differently.

## Netlify

1. Drag the `web/` folder onto [app.netlify.com/drop](https://app.netlify.com/drop), or connect the repo and set the publish directory to `web/`.
2. No build command needed — it's already static.

## Using it

- **Paste JSON:** run the Seatback skill, copy the fenced ```json block it returns, paste it into the box, click "Show my picks."
- **Share a result:** after picks are shown, "Copy shareable link" base64-encodes the JSON into the URL hash (`#data=...`). Anyone who opens that link sees the same picks rendered, with no server involved — the data lives entirely in the URL.
- **Samples:** the three buttons on the intro screen (Las Vegas, Tokyo, Minneapolis) load the golden examples from `examples/` as demo data, clearly marked as sample runs.

## Notes

- No backend, no storage, no analytics. Gmail and Calendar access never reaches this page — that happens inside Claude when the skill runs, and only the resulting JSON travels here.
- Share links can get long for multi-leg trips since the whole JSON rides in the URL hash. That's fine for personal sharing; if it ever needs to be short, swap the hash approach for a tiny backend that stores the JSON and returns an id (a real backend, which is the actual MVP part 3 web app).

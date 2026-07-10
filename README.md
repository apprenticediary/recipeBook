# Recipe Reel

Turn a YouTube cooking video, any recipe web page, a photo/screenshot of a recipe, or pasted recipe text into an animated, panel-by-panel visual recipe — built for people who cook with their eyes.

**Full install tutorial:** https://apprenticediary.github.io/recipeBook/

## API key disclaimer

Every input method (video link, website link, photo, pasted text) needs an AI backend — but **an API key is not required** if you have [Claude Code](https://claude.com/claude-code) installed and logged in on the same computer; the server uses it automatically under your existing subscription. Without Claude Code, you need an Anthropic API key (metered, pay-per-use): set `ANTHROPIC_API_KEY`, or paste a key in the app's Settings (kept in your browser only). Never run a shared server with your own key exposed — anyone using the app would spend from it.

## Run it

Requires Node.js 18+. No dependencies to install.

```sh
node server.js
# then open http://localhost:3456
```

(On this project's original machine the PATH `node` is v12 — use `/opt/homebrew/bin/node` there.)

The server listens on localhost only, so nothing on your network can reach it (or spend your AI backend). To try it from your phone on the same Wi-Fi, opt in explicitly and use your computer's LAN IP:

```sh
HOST=0.0.0.0 node server.js
# then open http://<your-computer-ip>:3456 on the phone
```

Note: use the Homebrew Node (v25). The default `node` on this machine is v12, which is too old.

## How it works

- **Link (YouTube or any recipe page)** — one input handles both. For YouTube, the server fetches the video's title and description, follows recipe links in the description (reading their JSON-LD recipe schema when present), and attempts the caption transcript. For any other URL, it reads the page's JSON-LD recipe schema, falling back to the page text. Everything gathered goes to Claude, which rewrites it as a visual step-by-step recipe.
- **Photo / screenshot** — the browser downscales the image and sends it to the server; Claude reads it with vision, including handwritten annotations (which override the printed text).
- **Pasted text** — paste a written recipe, rough notes, or a video transcript into the textbox; unstructured, unpunctuated text works fine.
- Each step is classified into one of ~20 cooking actions (whisk, knead, proof, bake, ...) and rendered as an animated SVG comic panel. **Cook mode** shows one full-screen step at a time with big controls, a progress bar, and swipe navigation for kitchen use.

## AI backend and API keys

The server picks a backend in this order:

1. **Per-request user key** — a user can paste their own Anthropic API key in Settings (gear icon). It is stored only in their browser's localStorage and sent with their requests. **This is how you avoid paying for other people's usage if you ever host this.**
2. **`ANTHROPIC_API_KEY`** environment variable, if set when starting the server.
3. **Local `claude` CLI** (headless mode) — the default on this machine. Uses your Claude Code login, not metered API tokens, but only works on a machine where you are logged in to Claude Code.

If you deploy this publicly, either require users to bring their own key (option 1 already works) or add authentication and rate limiting before putting a shared key on the server.

## Files

- `server.js` — zero-dependency Node server: static files + `POST /api/extract`
- `public/index.html`, `app.js`, `style.css` — mobile-first single-page app
- `public/scenes.js` — the animated SVG scene library (one vignette per cooking action)

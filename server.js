#!/usr/bin/env node
// Recipe Reel — turn YouTube recipe videos or recipe photos into visual step-by-step recipes.
// Zero-dependency Node server (requires Node 18+; tested on Node 25).
// AI backend priority: per-request user API key > ANTHROPIC_API_KEY env > local `claude` CLI.

const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");
const { spawn } = require("child_process");

const PORT = process.env.PORT || 3456;
// Localhost-only by default so nobody else on the network can spend your AI backend.
// To test from a phone on your Wi-Fi, start with: HOST=0.0.0.0 node server.js
const HOST = process.env.HOST || "127.0.0.1";
const PUBLIC_DIR = path.join(__dirname, "public");
const MODEL = "claude-opus-4-8";
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

const ACTIONS = [
  "measure", "mix", "whisk", "knead", "heat", "boil", "fry", "pour",
  "chop", "rest", "divide", "roll", "shape", "pan", "oven", "brush",
  "cool", "season", "fold", "serve", "generic",
];

// ---------------------------------------------------------------- utilities

function fetchText(url, timeoutMs = 12000) {
  return fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9" },
    redirect: "follow",
    signal: AbortSignal.timeout(timeoutMs),
  }).then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status} for ${url}`))));
}

function decodeEntities(s) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, " ");
}

function stripTags(html) {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
  ).trim();
}

// Extract the first balanced JSON object from arbitrary model output.
function extractJson(text) {
  const start = text.indexOf("{");
  if (start === -1) throw new Error("No JSON object found in model output");
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (esc) { esc = false; continue; }
    if (c === "\\" && inStr) { esc = true; continue; }
    if (c === '"') inStr = !inStr;
    if (!inStr) {
      if (c === "{") depth++;
      else if (c === "}") {
        depth--;
        if (depth === 0) return JSON.parse(text.slice(start, i + 1));
      }
    }
  }
  throw new Error("Unbalanced JSON in model output");
}

// ------------------------------------------------------------- youtube side

function parseVideoId(url) {
  const m = url.match(
    /(?:youtube\.com\/(?:watch\?[^#]*v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  );
  return m ? m[1] : null;
}

function extractPlayerField(html, field) {
  const m = html.match(new RegExp(`"${field}":"((?:[^"\\\\]|\\\\.)*)"`));
  if (!m) return null;
  try {
    return JSON.parse(`"${m[1]}"`);
  } catch {
    return null;
  }
}

function extractJsonLdRecipes(html) {
  const recipes = [];
  const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  const visit = (node) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach(visit);
    const t = node["@type"];
    if (t === "Recipe" || (Array.isArray(t) && t.includes("Recipe"))) recipes.push(node);
    if (node["@graph"]) visit(node["@graph"]);
  };
  while ((m = re.exec(html))) {
    try {
      visit(JSON.parse(decodeEntities(m[1].trim())));
    } catch {
      /* malformed ld+json block — skip */
    }
  }
  return recipes;
}

async function tryTranscript(html) {
  try {
    const m = html.match(/"captionTracks":(\[.*?\])(?=,")/);
    if (!m) return null;
    const tracks = JSON.parse(m[1].replace(/\\u0026/g, "&"));
    const track = tracks.find((t) => t.languageCode?.startsWith("en")) || tracks[0];
    if (!track?.baseUrl) return null;
    const body = await fetchText(track.baseUrl.replace(/\\u0026/g, "&") + "&fmt=json3", 8000);
    if (!body) return null;
    const data = JSON.parse(body);
    const text = (data.events || [])
      .flatMap((e) => e.segs || [])
      .map((s) => s.utf8)
      .join("")
      .replace(/\s+/g, " ")
      .trim();
    return text.length > 100 ? text : null;
  } catch {
    return null; // transcripts are best-effort; description + linked pages usually suffice
  }
}

async function gatherWebSources(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("That does not look like a valid link.");
  }
  if (!/^https?:$/.test(parsed.protocol)) throw new Error("Only http(s) links are supported.");
  const html = await fetchText(url);
  const titleMatch = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  const pageTitle = titleMatch ? decodeEntities(titleMatch[1]).trim() : parsed.hostname;

  const recipes = extractJsonLdRecipes(html);
  let text;
  if (recipes.length) {
    const r = recipes[0];
    const compact = {
      name: r.name, description: r.description, prepTime: r.prepTime,
      cookTime: r.cookTime, totalTime: r.totalTime, recipeYield: r.recipeYield,
      recipeIngredient: r.recipeIngredient,
      recipeInstructions: (Array.isArray(r.recipeInstructions) ? r.recipeInstructions : [r.recipeInstructions])
        .map((s) => (typeof s === "string" ? s : s?.text || ""))
        .filter(Boolean),
    };
    text = `PAGE TITLE: ${pageTitle}\n\nSTRUCTURED RECIPE DATA FROM THE PAGE:\n${JSON.stringify(compact, null, 1)}`;
  } else {
    text = `PAGE TITLE: ${pageTitle}\n\nPAGE TEXT:\n${stripTags(html).slice(0, 25000)}`;
  }
  return { sourceLabel: pageTitle, thumbnail: null, text };
}

async function gatherYoutubeSources(url) {
  const videoId = parseVideoId(url);
  if (!videoId) throw new Error("That does not look like a YouTube video link.");
  const html = await fetchText(`https://www.youtube.com/watch?v=${videoId}`);
  const title = extractPlayerField(html, "title") || "Untitled video";
  const author = extractPlayerField(html, "author") || "";
  const description = extractPlayerField(html, "shortDescription") || "";

  const parts = [`VIDEO TITLE: ${title}`, `CHANNEL: ${author}`, `VIDEO DESCRIPTION:\n${description}`];

  // Follow up to 2 non-social links from the description; recipe sites carry JSON-LD.
  const skip = /youtube\.|youtu\.be|instagram\.|facebook\.|tiktok\.|twitter\.|x\.com|amazon\.|amzn\.|patreon\.|discord\./i;
  const links = [...new Set((description.match(/https?:\/\/[^\s")\]]+/g) || []))]
    .filter((l) => !skip.test(l))
    .slice(0, 2);

  for (const link of links) {
    try {
      const page = await fetchText(link, 10000);
      const recipes = extractJsonLdRecipes(page);
      if (recipes.length) {
        const r = recipes[0];
        const compact = {
          name: r.name, description: r.description, prepTime: r.prepTime,
          cookTime: r.cookTime, totalTime: r.totalTime, recipeYield: r.recipeYield,
          recipeIngredient: r.recipeIngredient,
          recipeInstructions: (Array.isArray(r.recipeInstructions) ? r.recipeInstructions : [r.recipeInstructions])
            .map((s) => (typeof s === "string" ? s : s?.text || ""))
            .filter(Boolean),
        };
        parts.push(`STRUCTURED RECIPE FROM LINKED PAGE (${link}):\n${JSON.stringify(compact, null, 1)}`);
      } else {
        parts.push(`TEXT FROM LINKED PAGE (${link}):\n${stripTags(page).slice(0, 12000)}`);
      }
    } catch {
      /* linked page unreachable — continue with what we have */
    }
  }

  const transcript = await tryTranscript(html);
  if (transcript) parts.push(`VIDEO TRANSCRIPT (auto-generated):\n${transcript.slice(0, 20000)}`);

  return {
    sourceLabel: `${title}${author ? " — " + author : ""}`,
    thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    text: parts.join("\n\n"),
  };
}

// ------------------------------------------------------------ prompt + AI

function recipePrompt(sourceDescription) {
  return `You are a recipe visualizer for people who learn visually. ${sourceDescription}

Convert it into a step-by-step visual recipe. Break the process into clear, small steps (usually 6-14). Each step gets a vivid visual description of exactly what the cook sees and does, written like a comic-panel caption.

Reply with ONLY a JSON object, no markdown fences, no commentary, in exactly this shape:
{
  "title": "recipe name",
  "tagline": "one appetizing sentence about the dish",
  "prepTime": "e.g. 30 minutes, or null",
  "cookTime": "e.g. 35 minutes, or null",
  "totalTime": "e.g. 3 hours 25 minutes, or null",
  "yield": "e.g. 1 sandwich loaf, or null",
  "ingredients": [
    {"quantity": "3 tbsp (43 g)", "item": "water", "note": "for tangzhong, or null"}
  ],
  "steps": [
    {
      "title": "2-5 word imperative title",
      "action": "exactly one of: ${ACTIONS.join(", ")}",
      "visual": "1-2 sentences painting the scene: colors, textures, motion, what your hands are doing. Present tense, second person.",
      "details": "exact quantities, temperatures, times and technique for this step",
      "duration": "e.g. 3-5 minutes, or null",
      "cue": "the sensory sign this step is done, e.g. 'the paste thickens until the whisk leaves trails', or null"
    }
  ],
  "notes": "storage or serving notes, or null"
}

Rules:
- "action" must be exactly one word from the allowed list; pick the closest match for the step's dominant physical activity.
- Handwritten annotations or corrections in a photo override the printed text; mention substitutions in ingredient notes.
- Never use emojis anywhere.
- If the source contains no recipe at all, reply with {"error": "no recipe found"}.`;
}

function callClaudeCli(prompt, { allowRead = false } = {}) {
  return new Promise((resolve, reject) => {
    const args = ["-p", "--model", MODEL];
    if (allowRead) args.push("--allowedTools", "Read");
    const child = spawn("claude", args, {
      cwd: os.tmpdir(),
      env: process.env,
      stdio: ["pipe", "pipe", "pipe"],
    });
    let out = "", err = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error("The AI call timed out after 5 minutes."));
    }, 300000);
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("error", (e) => { clearTimeout(timer); reject(e); });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) return reject(new Error(`claude CLI exited ${code}: ${err.slice(0, 400)}`));
      resolve(out);
    });
    child.stdin.write(prompt);
    child.stdin.end();
  });
}

async function callAnthropicApi(apiKey, prompt, image) {
  const content = [];
  if (image) {
    content.push({
      type: "image",
      source: { type: "base64", media_type: image.mimeType, data: image.base64 },
    });
  }
  content.push({ type: "text", text: prompt });
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 16000,
      messages: [{ role: "user", content }],
    }),
    signal: AbortSignal.timeout(300000),
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data?.error?.message || `Anthropic API error ${r.status}`);
  if (data.stop_reason === "refusal") throw new Error("The model declined this request.");
  return data.content.filter((b) => b.type === "text").map((b) => b.text).join("");
}

async function generateRecipe({ prompt, image, apiKey }) {
  let raw;
  if (apiKey || process.env.ANTHROPIC_API_KEY) {
    raw = await callAnthropicApi(apiKey || process.env.ANTHROPIC_API_KEY, prompt, image);
  } else if (image) {
    // CLI vision path: write image to a temp file and let Claude read it.
    const ext = image.mimeType === "image/png" ? "png" : image.mimeType === "image/webp" ? "webp" : "jpg";
    const tmp = path.join(os.tmpdir(), `recipe-${crypto.randomUUID()}.${ext}`);
    fs.writeFileSync(tmp, Buffer.from(image.base64, "base64"));
    try {
      raw = await callClaudeCli(
        `First use the Read tool to view the image file at ${tmp} — it is a photo of a recipe.\n\n` +
          prompt,
        { allowRead: true }
      );
    } finally {
      fs.unlink(tmp, () => {});
    }
  } else {
    raw = await callClaudeCli(prompt);
  }
  const recipe = extractJson(raw);
  if (recipe.error) throw new Error(recipe.error === "no recipe found"
    ? "No recipe could be found in that source."
    : recipe.error);
  if (!Array.isArray(recipe.steps) || !recipe.steps.length) {
    throw new Error("The model did not return any steps.");
  }
  for (const step of recipe.steps) {
    if (!ACTIONS.includes(step.action)) step.action = "generic";
  }
  return recipe;
}

// ------------------------------------------------------------------ server

function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(body) });
  res.end(body);
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
};

function serveStatic(req, res) {
  let rel = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (rel === "/") rel = "/index.html";
  const file = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR)) return sendJson(res, 403, { error: "Forbidden" });
  fs.readFile(file, (err, data) => {
    if (err) return sendJson(res, 404, { error: "Not found" });
    res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
    res.end(data);
  });
}

function readBody(req, limit = 25 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error("Upload too large (25 MB limit)."));
        req.destroy();
      } else chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === "POST" && req.url === "/api/extract") {
    try {
      const body = JSON.parse((await readBody(req)).toString("utf8"));
      const apiKey = typeof body.apiKey === "string" && body.apiKey.trim() ? body.apiKey.trim() : null;
      let recipe, source = null, thumbnail = null;

      if (body.type === "youtube" || body.type === "link") {
        const url = String(body.url || "");
        const isYoutube = !!parseVideoId(url);
        const gathered = isYoutube ? await gatherYoutubeSources(url) : await gatherWebSources(url);
        source = gathered.sourceLabel;
        thumbnail = gathered.thumbnail;
        const prompt = recipePrompt(
          (isYoutube
            ? "Below is everything gathered about a cooking video: its title, description, " +
              "any recipe pages linked from the description, and its transcript when available."
            : "Below is the content of a recipe web page.") +
            "\n\n=== SOURCE MATERIAL ===\n" + gathered.text + "\n=== END SOURCE MATERIAL ==="
        );
        recipe = await generateRecipe({ prompt, apiKey });
      } else if (body.type === "text") {
        const pasted = String(body.text || "").trim();
        if (pasted.length < 20) throw new Error("Please paste a bit more of the recipe text.");
        source = "Pasted text";
        const prompt = recipePrompt(
          "Below is recipe text the user pasted in. It may be a written recipe, a video transcript, " +
            "or rough notes - work with whatever structure it has.\n\n" +
            "=== SOURCE MATERIAL ===\n" + pasted.slice(0, 60000) + "\n=== END SOURCE MATERIAL ==="
        );
        recipe = await generateRecipe({ prompt, apiKey });
      } else if (body.type === "photo") {
        const mimeType = String(body.mimeType || "image/jpeg");
        if (!/^image\/(png|jpe?g|webp|gif)$/.test(mimeType)) throw new Error("Unsupported image type.");
        const image = { base64: String(body.imageBase64 || ""), mimeType };
        if (!image.base64) throw new Error("No image data received.");
        source = "Photo";
        const prompt = recipePrompt(
          "The attached image is a photo or screenshot of a recipe (a printed page, cookbook, screenshot, or handwritten card). Read every part of it carefully, including handwritten notes."
        );
        recipe = await generateRecipe({ prompt, image, apiKey });
      } else {
        throw new Error("Unknown extraction type.");
      }

      sendJson(res, 200, { recipe, source, thumbnail });
    } catch (e) {
      sendJson(res, 400, { error: e.message || String(e) });
    }
    return;
  }
  if (req.method === "GET" && req.url === "/api/health") {
    return sendJson(res, 200, { ok: true, backend: process.env.ANTHROPIC_API_KEY ? "api" : "claude-cli" });
  }
  if (req.method === "GET" || req.method === "HEAD") return serveStatic(req, res);
  sendJson(res, 405, { error: "Method not allowed" });
});

server.listen(PORT, HOST, () => {
  console.log(`Recipe Reel running at http://${HOST === "0.0.0.0" ? "<your-lan-ip>" : "localhost"}:${PORT}`);
});

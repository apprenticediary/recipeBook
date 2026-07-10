/* Recipe Reel — app logic */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const screens = { home: $("screen-home"), loading: $("screen-loading"), recipe: $("screen-recipe") };

  let currentRecipe = null;
  let cookIndex = 0;
  let abortCtrl = null;
  let pendingPhoto = null; // { base64, mimeType }
  let statusTimer = null;

  function show(name) {
    for (const [k, el] of Object.entries(screens)) el.hidden = k !== name;
    window.scrollTo(0, 0);
  }

  function showError(msg) {
    const el = $("home-error");
    el.textContent = msg;
    el.hidden = false;
    show("home");
  }

  // ------------------------------------------------------------- loading
  const LOADING_LINES = [
    "Reading your recipe...",
    "Measuring out the details...",
    "Sketching the panels...",
    "Inking the outlines...",
    "Adding the finishing touches...",
  ];
  const LOADING_SCENES = ["whisk", "mix", "chop", "pour", "oven", "knead"];

  function startLoading(kind) {
    $("home-error").hidden = true;
    show("loading");
    let i = 0;
    const sceneBox = $("loading-scene");
    const status = $("loading-status");
    status.textContent =
      kind === "link" ? "Reading your link..." :
      kind === "photo" ? "Reading your photo..." :
      "Reading your recipe...";
    sceneBox.innerHTML = RecipeScenes.render(LOADING_SCENES[Math.floor(Math.random() * LOADING_SCENES.length)]);
    statusTimer = setInterval(() => {
      status.textContent = LOADING_LINES[i % LOADING_LINES.length];
      sceneBox.innerHTML = RecipeScenes.render(LOADING_SCENES[i % LOADING_SCENES.length]);
      i++;
    }, 9000);
  }

  function stopLoading() {
    clearInterval(statusTimer);
    statusTimer = null;
  }

  // ------------------------------------------------------------- extract
  async function extract(payload) {
    startLoading(payload.type);
    abortCtrl = new AbortController();
    const apiKey = localStorage.getItem("rr-api-key");
    if (apiKey) payload.apiKey = apiKey;
    try {
      const r = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: abortCtrl.signal,
      });
      const data = await r.json();
      stopLoading();
      if (!r.ok || data.error) throw new Error(data.error || `Server error ${r.status}`);
      currentRecipe = data;
      renderRecipe(data);
      show("recipe");
    } catch (e) {
      stopLoading();
      if (e.name === "AbortError") { show("home"); return; }
      showError(e.message || "Something went wrong. Please try again.");
    }
  }

  // -------------------------------------------------------------- render
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function renderRecipe({ recipe, source }) {
    $("recipe-source").textContent = source ? `From: ${source}` : "Your recipe";
    $("recipe-title").textContent = recipe.title || "Untitled recipe";
    $("recipe-tagline").textContent = recipe.tagline || "";

    const meta = $("recipe-meta");
    meta.innerHTML = "";
    const chips = [
      ["Prep", recipe.prepTime], ["Cook", recipe.cookTime],
      ["Total", recipe.totalTime], ["Makes", recipe.yield],
    ];
    for (const [label, val] of chips) {
      if (!val) continue;
      const c = el("span", "chip");
      const b = el("b", null, label + " ");
      c.append(b, document.createTextNode(val));
      meta.appendChild(c);
    }

    const ul = $("ingredient-list");
    ul.innerHTML = "";
    for (const ing of recipe.ingredients || []) {
      const li = el("li");
      li.appendChild(el("span", "check"));
      if (ing.quantity) li.appendChild(el("span", "qty", ing.quantity));
      const item = el("span", null, ing.item || "");
      li.appendChild(item);
      if (ing.note) li.appendChild(el("span", "note", "(" + ing.note + ")"));
      li.addEventListener("click", () => li.classList.toggle("done"));
      ul.appendChild(li);
    }

    const strip = $("panel-strip");
    strip.innerHTML = "";
    (recipe.steps || []).forEach((step, i) => strip.appendChild(buildPanel(step, i)));

    const notes = $("recipe-notes-wrap");
    if (recipe.notes) {
      $("recipe-notes").textContent = recipe.notes;
      notes.hidden = false;
    } else notes.hidden = true;
  }

  function buildPanel(step, i) {
    const panel = el("article", "panel");
    panel.appendChild(el("div", "panel-num", String(i + 1)));

    const scene = el("div", "panel-scene");
    scene.innerHTML = RecipeScenes.render(step.action || "generic");
    panel.appendChild(scene);

    const body = el("div", "panel-body");
    body.appendChild(el("h3", "panel-title", step.title || `Step ${i + 1}`));
    if (step.visual) body.appendChild(el("p", "panel-visual", step.visual));
    if (step.details) body.appendChild(el("p", "panel-details", step.details));

    const tags = el("div", "panel-tags");
    if (step.duration) tags.appendChild(el("span", "tag tag-time", step.duration));
    if (step.cue) tags.appendChild(el("span", "tag tag-cue", "Ready when: " + step.cue));
    if (tags.childNodes.length) body.appendChild(tags);

    panel.appendChild(body);
    return panel;
  }

  // ----------------------------------------------------------- cook mode
  function openCook() {
    if (!currentRecipe?.recipe?.steps?.length) return;
    cookIndex = 0;
    $("cook-overlay").hidden = false;
    document.body.style.overflow = "hidden";
    renderCookStep();
  }

  function closeCook() {
    $("cook-overlay").hidden = true;
    document.body.style.overflow = "";
  }

  function renderCookStep() {
    const steps = currentRecipe.recipe.steps;
    const step = steps[cookIndex];
    $("cook-body").innerHTML = "";
    $("cook-body").appendChild(buildPanel(step, cookIndex));

    const prog = $("cook-progress");
    prog.innerHTML = "";
    steps.forEach((_, i) => {
      const bar = document.createElement("i");
      if (i <= cookIndex) bar.classList.add("on");
      prog.appendChild(bar);
    });
    $("cook-count").textContent = `${cookIndex + 1} / ${steps.length}`;
    $("cook-prev").disabled = cookIndex === 0;
    $("cook-next").textContent = cookIndex === steps.length - 1 ? "Done" : "Next step";
  }

  // ---------------------------------------------------------- photo prep
  function downscaleImage(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const MAX = 2200;
        let { width, height } = img;
        const scale = Math.min(1, MAX / Math.max(width, height));
        width = Math.round(width * scale);
        height = Math.round(height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        canvas.getContext("2d").drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
        resolve({ base64: dataUrl.split(",")[1], mimeType: "image/jpeg", dataUrl });
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not read that image.")); };
      img.src = url;
    });
  }

  // --------------------------------------------------------------- wires
  $("form-youtube").addEventListener("submit", (e) => {
    e.preventDefault();
    const url = $("input-url").value.trim();
    if (url) extract({ type: "link", url });
  });

  $("form-text").addEventListener("submit", (e) => {
    e.preventDefault();
    const text = $("input-text").value.trim();
    if (text) extract({ type: "text", text });
  });

  $("btn-photo").addEventListener("click", () => $("input-photo").click());

  $("input-photo").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      pendingPhoto = await downscaleImage(file);
      $("photo-preview-img").src = pendingPhoto.dataUrl;
      $("photo-preview").hidden = false;
      $("home-error").hidden = true;
    } catch (err) {
      showError(err.message);
    }
    e.target.value = "";
  });

  $("btn-photo-go").addEventListener("click", () => {
    if (pendingPhoto) {
      extract({ type: "photo", imageBase64: pendingPhoto.base64, mimeType: pendingPhoto.mimeType });
    }
  });

  $("btn-photo-clear").addEventListener("click", () => {
    pendingPhoto = null;
    $("photo-preview").hidden = true;
  });

  $("btn-cancel").addEventListener("click", () => {
    if (abortCtrl) abortCtrl.abort();
    stopLoading();
    show("home");
  });

  $("btn-restart").addEventListener("click", () => {
    currentRecipe = null;
    pendingPhoto = null;
    $("photo-preview").hidden = true;
    $("input-url").value = "";
    $("input-text").value = "";
    show("home");
  });

  $("brand-home").addEventListener("click", () => {
    if (!screens.loading.hidden) return;
    show(currentRecipe ? "recipe" : "home");
  });

  $("btn-cook").addEventListener("click", openCook);
  $("cook-close").addEventListener("click", closeCook);
  $("cook-prev").addEventListener("click", () => {
    if (cookIndex > 0) { cookIndex--; renderCookStep(); }
  });
  $("cook-next").addEventListener("click", () => {
    const last = currentRecipe.recipe.steps.length - 1;
    if (cookIndex < last) { cookIndex++; renderCookStep(); }
    else closeCook();
  });

  // swipe navigation in cook mode
  let touchX = null;
  $("cook-body").addEventListener("touchstart", (e) => (touchX = e.touches[0].clientX), { passive: true });
  $("cook-body").addEventListener("touchend", (e) => {
    if (touchX == null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    touchX = null;
    if (Math.abs(dx) < 60) return;
    if (dx < 0 && cookIndex < currentRecipe.recipe.steps.length - 1) { cookIndex++; renderCookStep(); }
    else if (dx > 0 && cookIndex > 0) { cookIndex--; renderCookStep(); }
  }, { passive: true });

  // settings
  $("btn-settings").addEventListener("click", () => {
    $("input-apikey").value = localStorage.getItem("rr-api-key") || "";
    $("settings-overlay").hidden = false;
  });
  $("btn-key-save").addEventListener("click", () => {
    const v = $("input-apikey").value.trim();
    if (v) localStorage.setItem("rr-api-key", v);
    else localStorage.removeItem("rr-api-key");
    $("settings-overlay").hidden = true;
  });
  $("btn-key-close").addEventListener("click", () => ($("settings-overlay").hidden = true));
  $("settings-overlay").addEventListener("click", (e) => {
    if (e.target === $("settings-overlay")) $("settings-overlay").hidden = true;
  });
})();

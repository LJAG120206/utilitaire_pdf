/** PDF Toolbox — main UI controller */
const TOOLS = {
  merge: {
    title: "Fusionner",
    action: "Fusionner les PDF",
    multiple: true,
    minFiles: 2,
    accept: ".pdf,application/pdf",
    fields: () =>
      `<p class="text-sm text-sand-400">Ajoutez au moins 2 fichiers. L’ordre de la liste sera respecté.</p>`,
    run: async (files) => {
      const fd = new FormData();
      files.forEach((f) => fd.append("files", f));
      return API.download("/merge", fd, "merged.pdf");
    },
  },
  split: {
    title: "Découper / Extraire",
    action: "Extraire les pages",
    multiple: false,
    minFiles: 1,
    fields: () => `
      <div class="field">
        <label for="opt-pages">Pages à extraire</label>
        <input id="opt-pages" type="text" placeholder="ex: 1-3,5,8" value="1" />
      </div>
      <div class="field">
        <label class="flex items-center gap-2 cursor-pointer">
          <input id="opt-split-all" type="checkbox" class="accent-mint-400" />
          <span class="text-sand-200 text-sm font-normal">Découper chaque page (ZIP)</span>
        </label>
      </div>`,
    run: async (files) => {
      const fd = new FormData();
      fd.append("file", files[0]);
      if (document.getElementById("opt-split-all")?.checked) {
        return API.download("/split/all", fd, "pages.zip");
      }
      fd.append("pages", document.getElementById("opt-pages").value.trim());
      return API.download("/split", fd, "extracted.pdf");
    },
  },
  rotate: {
    title: "Pivoter",
    action: "Appliquer la rotation",
    multiple: false,
    minFiles: 1,
    fields: () => `
      <div class="field">
        <label for="opt-angle">Angle</label>
        <select id="opt-angle">
          <option value="90">90° horaire</option>
          <option value="180">180°</option>
          <option value="270">270° (90° antihoraire)</option>
        </select>
      </div>
      <div class="field">
        <label for="opt-rot-pages">Pages (vide = toutes)</label>
        <input id="opt-rot-pages" type="text" placeholder="ex: 1,3-4" />
      </div>`,
    run: async (files) => {
      const fd = new FormData();
      fd.append("file", files[0]);
      fd.append("angle", document.getElementById("opt-angle").value);
      fd.append("pages", document.getElementById("opt-rot-pages").value.trim());
      return API.download("/edit/rotate", fd, "rotated.pdf");
    },
  },
  reorder: {
    title: "Réorganiser",
    action: "Réorganiser",
    multiple: false,
    minFiles: 1,
    fields: () => `
      <div class="field">
        <label for="opt-order">Nouvel ordre (numéros séparés par des virgules)</label>
        <input id="opt-order" type="text" placeholder="ex: 3,1,2,4" />
      </div>
      <p class="text-xs text-sand-400">Indiquez tous les numéros de pages dans l’ordre souhaité.</p>`,
    run: async (files) => {
      const raw = document.getElementById("opt-order").value.trim();
      const order = raw.split(/[,\s]+/).filter(Boolean).map(Number);
      if (!order.length || order.some((n) => Number.isNaN(n))) {
        throw new Error("Ordre invalide.");
      }
      const fd = new FormData();
      fd.append("file", files[0]);
      fd.append("order", JSON.stringify(order));
      return API.download("/edit/reorder", fd, "reordered.pdf");
    },
  },
  delete: {
    title: "Supprimer des pages",
    action: "Supprimer",
    multiple: false,
    minFiles: 1,
    fields: () => `
      <div class="field">
        <label for="opt-del-pages">Pages à supprimer</label>
        <input id="opt-del-pages" type="text" placeholder="ex: 2,4-6" />
      </div>`,
    run: async (files) => {
      const fd = new FormData();
      fd.append("file", files[0]);
      fd.append("pages", document.getElementById("opt-del-pages").value.trim());
      return API.download("/edit/delete", fd, "edited.pdf");
    },
  },
  redact: {
    title: "Masquage sécurisé",
    action: "Caviarder",
    multiple: false,
    minFiles: 1,
    fields: () => `
      <p class="text-sm text-sand-400">Dessinez des zones noires sur l’aperçu, ou saisissez des textes à rechercher.</p>
      <div class="field">
        <label for="opt-redact-texts">Textes à masquer (séparés par |)</label>
        <input id="opt-redact-texts" type="text" placeholder="ex: Nom|IBAN|secret" />
      </div>
      <button type="button" id="clear-redact" class="text-xs text-sand-400 hover:text-mint-400 underline">
        Effacer les zones dessinées
      </button>`,
    onShow: () => {
      Preview.setRedactMode(true);
      setTimeout(() => {
        document.getElementById("clear-redact")?.addEventListener("click", () => {
          Preview.clearRedactions();
        });
      }, 0);
    },
    onHide: () => Preview.setRedactMode(false),
    run: async (files) => {
      const texts = document.getElementById("opt-redact-texts").value.trim();
      const regions = Preview.getRedactRegions();
      const fd = new FormData();
      fd.append("file", files[0]);
      if (texts) {
        fd.append("texts", texts);
        return API.download("/redact/text", fd, "redacted.pdf");
      }
      if (!regions.length) {
        throw new Error("Dessinez au moins une zone ou saisissez un texte.");
      }
      fd.append("regions", JSON.stringify(regions));
      return API.download("/redact/regions", fd, "redacted.pdf");
    },
  },
  convert: {
    title: "Convertir",
    action: "Convertir en images",
    multiple: false,
    minFiles: 1,
    fields: () => `
      <div class="field">
        <label for="opt-dpi">DPI</label>
        <select id="opt-dpi">
          <option value="100">100</option>
          <option value="150" selected>150</option>
          <option value="200">200</option>
          <option value="300">300</option>
        </select>
      </div>
      <p class="text-xs text-sand-400">Chaque page devient une image PNG dans une archive ZIP.</p>`,
    run: async (files) => {
      const fd = new FormData();
      fd.append("file", files[0]);
      fd.append("dpi", document.getElementById("opt-dpi").value);
      return API.download("/convert/to-images", fd, "pages.zip");
    },
  },
  ocr: {
    title: "OCR",
    action: "Extraire le texte",
    multiple: false,
    minFiles: 1,
    fields: () => `
      <div class="field">
        <label for="opt-lang">Langues</label>
        <select id="opt-lang">
          <option value="fra+eng">Français + Anglais</option>
          <option value="fra">Français</option>
          <option value="eng">Anglais</option>
        </select>
      </div>
      <div class="field">
        <label class="flex items-center gap-2 cursor-pointer">
          <input id="opt-ocr-pdf" type="checkbox" class="accent-mint-400" />
          <span class="text-sand-200 text-sm font-normal">Télécharger le PDF texte</span>
        </label>
      </div>
      <pre id="ocr-output" class="hidden mt-2 max-h-48 overflow-auto rounded-lg bg-ink-950 p-3 text-xs font-mono text-sand-200 whitespace-pre-wrap"></pre>`,
    run: async (files) => {
      const fd = new FormData();
      fd.append("file", files[0]);
      fd.append("lang", document.getElementById("opt-lang").value);
      const asPdf = document.getElementById("opt-ocr-pdf")?.checked;
      fd.append("as_pdf", asPdf ? "true" : "false");
      if (asPdf) {
        return API.download("/ocr", fd, "ocr_result.pdf");
      }
      const data = await API.json("/ocr", fd);
      const out = document.getElementById("ocr-output");
      out.textContent = data.full_text || "(aucun texte)";
      out.classList.remove("hidden");
      return { filename: "ocr.txt", size: (data.full_text || "").length };
    },
  },
};

const App = {
  tool: "merge",
  files: [],

  init() {
    Preview.init();
    this._bindTabs();
    this._bindDropzone();
    this._bindRun();
    this._renderOptions();
    this._checkHealth();
    this._updateRunState();
  },

  _bindTabs() {
    document.querySelectorAll(".tool-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        const prev = TOOLS[this.tool];
        prev?.onHide?.();
        document.querySelectorAll(".tool-tab").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.tool = btn.dataset.tool;
        this._renderOptions();
        this._syncFileInput();
        this._updateRunState();
        TOOLS[this.tool]?.onShow?.();
      });
    });
  },

  _bindDropzone() {
    const zone = document.getElementById("dropzone");
    const input = document.getElementById("file-input");

    ["dragenter", "dragover"].forEach((ev) => {
      zone.addEventListener(ev, (e) => {
        e.preventDefault();
        zone.classList.add("dragover");
      });
    });
    ["dragleave", "drop"].forEach((ev) => {
      zone.addEventListener(ev, (e) => {
        e.preventDefault();
        zone.classList.remove("dragover");
      });
    });

    zone.addEventListener("drop", (e) => {
      this._addFiles([...e.dataTransfer.files]);
    });

    input.addEventListener("change", () => {
      this._addFiles([...input.files]);
      input.value = "";
    });
  },

  _syncFileInput() {
    const input = document.getElementById("file-input");
    const cfg = TOOLS[this.tool];
    input.multiple = !!cfg.multiple;
    input.accept = cfg.accept || ".pdf,application/pdf";
  },

  async _addFiles(list) {
    const cfg = TOOLS[this.tool];
    const pdfs = list.filter(
      (f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")
    );
    if (!pdfs.length) {
      this._status("Seuls les fichiers PDF sont acceptés.", "err");
      return;
    }
    if (cfg.multiple) {
      this.files.push(...pdfs);
    } else {
      this.files = [pdfs[0]];
    }
    this._renderFileList();
    this._updateRunState();
    try {
      await Preview.load(this.files[0]);
      if (this.tool === "redact") Preview.setRedactMode(true);
      if (this.tool === "reorder" && Preview.pageCount) {
        const orderInput = document.getElementById("opt-order");
        if (orderInput && !orderInput.value) {
          orderInput.value = Array.from({ length: Preview.pageCount }, (_, i) => i + 1).join(",");
        }
      }
    } catch (err) {
      this._status(`Prévisualisation: ${err.message}`, "err");
    }
  },

  _removeFile(index) {
    this.files.splice(index, 1);
    this._renderFileList();
    this._updateRunState();
    if (this.files[0]) {
      Preview.load(this.files[0]).catch(() => Preview.clear());
    } else {
      Preview.clear();
    }
  },

  _renderFileList() {
    const ul = document.getElementById("file-list");
    ul.innerHTML = this.files
      .map(
        (f, i) => `
      <li class="file-chip">
        <span class="text-mint-400 font-mono text-xs">${String(i + 1).padStart(2, "0")}</span>
        <span class="name" title="${f.name}">${f.name}</span>
        <span class="meta">${(f.size / 1024).toFixed(0)} Ko</span>
        <button type="button" data-i="${i}" aria-label="Retirer">×</button>
      </li>`
      )
      .join("");
    ul.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => this._removeFile(Number(btn.dataset.i)));
    });
  },

  _renderOptions() {
    const cfg = TOOLS[this.tool];
    document.getElementById("options-title").textContent = cfg.title;
    document.getElementById("options-fields").innerHTML = cfg.fields();
    document.getElementById("run-btn").textContent = cfg.action;
    cfg.onShow?.();
  },

  _updateRunState() {
    const cfg = TOOLS[this.tool];
    document.getElementById("run-btn").disabled = this.files.length < (cfg.minFiles || 1);
  },

  _bindRun() {
    document.getElementById("run-btn").addEventListener("click", async () => {
      const cfg = TOOLS[this.tool];
      const btn = document.getElementById("run-btn");
      btn.disabled = true;
      const label = btn.textContent;
      btn.textContent = "Traitement…";
      this._status("Traitement en cours…", "info");
      try {
        const result = await cfg.run(this.files);
        this._status(
          `Terminé — ${result.filename}${result.size ? ` (${(result.size / 1024).toFixed(1)} Ko)` : ""}`,
          "ok"
        );
      } catch (err) {
        this._status(err.message || String(err), "err");
      } finally {
        btn.textContent = label;
        this._updateRunState();
      }
    });
  },

  _status(msg, kind) {
    const el = document.getElementById("status");
    el.classList.remove("hidden", "status-ok", "status-err", "status-info");
    el.classList.add(`status-${kind}`);
    el.textContent = msg;
  },

  async _checkHealth() {
    const dot = document.getElementById("health-dot");
    const text = document.getElementById("health-text");
    try {
      await API.health();
      dot.className = "w-1.5 h-1.5 rounded-full bg-mint-400";
      text.textContent = "API OK";
    } catch {
      dot.className = "w-1.5 h-1.5 rounded-full bg-red-400";
      text.textContent = "API offline";
    }
  },
};

document.addEventListener("DOMContentLoaded", () => App.init());

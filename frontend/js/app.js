/** PDF Toolbox — main UI controller */
const IMAGE_ACCEPT =
  "image/png,image/jpeg,image/webp,image/gif,image/bmp,.png,.jpg,.jpeg,.webp,.gif,.bmp";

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
    title: "Export PNG",
    action: "Exporter en PNG",
    multiple: false,
    minFiles: 1,
    fields: () => `
      <p class="text-sm text-sand-400">
        Conversion <span class="text-sand-200 font-medium">100&nbsp;% navigateur</span>
        (pdf.js → canvas → PNG). Aucun envoi serveur.
      </p>
      <div class="field">
        <label for="opt-png-name">Nom de sortie</label>
        <input id="opt-png-name" type="text" placeholder="ex: scan_contrat" autocomplete="off" />
        <p class="text-xs text-sand-400 mt-1.5">
          Une page → <span class="font-mono">nom.png</span> · plusieurs → <span class="font-mono">nom_1.png</span>, <span class="font-mono">nom_2.png</span>…
        </p>
      </div>
      <div class="field">
        <label>Pages à exporter</label>
        <div id="png-page-picker"></div>
      </div>
      <div class="field">
        <label for="opt-dpi">Qualité (DPI approx.)</label>
        <select id="opt-dpi">
          <option value="96">96 — écran</option>
          <option value="150" selected>150 — standard</option>
          <option value="200">200 — nette</option>
          <option value="300">300 — impression</option>
        </select>
      </div>`,
    onShow: () => {
      setTimeout(() => {
        const nameInput = document.getElementById("opt-png-name");
        if (nameInput && App.files[0] && !nameInput.value) {
          nameInput.value = PdfPng.baseName(App.files[0]);
        }
        App._refreshPngPicker();
      }, 0);
    },
    run: async (files) => {
      const dpi = document.getElementById("opt-dpi")?.value || "150";
      const outputName = document.getElementById("opt-png-name")?.value?.trim();
      if (!outputName) throw new Error("Indiquez un nom de sortie.");

      const selected = PagePicker.getSelected();
      if (!selected.length) {
        throw new Error("Sélectionnez au moins une page dans la grille.");
      }

      const result = await PdfPng.exportPages(files[0], {
        pages: selected.join(","),
        dpi,
        outputName,
        onProgress: (done, total, pageNum) => {
          const el = document.getElementById("status");
          if (!el) return;
          el.classList.remove("hidden", "status-ok", "status-err");
          el.classList.add("status-info");
          el.textContent = `Rendu navigateur… page ${pageNum} (${done}/${total})`;
        },
      });

      return {
        filename: result.count === 1 ? result.filenames[0] : `${result.count} fichiers PNG`,
        size: null,
      };
    },
  },
  png2pdf: {
    title: "PNG → PDF",
    action: "Créer le PDF",
    multiple: true,
    minFiles: 1,
    kind: "image",
    accept: IMAGE_ACCEPT,
    nameField: "opt-img-pdf-name",
    dropHint: "Glissez vos PNG ici",
    dropSub: "plusieurs images → un seul PDF",
    fields: () => `
      <p class="text-sm text-sand-400">
        Une ou plusieurs images (PNG, JPEG, WebP…) → <span class="text-sand-200 font-medium">un seul PDF</span>.
        L’ordre de la liste devient l’ordre des pages.
      </p>
      <div class="field">
        <label for="opt-img-pdf-name">Nom du PDF</label>
        <input id="opt-img-pdf-name" type="text" placeholder="ex: scans" autocomplete="off" />
      </div>
      <div class="field">
        <label for="opt-img-page-format">Format des pages</label>
        <select id="opt-img-page-format">
          <option value="a4" selected>A4 (image ajustée, orientation auto)</option>
          <option value="original">Taille de l’image</option>
        </select>
      </div>`,
    onShow: () => {
      setTimeout(() => {
        const nameInput = document.getElementById("opt-img-pdf-name");
        if (nameInput && App.files[0] && !nameInput.value) {
          nameInput.value = App._imagePdfBaseName(App.files[0]);
        }
      }, 0);
    },
    run: async (files) => {
      const outputName = document.getElementById("opt-img-pdf-name")?.value?.trim() || "images";
      const pageFormat = document.getElementById("opt-img-page-format")?.value || "a4";
      const fd = new FormData();
      files.forEach((f) => fd.append("files", f));
      fd.append("page_format", pageFormat);
      fd.append("output_name", outputName);
      const stem = outputName.replace(/\.pdf$/i, "") || "images";
      return API.download("/convert/from-images", fd, `${stem}.pdf`);
    },
  },
  mergepng: {
    title: "Fusionner PNG",
    action: "Fusionner les images",
    multiple: true,
    minFiles: 2,
    kind: "image",
    accept: IMAGE_ACCEPT,
    nameField: "opt-merge-png-name",
    dropHint: "Glissez vos PNG ici",
    dropSub: "plusieurs PNG → une seule image",
    fields: () => `
      <p class="text-sm text-sand-400">
        Assemblez au moins 2 images en <span class="text-sand-200 font-medium">un seul PNG</span>.
        L’ordre de la liste est respecté (↑ ↓ pour réordonner).
      </p>
      <div class="field">
        <label for="opt-merge-png-name">Nom du PNG</label>
        <input id="opt-merge-png-name" type="text" placeholder="ex: planche" autocomplete="off" />
      </div>
      <div class="field">
        <label for="opt-merge-dir">Disposition</label>
        <select id="opt-merge-dir">
          <option value="vertical" selected>Verticale (l’une sous l’autre)</option>
          <option value="horizontal">Horizontale (côte à côte)</option>
        </select>
      </div>
      <div class="field">
        <label for="opt-merge-align">Alignement</label>
        <select id="opt-merge-align">
          <option value="center" selected>Centré</option>
          <option value="start">Haut / gauche</option>
          <option value="end">Bas / droite</option>
        </select>
      </div>
      <div class="field">
        <label for="opt-merge-gap">Espacement</label>
        <select id="opt-merge-gap">
          <option value="0" selected>Aucun</option>
          <option value="8">8 px</option>
          <option value="16">16 px</option>
          <option value="32">32 px</option>
        </select>
      </div>
      <div class="field">
        <label for="opt-merge-bg">Fond</label>
        <select id="opt-merge-bg">
          <option value="white" selected>Blanc</option>
          <option value="transparent">Transparent</option>
        </select>
      </div>`,
    onShow: () => {
      setTimeout(() => {
        const nameInput = document.getElementById("opt-merge-png-name");
        if (nameInput && App.files[0] && !nameInput.value) {
          nameInput.value = App._imagePdfBaseName(App.files[0]);
        }
      }, 0);
    },
    run: async (files) => {
      if (files.length < 2) throw new Error("Ajoutez au moins 2 images.");
      const outputName = document.getElementById("opt-merge-png-name")?.value?.trim() || "fusion";
      const fd = new FormData();
      files.forEach((f) => fd.append("files", f));
      fd.append("direction", document.getElementById("opt-merge-dir")?.value || "vertical");
      fd.append("align", document.getElementById("opt-merge-align")?.value || "center");
      fd.append("background", document.getElementById("opt-merge-bg")?.value || "white");
      fd.append("gap", document.getElementById("opt-merge-gap")?.value || "0");
      fd.append("output_name", outputName);
      const stem = outputName.replace(/\.png$/i, "") || "fusion";
      return API.download("/convert/merge-images", fd, `${stem}.png`);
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
    this._syncFileInput();
    this._syncDropzone();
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
        this._filterFilesForTool();
        this._renderOptions();
        this._syncFileInput();
        this._syncDropzone();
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

  _syncDropzone() {
    const cfg = TOOLS[this.tool];
    const hint = document.getElementById("dropzone-hint");
    const sub = document.getElementById("dropzone-sub");
    const empty = document.getElementById("preview-empty-text");
    if (cfg.kind === "image") {
      if (hint) hint.textContent = cfg.dropHint || "Glissez vos PNG ici";
      if (sub) sub.textContent = cfg.dropSub || "plusieurs images → un seul fichier";
      if (empty) empty.textContent = "Ajoutez des images pour prévisualiser";
    } else {
      if (hint) hint.textContent = "Glissez vos PDF ici";
      if (sub) sub.textContent = "ou cliquez pour parcourir";
      if (empty) empty.textContent = "Ajoutez un PDF pour prévisualiser les pages";
    }
  },

  _isAccepted(file) {
    const kind = TOOLS[this.tool]?.kind || "pdf";
    const name = (file.name || "").toLowerCase();
    if (kind === "image") {
      return (
        (file.type && file.type.startsWith("image/")) ||
        /\.(png|jpe?g|webp|gif|bmp)$/i.test(name)
      );
    }
    return file.type === "application/pdf" || name.endsWith(".pdf");
  },

  _imagePdfBaseName(file) {
    return (file?.name || "images").replace(/\.[^.]+$/, "") || "images";
  },

  _filterFilesForTool() {
    const kept = this.files.filter((f) => this._isAccepted(f));
    if (kept.length === this.files.length) {
      if (this.files.length && TOOLS[this.tool]?.kind === "image") {
        Preview.loadImages(this.files);
      }
      return;
    }
    this.files = kept;
    this._renderFileList();
    if (this.files.length) {
      this._loadPreview();
    } else {
      Preview.clear();
    }
  },

  async _loadPreview() {
    const cfg = TOOLS[this.tool];
    if (!this.files.length) {
      Preview.clear();
      return;
    }
    if (cfg.kind === "image") {
      Preview.loadImages(this.files);
      return;
    }
    try {
      await Preview.load(this.files[0]);
      if (this.tool === "redact") Preview.setRedactMode(true);
      if (this.tool === "reorder" && Preview.pageCount) {
        const orderInput = document.getElementById("opt-order");
        if (orderInput && !orderInput.value) {
          orderInput.value = Array.from({ length: Preview.pageCount }, (_, i) => i + 1).join(",");
        }
      }
      if (this.tool === "convert") {
        const nameInput = document.getElementById("opt-png-name");
        if (nameInput) nameInput.value = PdfPng.baseName(this.files[0]);
        this._refreshPngPicker();
      }
    } catch (err) {
      this._status(`Prévisualisation: ${err.message}`, "err");
    }
  },

  async _addFiles(list) {
    const cfg = TOOLS[this.tool];
    const accepted = list.filter((f) => this._isAccepted(f));
    if (!accepted.length) {
      this._status(
        cfg.kind === "image"
          ? "Seules les images (PNG, JPEG, WebP…) sont acceptées."
          : "Seuls les fichiers PDF sont acceptés.",
        "err"
      );
      return;
    }
    if (cfg.multiple) {
      this.files.push(...accepted);
    } else {
      this.files = [accepted[0]];
    }
    this._renderFileList();
    this._updateRunState();
    const nameId = cfg.nameField;
    if (nameId) {
      const nameInput = document.getElementById(nameId);
      if (nameInput && !nameInput.value && this.files[0]) {
        nameInput.value = this._imagePdfBaseName(this.files[0]);
      }
    }
    await this._loadPreview();
  },

  _removeFile(index) {
    this.files.splice(index, 1);
    this._renderFileList();
    this._updateRunState();
    this._loadPreview();
  },

  _moveFile(index, delta) {
    const j = index + delta;
    if (j < 0 || j >= this.files.length) return;
    const tmp = this.files[index];
    this.files[index] = this.files[j];
    this.files[j] = tmp;
    this._renderFileList();
    if (TOOLS[this.tool]?.kind === "image") {
      Preview.loadImages(this.files);
    }
  },

  _renderFileList() {
    const ul = document.getElementById("file-list");
    const canReorder = !!TOOLS[this.tool]?.multiple && this.files.length > 1;
    ul.innerHTML = this.files
      .map(
        (f, i) => `
      <li class="file-chip">
        <span class="text-mint-400 font-mono text-xs">${String(i + 1).padStart(2, "0")}</span>
        <span class="name" title="${f.name}">${f.name}</span>
        <span class="meta">${(f.size / 1024).toFixed(0)} Ko</span>
        ${
          canReorder
            ? `<button type="button" class="move" data-action="up" data-i="${i}" aria-label="Monter" ${i === 0 ? "disabled" : ""}>↑</button>
        <button type="button" class="move" data-action="down" data-i="${i}" aria-label="Descendre" ${i === this.files.length - 1 ? "disabled" : ""}>↓</button>`
            : ""
        }
        <button type="button" data-action="remove" data-i="${i}" aria-label="Retirer">×</button>
      </li>`
      )
      .join("");
    ul.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        const i = Number(btn.dataset.i);
        const action = btn.dataset.action;
        if (action === "up") this._moveFile(i, -1);
        else if (action === "down") this._moveFile(i, 1);
        else this._removeFile(i);
      });
    });
  },

  _renderOptions() {
    const cfg = TOOLS[this.tool];
    document.getElementById("options-title").textContent = cfg.title;
    document.getElementById("options-fields").innerHTML = cfg.fields();
    document.getElementById("run-btn").textContent = cfg.action;
    cfg.onShow?.();
  },

  _refreshPngPicker() {
    const el = document.getElementById("png-page-picker");
    if (!el) return;
    PagePicker.mount(el, Preview.pageCount || 0, { preselectAll: false });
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

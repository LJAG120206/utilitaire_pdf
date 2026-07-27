/**
 * Export PDF pages to PNG entirely in the browser via pdf.js + HTML5 canvas.
 * No backend / Ghostscript / node-canvas involved.
 */
const PdfPng = {
  _ready: null,

  /** Ensure pdf.js is loaded and worker is configured. */
  async ensureLib() {
    if (typeof pdfjsLib !== "undefined") {
      this._configureWorker();
      return pdfjsLib;
    }
    if (this._ready) return this._ready;

    this._ready = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js";
      s.onload = () => {
        try {
          this._configureWorker();
          resolve(pdfjsLib);
        } catch (err) {
          reject(err);
        }
      };
      s.onerror = () => reject(new Error("Impossible de charger pdf.js (CDN)."));
      document.head.appendChild(s);
    });
    return this._ready;
  },

  _configureWorker() {
    if (typeof pdfjsLib === "undefined") return;
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js";
  },

  /** Scale from approximate DPI (72 dpi base). */
  scaleFromDpi(dpi) {
    const n = Number(dpi) || 150;
    return Math.max(0.5, n / 72);
  },

  parsePageSpec(spec, pageCount) {
    const raw = (spec || "").trim();
    if (!raw || raw.toLowerCase() === "all" || raw === "*") {
      return Array.from({ length: pageCount }, (_, i) => i + 1);
    }
    const pages = new Set();
    for (const part of raw.split(",")) {
      const p = part.trim();
      if (!p) continue;
      if (p.includes("-")) {
        const [a, b] = p.split("-", 2).map((x) => parseInt(x, 10));
        if (Number.isNaN(a) || Number.isNaN(b)) continue;
        const lo = Math.min(a, b);
        const hi = Math.max(a, b);
        for (let i = lo; i <= hi; i++) {
          if (i >= 1 && i <= pageCount) pages.add(i);
        }
      } else {
        const n = parseInt(p, 10);
        if (!Number.isNaN(n) && n >= 1 && n <= pageCount) pages.add(n);
      }
    }
    return [...pages].sort((a, b) => a - b);
  },

  async loadDocument(file) {
    const lib = await this.ensureLib();
    const data = new Uint8Array(await file.arrayBuffer());
    return lib.getDocument({ data, useSystemFonts: true }).promise;
  },

  /**
   * Render one 1-based page to a PNG data URL via an off-screen canvas.
   */
  async pageToDataURL(pdf, pageNumber, scale = 2) {
    const page = await pdf.getPage(pageNumber);
    const viewport = page.getViewport({ scale });

    let canvas = document.getElementById("pdf-export-canvas");
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.id = "pdf-export-canvas";
      canvas.className = "hidden";
      canvas.setAttribute("aria-hidden", "true");
      document.body.appendChild(canvas);
    }

    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);

    const ctx = canvas.getContext("2d", { alpha: false });
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;
    return canvas.toDataURL("image/png");
  },

  downloadDataURL(dataUrl, filename) {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  },

  baseName(file) {
    return (file.name || "document").replace(/\.pdf$/i, "") || "document";
  },

  /** Sanitize user-chosen output stem (no path, no extension). */
  sanitizeOutputName(name, fallback = "export") {
    let stem = String(name || "").trim();
    stem = stem.replace(/\.png$/i, "");
    stem = stem.replace(/[<>:"/\\|?*\x00-\x1f]+/g, "_").replace(/\s+/g, "_");
    stem = stem.replace(/^[.\s]+|[.\s]+$/g, "");
    return stem || fallback;
  },

  /**
   * Export selected pages as PNG downloads (client-side only).
   * Multiple pages → `{name}_1.png`, `{name}_2.png`, … (index from 1).
   * Single page → `{name}.png`
   * @returns {{ count: number, filenames: string[] }}
   */
  async exportPages(file, { pages = "all", dpi = 150, outputName, onProgress } = {}) {
    const pdf = await this.loadDocument(file);
    const pageCount = pdf.numPages;
    const scale = this.scaleFromDpi(dpi);
    const list = this.parsePageSpec(pages, pageCount);

    if (!list.length) {
      throw new Error("Aucune page valide à exporter.");
    }

    const base = this.sanitizeOutputName(outputName, this.baseName(file));
    const filenames = [];
    const multi = list.length > 1;

    for (let i = 0; i < list.length; i++) {
      const pageNum = list[i];
      if (onProgress) onProgress(i + 1, list.length, pageNum);

      const dataUrl = await this.pageToDataURL(pdf, pageNum, scale);
      const name = multi ? `${base}_${i + 1}.png` : `${base}.png`;
      this.downloadDataURL(dataUrl, name);
      filenames.push(name);

      // Avoid browser blocking rapid multi-downloads
      if (multi && i < list.length - 1) {
        await new Promise((r) => setTimeout(r, 350));
      }
    }

    await pdf.destroy();
    return { count: filenames.length, filenames, pageCount };
  },
};

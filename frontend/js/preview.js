/** PDF page preview + redaction overlay + image sequence preview */
const Preview = {
  file: null,
  pageCount: 0,
  currentPage: 1,
  thumbUrls: [],
  redactRegions: [], // {page:0-based, x,y,width,height} normalized
  drawing: null,
  mode: "pdf", // "pdf" | "images"
  imageFiles: [],

  els: {},

  init() {
    this.els = {
      empty: document.getElementById("preview-empty"),
      stage: document.getElementById("preview-stage"),
      img: document.getElementById("preview-img"),
      nav: document.getElementById("preview-nav"),
      goto: document.getElementById("goto-page"),
      total: document.getElementById("page-total"),
      thumbs: document.getElementById("thumbnails"),
      canvas: document.getElementById("redact-canvas"),
      wrap: document.getElementById("preview-canvas-wrap"),
      prev: document.getElementById("prev-page"),
      next: document.getElementById("next-page"),
      first: document.getElementById("first-page"),
      last: document.getElementById("last-page"),
    };

    this.els.prev.addEventListener("click", () => this.goTo(this.currentPage - 1));
    this.els.next.addEventListener("click", () => this.goTo(this.currentPage + 1));
    this.els.first?.addEventListener("click", () => this.goTo(1));
    this.els.last?.addEventListener("click", () => this.goTo(this.pageCount));

    const jump = () => {
      const n = parseInt(this.els.goto?.value, 10);
      if (!Number.isNaN(n)) this.goTo(n);
      else if (this.els.goto) this.els.goto.value = String(this.currentPage);
    };
    this.els.goto?.addEventListener("change", jump);
    this.els.goto?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        jump();
      }
    });

    this._bindRedactCanvas();
  },

  async load(file) {
    this.clear();
    this.mode = "pdf";
    this.file = file;
    try {
      const info = await API.info(file);
      this.pageCount = info.page_count;
      this.els.empty.classList.add("hidden");
      this.els.stage.classList.remove("hidden");
      this.els.nav.hidden = false;
      if (this.els.goto) {
        this.els.goto.max = String(this.pageCount);
        this.els.goto.value = "1";
      }
      if (this.els.total) this.els.total.textContent = String(this.pageCount);
      await this.goTo(1);
      await this._buildThumbs();
      if (typeof App !== "undefined" && App.tool === "convert") {
        App._refreshPngPicker?.();
      }
    } catch (err) {
      this.clear();
      throw err;
    }
  },

  /** Preview a list of raster images (one "page" per file), client-side only. */
  loadImages(files) {
    this.clear();
    this.mode = "images";
    this.imageFiles = (files || []).slice();
    this.pageCount = this.imageFiles.length;
    this.file = this.imageFiles[0] || null;
    if (!this.pageCount) return;

    this.els.empty.classList.add("hidden");
    this.els.stage.classList.remove("hidden");
    this.els.nav.hidden = false;
    if (this.els.goto) {
      this.els.goto.max = String(this.pageCount);
      this.els.goto.value = "1";
    }
    if (this.els.total) this.els.total.textContent = String(this.pageCount);
    this.goTo(1);
    this._buildImageThumbs();
  },

  async goTo(page) {
    if (page < 1 || page > this.pageCount) return;
    if (this.mode === "images") {
      if (!this.imageFiles[page - 1]) return;
      this.currentPage = page;
      if (this.els.goto) this.els.goto.value = String(page);
      if (this.els.total) this.els.total.textContent = String(this.pageCount);
      const url = URL.createObjectURL(this.imageFiles[page - 1]);
      const prev = this.els.img.dataset.url;
      if (prev) URL.revokeObjectURL(prev);
      this.els.img.src = url;
      this.els.img.dataset.url = url;
      this.els.img.onload = () => this._syncCanvas();
      this._highlightThumb();
      return;
    }

    if (!this.file) return;
    this.currentPage = page;
    if (this.els.goto) this.els.goto.value = String(page);
    if (this.els.total) this.els.total.textContent = String(this.pageCount);
    const blob = await API.previewBlob(this.file, page);
    const url = URL.createObjectURL(blob);
    const prev = this.els.img.dataset.url;
    if (prev) URL.revokeObjectURL(prev);
    this.els.img.src = url;
    this.els.img.dataset.url = url;
    this.els.img.onload = () => this._syncCanvas();
    this._highlightThumb();
    this._redrawRedactions();
  },

  async _buildThumbs() {
    this.els.thumbs.innerHTML = "";
    this.thumbUrls.forEach((u) => URL.revokeObjectURL(u));
    this.thumbUrls = [];

    // Large docs: compact numbered strip (fast jump). Small docs: image thumbs.
    if (this.pageCount > 16) {
      this.els.thumbs.className = "mt-4 page-jump-strip";
      for (let i = 1; i <= this.pageCount; i++) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "page-chip" + (i === this.currentPage ? " selected" : "");
        btn.dataset.page = String(i);
        btn.textContent = String(i);
        btn.title = `Aller à la page ${i}`;
        btn.addEventListener("click", () => this.goTo(i));
        this.els.thumbs.appendChild(btn);
      }
      this._scrollActiveIntoView();
      return;
    }

    this.els.thumbs.className = "mt-4 flex gap-2 overflow-x-auto pb-2";
    for (let i = 1; i <= this.pageCount; i++) {
      try {
        const blob = await API.previewBlob(this.file, i, 72);
        const url = URL.createObjectURL(blob);
        this.thumbUrls.push(url);
        const img = document.createElement("img");
        img.src = url;
        img.alt = `Page ${i}`;
        img.className = "thumb" + (i === this.currentPage ? " active" : "");
        img.dataset.page = String(i);
        img.addEventListener("click", () => this.goTo(i));
        this.els.thumbs.appendChild(img);
      } catch {
        /* skip thumb on error */
      }
    }
  },

  _buildImageThumbs() {
    this.els.thumbs.innerHTML = "";
    this.thumbUrls.forEach((u) => URL.revokeObjectURL(u));
    this.thumbUrls = [];
    this.els.thumbs.className = "mt-4 flex gap-2 overflow-x-auto pb-2";

    this.imageFiles.forEach((file, idx) => {
      const page = idx + 1;
      const url = URL.createObjectURL(file);
      this.thumbUrls.push(url);
      const img = document.createElement("img");
      img.src = url;
      img.alt = file.name || `Image ${page}`;
      img.title = file.name || `Image ${page}`;
      img.className = "thumb" + (page === this.currentPage ? " active" : "");
      img.dataset.page = String(page);
      img.addEventListener("click", () => this.goTo(page));
      this.els.thumbs.appendChild(img);
    });
  },

  _highlightThumb() {
    this.els.thumbs.querySelectorAll(".thumb").forEach((el) => {
      el.classList.toggle("active", Number(el.dataset.page) === this.currentPage);
    });
    this.els.thumbs.querySelectorAll(".page-chip").forEach((el) => {
      el.classList.toggle("selected", Number(el.dataset.page) === this.currentPage);
    });
    this._scrollActiveIntoView();
  },

  _scrollActiveIntoView() {
    const active = this.els.thumbs.querySelector(".page-chip.selected, .thumb.active");
    active?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  },

  setRedactMode(enabled) {
    this.els.canvas.classList.toggle("hidden", !enabled);
    if (enabled) this._syncCanvas();
  },

  getRedactRegions() {
    return this.redactRegions.slice();
  },

  clearRedactions() {
    this.redactRegions = [];
    this._redrawRedactions();
  },

  _syncCanvas() {
    const img = this.els.img;
    const canvas = this.els.canvas;
    canvas.width = img.clientWidth;
    canvas.height = img.clientHeight;
    this._redrawRedactions();
  },

  _bindRedactCanvas() {
    const canvas = this.els.canvas;
    const toNorm = (e) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) / rect.width,
        y: (e.clientY - rect.top) / rect.height,
      };
    };

    canvas.addEventListener("mousedown", (e) => {
      if (canvas.classList.contains("hidden")) return;
      const p = toNorm(e);
      this.drawing = { x0: p.x, y0: p.y, x1: p.x, y1: p.y };
    });

    canvas.addEventListener("mousemove", (e) => {
      if (!this.drawing) return;
      const p = toNorm(e);
      this.drawing.x1 = p.x;
      this.drawing.y1 = p.y;
      this._redrawRedactions();
    });

    const endDraw = () => {
      if (!this.drawing) return;
      const d = this.drawing;
      this.drawing = null;
      const x = Math.min(d.x0, d.x1);
      const y = Math.min(d.y0, d.y1);
      const width = Math.abs(d.x1 - d.x0);
      const height = Math.abs(d.y1 - d.y0);
      if (width > 0.01 && height > 0.01) {
        this.redactRegions.push({
          page: this.currentPage - 1,
          x,
          y,
          width,
          height,
        });
      }
      this._redrawRedactions();
    };

    canvas.addEventListener("mouseup", endDraw);
    canvas.addEventListener("mouseleave", endDraw);
  },

  _redrawRedactions() {
    const canvas = this.els.canvas;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const drawRect = (r, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(
        r.x * canvas.width,
        r.y * canvas.height,
        r.width * canvas.width,
        r.height * canvas.height
      );
    };

    this.redactRegions
      .filter((r) => r.page === this.currentPage - 1)
      .forEach((r) => drawRect(r, "rgba(0,0,0,0.75)"));

    if (this.drawing) {
      const d = this.drawing;
      drawRect(
        {
          x: Math.min(d.x0, d.x1),
          y: Math.min(d.y0, d.y1),
          width: Math.abs(d.x1 - d.x0),
          height: Math.abs(d.y1 - d.y0),
        },
        "rgba(58,239,160,0.35)"
      );
    }
  },

  clear() {
    this.file = null;
    this.pageCount = 0;
    this.currentPage = 1;
    this.redactRegions = [];
    this.mode = "pdf";
    this.imageFiles = [];
    this.thumbUrls.forEach((u) => URL.revokeObjectURL(u));
    this.thumbUrls = [];
    if (this.els.img?.dataset.url) {
      URL.revokeObjectURL(this.els.img.dataset.url);
      delete this.els.img.dataset.url;
    }
    if (this.els.empty) this.els.empty.classList.remove("hidden");
    if (this.els.stage) this.els.stage.classList.add("hidden");
    if (this.els.nav) this.els.nav.hidden = true;
    if (this.els.thumbs) this.els.thumbs.innerHTML = "";
    this.setRedactMode(false);
  },
};

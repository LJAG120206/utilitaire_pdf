/**
 * Interactive multi-page selector for large PDFs.
 * Click numbers to toggle; range tools; sync with preview jump.
 */
const PagePicker = {
  selected: new Set(),
  pageCount: 0,
  root: null,

  mount(container, pageCount, { preselectAll = false } = {}) {
    this.root = container;
    this.pageCount = pageCount || 0;
    this.selected = new Set();
    if (preselectAll) {
      for (let i = 1; i <= this.pageCount; i++) this.selected.add(i);
    }
    this.render();
  },

  getSelected() {
    return [...this.selected].sort((a, b) => a - b);
  },

  getSpec() {
    return this.getSelected().join(",") || "";
  },

  clear() {
    this.selected.clear();
    this._refreshButtons();
    this._updateCount();
  },

  selectAll() {
    for (let i = 1; i <= this.pageCount; i++) this.selected.add(i);
    this._refreshButtons();
    this._updateCount();
  },

  invert() {
    for (let i = 1; i <= this.pageCount; i++) {
      if (this.selected.has(i)) this.selected.delete(i);
      else this.selected.add(i);
    }
    this._refreshButtons();
    this._updateCount();
  },

  applyRange(from, to) {
    let a = parseInt(from, 10);
    let b = parseInt(to, 10);
    if (Number.isNaN(a) || Number.isNaN(b)) return;
    if (a > b) [a, b] = [b, a];
    a = Math.max(1, a);
    b = Math.min(this.pageCount, b);
    for (let i = a; i <= b; i++) this.selected.add(i);
    this._refreshButtons();
    this._updateCount();
  },

  toggle(page) {
    if (this.selected.has(page)) this.selected.delete(page);
    else this.selected.add(page);
    this._refreshButtons();
    this._updateCount();
  },

  render() {
    if (!this.root) return;
    if (!this.pageCount) {
      this.root.innerHTML = `<p class="text-xs text-sand-400">Chargez un PDF pour choisir les pages.</p>`;
      return;
    }

    this.root.innerHTML = `
      <div class="flex flex-wrap items-center gap-2 mb-2">
        <button type="button" class="picker-action" data-act="all">Tout</button>
        <button type="button" class="picker-action" data-act="none">Aucune</button>
        <button type="button" class="picker-action" data-act="invert">Inverser</button>
        <span class="text-xs text-sand-400 font-mono ml-auto" data-count></span>
      </div>
      <div class="flex flex-wrap items-end gap-2 mb-3">
        <div class="field flex-1 min-w-[4.5rem] !mb-0">
          <label for="picker-from">De</label>
          <input id="picker-from" type="number" min="1" max="${this.pageCount}" value="1" />
        </div>
        <div class="field flex-1 min-w-[4.5rem] !mb-0">
          <label for="picker-to">À</label>
          <input id="picker-to" type="number" min="1" max="${this.pageCount}" value="${this.pageCount}" />
        </div>
        <button type="button" class="picker-action shrink-0 mb-0.5" data-act="range">+ Plage</button>
      </div>
      <div class="page-grid" data-grid></div>
      <p class="text-xs text-sand-400 mt-2">Clic = sélectionner · double-clic = aperçu de la page</p>
    `;

    const grid = this.root.querySelector("[data-grid]");
    const frag = document.createDocumentFragment();
    for (let i = 1; i <= this.pageCount; i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "page-chip";
      btn.dataset.page = String(i);
      btn.textContent = String(i);
      btn.title = `Page ${i}`;
      frag.appendChild(btn);
    }
    grid.appendChild(frag);

    this.root.querySelectorAll("[data-act]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const act = btn.dataset.act;
        if (act === "all") this.selectAll();
        else if (act === "none") this.clear();
        else if (act === "invert") this.invert();
        else if (act === "range") {
          this.applyRange(
            this.root.querySelector("#picker-from")?.value,
            this.root.querySelector("#picker-to")?.value
          );
        }
      });
    });

    grid.addEventListener("click", (e) => {
      const chip = e.target.closest(".page-chip");
      if (!chip) return;
      this.toggle(Number(chip.dataset.page));
    });

    grid.addEventListener("dblclick", (e) => {
      const chip = e.target.closest(".page-chip");
      if (!chip) return;
      e.preventDefault();
      const page = Number(chip.dataset.page);
      if (typeof Preview !== "undefined") Preview.goTo(page);
    });

    this._refreshButtons();
    this._updateCount();
  },

  _refreshButtons() {
    if (!this.root) return;
    this.root.querySelectorAll(".page-chip").forEach((btn) => {
      const n = Number(btn.dataset.page);
      btn.classList.toggle("selected", this.selected.has(n));
    });
  },

  _updateCount() {
    const el = this.root?.querySelector("[data-count]");
    if (el) el.textContent = `${this.selected.size} / ${this.pageCount}`;
  },
};

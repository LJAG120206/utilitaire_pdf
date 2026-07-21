/** API client for PDF Toolbox */
const API = {
  base: "/api",

  async health() {
    const res = await fetch(`${this.base}/health`);
    if (!res.ok) throw new Error("API indisponible");
    return res.json();
  },

  async postForm(endpoint, formData) {
    const res = await fetch(`${this.base}${endpoint}`, {
      method: "POST",
      body: formData,
    });
    if (!res.ok) {
      let detail = `Erreur ${res.status}`;
      try {
        const data = await res.json();
        detail = data.detail || JSON.stringify(data);
      } catch {
        detail = (await res.text()) || detail;
      }
      throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
    }
    return res;
  },

  async download(endpoint, formData, fallbackName) {
    const res = await this.postForm(endpoint, formData);
    const blob = await res.blob();
    const cd = res.headers.get("Content-Disposition") || "";
    const match = cd.match(/filename="?([^";]+)"?/i);
    const filename = match ? match[1] : fallbackName;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return { filename, size: blob.size };
  },

  async json(endpoint, formData) {
    const res = await this.postForm(endpoint, formData);
    return res.json();
  },

  async previewBlob(file, page = 1, dpi = 110) {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("page", String(page));
    fd.append("dpi", String(dpi));
    const res = await this.postForm("/edit/preview", fd);
    return res.blob();
  },

  async info(file) {
    const fd = new FormData();
    fd.append("file", file);
    return this.json("/edit/info", fd);
  },
};

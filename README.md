# PDF Toolbox

Utilitaire web **privé** d’administration de fichiers PDF, conçu pour tourner en local sur votre serveur.

Fusion, découpage, réorganisation, rotation, masquage sécurisé (redaction), conversion et OCR — **aucune donnée n’est envoyée à l’extérieur**.

> **Mode opératoire de lancement** : voir [`MODE_OPERATOIRE.md`](./MODE_OPERATOIRE.md) (installation, démarrage Docker / Python, vérifications, dépannage).

**Lancement Windows rapide** : double-cliquer `Lancer_PDF_Toolbox.bat` ou `PDF_Toolbox.exe` (ouvre le navigateur automatiquement).

---

## Fonctionnalités

| Outil | Description |
|--------|-------------|
| **Fusionner** | Combine plusieurs PDF en un seul |
| **Découper** | Extraire des pages ou séparer chaque page (ZIP) |
| **Pivoter** | Rotation 90° / 180° / 270° (toutes pages ou sélection) |
| **Réorganiser** | Réordonner les pages |
| **Supprimer** | Retirer des pages |
| **Masquer** | Redaction sécurisée (zones dessinées ou recherche de texte) — contenu réellement effacé |
| **Export PNG** | PDF → PNG **dans le navigateur** (pdf.js + canvas, sans serveur) |
| **PNG → PDF** | Une ou plusieurs images (PNG, JPEG, WebP…) → **un seul PDF** |
| **Fusionner PNG** | Plusieurs images → **un seul PNG** (vertical / horizontal) |
| **OCR** | Extraction de texte (Tesseract, FR/EN) |

---

## Stack

- **Backend** : Python 3.11, FastAPI, PyMuPDF (`fitz`), pypdf, pdf2image, pytesseract
- **Frontend** : HTML / JS, Tailwind CSS (CDN), drag & drop + prévisualisation des pages
- **Conteneur** : Docker & Docker Compose

---

## Structure du projet

```
utilitaire_pdf/
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── utils.py
│   │   ├── routers/          # /merge, /split, /edit, /convert, /ocr, /redact
│   │   └── services/
│   ├── requirements.txt
│   ├── uploads/ | temp/ | output/
├── frontend/
│   ├── index.html
│   ├── css/app.css
│   └── js/                   # api.js, preview.js, app.js
├── scripts/
│   ├── init_git.ps1
│   └── init_git.sh
├── Dockerfile
├── docker-compose.yml
├── .env.example
├── .gitignore
└── README.md
```

---

## Prérequis

### Option A — Docker (recommandé)

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Windows / macOS / Linux)

### Option B — Installation locale

- Python **3.11+**
- [Poppler](https://github.com/oschwartz10612/poppler-windows/releases) (pour `pdf2image` ; un fallback PyMuPDF existe)
- [Tesseract OCR](https://github.com/UB-Mannheim/tesseract/wiki) + langues `fra` et `eng`

Sous Windows, ajoutez Poppler et Tesseract au `PATH`.

---

## Lancement rapide

### Avec Docker Compose

```bash
git clone https://github.com/LJAG120206/utilitaire_pdf.git
cd utilitaire_pdf
docker compose up --build
```

Ouvrez [http://localhost:8742](http://localhost:8742).

API interactive : [http://localhost:8742/docs](http://localhost:8742/docs).

### En local (venv Python)

```bash
cd utilitaire_pdf
python -m venv .venv

# Windows PowerShell
.\.venv\Scripts\Activate.ps1

# Linux / macOS
source .venv/bin/activate

pip install -r backend/requirements.txt
copy .env.example .env   # ou: cp .env.example .env

cd backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8742
```

---

## Export PNG (navigateur uniquement)

L’onglet **Export PNG** utilise [`pdf.js`](https://mozilla.github.io/pdf.js/) côté client :

1. lecture du PDF dans le navigateur ;
2. rendu de chaque page dans un `<canvas>` HTML5 ;
3. téléchargement via `canvas.toDataURL('image/png')`.

Aucune dépendance système (Ghostscript, Poppler, node-canvas) n’est requise pour cette fonctionnalité.


Préfixe : `/api`

| Méthode | Route | Rôle |
|---------|--------|------|
| `GET` | `/api/health` | Santé du service |
| `POST` | `/api/merge` | Fusion (`files[]`) |
| `POST` | `/api/split` | Extraction (`file`, `pages`) |
| `POST` | `/api/split/all` | Une page = un PDF (ZIP) |
| `POST` | `/api/edit/rotate` | Rotation |
| `POST` | `/api/edit/reorder` | Réorganisation |
| `POST` | `/api/edit/delete` | Suppression de pages |
| `POST` | `/api/edit/info` | Métadonnées / pages |
| `POST` | `/api/edit/preview` | Aperçu PNG d’une page |
| `POST` | `/api/redact/regions` | Masquage par zones |
| `POST` | `/api/redact/text` | Masquage par texte |
| `POST` | `/api/convert/to-images` | PDF → PNG (ZIP) |
| `POST` | `/api/convert/from-images` | Images → un PDF (`files[]`, `page_format`, `output_name`) |
| `POST` | `/api/convert/merge-images` | Images → un PNG (`files[]`, `direction`, `align`, `background`, `gap`, `output_name`) |
| `POST` | `/api/ocr` | OCR JSON ou PDF |

---

## Intégration Git / GitHub

Dépôt distant : [https://github.com/LJAG120206/utilitaire_pdf](https://github.com/LJAG120206/utilitaire_pdf)

### Script d’initialisation (recommandé)

**Windows (PowerShell)** — depuis la racine du projet :

```powershell
.\scripts\init_git.ps1
```

**Linux / macOS** :

```bash
chmod +x scripts/init_git.sh
./scripts/init_git.sh
```

Le script exécute : `git init`, premier commit, ajout du remote `origin`, puis propose le `push`.

### Commandes manuelles

Si le dossier n’est **pas encore** un dépôt Git :

```bash
cd utilitaire_pdf
git init
git add .
git commit -m "Initial commit: PDF Toolbox (FastAPI + frontend)"
git branch -M main
git remote add origin https://github.com/LJAG120206/utilitaire_pdf.git
git push -u origin main
```

Si le dépôt Git existe déjà et qu’il faut seulement **lier** le remote :

```bash
git remote remove origin 2>/dev/null
git remote add origin https://github.com/LJAG120206/utilitaire_pdf.git
git remote -v
git push -u origin main
```

Authentification GitHub : [Personal Access Token](https://github.com/settings/tokens) ou SSH :

```bash
git remote set-url origin git@github.com:LJAG120206/utilitaire_pdf.git
```

---

## Sécurité & confidentialité

- Application destinée à un usage **local / réseau privé**
- Les uploads sont traités sur le serveur et stockés temporairement dans `backend/uploads`, `temp`, `output`
- Le masquage (redaction) utilise les annotations PyMuPDF puis `apply_redactions` : le contenu sous-jacent est **supprimé**, pas seulement recouvert
- Ne pas exposer le port 8742 sur Internet sans reverse proxy, HTTPS et contrôle d’accès

---

## Licence

Usage interne / privé. Adaptez selon vos besoins.

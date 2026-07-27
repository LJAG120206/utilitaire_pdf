# Mode opératoire — Lancement de PDF Toolbox

Document opérationnel pour **récupérer**, **installer** et **démarrer** l’application PDF Toolbox sur un poste ou un serveur local.

| Élément | Valeur |
|--------|--------|
| Application | PDF Toolbox |
| Port par défaut | `8000` |
| URL | http://localhost:8000 |
| API (docs) | http://localhost:8000/docs |
| Dépôt | https://github.com/LJAG120206/utilitaire_pdf |

---

## 1. Objectif

Mettre à disposition l’interface web d’administration PDF (fusion, découpage, édition, masquage, export PNG navigateur, OCR) en **local**, sans exposition Internet obligatoire.

---

## 2. Prérequis

Choisir **une** des deux méthodes ci-dessous.

### Méthode A — Docker (recommandée)

| Logiciel | Version minimale |
|----------|------------------|
| Docker Desktop | Version récente avec Compose v2 |
| Git | Optionnel (si clone depuis GitHub) |

### Méthode B — Python local

| Logiciel | Version / remarque |
|----------|--------------------|
| Python | **3.11+** |
| Git | Optionnel |
| Tesseract OCR | Requis **uniquement** pour l’outil OCR (`fra` + `eng`) |
| Poppler | Optionnel (fallback PyMuPDF pour certaines conversions serveur) |

> L’**Export PNG** fonctionne entièrement dans le navigateur (pdf.js) : **aucune** dépendance système (Ghostscript, Poppler, canvas) n’est nécessaire pour cette fonction.

---

## 3. Récupération du projet

### Depuis GitHub

```powershell
git clone https://github.com/LJAG120206/utilitaire_pdf.git
cd utilitaire_pdf
```

### Déjà présent en local

```powershell
cd C:\Users\<utilisateur>\Projects\utilitaire_pdf
git pull
```

---

## 4. Lancement avec Docker Compose

### 4.1 Démarrage

À la racine du projet :

```powershell
docker compose up --build
```

Ou en arrière-plan :

```powershell
docker compose up --build -d
```

### 4.2 Vérification

1. Ouvrir un navigateur sur **http://localhost:8000**
2. Contrôler le badge **API OK** en haut à droite
3. (Optionnel) Tester **http://localhost:8000/api/health** → `{"status":"ok",...}`

### 4.3 Arrêt

```powershell
docker compose down
```

---

## 5. Lancement en local (venv Python) — Windows

### 5.1 Première installation (une seule fois)

```powershell
cd utilitaire_pdf

python -m venv .venv
.\.venv\Scripts\Activate.ps1

pip install -r backend\requirements.txt

copy .env.example .env
```

> Si l’activation du venv est bloquée par la politique d’exécution PowerShell :
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

### 5.2 Démarrages suivants

```powershell
cd utilitaire_pdf
.\.venv\Scripts\Activate.ps1
cd backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Alternative : double-clic sur `run.bat` (si le venv existe déjà à la racine).

### 5.3 Vérification

- Interface : **http://localhost:8000**
- Santé API : **http://localhost:8000/api/health**

### 5.4 Arrêt

Dans le terminal où tourne uvicorn : `Ctrl + C`

---

## 6. Lancement en local — Linux / macOS

```bash
cd utilitaire_pdf
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
cp .env.example .env

cd backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

---

## 7. Accès et usage courant

| Action | Comment |
|--------|---------|
| Ouvrir l’outil | http://localhost:8000 |
| Changer d’outil | Onglets (Fusionner, Découper, Export PNG, etc.) |
| Déposer un PDF | Zone drag & drop ou clic |
| Export PNG | Nom de sortie + grille de pages + Exporter |
| Documentation API | http://localhost:8000/docs |

Les fichiers traités restent sur la machine (`backend/uploads`, `backend/temp`, `backend/output`).

---

## 8. Contrôles en cas de problème

| Symptôme | Vérification / action |
|----------|------------------------|
| Badge **API offline** | Le serveur n’est pas démarré, ou mauvais port |
| Port 8000 déjà utilisé | Changer le port : `uvicorn ... --port 8001` ou modifier `docker-compose.yml` |
| `ModuleNotFoundError` | Activer le venv et relancer `pip install -r backend/requirements.txt` |
| OCR en échec | Installer Tesseract + langues `fra` / `eng`, vérifier le `PATH` |
| Page blanche / JS manquant | Hard refresh (`Ctrl+F5`), vérifier que le serveur sert bien `/js/...` |
| Docker build échoue | Docker Desktop démarré, espace disque suffisant, relancer `docker compose up --build` |

Test santé rapide :

```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/health
```

---

## 9. Checklist de mise en service

- [ ] Projet cloné ou à jour (`git pull`)
- [ ] Docker **ou** venv Python prêt
- [ ] Service démarré sans erreur dans le terminal
- [ ] http://localhost:8000 accessible
- [ ] Badge **API OK** visible
- [ ] Test simple (ex. fusion de 2 PDF ou export PNG d’une page)

---

## 10. Sécurité (rappel)

- Usage prévu : **réseau local / privé**
- Ne pas exposer le port 8000 sur Internet sans reverse proxy, HTTPS et contrôle d’accès
- Les PDF uploadés sont stockés temporairement sur le serveur hôte

---

*Document à conserver dans le dépôt Git avec le code source.*

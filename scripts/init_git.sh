#!/usr/bin/env bash
# PDF Toolbox — initialisation Git + remote GitHub
# Usage: ./scripts/init_git.sh

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
REMOTE_URL="https://github.com/LJAG120206/utilitaire_pdf.git"

cd "$REPO_ROOT"
echo "==> Répertoire: $REPO_ROOT"

if [ ! -d .git ]; then
  echo "==> git init"
  git init
else
  echo "==> Dépôt Git déjà initialisé"
fi

git add .
if git status --porcelain | grep -q .; then
  echo "==> Premier commit"
  git commit -m "Initial commit: PDF Toolbox (FastAPI + frontend)"
else
  echo "==> Rien à committer"
fi

git branch -M main

if git remote | grep -qx origin; then
  echo "==> Mise à jour du remote origin"
  git remote set-url origin "$REMOTE_URL"
else
  echo "==> Ajout du remote origin"
  git remote add origin "$REMOTE_URL"
fi

git remote -v

echo ""
echo "Remote configuré: $REMOTE_URL"
echo "Pour publier: git push -u origin main"
read -r -p "Lancer le push maintenant ? (o/N) " PUSH
if [[ "$PUSH" == "o" || "$PUSH" == "O" ]]; then
  git push -u origin main
fi

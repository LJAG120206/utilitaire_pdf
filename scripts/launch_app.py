#!/usr/bin/env python3
"""
Lanceur PDF Toolbox :
  - démarre uvicorn
  - attend que l'API soit prête
  - ouvre le navigateur sur http://127.0.0.1:8742
  - Ctrl+C pour arrêter le serveur
"""
from __future__ import annotations

import os
import sys
import time
import socket
import signal
import subprocess
import webbrowser
import urllib.error
import urllib.request
from pathlib import Path

HOST = "127.0.0.1"
PORT = 8742
URL = f"http://{HOST}:{PORT}"
HEALTH_URL = f"{URL}/api/health"
READY_TIMEOUT_S = 90


def project_root() -> Path:
    if getattr(sys, "frozen", False):
        # Exécutable PyInstaller placé à la racine du projet
        return Path(sys.executable).resolve().parent
    return Path(__file__).resolve().parent.parent


def venv_python(root: Path) -> Path | None:
    candidates = [
        root / ".venv" / "Scripts" / "python.exe",
        root / ".venv" / "bin" / "python",
        root / ".venv" / "bin" / "python3",
    ]
    for p in candidates:
        if p.exists():
            return p
    return None


def port_in_use(host: str, port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(0.5)
        return sock.connect_ex((host, port)) == 0


def wait_until_ready(timeout: float = READY_TIMEOUT_S) -> bool:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(HEALTH_URL, timeout=1.5) as resp:
                if resp.status == 200:
                    return True
        except (urllib.error.URLError, TimeoutError, OSError):
            pass
        time.sleep(0.4)
    return False


def print_banner(root: Path) -> None:
    print("=" * 56)
    print("  PDF Toolbox — lanceur")
    print("=" * 56)
    print(f"  Projet : {root}")
    print(f"  URL    : {URL}")
    print("  Arrêt  : Ctrl+C dans cette fenêtre")
    print("=" * 56)
    print()


def main() -> int:
    root = project_root()
    backend = root / "backend"
    print_banner(root)

    if not (backend / "app" / "main.py").exists():
        print("ERREUR: dossier backend introuvable.")
        print("Placez ce lanceur à la racine du projet utilitaire_pdf.")
        input("Entrée pour fermer…")
        return 1

    py = venv_python(root)
    if py is None:
        print("ERREUR: environnement virtuel .venv introuvable.")
        print()
        print("Installez d'abord les dépendances :")
        print("  python -m venv .venv")
        print(r"  .\.venv\Scripts\Activate.ps1")
        print(r"  pip install -r backend\requirements.txt")
        input("Entrée pour fermer…")
        return 1

    already_up = False
    if port_in_use(HOST, PORT):
        if wait_until_ready(timeout=3):
            print(f"Serveur déjà actif sur {URL}")
            already_up = True
        else:
            print(f"ERREUR: le port {PORT} est occupé par un autre processus.")
            input("Entrée pour fermer…")
            return 1

    proc: subprocess.Popen | None = None
    if not already_up:
        env = os.environ.copy()
        env["PYTHONUNBUFFERED"] = "1"
        cmd = [
            str(py),
            "-m",
            "uvicorn",
            "app.main:app",
            "--host",
            "0.0.0.0",
            "--port",
            str(PORT),
        ]
        print("Démarrage du serveur…")
        proc = subprocess.Popen(
            cmd,
            cwd=str(backend),
            env=env,
        )

        print("Attente de la disponibilité de l'API…")
        if not wait_until_ready():
            print("ERREUR: le serveur n'a pas répondu à temps.")
            if proc.poll() is None:
                proc.terminate()
            input("Entrée pour fermer…")
            return 1
        print("API prête.")

    print(f"Ouverture du navigateur → {URL}")
    webbrowser.open(URL)

    if already_up:
        print("Le serveur tournait déjà — cette fenêtre peut être fermée.")
        input("Entrée pour fermer…")
        return 0

    assert proc is not None

    def _shutdown(signum=None, frame=None):  # noqa: ARG001
        print("\nArrêt du serveur…")
        if proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(timeout=8)
            except subprocess.TimeoutExpired:
                proc.kill()

    signal.signal(signal.SIGINT, _shutdown)
    if hasattr(signal, "SIGTERM"):
        signal.signal(signal.SIGTERM, _shutdown)

    print("Serveur en cours d'exécution. Ctrl+C pour arrêter.")
    try:
        returncode = proc.wait()
    except KeyboardInterrupt:
        _shutdown()
        returncode = 0

    print("Serveur arrêté.")
    return returncode or 0


if __name__ == "__main__":
    raise SystemExit(main())

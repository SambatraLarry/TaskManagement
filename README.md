# TaskManagement

Application web de gestion de projets et de tâches : API **Django REST Framework** + interface **React**.

## Fonctionnalités

- Projets avec membres et rôles : propriétaire, manager, membre, lecteur
- Tâches numérotées par projet (`TM-1`, `TM-2`…), sous-tâches, étiquettes, priorités, échéances
- Tableau Kanban : statuts `À faire`, `En cours`, `En revue`, `Terminée`, `Annulée`
- Commentaires, pièces jointes, historique des modifications
- Tableau de bord personnel : mes tâches, en retard, à échéance sous 7 jours
- Authentification JWT, documentation de l'API avec Swagger

## Stack

| Couche | Technologies |
|---|---|
| Backend | Python 3.11, Django 5.2, DRF, SimpleJWT, django-filter, drf-spectacular |
| Base de données | PostgreSQL 16 (Docker) |
| Frontend | React (Vite) — *à venir* |
| Tests | pytest, pytest-django, factory-boy |

## Arborescence

```
TaskManagement/
├── docker-compose.yml      # PostgreSQL
├── backend/
│   ├── config/             # settings, urls, wsgi/asgi
│   ├── apps/
│   │   ├── accounts/       # utilisateurs, authentification
│   │   ├── projects/       # projets, membres, étiquettes, permissions
│   │   └── tasks/          # tâches, commentaires, pièces jointes, historique
│   └── tests/
└── frontend/               # à venir
```

## Prérequis

- Python 3.11+
- Docker (pour PostgreSQL)
- Node.js 20+ (pour le frontend)

## Installation du backend

```bash
# 1. Base de données (port 5433 sur la machine)
docker compose up -d db

# 2. Environnement Python
cd backend
python -m venv .venv
.venv\Scripts\activate          # Windows
# source .venv/bin/activate     # Linux / macOS
pip install -r requirements-dev.txt

# 3. Configuration
copy .env.example .env          # Windows (cp sous Linux / macOS)

# 4. Base et lancement
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

| URL | Contenu |
|---|---|
| http://localhost:8000/api/docs/ | Documentation Swagger |
| http://localhost:8000/admin/ | Administration Django |

## Variables d'environnement (`backend/.env`)

| Variable | Rôle | Défaut |
|---|---|---|
| `DEBUG` | Mode debug | `False` |
| `SECRET_KEY` | Clé secrète Django | *à changer en production* |
| `ALLOWED_HOSTS` | Hôtes autorisés | `localhost,127.0.0.1` |
| `DATABASE_URL` | Connexion à la base | SQLite si absente |
| `CORS_ALLOWED_ORIGINS` | Origines du frontend | `http://localhost:5173` |
| `TIME_ZONE` | Fuseau horaire | `UTC` |
| `MAX_ATTACHMENT_SIZE_MB` | Taille max d'une pièce jointe | `10` |

## Tests

```bash
cd backend
pytest
```

## Rôles et permissions (résumé)

| Action | Propriétaire | Manager | Membre | Lecteur |
|---|:-:|:-:|:-:|:-:|
| Consulter le projet et ses tâches | ✓ | ✓ | ✓ | ✓ |
| Modifier le projet, gérer les étiquettes | ✓ | ✓ | – | – |
| Gérer les membres | ✓ | membres / lecteurs | – | – |
| Archiver, supprimer, transférer le projet | ✓ | – | – | – |
| Créer une tâche, commenter, joindre un fichier | ✓ | ✓ | ✓ | – |
| Modifier une tâche | ✓ | ✓ | si créateur ou assigné | – |
| Supprimer une tâche | ✓ | ✓ | si créateur | – |

Les administrateurs (`is_staff`) ont tous les droits. Un projet archivé est en lecture seule.

## Branches Git

```
master  ←  develop  ←  backend
```

- `master` : version stable
- `develop` : intégration
- `backend` : développement de l'API

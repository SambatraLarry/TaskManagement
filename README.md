# TaskManagement

TaskManagement est une application web pour gérer des projets et des tâches en équipe. Ce guide vous amène d'un ordinateur sans rien d'installé jusqu'à votre première tâche.

- Projets avec quatre rôles : propriétaire, manager, membre, lecteur
- Tâches avec échéance, priorité, étiquettes, sous-tâches, commentaires et pièces jointes
- Quatre façons de les voir : tableau, liste, calendrier et vue d'ensemble, avec les retards en rouge
- Historique des modifications, thème clair ou sombre, affichage adapté au téléphone

**Sommaire** : [Prérequis](#1-installer-les-prérequis), [Installation](#2-installer-lapplication), [Premiers pas](#3-premiers-pas), [Usage quotidien](#4-au-quotidien), [Problèmes](#5-en-cas-de-problème), [Réglages](#6-réglages), [Développement](#7-pour-les-développeurs)

## 1. Installer les prérequis

| Logiciel | Version | À quoi il sert | Pour vérifier |
|---|---|---|---|
| [Git](https://git-scm.com/downloads) | récente | Télécharger le code | `git --version` |
| [Python](https://www.python.org/downloads/) | 3.11 ou plus | Faire tourner le serveur | `python --version` |
| [Node.js](https://nodejs.org/) | 22.13 ou plus, version LTS conseillée | Faire tourner l'interface | `node --version` |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) | récente | Héberger la base de données PostgreSQL | `docker --version` |

Sous Windows, cochez « Add python.exe to PATH » pendant l'installation de Python.

**Vous ne voulez pas installer Docker ?** L'application fonctionne aussi avec SQLite, une base contenue dans un simple fichier. C'est suffisant pour l'essayer seul : suivez les indications « Sans Docker » ci-dessous.

## 2. Installer l'application

L'application a trois parties : la **base de données** garde vos informations, le **serveur** (Django) les traite, et l'**interface** (React) les affiche dans le navigateur.

Les commandes sont données pour **PowerShell** sous Windows. Quand elles changent sous macOS ou Linux, la variante est indiquée.

### Étape 1 : télécharger le code

```powershell
git clone https://github.com/SambatraLarry/TaskManagement.git
cd TaskManagement
```

### Étape 2 : démarrer la base de données

Ouvrez Docker Desktop, attendez qu'il soit prêt, puis lancez :

```powershell
docker compose up -d db
```

**Résultat attendu :** `docker compose ps` affiche `taskmanagement-db` avec l'état `Up`.

> **Sans Docker :** passez cette étape.

### Étape 3 : installer le serveur

Créez un environnement Python isolé, puis activez-le :

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
```

Sous macOS ou Linux : `python3 -m venv .venv`, puis `source .venv/bin/activate`.

**Résultat attendu :** `(.venv)` apparaît au début de la ligne du terminal.

Installez ensuite les dépendances et créez le fichier de réglages :

```powershell
cd backend
pip install -r requirements.txt
copy .env.example .env
```

Sous macOS ou Linux, remplacez `copy` par `cp`.

Ce fichier `backend/.env` est nécessaire : sans lui, les photos de profil et les pièces jointes ne s'affichent pas. Ses valeurs conviennent telles quelles pour un usage sur votre ordinateur.

> **Sans Docker :** ouvrez `backend/.env` et supprimez la ligne qui commence par `DATABASE_URL=`. Les données iront dans `backend/db.sqlite3`.

### Étape 4 : préparer la base et créer votre compte

Toujours dans `backend/` :

```powershell
python manage.py migrate
python manage.py createsuperuser
```

La première commande crée les tables. La seconde demande une adresse email et un mot de passe, qui reste invisible pendant la saisie. Ce compte sera l'**administrateur** de l'application.

### Étape 5 : lancer le serveur

```powershell
python manage.py runserver
```

**Résultat attendu :** le terminal affiche `Starting development server at http://127.0.0.1:8000/`. Laissez-le ouvert : le fermer arrête le serveur.

### Étape 6 : lancer l'interface

Ouvrez un **deuxième terminal** dans le dossier `TaskManagement` :

```powershell
cd frontend
npm install
npm run dev
```

**Résultat attendu :** le terminal affiche `Local: http://localhost:5173/`. Laissez-le ouvert lui aussi.

### Étape 7 : se connecter

Ouvrez http://localhost:5173 et connectez-vous avec le compte de l'étape 4. La vue d'ensemble affiche « Bonjour, aucune tâche en retard » : l'installation est terminée.

## 3. Premiers pas

1. **Complétez votre profil.** Cliquez sur votre nom en haut à droite, puis sur « Mon profil », pour ajouter votre prénom, votre nom et une photo.
2. **Créez les comptes de votre équipe.** Dans « Utilisateurs », cliquez sur « Créer un compte ». Donnez à chaque personne son email et son mot de passe initial : elle pourra le changer dans son profil.
3. **Créez un projet.** Dans « Projets », cliquez sur « Créer un projet ». Sa clé sert à numéroter les tâches : la clé `WEB` donne `WEB-1`, `WEB-2`, etc.
4. **Ajoutez des membres.** Dans l'onglet « Membres » du projet, choisissez une personne et son rôle.
5. **Créez une tâche.** Dans l'onglet « Tableau », cliquez sur « Ajouter une tâche » dans une colonne. Faites ensuite glisser la carte d'une colonne à l'autre pour changer son statut.

### Qui peut faire quoi

| Action | Propriétaire | Manager | Membre | Lecteur |
|---|:-:|:-:|:-:|:-:|
| Consulter le projet et ses tâches | ✓ | ✓ | ✓ | ✓ |
| Créer une tâche, commenter, joindre un fichier | ✓ | ✓ | ✓ | – |
| Modifier une tâche | ✓ | ✓ | s'il l'a créée ou si elle lui est assignée | – |
| Supprimer une tâche | ✓ | ✓ | s'il l'a créée | – |
| Modifier le projet, gérer les étiquettes | ✓ | ✓ | – | – |
| Gérer les membres | ✓ | membres et lecteurs seulement | – | – |
| Archiver, supprimer ou transférer le projet | ✓ | – | – | – |

Un administrateur de l'application a tous les droits, dans tous les projets. Un projet archivé est en lecture seule.

## 4. Au quotidien

### Démarrer

Dans un premier terminal, à la racine du projet :

```powershell
docker compose up -d db
.venv\Scripts\Activate.ps1
cd backend
python manage.py runserver
```

Dans un second :

```powershell
cd frontend
npm run dev
```

Sans Docker, ignorez la première commande. Sous macOS ou Linux, activez l'environnement avec `source .venv/bin/activate`.

### Arrêter

Appuyez sur `Ctrl+C` dans chaque terminal, puis lancez `docker compose stop` à la racine. Vos données sont conservées.

**Attention :** `docker compose down -v` supprime définitivement la base de données.

### Installer une nouvelle version

À la racine du projet, avec l'environnement Python activé :

```powershell
git pull
pip install -r backend/requirements.txt
python backend/manage.py migrate
npm install --prefix frontend
```

Relancez ensuite le serveur et l'interface.

## 5. En cas de problème

| Ce que vous voyez | Cause et solution |
|---|---|
| L'exécution de scripts est désactivée, au moment d'activer `.venv` | PowerShell bloque les scripts. Lancez `Set-ExecutionPolicy -Scope Process Bypass`, puis réessayez. Le réglage ne vaut que pour ce terminal. |
| `ModuleNotFoundError: No module named 'django'` ou `'environ'` | L'environnement n'est pas activé. Reprenez la commande d'activation de l'étape 3 : `(.venv)` doit être visible. |
| `connection refused` ou `connection failed` sur le port 5433 | La base n'est pas démarrée, ou pas encore prête. Vérifiez Docker Desktop, lancez `docker compose up -d db`, attendez dix secondes et réessayez. |
| `port is already allocated` pour le port 5433 | Un autre programme l'utilise. Créez à la racine un fichier `.env` contenant `POSTGRES_PORT=5434`, et mettez le même port dans `DATABASE_URL` de `backend/.env`. |
| « Le serveur ne répond pas » dans l'application, ou `ECONNREFUSED 127.0.0.1:8000` dans le terminal de l'interface | Le serveur est arrêté. Relancez `python manage.py runserver` et laissez son terminal ouvert. |
| « Email ou mot de passe incorrect » avec un compte qui fonctionnait | Vous avez peut-être changé de base : PostgreSQL et SQLite ne partagent pas leurs comptes. Vérifiez `DATABASE_URL`, ou recréez un administrateur. |
| Mot de passe oublié | Un administrateur peut le remplacer dans « Utilisateurs ». Sinon, dans `backend/` : `python manage.py changepassword adresse@exemple.com`. |
| « Requête ralentie » à la connexion | Les essais sont limités à 10 par minute. Patientez une minute. |
| Photos et pièces jointes introuvables | `backend/.env` est absent ou ne contient pas `DEBUG=True`. Corrigez-le, puis relancez le serveur. |

## 6. Réglages

Ils se trouvent dans `backend/.env`. Relancez le serveur après chaque modification.

| Variable | Rôle | Valeur si elle est absente |
|---|---|---|
| `DATABASE_URL` | Adresse de la base de données | SQLite, dans `backend/db.sqlite3` |
| `DEBUG` | Mode développement, avec erreurs détaillées et envoi des fichiers | `False` |
| `SECRET_KEY` | Clé qui signe les connexions | Une clé publique, à ne jamais utiliser en ligne |
| `ALLOWED_HOSTS` | Adresses auxquelles le serveur répond | `localhost,127.0.0.1` |
| `CORS_ALLOWED_ORIGINS` | Sites autorisés à appeler l'API directement | `http://localhost:5173` |
| `TIME_ZONE` | Fuseau horaire du serveur, par exemple `Europe/Paris` | `UTC` |
| `MAX_ATTACHMENT_SIZE_MB` | Taille maximale d'une pièce jointe, en Mo | `10` |

### Avant une mise en ligne

Ce guide installe l'application sur votre ordinateur, pas sur un serveur public. Avant de l'exposer sur Internet :

- **Réglages.** Mettez `DEBUG=False`, votre domaine dans `ALLOWED_HOSTS` et une vraie `SECRET_KEY`, à générer ainsi :

  ```powershell
  python -c "import secrets; print(secrets.token_urlsafe(50))"
  ```

- **Même adresse.** `npm run dev` ne sert qu'en développement. En ligne, le serveur web doit servir l'interface construite par `npm run build` et transmettre `/api` à Django, sur le même domaine.
- **HTTPS.** Il est indispensable pour protéger les connexions.
- **Fichiers.** Avec `DEBUG=False`, Django n'envoie plus les photos ni les pièces jointes : le serveur web doit servir `/media`. Sans protection supplémentaire, toute personne qui connaît l'adresse d'une pièce jointe peut l'ouvrir, même sans compte.

## 7. Pour les développeurs

| Partie | Technologies |
|---|---|
| Serveur | Python, Django 5.2, Django REST Framework, SimpleJWT |
| Base de données | PostgreSQL 16 |
| Interface | React 19, TypeScript, Vite, Tailwind CSS, TanStack Query |

```
TaskManagement/
├── docker-compose.yml      # base PostgreSQL
├── backend/
│   ├── config/             # réglages et adresses
│   ├── apps/
│   │   ├── accounts/       # utilisateurs, authentification
│   │   ├── projects/       # projets, membres, étiquettes, permissions
│   │   └── tasks/          # tâches, commentaires, pièces jointes, historique
│   └── tests/
└── frontend/
    └── src/
        ├── pages/          # un dossier par écran
        ├── components/     # éléments d'interface réutilisés
        ├── hooks/          # lecture et modification des données
        └── services/       # appels à l'API et règles de droits
```

Quand le serveur est lancé :

| Ressource | Adresse |
|---|---|
| Documentation de l'API | http://localhost:8000/api/docs/ |
| Administration Django | http://localhost:8000/admin/ |

### Vérifier une modification

Pour le serveur, dans `backend/`, avec l'environnement activé :

```powershell
pip install pytest pytest-django factory-boy
pytest
```

Pour l'interface, dans `frontend/` :

```powershell
npm run lint
npm run build
```

### Branches

- `master` : version stable
- `develop` : intégration
- `backend/feat/…` et `frontend/feat/…` : une branche par fonctionnalité

## Licences des ressources

- Icônes et logo : [Font Awesome Free](https://fontawesome.com), sous licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Le logo est l'icône `list-check` sur un fond indigo.
- Police : [Figtree](https://fonts.google.com/specimen/Figtree), sous licence SIL Open Font License 1.1.

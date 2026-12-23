# Gestion collaborative de tickets — UAZ

Application de gestion de projets et de tickets construite avec **MongoDB**, **Express**, **React** et **Vite**.

## 1. Modèle de données

La base `uaz_tickets` contient six collections : `users`, `projects`, `members`, `tickets`, `comments` et `password_reset_tokens`. Les adhésions aux projets sont conservées dans la collection séparée `members` avec un index unique `{ projectId, userId }`. La vue `users_public` exclut le champ `passwordHash`.

## 2. Prérequis

- Node.js 20 ou supérieur et npm
- MongoDB 7 ou supérieur et `mongosh`
- MongoDB Database Tools (`mongodump`, `mongorestore`) pour la partie sauvegarde

## 3. Installation

Depuis la racine du projet :

```bash
# Initialiser les collections et les validateurs (ATTENTION : réinitialise les collections gérées)
mongosh mongo/01_creation.js

# Charger les données de démonstration (ATTENTION : efface les documents existants des 6 collections)
mongosh mongo/02_donnees.js

# Créer les index, dont l'index de recherche textuelle et l'index TTL
mongosh mongo/04_index.js

# Configurer l'API
cd backend
npm install
cp .env.example .env
```

Modifier `backend/.env` avec une clé `JWT_SECRET` aléatoire d'au moins 32 caractères. Pour générer une clé :

```bash
openssl rand -hex 32
```

Exemple de configuration locale :

```dotenv
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/uaz_tickets
JWT_SECRET=REMPLACER_PAR_VOTRE_CLE_ALEATOIRE
CLIENT_URL=http://localhost:5173
NODE_ENV=development
```

Démarrer l'API dans le premier terminal :

```bash
cd backend
npm run dev
```

Dans un second terminal, démarrer le frontend :

```bash
cd frontend
npm install
npm run dev
```

Ouvrir <http://localhost:5173>. Vérifier l'API sur <http://localhost:5000/api/health>.

## 4. Comptes de démonstration

Le script `mongo/02_donnees.js` crée sept comptes de test :

- `user1@example.com` à `user7@example.com`
- Mot de passe commun local : `password`

Ces comptes et ce mot de passe sont exclusivement destinés à une démonstration sur une machine locale. Ne les utilisez jamais en production. Le hash bcrypt de démonstration est inclus dans le script de données.

## 5. Fonctionnalités

- Inscription, connexion JWT, profil et réinitialisation locale de mot de passe
- Création et consultation de projets
- Gestion des membres et des rôles propriétaire / administrateur / membre
- Tableau Kanban avec quatre statuts
- Création, assignation, modification de statut et suppression des tickets
- Commentaires avec modification/suppression réservée à leur auteur
- Tableau de bord avec agrégations MongoDB
- Recherche textuelle dans les titres et descriptions
- Validations MongoDB, index composés, index textuel et TTL
- Scripts de migration, rôles MongoDB et sauvegarde/restauration

## 6. Migration A5

Le fichier `mongo/examen_taches.js` présent dans cette archive est un **jeu de données de démonstration reconstruit**, et non un fichier officiel remis par l'enseignant. Il génère 16 tâches fictives avec le schéma attendu (`titre`, `fait`, `creeLe`) pour tester le script de migration.

Pour tester cette migration sur une base dédiée ou après sauvegarde :

```bash
mongosh mongo/examen_taches.js
mongosh mongo/03_migration.js
```

Le script de migration exige exactement 16 documents dans `taches`, crée un projet, migre les tâches et renomme la collection source en `taches_archive`. Ne le relancez pas sur une base déjà migrée. Pour le rendu, signalez clairement que les données source ont été reconstruites faute de fichier officiel fourni.

## 7. Administration et sauvegarde

Le script `mongo/05_admin.js` demande deux mots de passe (12 caractères minimum), crée la vue `users_public` sans `passwordHash`, un compte applicatif `app_tickets` en lecture/écriture et un compte `tableau_de_bord` en lecture seule. Il suppose que l'administrateur MongoDB courant possède les droits de gestion des rôles et utilisateurs.

Après activation de l'authentification MongoDB, adapter `MONGODB_URI` pour utiliser `app_tickets`. Le compte de tableau de bord est créé pour démontrer le moindre privilège ; l'API principale continue d'utiliser le compte configuré dans `MONGODB_URI`.

La suppression d'un projet effectue une suppression en cascade compatible avec une instance MongoDB standalone : commentaires, tickets, puis projet. Cette séquence n'est pas une transaction multi-documents ; effectuer une sauvegarde avant toute opération sensible.

Pour sauvegarder et vérifier une restauration dans la base dédiée `uaz_tickets_verif` :

```bash
# Sans authentification MongoDB (configuration locale par défaut)
bash mongo/06_sauvegarde.sh

# Avec authentification : fournir une URI d’administration ayant aussi accès à uaz_tickets_verif
export BACKUP_MONGODB_URI="mongodb://ADMIN:SECRET@127.0.0.1:27017/?authSource=admin"
bash mongo/06_sauvegarde.sh
```

Le script remplace le contenu de `uaz_tickets_verif` et compare les nombres de documents. Les sauvegardes ne doivent pas être commitées sur Git.

## 8. Tests

Tests unitaires des utilitaires d'accès :

```bash
cd backend
npm test
```

Vérification de sécurité des dépendances :

```bash
npm audit
```

Compilation du frontend :

```bash
cd frontend
npm run build
```

Vérification rapide de l'API :

```bash
curl -i http://localhost:5000/api/health
curl -i http://localhost:5000/api/projects
```

La deuxième requête doit répondre `401` sans token.

## 9. Dépôt et sécurité

- Ne jamais commiter `.env`, `node_modules`, `dist`, ni les sauvegardes.
- Les secrets doivent rester dans `backend/.env` et être remplacés sur toute autre machine.
- Les mots de passe utilisateurs sont stockés sous forme de hash bcrypt.
- Les tokens de réinitialisation sont stockés sous forme de hash SHA-256, expirent après une heure et ne peuvent être utilisés qu'une fois.
- Le lien de réinitialisation n'est retourné par l'API qu'en mode non-production pour les tests locaux ; en production, il doit être transmis par un service email.

### Tests de sécurité des six scénarios

Après avoir démarré MongoDB, exécuté `01_creation.js` et `02_donnees.js`, puis démarré l'API :

```bash
bash scripts/test_security.sh
```

Le script utilise les sept comptes de démonstration, ne montre pas les tokens et vérifie les six refus attendus. Il ne doit être lancé que sur la base de démonstration : il suppose les noms et les relations créés par `02_donnees.js`.
# ExamenMi_Mongo
# GESTION-DE-TICKETS

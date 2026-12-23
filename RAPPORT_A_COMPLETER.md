# Rapport de projet — Gestion collaborative de tickets

**Université :** Université Adventiste Zurcher
**Étudiant :** [Nom et prénom]
**Cours :** Conception et administration de bases de données
**Date :** [Date de remise]

> Compléter les champs entre crochets et insérer uniquement des captures et résultats réellement obtenus sur votre machine. Ne pas déclarer un test réussi sans preuve.

## 1. Présentation et architecture

L'application est une solution collaborative de gestion de projets et de tickets. Elle utilise MongoDB pour la persistance, Express pour l'API REST et React pour l'interface utilisateur.

Architecture :
- `frontend/` : interface React/Vite et appels HTTP vers l'API ;
- `backend/` : API Express, authentification JWT, règles d'accès et agrégations ;
- `mongo/` : scripts de création, données, migration, index, administration et sauvegarde.

**Capture 1 —** [Page d'accueil / connexion]
**Capture 2 —** [Vue des projets]

## 2. Modèle documentaire

| Collection | Rôle | Relations principales |
|---|---|---|
| `users` | Comptes et profils | Référencée par projets, tickets, commentaires et tokens |
| `projects` | Projets collaboratifs | `ownerId` |
| `members` | Adhésions aux projets | `projectId`, `userId`, `role` |
| `tickets` | Tâches d'un projet | `projectId`, `creePar`, `assignees` |
| `comments` | Discussions des tickets | `ticketId`, `auteurId` |
| `password_reset_tokens` | Réinitialisation de mot de passe | `userId`, `tokenHash`, `expiresAt` |

### Justification de l'imbrication et des références

- Les adhésions sont stockées dans la collection séparée `members` sous forme de documents `{ projectId, userId, role, addedAt }`. Un index unique sur `{ projectId, userId }` empêche les adhésions en double et un index sur `{ userId, projectId }` accélère la recherche des projets d’un utilisateur.
- Les tickets référencent leur projet avec `projectId`, car les tickets et les projets sont consultés et gérés séparément.
- Les assignés sont référencés par ObjectId dans `assignees`, car un utilisateur peut participer à plusieurs projets et tickets.
- Les commentaires sont dans une collection séparée, car leur nombre peut croître indépendamment du ticket.
- Les tokens de réinitialisation sont séparés et possèdent une date d'expiration TTL.

**À insérer :** exemples BSON anonymisés d'un utilisateur, d'un projet, d'un ticket, d'un commentaire et d'un token.

## 3. Validation et intégrité

Le script `mongo/01_creation.js` crée les collections avec `$jsonSchema` et un index unique sur l'email. Les insertions invalides doivent être rejetées avec le code MongoDB `121`.

**Résultats à joindre :** sortie réelle du script et preuve des refus de validation.
**Capture 3 —** [Collections et validateurs]

## 4. Données et migration

Le script `mongo/02_donnees.js` insère les données de démonstration.

**Comptages réellement obtenus :**
- Utilisateurs : [valeur]
- Projets : [valeur]
- Adhésions (`members`) : [valeur]
- Tickets : [valeur]
- Commentaires : [valeur]

Le fichier `mongo/examen_taches.js` de cette version est une reconstruction de données de test (16 tâches), et non le script officiel de l'enseignant. Le script `mongo/03_migration.js` convertit ces tâches en tickets et renomme la collection source en `taches_archive` après vérification du nombre migré.

**Résultat réel de migration :** [sortie]
**Capture 4 —** [Collection taches_archive et tickets migrés]

## 5. Fonctionnalités applicatives

Documenter avec captures et résultats réels :
- inscription et connexion ;
- création d'un projet et gestion des membres ;
- création et assignation des tickets ;
- changement de statut dans le Kanban ;
- ajout et gestion des commentaires ;
- profil et réinitialisation du mot de passe ;
- recherche textuelle et tableau de bord.

**Captures 5 à 9 —** [Une capture par fonctionnalité importante]

## 6. Contrôle d'accès — six tests de refus

Compléter le tableau avec le statut HTTP réellement obtenu, le compte utilisé et une capture ou sortie `curl` anonymisée.

| N° | Scénario refusé | Résultat attendu | Résultat observé |
|---:|---|---:|---|
| 1 | Un membre tente d'ajouter un autre membre | 403 | [À tester] |
| 2 | Assignation d'un utilisateur qui n'appartient pas au projet | 403 | [À tester] |
| 3 | Création d'un ticket dans un projet archivé ou inactif | 400 | [À tester] |
| 4 | Suppression du ticket créé par un autre utilisateur | 403 | [À tester] |
| 5 | Modification du commentaire d'un autre utilisateur | 403 | [À tester] |
| 6 | Suppression d'un projet par un administrateur qui n'en est pas propriétaire | 403 | [À tester] |

## 7. Agrégations, index et performances

Présenter les pipelines et résultats des agrégations demandées par le sujet : répartition par statut, retards, charge de travail, tickets les plus commentés, progression et statistiques par projet.

**À joindre :**
- sorties réelles `explain("executionStats")` avant et après l'index ;
- liste des index créés ;
- preuve de recherche `$text` ;
- preuve de l'index TTL sur `password_reset_tokens`.

**Capture 10 —** [Tableau de bord]
**Capture 11 —** [Index et explain]

## 8. Administration, sécurité et sauvegarde

Décrire les comptes MongoDB créés par `mongo/05_admin.js`, leurs rôles et la vue `users_public` qui exclut `passwordHash`.

**Sauvegarde/restauration :** joindre la sortie réelle de `mongo/06_sauvegarde.sh` et les nombres de documents comparés entre `uaz_tickets` et `uaz_tickets_verif`.

Décrire le test d'injection NoSQL (un objet envoyé comme mot de passe doit être rejeté par la validation de type).

## 9. Limites et hypothèses

- La réinitialisation de mot de passe fournit un lien uniquement en mode développement ; une mise en production exige un service d'envoi d'emails.
- La suppression en cascade d'un projet est compatible avec MongoDB standalone, mais n'est pas atomique sur plusieurs collections. Une sauvegarde préalable est recommandée.
- Le jeu `examen_taches.js` est reconstruit pour la démonstration et ne doit pas être présenté comme le fichier officiel fourni par l'enseignant.
- Les résultats de tests et les captures doivent correspondre à l'exécution réelle de la version remise.

## 10. Conclusion

[Présenter les fonctionnalités terminées, les choix de modélisation, les mesures de sécurité et les limites restantes.]

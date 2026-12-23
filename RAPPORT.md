UNIVERSITÉ ADVENTISTE ZURCHER
RAPPORT
Application web collaborative de gestion de tickets avec MongoDB
Examen mi-semestre --- Conception et administration des bases de
données
Licence 3 Informatique · Année académique 2026--2027

  Élément           Information
  Étudiant          RASAMIZAFY Sitrakiniaina Simeon
Technologies      MongoDB, Express.js, React, Node.js
Base de données   uaz_tickets
Dépôt de code     MegaloDev/GESTION-DE-TICKETS
Date              23 décembre 2026
Résumé
Ce projet transforme une liste de tâches simple en une application
collaborative organisée par projets. Les utilisateurs peuvent se
connecter, consulter leurs projets, gérer des membres, suivre les
tickets dans un tableau Kanban et échanger des commentaires. MongoDB
assure le stockage documentaire, les validations, les agrégations et les
index.

Ce rapport décrit le modèle documentaire, les choix de références, les
contrôles de gestion, les performances et l'administration. Les
résultats mentionnés comme vérifiés sont ceux confirmés pendant les
travaux. Les preuves qui nécessitent encore une sortie de terminal ou
une réponse HTTP sont explicitement signalées comme à compléter.
1. Architecture et modèle documentaire
1.1 Architecture générale
L'application suit une architecture client--serveur. Le frontend React,
construit avec Vite, communique avec une API REST Express.js. L'API
vérifie l'authentification et les autorisations avant d'interroger
MongoDB au moyen du driver Node.js.

Les responsabilités sont séparées : l'interface présente les écrans,
l'API applique les règles métier et la base conserve les données et
impose les contraintes structurelles.
1.2 Collections principales
  Collection                          Rôle et champs principaux
  users                             Comptes : nom, prénom, email
unique, téléphone, passwordHash,
dates.

  projects                          Projets : nom, description, statut,
ownerId (ObjectId), dates.

  members                           Relations projet/utilisateur :
projectId, userId, rôle,
addedAt.

  tickets                           Tickets : projectId, titre,
description, statut,
dateEstimation, creePar,
assignees[], dates.

  comments                          Commentaires : ticketId,
auteurId, contenu, createdAt.

  password_reset_tokens             Jetons de réinitialisation :
tokenHash, expiresAt et
référence utilisateur.
taches_archive                    Conservation des 16 tâches
historiques après migration.
1.3 Exemples de documents
Projet (forme simplifiée) :
{
  _id: ObjectId("..."),
  nom: "Reprise de l'ancienne application",
  statut: "Actif",
  ownerId: ObjectId("..."),
  createdAt: ISODate("...")
}
Ticket (forme simplifiée) :
{
  _id: ObjectId("..."),
  projectId: ObjectId("..."),
  titre: "Préparer le rapport",
  statut: "À faire",
  dateEstimation: ISODate("..."),
  creePar: ObjectId("..."),
  assignees: [ObjectId("...")]
}
1.4 Justification des références
Les tickets référencent leur projet et leurs utilisateurs par ObjectId
afin d'éviter de recopier les informations susceptibles de changer. Les
commentaires référencent leur ticket et leur auteur. Les membres sont
séparés dans une collection dédiée : cela permet d'indexer la paire
projet/utilisateur et d'empêcher les adhésions en double.

Les champs courts et propres à un document restent stockés directement
dans celui-ci. Cette approche facilite les recherches ciblées et évite
les tableaux de membres intégrés aux projets.
2. Validation, données et migration
2.1 Validation des documents
Les collections métier sont créées avec un validateur MongoDB
$jsonSchema, validationLevel: "strict" et
validationAction: "error". Les schémas contrôlent les types BSON, les
champs obligatoires et les valeurs autorisées.

Exemples : email sous forme de chaîne respectant un motif, ownerId et
projectId de type ObjectId, dates de type Date, statut de ticket
limité à « À faire », « En cours », « En validation » ou « Terminé », et
assignees sous forme de tableau d'ObjectId.

Un index unique sur users.email empêche deux comptes d'utiliser la
même adresse. Les erreurs de validation MongoDB (code 121) et de
duplication (code 11000) doivent être converties par l'API en messages
compréhensibles.
2.2 Données de départ et migration
Le jeu de données de démonstration définit sept utilisateurs, des
projets couvrant les états Actif, Inactif et Archivé, des membres, des
tickets et des commentaires.

Le script de migration convertit les 16 anciennes tâches en tickets d'un
projet actif nommé « Reprise de l'ancienne application ». Le titre et la
date de création sont conservés ; le champ fait devient le statut
Terminé ou À faire ; la description est renseignée ; l'échéance est
fixée à la date de création plus quatorze jours ; le créateur est le
propriétaire et la liste des assignés est vide.

Le script vérifie le nombre de tickets migrés avec countDocuments
avant de renommer l'ancienne collection en taches_archive. Si le
nombre n'est pas égal à 16, la migration interrompt l'opération et ne
procède pas au renommage.
2.3 État vérifié pendant les travaux
La base uaz_tickets a été contrôlée après migration. Les collections
members et taches_archive existent ; six relations de membres ont
été migrées depuis les anciens tableaux de membres intégrés. Les quatre
documents projet ne conservent plus le champ members. Les
vérifications d'intégrité ont relevé zéro référence orpheline pour les
relations contrôlées.

Une adhésion supplémentaire de l'utilisateur user2@example.com au
projet de reprise a ensuite été créée et vérifiée dans members.
2.4 Hypothèses de modélisation
Le propriétaire est conservé dans projects.ownerId et n'est pas
dupliqué comme adhésion dans members. Les administrateurs et membres
ordinaires sont stockés dans members. Une personne assignée doit être
soit le propriétaire, soit un membre du projet. Les dates sont stockées
en BSON Date et les références en ObjectId.
3. Application et règles de gestion
3.1 Fonctionnalités applicatives
L'application comprend l'inscription et la connexion, une
authentification par JWT, la consultation du profil, la liste des
projets, la gestion des membres, un Kanban à quatre colonnes, la
création et la modification de tickets, l'assignation, les commentaires,
la recherche et un tableau de bord.

Les routes protégées exigent un jeton valide. Les mots de passe sont
comparés à des empreintes bcrypt et ne sont pas conservés en clair.

Pendant les tests, le serveur Express s'est connecté à uaz_tickets sur
le port 5000. La route de santé a répondu correctement, une requête non
authentifiée sur /api/projects a renvoyé 401, la connexion du compte
de démonstration user1@example.com a produit un jeton, /api/auth/me
a confirmé l'identité, et la liste des projets accessibles a renvoyé
deux projets.
3.2 Règles métier appliquées
  Règle                               Contrôle attendu
  Accès au projet                     Seuls le propriétaire, les
administrateurs et les membres
accèdent au projet.

  Gestion des rôles                   Le propriétaire gère les
administrateurs ; propriétaire et
administrateurs gèrent les membres.

  Tickets                             Création réservée aux projets
Actifs ; date d'échéance non
antérieure à la création.

  Assignation                         Chaque assigné doit appartenir à
l'équipe du projet ou en être
propriétaire.

  Suppression                         Un ticket ne peut être supprimé que
par son créateur ; la suppression
d'un projet entraîne celle de ses
tickets et commentaires.

  Commentaires                        Seul l'auteur peut modifier ou
supprimer son commentaire.
Refus sans effet                    Une action interdite ne doit
modifier aucun document.
3.3 Preuves des six refus exigées
Le sujet demande six tentatives via curl, Postman ou mongosh avec la
requête et la réponse réellement obtenue :
1. Un membre ajoute quelqu'un au projet.
2. Une personne hors projet est assignée à un ticket.
3. Création d'un ticket dans un projet archivé.
4. Un membre supprime le ticket d'un autre.
5. Un membre modifie le commentaire d'un autre.
6. Un administrateur tente de supprimer le projet.
À compléter avant remise : les extraits de conversations
disponibles décrivent les contrôles dans le code, mais ne contiennent
pas les six sorties HTTP réelles. Il faut insérer pour chaque cas la
commande envoyée, le code HTTP, le JSON de réponse et, si possible, la
vérification que la base n'a pas changé. Ne pas présenter des réponses
supposées comme des tests exécutés.

4. Agrégations et performances
4.1 Tableau de bord
Les indicateurs attendus sont : tickets par statut et par projet ;
tickets en retard non terminés avec nombre de jours de retard ; charge
de travail par personne ; trois tickets les plus commentés ; pourcentage
d'avancement de chaque projet.

Le sujet demande également une agrégation $facet unique avec trois
volets pour un tableau de bord de projet : répartition par statut,
tickets en retard et tickets sans assigné.

Les captures de l'interface ont montré le tableau de bord et les
indicateurs de statut/progression. Les panneaux « Charge de travail » et
« Tickets les plus commentés » ont toutefois affiché « Aucune donnée »
lors d'une vérification. Leur résultat doit être recontrôlé avec des
tickets assignés et des commentaires présents, ainsi qu'avec les filtres
d'accès au projet.
4.2 Index créés
  Index                                             Utilité
  users.email (unique)                            Recherche de compte et unicité des
emails.

  tickets { assignees, statut, dateEstimation }   Mes tickets : filtrage des tickets
non terminés assignés et tri par
échéance.

  tickets { titre, description } text             Recherche plein texte par titre et
description.

  tickets { projectId, createdAt: -1 }            Tickets d'un projet triés par date
de création.

  comments { ticketId, createdAt }                Commentaires d'un ticket dans
l'ordre chronologique.

  projects.ownerId                                Projets dont l'utilisateur est
propriétaire.

  members { projectId, userId } unique            Éviter une double adhésion au même
projet.

  members { userId, projectId }                   Retrouver les projets d'un
utilisateur.

  password_reset_tokens.tokenHash unique          Recherche d'un jeton de
réinitialisation.
password_reset_tokens.expiresAt TTL             Suppression automatique après
l'échéance.
4.3 Explain avant / après
La mesure réalisée avant l'index ESR a montré un parcours COLLSCAN sur
36 documents. Après création de idx_my_tickets_esr, le plan a utilisé
IXSCAN. La sortie rapportée indique une clé examinée et zéro document
examiné ; le nombre de documents retournés était nul parce que
l'utilisateur choisi dans la requête n'avait pas de ticket
correspondant.

Cette mesure confirme l'utilisation de l'index, mais ne constitue pas
une comparaison de temps représentative sur un résultat non vide. Pour
un rapport final, il est préférable de refaire explain avec un compte
ayant au moins un ticket assigné.

L'ordre assignees → statut → dateEstimation suit le principe ESR :
champs d'égalité d'abord, puis le champ de tri. L'index TTL est bien
présent avec expireAfterSeconds: 0 sur expiresAt ; il reste à
joindre une preuve temporelle montrant qu'un jeton expiré disparaît
effectivement après une heure.
5. Administration, sécurité et conclusion
5.1 Moindre privilège et vue de lecture
Le sujet exige un utilisateur applicatif app_tickets limité au rôle
readWrite sur uaz_tickets, ainsi qu'un utilisateur tableau_de_bord
en lecture seule sans accès aux empreintes de mots de passe.

Les éléments consultés confirment l'existence du script
mongo/05_admin.js dans les livrables prévus, mais aucune sortie de
création ou de test des deux comptes n'a été retrouvée dans les preuves
disponibles.
À insérer dans la version finale : sortie de db.getUser(...) ou
test de connexion avec chaque compte, liste des rôles effectifs, et
requête de lecture démontrant que la vue publique n'expose pas
passwordHash. Ne jamais inclure les mots de passe dans le rapport.

5.2 Sauvegarde et restauration
Le projet prévoit un script mongo/06_sauvegarde.sh utilisant
mongodump. Une sauvegarde de sécurité locale a été créée avant les
corrections dans sauvegarde/avant_correction_20261223_210349.

Cette copie constitue un point de retour avant modification, mais elle
ne prouve pas à elle seule la restauration exigée par le sujet. Il faut
joindre la sortie d'un mongorestore vers uaz_tickets_verif et la
comparaison des nombres de documents collection par collection.
5.3 Protection contre l'injection NoSQL
Le contrôle attendu consiste à envoyer un objet de type { "$ne": "" }
à la place du mot de passe. L'API doit rejeter les champs qui ne sont
pas des chaînes, rechercher le compte par email, puis utiliser
bcrypt.compare sur le mot de passe fourni. Le filtre MongoDB ne doit
jamais comparer directement le mot de passe reçu.

La preuve du test d'injection (commande et réponse) reste à ajouter.
5.4 Correction frontend
Une correction a été apportée aux gestionnaires de création de projet,
de ticket et d'ajout de commentaire. L'élément de formulaire est
conservé dans une variable avant les opérations asynchrones, puis
réinitialisé via cette référence après la requête. Cette modification
évite l'accès à e.currentTarget après un await.

Le build de production Vite a été exécuté avec succès après la
correction.
5.5 Conclusion
Le projet dispose d'une base MongoDB structurée, d'une migration des 16
tâches, d'index fonctionnels et d'une application React/Express dont les
principales fonctions ont été testées : authentification, accès aux
projets, Kanban et gestion des membres.

Les vérifications de performance ont confirmé le passage d'un COLLSCAN
à un IXSCAN pour la requête ciblée. Avant la remise, les preuves des
six refus, les tests des comptes MongoDB, le TTL effectif, la
restauration de sauvegarde et l'injection doivent être ajoutés afin que
le rapport reflète entièrement les exigences de l'épreuve.
Référence : sujet « Examen Mi-Semestre --- Conception et
administration des bases de données », L3 Informatique, 2026--2027.
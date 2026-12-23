# Préparation des livrables — Gestion de tickets

## A. Avant la remise

- [ ] Exécuter les scripts MongoDB sur la base prévue pour la démonstration.
- [ ] Démarrer l'API et vérifier `/api/health`.
- [ ] Démarrer React et vérifier la connexion depuis le navigateur.
- [ ] Créer les captures d'écran réelles de l'application.
- [ ] Exécuter `backend/npm test`.
- [ ] Exécuter `frontend/npm run build`.
- [ ] Exécuter `scripts/test_security.sh` et conserver la sortie réelle.
- [ ] Exécuter et vérifier le script de sauvegarde/restauration.
- [ ] Compléter `RAPPORT_A_COMPLETER.md` avec les observations réelles.
- [ ] Vérifier que `.env`, `node_modules`, `dist` et `sauvegarde` ne sont pas dans Git.
- [ ] Pousser les commits finaux vers GitHub.
- [ ] Enregistrer la vidéo avec votre propre voix et vérifier le fichier avant l'envoi.

## B. Captures d'écran à réaliser

1. Connexion ou inscription.
2. Liste des projets.
3. Détail d'un projet et gestion des membres.
4. Kanban avec les quatre colonnes.
5. Création/assignation d'un ticket.
6. Commentaires d'un ticket.
7. Tableau de bord et agrégations.
8. Profil utilisateur.
9. Résultats des six tests de refus dans le terminal.
10. Index et résultat `explain`.
11. Sauvegarde et restauration vérifiées.

Ne pas fabriquer de captures ni modifier les résultats affichés.

## C. Déroulement conseillé de la vidéo (5 à 7 minutes)

1. **Introduction (30 s)** : nom du projet, objectif et technologies utilisées.
2. **Modèle MongoDB (1 min)** : montrer les cinq collections, les références et le tableau `members`.
3. **Authentification (45 s)** : créer ou utiliser un compte de démonstration, se connecter et afficher le profil.
4. **Projets et membres (1 min)** : ouvrir un projet et expliquer les rôles.
5. **Kanban et commentaires (1 min 30)** : créer un ticket, l'assigner, changer son statut et commenter.
6. **Tableau de bord / recherche (45 s)** : présenter les statistiques et la recherche textuelle.
7. **Sécurité et administration (1 min)** : montrer les refus d'accès, les index, TTL et la sauvegarde/restauration.
8. **Conclusion (20 s)** : résumer les choix techniques et limites connues.

## D. Aide-mémoire oral

« Bonjour, je vais présenter mon application de gestion collaborative de tickets. Le projet utilise MongoDB pour stocker les données, Express pour exposer une API REST et React pour l'interface. Les utilisateurs peuvent créer des projets, gérer les membres selon leurs rôles, créer et suivre des tickets dans un tableau Kanban et échanger des commentaires. Les collections sont reliées par des identifiants ObjectId lorsque les données doivent être gérées séparément. J'ai ajouté des validateurs, des index, un index TTL pour les tokens de réinitialisation et des contrôles d'accès côté serveur. Je vais maintenant présenter les fonctionnalités et les résultats des tests exécutés. »

Adapter cette présentation aux fonctionnalités réellement démontrées et aux résultats effectivement obtenus.

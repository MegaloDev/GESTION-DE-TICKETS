use("uaz_tickets");

// Jeu de données reconstitué pour tester la migration.
// 16 tâches au total, dont 6 terminées.

if (db.getCollectionNames().includes("taches")) {
  throw new Error("La collection taches existe déjà. Vérifiez son contenu avant de continuer.");
}

const maintenant = new Date();

const taches = [
  { titre: "Créer la maquette de l'application", fait: true },
  { titre: "Définir les besoins des utilisateurs", fait: true },
  { titre: "Concevoir la base de données", fait: true },
  { titre: "Créer les tables principales", fait: true },
  { titre: "Développer le système de connexion", fait: true },
  { titre: "Tester la connexion à la base de données", fait: true },
  { titre: "Créer le tableau de bord", fait: false },
  { titre: "Ajouter la gestion des utilisateurs", fait: false },
  { titre: "Développer la gestion des projets", fait: false },
  { titre: "Ajouter la création des tâches", fait: false },
  { titre: "Implémenter les commentaires", fait: false },
  { titre: "Ajouter les filtres de recherche", fait: false },
  { titre: "Créer les statistiques", fait: false },
  { titre: "Tester les autorisations", fait: false },
  { titre: "Corriger les erreurs détectées", fait: false },
  { titre: "Rédiger la documentation", fait: false }
];

const documents = taches.map((tache, index) => ({
  ...tache,
  creeLe: new Date(maintenant.getTime() - (index + 1) * 86400000)
}));

db.taches.insertMany(documents);

print("=== VÉRIFICATION DES DONNÉES ===");
print("Nombre total : " + db.taches.countDocuments());
print("Tâches terminées : " + db.taches.countDocuments({ fait: true }));
print("Tâches non terminées : " + db.taches.countDocuments({ fait: false }));

print("=== COLLECTION CRÉÉE ===");
printjson(db.taches.find().sort({ creeLe: 1 }).toArray());

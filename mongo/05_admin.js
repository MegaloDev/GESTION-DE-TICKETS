use("admin");
const appPassword = passwordPrompt("Mot de passe pour app_tickets : ");
const dashboardPassword = passwordPrompt("Mot de passe pour tableau_de_bord : ");
if (appPassword.length < 12 || dashboardPassword.length < 12) throw new Error("Utilisez des mots de passe d'au moins 12 caractères.");

db = db.getSiblingDB("uaz_tickets");

// Vue publique : les informations d'authentification ne sont jamais exposées.
if (db.getCollectionInfos({ name: "users_public" }).length) db.users_public.drop();
db.createView("users_public", "users", [{ $project: { passwordHash: 0 } }]);

const roleName = "dashboardReadOnly";
const privileges = [
  { resource: { db: "uaz_tickets", collection: "projects" }, actions: ["find"] },
  { resource: { db: "uaz_tickets", collection: "members" }, actions: ["find"] },
  { resource: { db: "uaz_tickets", collection: "tickets" }, actions: ["find"] },
  { resource: { db: "uaz_tickets", collection: "comments" }, actions: ["find"] },
  { resource: { db: "uaz_tickets", collection: "users_public" }, actions: ["find"] }
];
if (db.getRole(roleName)) db.updateRole(roleName, { privileges, roles: [] });
else db.createRole({ role: roleName, privileges, roles: [] });

if (db.getUser("app_tickets")) db.updateUser("app_tickets", { pwd: appPassword, roles: [{ role: "readWrite", db: "uaz_tickets" }] });
else db.createUser({ user: "app_tickets", pwd: appPassword, roles: [{ role: "readWrite", db: "uaz_tickets" }] });
if (db.getUser("tableau_de_bord")) db.updateUser("tableau_de_bord", { pwd: dashboardPassword, roles: [{ role: roleName, db: "uaz_tickets" }] });
else db.createUser({ user: "tableau_de_bord", pwd: dashboardPassword, roles: [{ role: roleName, db: "uaz_tickets" }] });

print("Comptes configurés : app_tickets (readWrite) et tableau_de_bord (lecture seule).");
print("Le compte tableau_de_bord ne reçoit pas d'accès à la collection users.");
print("Après activation de l'authentification MongoDB, configurez MONGODB_URI avec le compte app_tickets.");

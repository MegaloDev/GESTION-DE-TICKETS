use("uaz_tickets");

// Supprimer d'abord les index gérés ici afin que la mesure "avant" soit vraie même lors d'une relance.
for (const [collection, name] of [
  ["tickets", "idx_my_tickets_esr"], ["tickets", "idx_ticket_text"],
  ["comments", "idx_comments_ticket_date"], ["projects", "idx_projects_owner"],
  ["members", "idx_members_project_user"], ["members", "idx_members_user_project"],
  ["tickets", "idx_tickets_project_created"],
  ["password_reset_tokens", "ttl_reset_tokens"], ["password_reset_tokens", "idx_reset_token_hash"]
]) {
  if (db.getCollection(collection).getIndexes().some(index => index.name === name)) db.getCollection(collection).dropIndex(name);
}

const demoUser = db.users.findOne({ email: "user1@example.com" });
const query = { assignees: demoUser ? demoUser._id : ObjectId("000000000000000000000001"), statut: { $ne: "Terminé" } };
const sort = { dateEstimation: 1 };
print("EXPLAIN AVANT index idx_my_tickets_esr :");
printjson(db.tickets.find(query).sort(sort).explain("executionStats"));

db.tickets.createIndex({ assignees: 1, statut: 1, dateEstimation: 1 }, { name: "idx_my_tickets_esr" });
db.tickets.createIndex({ titre: "text", description: "text" }, { name: "idx_ticket_text" });
db.comments.createIndex({ ticketId: 1, createdAt: 1 }, { name: "idx_comments_ticket_date" });
db.projects.createIndex({ ownerId: 1 }, { name: "idx_projects_owner" });
db.members.createIndex({ projectId: 1, userId: 1 }, { unique: true, name: "idx_members_project_user" });
db.members.createIndex({ userId: 1, projectId: 1 }, { name: "idx_members_user_project" });
db.tickets.createIndex({ projectId: 1, createdAt: -1 }, { name: "idx_tickets_project_created" });
db.password_reset_tokens.createIndex({ tokenHash: 1 }, { unique: true, name: "idx_reset_token_hash" });
db.password_reset_tokens.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, name: "ttl_reset_tokens" });

print("EXPLAIN APRÈS index idx_my_tickets_esr :");
printjson(db.tickets.find(query).sort(sort).explain("executionStats"));
print("Index TTL :");
printjson(db.password_reset_tokens.getIndexes());
print("Index créés/vérifiés.");

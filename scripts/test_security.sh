#!/usr/bin/env bash
set -euo pipefail
BASE_URL="${API_URL:-http://localhost:5000/api}"
command -v curl >/dev/null || { echo "curl est requis." >&2; exit 1; }
command -v jq >/dev/null || { echo "jq est requis." >&2; exit 1; }
command -v mongosh >/dev/null || { echo "mongosh est requis." >&2; exit 1; }

TMP="$(mktemp)"
trap 'rm -f "$TMP"' EXIT

http_status() {
  local method="$1" url="$2" token="$3" body="${4:-}"
  if [[ -n "$body" ]]; then
    curl -sS -o "$TMP" -w '%{http_code}' -X "$method" "$BASE_URL$url" \
      -H "Authorization: Bearer $token" -H 'Content-Type: application/json' -d "$body"
  else
    curl -sS -o "$TMP" -w '%{http_code}' -X "$method" "$BASE_URL$url" \
      -H "Authorization: Bearer $token"
  fi
}

login() {
  local email="$1"
  local response
  response="$(curl -fsS -X POST "$BASE_URL/auth/login" -H 'Content-Type: application/json' \
    -d "$(jq -n --arg email "$email" --arg password password '{email:$email,password:$password}')")"
  printf '%s' "$response" | jq -er '.token'
}

assert_status() {
  local label="$1" actual="$2" expected="$3"
  if [[ "$actual" != "$expected" ]]; then
    echo "ÉCHEC — $label : HTTP $actual (attendu $expected)" >&2
    cat "$TMP" >&2
    exit 1
  fi
  echo "OK — $label : HTTP $actual"
}

health="$(curl -sS -o "$TMP" -w '%{http_code}' "$BASE_URL/health")"
assert_status "API accessible" "$health" 200
unauth="$(curl -sS -o "$TMP" -w '%{http_code}' "$BASE_URL/projects")"
assert_status "API protège les routes privées" "$unauth" 401

IDS="$(mongosh uaz_tickets --quiet --eval '
const archived=db.projects.findOne({nom:"Ancien intranet"});
const infra=db.projects.findOne({nom:"Infrastructure réseau"});
const active=db.projects.findOne({nom:"Portail étudiant"});
const outsider=db.users.findOne({email:"user7@example.com"});
const memberUser=db.users.findOne({email:"user4@example.com"});
const infraAdmin=db.users.findOne({email:"user3@example.com"});
if (!archived || !infra || !active || !outsider || !memberUser || !infraAdmin) throw new Error("Jeu de démonstration 02_donnees.js absent.");
if (!db.members.findOne({projectId:archived._id,userId:memberUser._id,role:"membre"})) throw new Error("Précondition absente : user4 doit être membre de Ancien intranet.");
if (!db.members.findOne({projectId:infra._id,userId:infraAdmin._id,role:"administrateur"})) throw new Error("Précondition absente : user3 doit être administrateur de Infrastructure réseau.");
if (db.members.findOne({projectId:active._id,userId:outsider._id})) throw new Error("Précondition absente : user7 doit être extérieur à Portail étudiant.");
const ticket=db.tickets.findOne({projectId:infra._id,creePar:infra.ownerId});
const comment=db.comments.aggregate([
 {$lookup:{from:"tickets",localField:"ticketId",foreignField:"_id",as:"t"}},
 {$unwind:"$t"},
 {$match:{auteurId:archived.ownerId,"t.projectId":archived._id}}
]).toArray()[0];
if (!ticket || !comment) throw new Error("Données de test insuffisantes. Réexécutez 02_donnees.js sur une base de test.");
print(JSON.stringify({archivedId:archived._id.toString(),infraId:infra._id.toString(),activeId:active._id.toString(), outsiderId:outsider._id.toString(),
 archivedOwner:archived.ownerId.toString(), infraOwner:infra.ownerId.toString(), ticketId:ticket._id.toString(), commentId:comment._id.toString()}));
')"

ARCHIVED_ID="$(printf '%s' "$IDS" | jq -r .archivedId)"
INFRA_ID="$(printf '%s' "$IDS" | jq -r .infraId)"
ACTIVE_ID="$(printf '%s' "$IDS" | jq -r .activeId)"
OUTSIDER_ID="$(printf '%s' "$IDS" | jq -r .outsiderId)"
TICKET_ID="$(printf '%s' "$IDS" | jq -r .ticketId)"
COMMENT_ID="$(printf '%s' "$IDS" | jq -r .commentId)"

USER1="$(login user1@example.com)"
USER3="$(login user3@example.com)"
USER4="$(login user4@example.com)"

# 1. Un membre ne peut pas ajouter un autre membre.
BODY="$(jq -n --arg email 'user5@example.com' '{email:$email,role:"membre"}')"
STATUS="$(http_status POST "/projects/$ARCHIVED_ID/members" "$USER4" "$BODY")"
assert_status "Un membre ne peut pas ajouter un membre" "$STATUS" 403

# 2. Un utilisateur hors projet ne peut pas être assigné.
FUTURE="$(date -I -d '+3 days')"
BODY="$(jq -n --arg projectId "$ACTIVE_ID" --arg date "$FUTURE" --arg outsider "$OUTSIDER_ID" '{projectId:$projectId,titre:"Test refus assignation",dateEstimation:$date,assignees:[$outsider]}')"
STATUS="$(http_status POST "/tickets" "$USER1" "$BODY")"
assert_status "Assignation d'un utilisateur hors projet" "$STATUS" 403

# 3. Un ticket ne peut pas être créé dans le projet archivé.
BODY="$(jq -n --arg projectId "$ARCHIVED_ID" --arg date "$FUTURE" '{projectId:$projectId,titre:"Test refus projet archive",dateEstimation:$date,assignees:[]}')"
STATUS="$(http_status POST "/tickets" "$USER3" "$BODY")"
assert_status "Création dans un projet archivé" "$STATUS" 400

# 4. Un administrateur ne peut pas supprimer le ticket d'un autre créateur.
STATUS="$(http_status DELETE "/tickets/$TICKET_ID" "$USER3")"
assert_status "Suppression du ticket d'autrui" "$STATUS" 403

# 5. Un membre ne peut pas modifier le commentaire d'un autre auteur.
BODY='{"contenu":"Tentative de modification non autorisée"}'
STATUS="$(http_status PUT "/comments/$COMMENT_ID" "$USER4" "$BODY")"
assert_status "Modification du commentaire d'autrui" "$STATUS" 403

# 6. Un administrateur ne peut pas supprimer le projet dont il n'est pas propriétaire.
STATUS="$(http_status DELETE "/projects/$INFRA_ID" "$USER3")"
assert_status "Suppression du projet par un administrateur" "$STATUS" 403

echo "Tous les tests de sécurité prévus ont réussi."

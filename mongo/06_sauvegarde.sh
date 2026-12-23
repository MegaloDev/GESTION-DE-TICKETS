#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKUP_ROOT="$ROOT/sauvegarde"
MONGO_URI="${BACKUP_MONGODB_URI:-${MONGODB_URI:-mongodb://127.0.0.1:27017/uaz_tickets}}"
mkdir -p "$BACKUP_ROOT"

command -v mongodump >/dev/null || { echo "mongodump est introuvable (installez MongoDB Database Tools)." >&2; exit 1; }
command -v mongorestore >/dev/null || { echo "mongorestore est introuvable (installez MongoDB Database Tools)." >&2; exit 1; }

STAMP="$(date +%Y%m%d_%H%M%S)"
DUMP_DIR="$BACKUP_ROOT/dump_$STAMP"
echo "Sauvegarde de uaz_tickets vers $DUMP_DIR"
mongodump --uri="$MONGO_URI" --db uaz_tickets --out "$DUMP_DIR"

# Base de vérification dédiée : cette commande remplace son contenu.
echo "Restauration de contrôle dans uaz_tickets_verif (base de vérification)."
mongorestore --uri="$MONGO_URI" --drop --nsFrom 'uaz_tickets.*' --nsTo 'uaz_tickets_verif.*' "$DUMP_DIR/uaz_tickets"

count_docs() {
  local database="$1"
  mongosh "$MONGO_URI" --quiet --eval "const d=db.getSiblingDB('$database'); d.getCollectionNames().sort().forEach(n => print(n + '=' + d.getCollection(n).countDocuments()))" | sort
}

count_docs uaz_tickets > "$BACKUP_ROOT/source_counts.txt"
count_docs uaz_tickets_verif > "$BACKUP_ROOT/restore_counts.txt"
if ! diff -u "$BACKUP_ROOT/source_counts.txt" "$BACKUP_ROOT/restore_counts.txt"; then
  echo "ERREUR : les nombres de documents ne correspondent pas." >&2
  exit 1
fi

echo "SUCCÈS : sauvegarde créée et restauration vérifiée."
cat "$BACKUP_ROOT/source_counts.txt"

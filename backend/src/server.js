require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { connectDB } = require('./db');

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('JWT_SECRET doit être défini et contenir au moins 32 caractères.');
  process.exit(1);
}

const app = express();
const allowedOrigin = process.env.CLIENT_URL || 'http://localhost:5173';
app.use(cors({ origin: allowedOrigin }));
app.use(express.json({ limit: '1mb' }));
app.use((req, res, next) => {
  if (!req.is('application/json') && ['POST', 'PUT', 'PATCH'].includes(req.method)) {
    return res.status(415).json({ message: 'Le contenu doit être envoyé en JSON.' });
  }
  next();
});

app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'gestion-tickets-api' }));

for (const [path, file] of [
  ['auth', './routes/auth'], ['projects', './routes/projects'], ['tickets', './routes/tickets'],
  ['comments', './routes/comments'], ['dashboard', './routes/dashboard']
]) app.use(`/api/${path}`, require(file));

app.use((_req, res) => res.status(404).json({ message: 'Route introuvable.' }));
app.use((err, _req, res, _next) => {
  console.error(err);
  if (err.code === 121) return res.status(400).json({ message: 'Données refusées par la validation MongoDB.' });
  if (err.code === 11000) {
    const duplicateEmail = err.keyPattern && err.keyPattern.email;
    return res.status(409).json({ message: duplicateEmail ? 'Cette adresse email existe déjà.' : 'Cette ressource existe déjà.' });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'JSON invalide.' });
  res.status(500).json({ message: 'Erreur interne du serveur.' });
});

const PORT = Number(process.env.PORT) || 5000;
connectDB().then(() => app.listen(PORT, () => console.log(`API disponible sur http://localhost:${PORT}`)))
  .catch(err => { console.error('Connexion MongoDB impossible :', err.message); process.exit(1); });

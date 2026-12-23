const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { getDB } = require('../db');
const { requireAuth } = require('../middleware/auth');

const emailOK = s => typeof s === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length <= 254;
const clean = s => typeof s === 'string' ? s.trim() : '';

router.post('/register', async (req, res, next) => {
  try {
    const nom = clean(req.body.nom), prenom = clean(req.body.prenom);
    const email = clean(req.body.email).toLowerCase(), password = req.body.password;
    if (!nom || !prenom || nom.length > 80 || prenom.length > 80 || !emailOK(email) || typeof password !== 'string' || password.length < 8 || password.length > 128)
      return res.status(400).json({ message: 'Nom, prénom, email valide et mot de passe de 8 à 128 caractères requis.' });
    const now = new Date();
    const passwordHash = await bcrypt.hash(password, 12);
    const userDoc = { nom, prenom, email, passwordHash, createdAt: now, updatedAt: now };
    const telephone = clean(req.body.telephone);
    if (telephone) { if (!/^[+0-9() .-]{6,20}$/.test(telephone)) return res.status(400).json({ message: 'Numéro de téléphone invalide.' }); userDoc.telephone = telephone; }
    const result = await getDB().collection('users').insertOne(userDoc);
    res.status(201).json({ message: 'Compte créé.', userId: result.insertedId });
  } catch (e) { next(e); }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = clean(req.body.email).toLowerCase(), password = req.body.password;
    if (!emailOK(email) || typeof password !== 'string') return res.status(400).json({ message: 'Identifiants invalides.' });
    const user = await getDB().collection('users').findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ message: 'Email ou mot de passe incorrect.' });
    const token = jwt.sign({ email: user.email }, process.env.JWT_SECRET, { subject: user._id.toString(), expiresIn: '8h' });
    res.json({ token, user: { id: user._id, nom: user.nom, prenom: user.prenom, email: user.email } });
  } catch (e) { next(e); }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await getDB().collection('users').findOne({ _id: req.user.id }, { projection: { passwordHash: 0 } });
    if (!user) return res.status(404).json({ message: 'Utilisateur introuvable.' });
    res.json(user);
  } catch (e) { next(e); }
});

router.put('/profile', requireAuth, async (req, res, next) => {
  try {
    const nom = clean(req.body.nom), prenom = clean(req.body.prenom), email = clean(req.body.email).toLowerCase();
    const telephone = clean(req.body.telephone);
    if (!nom || !prenom || nom.length > 80 || prenom.length > 80 || !emailOK(email) || (telephone && !/^[+0-9() .-]{6,20}$/.test(telephone)))
      return res.status(400).json({ message: 'Profil invalide.' });
    const update = { $set: { nom, prenom, email, updatedAt: new Date() } };
    if (telephone) update.$set.telephone = telephone; else update.$unset = { telephone: '' };
    await getDB().collection('users').updateOne({ _id: req.user.id }, update);
    res.json({ message: 'Profil mis à jour.' });
  } catch (e) { next(e); }
});

router.post('/forgot-password', async (req, res, next) => {
  try {
    const email = clean(req.body.email).toLowerCase();
    if (!emailOK(email)) return res.status(400).json({ message: 'Adresse email invalide.' });
    const db = getDB(), user = await db.collection('users').findOne({ email });
    if (!user) return res.json({ message: 'Si le compte existe, un lien a été créé.' });
    const raw = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(raw).digest('hex');
    await db.collection('password_reset_tokens').insertOne({ userId: user._id, tokenHash, createdAt: new Date(), expiresAt: new Date(Date.now() + 60 * 60 * 1000), used: false });
    const response = { message: 'Si le compte existe, un lien de réinitialisation a été créé.' };
    // Le lien n'est retourné qu'en développement local pour permettre la démonstration sans service email.
    if (process.env.NODE_ENV !== 'production') response.resetUrl = `${process.env.CLIENT_URL || 'http://localhost:5173'}/?reset=${raw}`;
    res.json(response);
  } catch (e) { next(e); }
});

router.post('/reset-password', async (req, res, next) => {
  try {
    const token = req.body.token, password = req.body.password;
    if (typeof token !== 'string' || token.length < 32 || typeof password !== 'string' || password.length < 8 || password.length > 128)
      return res.status(400).json({ message: 'Token ou mot de passe invalide (8 caractères minimum).' });
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex'), db = getDB(), now = new Date();
    const entry = await db.collection('password_reset_tokens').findOneAndUpdate(
      { tokenHash, used: false, expiresAt: { $gt: now } }, { $set: { used: true } }, { returnDocument: 'before' }
    );
    if (!entry) return res.status(400).json({ message: 'Lien invalide, déjà utilisé ou expiré.' });
    const passwordHash = await bcrypt.hash(password, 12);
    const updated = await db.collection('users').updateOne({ _id: entry.userId }, { $set: { passwordHash, updatedAt: now } });
    if (!updated.matchedCount) return res.status(404).json({ message: 'Utilisateur introuvable.' });
    res.json({ message: 'Mot de passe réinitialisé.' });
  } catch (e) { next(e); }
});

module.exports = router;

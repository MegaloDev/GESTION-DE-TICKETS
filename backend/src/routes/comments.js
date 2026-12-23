const router = require('express').Router();
const { ObjectId } = require('mongodb');
const { getDB } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { projectRole, isObjectId } = require('../utils/access');
router.use(requireAuth);

router.get('/ticket/:ticketId', async (req, res, next) => {
  try {
    if (!isObjectId(req.params.ticketId)) return res.status(400).json({ message: 'ID de ticket invalide.' });
    const db = getDB(), ticket = await db.collection('tickets').findOne({ _id: new ObjectId(req.params.ticketId) });
    if (!ticket) return res.status(404).json({ message: 'Ticket introuvable.' });
    const { project } = await projectRole(db, ticket.projectId.toString(), req.user.id);
    if (!project) return res.status(403).json({ message: 'Accès refusé.' });
    const comments = await db.collection('comments').aggregate([
      { $match: { ticketId: ticket._id } }, { $sort: { createdAt: 1 } },
      { $lookup: { from: 'users', localField: 'auteurId', foreignField: '_id', as: 'author' } },
      { $unwind: { path: '$author', preserveNullAndEmptyArrays: true } },
      { $project: { contenu: 1, createdAt: 1, updatedAt: 1, auteurId: 1,
        auteur: { $concat: [{ $ifNull: ['$author.prenom', ''] }, ' ', { $ifNull: ['$author.nom', ''] }] } } }
    ]).toArray();
    res.json(comments);
  } catch (e) { next(e); }
});

router.post('/', async (req, res, next) => {
  try {
    if (!isObjectId(req.body.ticketId)) return res.status(400).json({ message: 'ID de ticket invalide.' });
    const db = getDB(), ticketId = new ObjectId(req.body.ticketId);
    const ticket = await db.collection('tickets').findOne({ _id: ticketId });
    if (!ticket) return res.status(404).json({ message: 'Ticket introuvable.' });
    const { project } = await projectRole(db, ticket.projectId.toString(), req.user.id);
    if (!project) return res.status(403).json({ message: 'Commentaire refusé.' });
    const contenu = typeof req.body.contenu === 'string' ? req.body.contenu.trim() : '';
    if (!contenu || contenu.length > 5000) return res.status(400).json({ message: 'Le commentaire doit contenir entre 1 et 5000 caractères.' });
    const doc = { ticketId, auteurId: req.user.id, contenu, createdAt: new Date(), updatedAt: new Date() };
    const r = await db.collection('comments').insertOne(doc);
    res.status(201).json({ ...doc, _id: r.insertedId });
  } catch (e) { next(e); }
});

router.put('/:id', async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return res.status(400).json({ message: 'ID de commentaire invalide.' });
    const contenu = typeof req.body.contenu === 'string' ? req.body.contenu.trim() : '';
    if (!contenu || contenu.length > 5000) return res.status(400).json({ message: 'Contenu invalide (1 à 5000 caractères).' });
    const db = getDB(), commentId = new ObjectId(req.params.id);
    const comment = await db.collection('comments').findOne({ _id: commentId });
    if (!comment || !comment.auteurId.equals(req.user.id)) return res.status(403).json({ message: 'Modification refusée : vous devez être l’auteur.' });
    const ticket = await db.collection('tickets').findOne({ _id: comment.ticketId });
    if (!ticket || !(await projectRole(db, ticket.projectId.toString(), req.user.id)).project) return res.status(403).json({ message: 'Accès au projet refusé.' });
    await db.collection('comments').updateOne({ _id: commentId, auteurId: req.user.id }, { $set: { contenu, updatedAt: new Date() } });
    res.json({ message: 'Commentaire modifié.' });
  } catch (e) { next(e); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return res.status(400).json({ message: 'ID de commentaire invalide.' });
    const db = getDB(), commentId = new ObjectId(req.params.id);
    const comment = await db.collection('comments').findOne({ _id: commentId });
    if (!comment || !comment.auteurId.equals(req.user.id)) return res.status(403).json({ message: 'Suppression refusée : vous devez être l’auteur.' });
    const ticket = await db.collection('tickets').findOne({ _id: comment.ticketId });
    if (!ticket || !(await projectRole(db, ticket.projectId.toString(), req.user.id)).project) return res.status(403).json({ message: 'Accès au projet refusé.' });
    await db.collection('comments').deleteOne({ _id: commentId, auteurId: req.user.id });
    res.json({ message: 'Commentaire supprimé.' });
  } catch (e) { next(e); }
});
module.exports = router;

const router = require('express').Router();
const { ObjectId } = require('mongodb');
const { getDB } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { projectRole, isObjectId } = require('../utils/access');
const STATUSES = ['À faire', 'En cours', 'En validation', 'Terminé'];
router.use(requireAuth);

router.get('/mine', async (req, res, next) => {
  try {
    const db = getDB();
    const memberships = await db.collection('members').find({ userId: req.user.id }, { projection: { projectId: 1 } }).toArray();
    const memberProjectIds = memberships.map(m => m.projectId);
    const projectIds = (await db.collection('projects').find({ $or: [{ ownerId: req.user.id }, { _id: { $in: memberProjectIds } }] }, { projection: { _id: 1 } }).toArray()).map(p => p._id);
    const rows = await db.collection('tickets').aggregate([
      { $match: { projectId: { $in: projectIds }, assignees: req.user.id, statut: { $ne: 'Terminé' } } },
      { $sort: { dateEstimation: 1 } },
      { $lookup: { from: 'projects', localField: 'projectId', foreignField: '_id', as: 'project' } },
      { $unwind: '$project' }
    ]).toArray();
    res.json(rows);
  } catch (e) { next(e); }
});

router.get('/search', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q) return res.json([]);
    const db = getDB();
    const memberships = await db.collection('members').find({ userId: req.user.id }, { projection: { projectId: 1 } }).toArray();
    const memberProjectIds = memberships.map(m => m.projectId);
    const projectIds = (await db.collection('projects').find({
      $or: [{ ownerId: req.user.id }, { _id: { $in: memberProjectIds } }]
    }, { projection: { _id: 1 } }).toArray()).map(p => p._id);
    if (!projectIds.length) return res.json([]);
    const rows = await db.collection('tickets').find({ projectId: { $in: projectIds }, $text: { $search: q } }, { score: { $meta: 'textScore' } })
      .sort({ score: { $meta: 'textScore' } }).limit(50).toArray();
    res.json(rows);
  } catch (e) { next(e); }
});

router.get('/project/:projectId', async (req, res, next) => {
  try {
    if (!isObjectId(req.params.projectId)) return res.status(400).json({ message: 'ID de projet invalide.' });
    const { project } = await projectRole(getDB(), req.params.projectId, req.user.id);
    if (!project) return res.status(403).json({ message: 'Accès au projet refusé.' });
    const tickets = await getDB().collection('tickets').find({ projectId: project._id }).sort({ createdAt: -1 }).toArray();
    res.json(tickets);
  } catch (e) { next(e); }
});

router.post('/', async (req, res, next) => {
  try {
    if (!isObjectId(req.body.projectId)) return res.status(400).json({ message: 'ID de projet invalide.' });
    const db = getDB(), { project } = await projectRole(db, req.body.projectId, req.user.id);
    if (!project) return res.status(403).json({ message: 'Projet inaccessible.' });
    if (project.statut !== 'Actif') return res.status(400).json({ message: 'Impossible de créer un ticket dans un projet inactif ou archivé.' });
    const titre = typeof req.body.titre === 'string' ? req.body.titre.trim() : '';
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
    const estimate = new Date(req.body.dateEstimation);
    if (!titre || titre.length > 180 || !Number.isFinite(estimate.getTime())) return res.status(400).json({ message: 'Titre (1 à 180 caractères) et date d’estimation valides requis.' });
    const now = new Date();
    const today = new Date(now); today.setHours(0, 0, 0, 0);
    if (estimate < today) return res.status(400).json({ message: 'La date d’estimation ne peut pas précéder aujourd’hui.' });
    const rawAssignees = req.body.assignees === undefined ? [] : req.body.assignees;
    if (!Array.isArray(rawAssignees) || !rawAssignees.every(isObjectId)) return res.status(400).json({ message: 'Liste des assignés invalide.' });
    const assignees = [...new Set(rawAssignees.map(x => x.toLowerCase()))].map(x => new ObjectId(x));
    const allowed = [project.ownerId, ...project.members.map(m => m.userId)];
    if (assignees.some(id => !allowed.some(a => a.equals(id)))) return res.status(403).json({ message: 'Une personne assignée doit être membre du projet.' });
    const statut = req.body.statut === undefined ? 'À faire' : req.body.statut;
    if (!STATUSES.includes(statut)) return res.status(400).json({ message: 'Statut de ticket invalide.' });
    const doc = { projectId: project._id, titre, description, statut, dateEstimation: estimate,
      creePar: req.user.id, assignees, createdAt: now, updatedAt: now };
    const r = await db.collection('tickets').insertOne(doc);
    res.status(201).json({ ...doc, _id: r.insertedId });
  } catch (e) { next(e); }
});

router.put('/:id', async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return res.status(400).json({ message: 'ID de ticket invalide.' });
    const db = getDB(), current = await db.collection('tickets').findOne({ _id: new ObjectId(req.params.id) });
    if (!current) return res.status(404).json({ message: 'Ticket introuvable.' });
    const { project, role } = await projectRole(db, current.projectId.toString(), req.user.id);
    if (!project || !role) return res.status(403).json({ message: 'Modification refusée.' });
    const set = { updatedAt: new Date() };
    if (req.body.titre !== undefined) {
      if (typeof req.body.titre !== 'string' || !req.body.titre.trim() || req.body.titre.trim().length > 180) return res.status(400).json({ message: 'Titre invalide.' });
      set.titre = req.body.titre.trim();
    }
    if (req.body.description !== undefined) {
      if (typeof req.body.description !== 'string') return res.status(400).json({ message: 'Description invalide.' });
      set.description = req.body.description.trim();
    }
    if (req.body.statut !== undefined) {
      if (!STATUSES.includes(req.body.statut)) return res.status(400).json({ message: 'Statut invalide.' });
      set.statut = req.body.statut;
    }
    if (req.body.dateEstimation !== undefined) {
      const d = new Date(req.body.dateEstimation);
      const createdDay = new Date(current.createdAt); createdDay.setHours(0, 0, 0, 0);
      if (!Number.isFinite(d.getTime()) || d < createdDay) return res.status(400).json({ message: 'Date d’estimation invalide.' });
      set.dateEstimation = d;
    }
    if (req.body.assignees !== undefined) {
      if (!Array.isArray(req.body.assignees) || !req.body.assignees.every(isObjectId)) return res.status(400).json({ message: 'Assignés invalides.' });
      const ids = [...new Set(req.body.assignees.map(x => x.toLowerCase()))].map(x => new ObjectId(x));
      const members = [project.ownerId, ...project.members.map(m => m.userId)];
      if (ids.some(id => !members.some(m => m.equals(id)))) return res.status(403).json({ message: 'Assignation à une personne hors projet refusée.' });
      set.assignees = ids;
    }
    await db.collection('tickets').updateOne({ _id: current._id, projectId: project._id }, { $set: set });
    res.json({ message: 'Ticket modifié.' });
  } catch (e) { next(e); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return res.status(400).json({ message: 'ID de ticket invalide.' });
    const db = getDB(), ticketId = new ObjectId(req.params.id);
    const ticket = await db.collection('tickets').findOne({ _id: ticketId });
    if (!ticket) return res.status(404).json({ message: 'Ticket introuvable.' });
    const { role } = await projectRole(db, ticket.projectId.toString(), req.user.id);
    if (!role || !ticket.creePar.equals(req.user.id)) return res.status(403).json({ message: 'Suppression refusée : seul le créateur du ticket peut le supprimer.' });
    await db.collection('comments').deleteMany({ ticketId });
    await db.collection('tickets').deleteOne({ _id: ticketId, creePar: req.user.id });
    res.json({ message: 'Ticket et commentaires supprimés.' });
  } catch (e) { next(e); }
});

module.exports = router;

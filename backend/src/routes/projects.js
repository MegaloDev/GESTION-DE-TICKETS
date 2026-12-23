const router = require('express').Router();
const { ObjectId } = require('mongodb');
const { getDB } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { projectRole, canManageProject, isObjectId } = require('../utils/access');
const PROJECT_STATUSES = ['Actif', 'Inactif', 'Archivé'];
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const db = getDB();
    const memberships = await db.collection('members').find({ userId: req.user.id }, { projection: { projectId: 1 } }).toArray();
    const memberProjectIds = memberships.map(m => m.projectId);
    const projects = await db.collection('projects').find({
      $or: [{ ownerId: req.user.id }, { _id: { $in: memberProjectIds } }]
    }).sort({ createdAt: -1 }).toArray();
    res.json(projects);
  } catch (e) { next(e); }
});

router.post('/', async (req, res, next) => {
  try {
    const nom = typeof req.body.nom === 'string' ? req.body.nom.trim() : '';
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
    if (!nom) return res.status(400).json({ message: 'Le nom du projet est obligatoire.' });
    const now = new Date();
    const doc = { nom, description, statut: 'Actif', ownerId: req.user.id, createdAt: now, updatedAt: now };
    const r = await getDB().collection('projects').insertOne(doc);
    res.status(201).json({ ...doc, _id: r.insertedId });
  } catch (e) { next(e); }
});

router.get('/:id', async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return res.status(400).json({ message: 'ID de projet invalide.' });
    const { project } = await projectRole(getDB(), req.params.id, req.user.id);
    if (!project) return res.status(404).json({ message: 'Projet introuvable ou accès refusé.' });
    res.json(project);
  } catch (e) { next(e); }
});

router.put('/:id', async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return res.status(400).json({ message: 'ID de projet invalide.' });
    const db = getDB();
    const { project, role } = await projectRole(db, req.params.id, req.user.id);
    if (!project || !canManageProject(role)) return res.status(403).json({ message: 'Modification réservée au propriétaire ou à un administrateur.' });
    const set = { updatedAt: new Date() };
    if (req.body.nom !== undefined) {
      if (typeof req.body.nom !== 'string' || !req.body.nom.trim()) return res.status(400).json({ message: 'Nom du projet invalide.' });
      set.nom = req.body.nom.trim();
    }
    if (req.body.description !== undefined) {
      if (typeof req.body.description !== 'string') return res.status(400).json({ message: 'Description invalide.' });
      set.description = req.body.description.trim();
    }
    if (req.body.statut !== undefined) {
      if (!PROJECT_STATUSES.includes(req.body.statut)) return res.status(400).json({ message: 'Statut du projet invalide.' });
      set.statut = req.body.statut;
    }
    await db.collection('projects').updateOne({ _id: project._id }, { $set: set });
    res.json({ message: 'Projet modifié.' });
  } catch (e) { next(e); }
});

// Suppression en cascade compatible avec MongoDB standalone (sans transaction multi-documents).
router.delete('/:id', async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return res.status(400).json({ message: 'ID de projet invalide.' });
    const db = getDB(), projectId = new ObjectId(req.params.id);
    const project = await db.collection('projects').findOne({ _id: projectId, ownerId: req.user.id });
    if (!project) return res.status(403).json({ message: 'Suppression réservée au propriétaire du projet.' });
    const ticketIds = (await db.collection('tickets').find({ projectId }, { projection: { _id: 1 } }).toArray()).map(t => t._id);
    if (ticketIds.length) await db.collection('comments').deleteMany({ ticketId: { $in: ticketIds } });
    await db.collection('tickets').deleteMany({ projectId });
    await db.collection('members').deleteMany({ projectId });
    await db.collection('projects').deleteOne({ _id: projectId, ownerId: req.user.id });
    res.json({ message: 'Projet, tickets et commentaires supprimés.' });
  } catch (e) { next(e); }
});

router.get('/:id/members', async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return res.status(400).json({ message: 'ID de projet invalide.' });
    const { project } = await projectRole(getDB(), req.params.id, req.user.id);
    if (!project) return res.status(404).json({ message: 'Projet introuvable ou accès refusé.' });
    const ids = [project.ownerId, ...project.members.map(m => m.userId)];
    const users = await getDB().collection('users').find({ _id: { $in: ids } }, { projection: { nom: 1, prenom: 1, email: 1 } }).toArray();
    const byId = new Map(users.map(u => [u._id.toString(), u]));
    res.json([{ user: byId.get(project.ownerId.toString()), userId: project.ownerId, role: 'proprietaire' },
      ...project.members.map(m => ({ user: byId.get(m.userId.toString()), userId: m.userId, role: m.role, addedAt: m.addedAt }))]);
  } catch (e) { next(e); }
});

router.post('/:id/members', async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id) || (req.body.userId !== undefined && !isObjectId(req.body.userId))) return res.status(400).json({ message: 'Identifiant de projet ou utilisateur invalide.' });
    const roleToAdd = req.body.role;
    if (!['administrateur', 'membre'].includes(roleToAdd)) return res.status(400).json({ message: 'Rôle invalide.' });
    const db = getDB();
    const { project, role } = await projectRole(db, req.params.id, req.user.id);
    if (!project || (roleToAdd === 'administrateur' ? role !== 'proprietaire' : !canManageProject(role)))
      return res.status(403).json({ message: 'Ajout de membre refusé.' });
    const target = req.body.userId ? await db.collection('users').findOne({ _id: new ObjectId(req.body.userId) }) : await db.collection('users').findOne({ email: typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '' });
    if (!target) return res.status(404).json({ message: 'Utilisateur inconnu.' });
    const userId = target._id;
    if (project.ownerId.equals(userId)) return res.status(400).json({ message: 'Le propriétaire est déjà membre du projet.' });
    if (project.members.some(m => m.userId.equals(userId))) return res.status(409).json({ message: 'Cet utilisateur est déjà membre.' });
    await db.collection('members').insertOne({ projectId: project._id, userId, role: roleToAdd, addedAt: new Date() });
    res.status(201).json({ message: 'Membre ajouté.' });
  } catch (e) { next(e); }
});

router.delete('/:id/members/:userId', async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id) || !isObjectId(req.params.userId)) return res.status(400).json({ message: 'Identifiant invalide.' });
    const db = getDB();
    const { project, role } = await projectRole(db, req.params.id, req.user.id);
    if (!project) return res.status(404).json({ message: 'Projet introuvable.' });
    const member = project.members.find(m => m.userId.toString() === req.params.userId.toLowerCase());
    if (!member) return res.status(404).json({ message: 'Membre introuvable.' });
    if (member.role === 'administrateur' ? role !== 'proprietaire' : !canManageProject(role)) return res.status(403).json({ message: 'Retrait refusé.' });
    await db.collection('members').deleteOne({ projectId: project._id, userId: member.userId });
    await db.collection('tickets').updateMany({ projectId: project._id }, { $pull: { assignees: member.userId } });
    res.json({ message: 'Membre retiré et retiré des assignations du projet.' });
  } catch (e) { next(e); }
});

module.exports = router;

const { ObjectId } = require('mongodb');

function isObjectId(value) {
  return typeof value === 'string' && ObjectId.isValid(value) && String(new ObjectId(value)) === value.toLowerCase();
}

async function projectRole(db, projectId, userId) {
  if (!isObjectId(String(projectId))) return { project: null, role: null };
  const project = await db.collection('projects').findOne({ _id: new ObjectId(projectId) });
  if (!project) return { project: null, role: null };
  const members = await db.collection('members').find({ projectId: project._id }).toArray();
  // `members` est ajouté uniquement à l'objet retourné à l'API : les adhésions sont stockées séparément.
  project.members = members;
  if (project.ownerId.equals(userId)) return { project, role: 'proprietaire' };
  const member = members.find(m => m.userId.equals(userId));
  return member ? { project, role: member.role } : { project: null, role: null };
}

function canManageProject(role) {
  return role === 'proprietaire' || role === 'administrateur';
}

module.exports = { projectRole, canManageProject, isObjectId };

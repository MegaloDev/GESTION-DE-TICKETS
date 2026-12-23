const test = require('node:test');
const assert = require('node:assert/strict');
const { isObjectId, canManageProject } = require('../src/utils/access');

test('valide un ObjectId MongoDB de 24 caractères hexadécimaux', () => {
  assert.equal(isObjectId('507f1f77bcf86cd799439011'), true);
  assert.equal(isObjectId('507F1F77BCF86CD799439011'), true);
});

test('refuse les identifiants mal formés', () => {
  for (const value of ['', '123', 'not-an-object-id', null, 123, {}, 'zzzzzzzzzzzzzzzzzzzzzzzz']) {
    assert.equal(isObjectId(value), false);
  }
});

test('seuls propriétaire et administrateur gèrent un projet', () => {
  assert.equal(canManageProject('proprietaire'), true);
  assert.equal(canManageProject('administrateur'), true);
  assert.equal(canManageProject('membre'), false);
  assert.equal(canManageProject(null), false);
});

test('charge les adhésions depuis la collection members séparée', async () => {
  const { ObjectId } = require('mongodb');
  const { projectRole } = require('../src/utils/access');
  const projectId = new ObjectId('507f1f77bcf86cd799439011');
  const ownerId = new ObjectId('507f1f77bcf86cd799439012');
  const memberId = new ObjectId('507f1f77bcf86cd799439013');
  const project = { _id: projectId, ownerId, nom: 'Projet de test' };
  const fakeDb = {
    collection(name) {
      if (name === 'projects') return { findOne: async () => ({ ...project }) };
      if (name === 'members') return { find: () => ({ toArray: async () => [{ projectId, userId: memberId, role: 'administrateur' }] }) };
      throw new Error(`Collection inattendue : ${name}`);
    }
  };
  const asOwner = await projectRole(fakeDb, projectId.toString(), ownerId);
  assert.equal(asOwner.role, 'proprietaire');
  assert.equal(asOwner.project.members.length, 1);
  const asMember = await projectRole(fakeDb, projectId.toString(), memberId);
  assert.equal(asMember.role, 'administrateur');
  const asOutsider = await projectRole(fakeDb, projectId.toString(), new ObjectId('507f1f77bcf86cd799439014'));
  assert.equal(asOutsider.project, null);
});

import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import './style.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const api = axios.create({ baseURL: API_URL });
api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
const STATUSES = ['À faire', 'En cours', 'En validation', 'Terminé'];
const PROJECT_STATUSES = ['Actif', 'Inactif', 'Archivé'];
const errorMessage = e => e.response?.data?.message || e.message || 'Une erreur est survenue.';
const dateInput = date => {
  const d = new Date(date);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

function App() {
  const initialReset = new URLSearchParams(window.location.search).get('reset') || '';
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [user, setUser] = useState(null);
  const [page, setPage] = useState(initialReset ? 'reset' : 'projects');
  const [resetToken, setResetToken] = useState(initialReset);
  const [projects, setProjects] = useState([]);
  const [project, setProject] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [members, setMembers] = useState([]);
  const [comments, setComments] = useState([]);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [mine, setMine] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [message, setMessage] = useState('');
  const [resetLink, setResetLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [authEmail, setAuthEmail] = useState('user1@example.com');
  const [authPassword, setAuthPassword] = useState('');
  const [profile, setProfile] = useState({ nom: '', prenom: '', email: '', telephone: '' });
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('membre');

  const flash = text => { setMessage(text); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const fail = e => flash(errorMessage(e));
  async function loadProjects() { const r = await api.get('/projects'); setProjects(r.data); }
  async function loadTickets(p = project) { if (!p) return; const r = await api.get(`/tickets/project/${p._id}`); setTickets(r.data); }
  async function loadMembers(p = project) { if (!p) return; const r = await api.get(`/projects/${p._id}/members`); setMembers(r.data); }
  async function enterProject(p) {
    try { setBusy(true); setProject(p); const [t, m] = await Promise.all([api.get(`/tickets/project/${p._id}`), api.get(`/projects/${p._id}/members`)]); setTickets(t.data); setMembers(m.data); setPage('kanban'); setMessage(''); }
    catch (e) { fail(e); } finally { setBusy(false); }
  }
  function logout() {
    localStorage.removeItem('token'); setToken(''); setUser(null); setProject(null); setProjects([]); setTickets([]); setPage('login'); setMessage('Vous êtes déconnecté.');
  }
  useEffect(() => {
    if (!token) return;
    let active = true;
    (async () => {
      try {
        const [me] = await Promise.all([api.get('/auth/me')]);
        if (!active) return;
        setUser(me.data);
        setProfile({ nom: me.data.nom || '', prenom: me.data.prenom || '', email: me.data.email || '', telephone: me.data.telephone || '' });
        await loadProjects();
      } catch { if (active) logout(); }
    })();
    return () => { active = false; };
  }, [token]);

  async function login(e) {
    e.preventDefault(); setBusy(true);
    try { const r = await api.post('/auth/login', { email: authEmail, password: authPassword }); localStorage.setItem('token', r.data.token); setToken(r.data.token); setUser(r.data.user); setPage('projects'); setAuthPassword(''); flash('Connexion réussie.'); }
    catch (e) { fail(e); } finally { setBusy(false); }
  }
  async function register(e) {
    e.preventDefault(); setBusy(true); const f = new FormData(e.currentTarget);
    try { await api.post('/auth/register', { nom: f.get('nom'), prenom: f.get('prenom'), email: f.get('email'), password: f.get('password'), telephone: f.get('telephone') }); setAuthEmail(f.get('email')); setAuthPassword(''); setPage('login'); flash('Compte créé. Connectez-vous.'); }
    catch (e) { fail(e); } finally { setBusy(false); }
  }
  async function forgot(e) {
    e.preventDefault(); setBusy(true);
    try { const r = await api.post('/auth/forgot-password', { email: authEmail }); setResetLink(r.data.resetUrl || ''); flash(r.data.message); }
    catch (e) { fail(e); } finally { setBusy(false); }
  }
  async function resetPassword(e) {
    e.preventDefault(); setBusy(true); const password = new FormData(e.currentTarget).get('password');
    try { const r = await api.post('/auth/reset-password', { token: resetToken, password }); window.history.replaceState({}, '', '/'); setResetToken(''); setResetLink(''); setPage('login'); flash(r.data.message); }
    catch (e) { fail(e); } finally { setBusy(false); }
  }
  async function createProject(e) {
  e.preventDefault();
  const formElement = e.currentTarget;
  const form = new FormData(formElement);

  try {
    await api.post('/projects', {
      nom: form.get('nom'),
      description: form.get('description')
    });

    await loadProjects();
    formElement.reset();
    flash('Projet créé.');
   } catch (e) {
    fail(e);
    }
  }
  async function updateProject(e) {
    e.preventDefault(); const form = new FormData(e.currentTarget);
    try { await api.put(`/projects/${project._id}`, { nom: form.get('nom'), description: form.get('description'), statut: form.get('statut') }); const r = await api.get(`/projects/${project._id}`); setProject(r.data); await loadProjects(); flash('Projet mis à jour.'); }
    catch (e) { fail(e); }
  }
  async function deleteProject() {
    if (!window.confirm('Supprimer définitivement ce projet, ses tickets et ses commentaires ?')) return;
    try { await api.delete(`/projects/${project._id}`); setProject(null); await loadProjects(); setPage('projects'); flash('Projet supprimé.'); }
    catch (e) { fail(e); }
  }
  async function addMember(e) {
    e.preventDefault();
    try { await api.post(`/projects/${project._id}/members`, { email: newMemberEmail, role: newMemberRole }); setNewMemberEmail(''); await loadMembers(); flash('Membre ajouté.'); }
    catch (e) { fail(e); }
  }
  async function removeMember(id) {
    if (!window.confirm('Retirer ce membre du projet ?')) return;
    try { await api.delete(`/projects/${project._id}/members/${id}`); await loadMembers(); flash('Membre retiré.'); }
    catch (e) { fail(e); }
  }
  async function createTicket(e) {
  e.preventDefault();
  const formElement = e.currentTarget;
  const f = new FormData(formElement);

  try {
    await api.post('/tickets', {
      projectId: project._id,
      titre: f.get('titre'),
      description: f.get('description'),
      dateEstimation: f.get('dateEstimation'),
      assignees: f.getAll('assignees')
    });

    await loadTickets();
    formElement.reset();
    flash('Ticket créé.');
    } catch (e) {
      fail(e);
    }
  }
  async function changeStatus(t, statut) {
    try { await api.put(`/tickets/${t._id}`, { statut }); await loadTickets(); }
    catch (e) { fail(e); }
  }
  async function deleteTicket(t) {
    if (!window.confirm('Supprimer ce ticket et ses commentaires ?')) return;
    try { await api.delete(`/tickets/${t._id}`); await loadTickets(); flash('Ticket supprimé.'); }
    catch (e) { fail(e); }
  }
  async function openTicket(t) {
    try { const p = projects.find(x => String(x._id) === String(t.projectId)) || project; if (p) { setProject(p); await loadMembers(p); } const r = await api.get(`/comments/ticket/${t._id}`); setSelectedTicket(t); setComments(r.data); setPage('ticket'); }
    catch (e) { fail(e); }
  }
  async function addComment(e) {
  e.preventDefault();
  const formElement = e.currentTarget;
  const contenu = new FormData(formElement).get('contenu');

  try {
    await api.post('/comments', {
      ticketId: selectedTicket._id,
      contenu
    });

    const r = await api.get(`/comments/ticket/${selectedTicket._id}`);
    setComments(r.data);
    formElement.reset();
    flash('Commentaire ajouté.');
    } catch (e) {
     fail(e);
    }
  }
  async function editComment(c) {
    const contenu = window.prompt('Modifier le commentaire :', c.contenu);
    if (contenu === null) return;
    try { await api.put(`/comments/${c._id}`, { contenu }); const r = await api.get(`/comments/ticket/${selectedTicket._id}`); setComments(r.data); flash('Commentaire modifié.'); }
    catch (e) { fail(e); }
  }
  async function deleteComment(c) {
    if (!window.confirm('Supprimer ce commentaire ?')) return;
    try { await api.delete(`/comments/${c._id}`); setComments(old => old.filter(x => x._id !== c._id)); flash('Commentaire supprimé.'); }
    catch (e) { fail(e); }
  }
  async function showDashboard() {
    try { const r = await api.get('/dashboard'); setDashboard(r.data); setPage('dashboard'); }
    catch (e) { fail(e); }
  }
  async function showMine() {
    try { const r = await api.get('/tickets/mine'); setMine(r.data); setPage('mine'); }
    catch (e) { fail(e); }
  }
  async function search(e) {
    e.preventDefault(); const q = new FormData(e.currentTarget).get('q');
    try { const r = await api.get('/tickets/search', { params: { q } }); setSearchResults(r.data); setPage('search'); }
    catch (e) { fail(e); }
  }
  async function saveProfile(e) {
    e.preventDefault();
    try { await api.put('/auth/profile', profile); const r = await api.get('/auth/me'); setUser(r.data); flash('Profil mis à jour.'); }
    catch (e) { fail(e); }
  }

  if (!token) return <main className="auth"><section className="panel"><div className="brand-mark">UAZ</div><h1>Gestion de tickets</h1><p className="muted">Espace collaboratif de suivi de projets</p>
    {page !== 'reset' && <div className="tabs"><button className={page === 'login' ? 'active' : ''} onClick={() => setPage('login')}>Connexion</button><button className={page === 'register' ? 'active' : ''} onClick={() => setPage('register')}>Inscription</button><button className={page === 'forgot' ? 'active' : ''} onClick={() => setPage('forgot')}>Mot de passe oublié</button></div>}
    {page === 'register' ? <form onSubmit={register}><label>Nom<input name="nom" required maxLength="80"/></label><label>Prénom<input name="prenom" required maxLength="80"/></label><label>Email<input name="email" type="email" required value={authEmail} onChange={e => setAuthEmail(e.target.value)}/></label><label>Téléphone (facultatif)<input name="telephone"/></label><label>Mot de passe<input name="password" type="password" minLength="8" maxLength="128" required/></label><button disabled={busy}>{busy ? 'Patientez…' : 'Créer mon compte'}</button></form>
    : page === 'forgot' ? <form onSubmit={forgot}><label>Adresse email<input type="email" value={authEmail} onChange={e => setAuthEmail(e.target.value)} required/></label><button disabled={busy}>Créer un lien de réinitialisation</button></form>
    : page === 'reset' ? <form onSubmit={resetPassword}><p>Choisissez un nouveau mot de passe.</p><label>Nouveau mot de passe<input name="password" type="password" minLength="8" maxLength="128" required/></label><button disabled={busy || !resetToken}>Réinitialiser le mot de passe</button></form>
    : <form onSubmit={login}><label>Email<input type="email" value={authEmail} onChange={e => setAuthEmail(e.target.value)} required autoComplete="username"/></label><label>Mot de passe<input type="password" value={authPassword} onChange={e => setAuthPassword(e.target.value)} required autoComplete="current-password"/></label><button disabled={busy}>{busy ? 'Connexion…' : 'Se connecter'}</button></form>}
    {message && <p className="notice">{message}</p>}{resetLink && <p><a href={resetLink}>Ouvrir le lien de réinitialisation</a></p>}
  </section></main>;

  const isOwner = project && user && String(project.ownerId) === String(user._id);
  const isManager = isOwner || members.some(m => String(m.userId) === String(user?._id) && m.role === 'administrateur');
  return <div className="layout"><header><button className="brand" onClick={() => { setPage('projects'); loadProjects().catch(fail); }}>UAZ <span>Tickets</span></button><nav>
    <button onClick={() => { setPage('projects'); loadProjects().catch(fail); }}>Projets</button><button onClick={showDashboard}>Tableau de bord</button><button onClick={showMine}>Mes tickets</button><button onClick={() => setPage('profile')}>Mon profil</button><button className="logout" onClick={logout}>Déconnexion</button>
  </nav></header>
  <main className="content"><div className="page-heading"><div><p className="eyebrow">ESPACE DE TRAVAIL</p><h1>{pageTitle(page, project)}</h1></div><span className="user-chip">{user?.prenom || user?.email}</span></div>
    {message && <div className="notice"><span>{message}</span><button className="notice-close" onClick={() => setMessage('')}>×</button></div>}

    {page === 'projects' && <><section className="panel section-panel"><h2>Nouveau projet</h2><form className="inline" onSubmit={createProject}><input name="nom" placeholder="Nom du projet" required maxLength="120"/><input name="description" placeholder="Description du projet"/><button>Créer le projet</button></form></section><div className="cards">{projects.map(p => <article className="card project-card" key={p._id}><div className="card-top"><span className={`status-pill ${p.statut.toLowerCase()}`}>{p.statut}</span><span className="muted">{String(p.ownerId) === String(user?._id) ? 'Propriétaire' : 'Membre'}</span></div><h3>{p.nom}</h3><p>{p.description || 'Aucune description.'}</p><button onClick={() => enterProject(p)}>Ouvrir le projet →</button></article>)}</div>{!projects.length && <Empty text="Aucun projet pour le moment. Créez votre premier projet."/>}</>}

    {page === 'kanban' && project && <><div className="toolbar"><button className="secondary" onClick={() => setPage('projects')}>← Tous les projets</button><button className="secondary" onClick={() => setPage('members')}>Gérer les membres ({members.length})</button></div>
      {isManager && <details className="panel section-panel"><summary>Paramètres du projet</summary><form className="inline" onSubmit={updateProject}><input name="nom" defaultValue={project.nom} required/><input name="description" defaultValue={project.description}/><select name="statut" defaultValue={project.statut}>{PROJECT_STATUSES.map(s => <option key={s}>{s}</option>)}</select><button>Enregistrer</button>{isOwner && <button type="button" className="danger" onClick={deleteProject}>Supprimer</button>}</form></details>}
      {project.statut === 'Actif' && <section className="panel section-panel"><h2>Créer un ticket</h2><form className="ticket-form" onSubmit={createTicket}><input name="titre" placeholder="Titre du ticket" required maxLength="180"/><input name="description" placeholder="Description"/><label>Échéance<input name="dateEstimation" type="date" min={dateInput(new Date())} required/></label><label>Assignés<select name="assignees" multiple size="3">{members.map(m => <option key={String(m.userId)} value={m.userId}>{m.user?.prenom} {m.user?.nom} ({m.role})</option>)}</select></label><button>Ajouter le ticket</button></form></section>}
      <div className="board">{STATUSES.map(s => <section className="column" key={s}><div className="column-heading"><h2>{s}</h2><span>{tickets.filter(t => t.statut === s).length}</span></div>{tickets.filter(t => t.statut === s).map(t => <article className="ticket" key={t._id}><h3>{t.titre}</h3><p>{t.description}</p><small>Échéance : {new Date(t.dateEstimation).toLocaleDateString()}</small><select aria-label="Statut du ticket" value={t.statut} onChange={e => changeStatus(t, e.target.value)}>{STATUSES.map(x => <option key={x}>{x}</option>)}</select><div className="ticket-actions"><button className="secondary" onClick={() => openTicket(t)}>Commentaires</button>{String(t.creePar) === String(user?._id) && <button className="danger" onClick={() => deleteTicket(t)}>Supprimer</button>}</div></article>)}</section>)}</div>
    </>}

    {page === 'members' && project && <><div className="toolbar"><button className="secondary" onClick={() => setPage('kanban')}>← Retour au Kanban</button></div>{isManager && <section className="panel section-panel"><h2>Ajouter un membre</h2><form className="inline" onSubmit={addMember}><input type="email" placeholder="Adresse email du compte existant" value={newMemberEmail} onChange={e => setNewMemberEmail(e.target.value)} required/><select value={newMemberRole} onChange={e => setNewMemberRole(e.target.value)}><option value="membre">Membre</option>{isOwner && <option value="administrateur">Administrateur</option>}</select><button>Ajouter</button></form><p className="muted">L'utilisateur doit déjà avoir créé son compte dans l'application.</p></section>}<div className="panel"><h2>Membres du projet</h2>{members.map(m => <div className="member-row" key={String(m.userId)}><div><strong>{m.user?.prenom} {m.user?.nom}</strong><p>{m.user?.email}</p></div><span className="status-pill">{m.role}</span>{isManager && m.role !== 'proprietaire' && (m.role !== 'administrateur' || isOwner) && <button className="danger" onClick={() => removeMember(m.userId)}>Retirer</button>}</div>)}</div></>}

    {page === 'ticket' && selectedTicket && <><div className="toolbar"><button className="secondary" onClick={() => setPage('kanban')}>← Retour au Kanban</button></div><section className="panel"><span className="status-pill">{selectedTicket.statut}</span><h2>{selectedTicket.titre}</h2><p>{selectedTicket.description}</p><h3>Commentaires ({comments.length})</h3>{comments.map(c => <article className="comment" key={c._id}><p>{c.contenu}</p><div className="comment-footer"><small>{c.auteur} · {new Date(c.createdAt).toLocaleString()}</small>{String(c.auteurId) === String(user?._id) && <span><button className="link-button" onClick={() => editComment(c)}>Modifier</button><button className="link-button danger-text" onClick={() => deleteComment(c)}>Supprimer</button></span>}</div></article>)}{!comments.length && <Empty text="Aucun commentaire. Soyez le premier à commenter."/>}<form onSubmit={addComment}><textarea name="contenu" placeholder="Écrire un commentaire…" rows="3" maxLength="5000" required/><button>Publier le commentaire</button></form></section></>}

    {page === 'dashboard' && dashboard && <Dashboard data={dashboard}/>}
    {page === 'mine' && <div className="cards">{mine.map(t => <article className="card" key={t._id}><span className="status-pill">{t.statut}</span><h3>{t.titre}</h3><p>{t.project?.nom}</p><small>Échéance : {new Date(t.dateEstimation).toLocaleDateString()}</small><button onClick={async () => { const p = projects.find(x => String(x._id) === String(t.projectId)); if (p) { await enterProject(p); await openTicket(t); } }}>Ouvrir</button></article>)}{!mine.length && <Empty text="Aucun ticket ouvert ne vous est assigné."/>}</div>}
    {page === 'search' && <TicketResults tickets={searchResults} onOpen={openTicket}/>}
    {page === 'profile' && <section className="panel profile-panel"><h2>Informations personnelles</h2><form onSubmit={saveProfile}><label>Nom<input value={profile.nom} onChange={e => setProfile({ ...profile, nom: e.target.value })} required/></label><label>Prénom<input value={profile.prenom} onChange={e => setProfile({ ...profile, prenom: e.target.value })} required/></label><label>Email<input type="email" value={profile.email} onChange={e => setProfile({ ...profile, email: e.target.value })} required/></label><label>Téléphone<input value={profile.telephone} onChange={e => setProfile({ ...profile, telephone: e.target.value })}/></label><button>Enregistrer le profil</button></form></section>}

    <form className="search-bar" onSubmit={search}><input name="q" placeholder="Rechercher dans les titres et descriptions des tickets…"/><button>Rechercher</button></form>
  </main></div>;
}

function pageTitle(page, project) {
  return ({ projects: 'Mes projets', kanban: project?.nom || 'Tableau Kanban', members: 'Membres du projet', ticket: 'Détail du ticket', dashboard: 'Tableau de bord', mine: 'Mes tickets', search: 'Résultats de recherche', profile: 'Mon profil' })[page] || 'Gestion de tickets';
}
function Empty({ text }) { return <div className="empty">{text}</div>; }
function TicketResults({ tickets, onOpen }) { return <div className="cards">{tickets.map(t => <article className="card" key={t._id}><h3>{t.titre}</h3><p>{t.description}</p><span className="status-pill">{t.statut}</span><button onClick={() => onOpen(t)}>Ouvrir</button></article>)}{!tickets.length && <Empty text="Aucun résultat correspondant."/>}</div>; }
function Dashboard({ data }) {
  const groups = [['Répartition par statut', data.byStatus, ['projet', 'statut', 'total']], ['Tickets en retard', data.overdue, ['titre', 'projet', 'retardJours']], ['Charge de travail', data.workload, ['nom', 'total']], ['Tickets les plus commentés', data.mostCommented, ['titre', 'projet', 'total']], ['Avancement des projets', data.progress, ['projet', 'pourcentage']]];
  return <div className="dashboard-grid">{groups.map(([title, rows, keys]) => <section className="panel" key={title}><h2>{title}</h2>{rows.length ? <div className="table-wrap"><table><thead><tr>{keys.map(k => <th key={k}>{({ projet: 'Projet', statut: 'Statut', total: 'Total', titre: 'Ticket', retardJours: 'Jours de retard', nom: 'Membre', pourcentage: 'Avancement (%)' })[k]}</th>)}</tr></thead><tbody>{rows.map((r,i) => <tr key={i}>{keys.map(k => <td key={k}>{r[k]}</td>)}</tr>)}</tbody></table></div> : <p className="muted">Aucune donnée.</p>}</section>)}</div>;
}

createRoot(document.getElementById('root')).render(<App/>);

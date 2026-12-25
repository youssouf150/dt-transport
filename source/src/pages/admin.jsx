import { useEffect, useState } from 'react';
import { auj, date, dateHeure, fcfa } from '../lib/format.js';
import { ENTREPRISE, TABLES } from '../lib/donnees.js';
import { reduireImage } from '../lib/documents.js';
import { Btn, Champ, Icone, Statut, useApp } from '../ui/ui.jsx';
import { Page } from './modules.jsx';

const OBJ = { missions: 'Mission', camions: 'Camion', chauffeurs: 'Chauffeur', clients: 'Client', depenses: 'Dépense', paiements: 'Paiement', mouvements_chauffeur: 'Compte chauffeur', profils: 'Utilisateur', parametres: 'Entreprise' };
const libelle = (t, x) => (t === 'depenses' ? `${x.categorie}, ${fcfa(x.montant)}` : t === 'mouvements_chauffeur' ? `${x.type}, ${fcfa(x.montant)}` : t === 'paiements' ? `${x.numero}, ${fcfa(x.montant)}` : x.numero || x.nom_interne || x.nom || '');
const CHAMPS = { date_depart: 'départ', date_arrivee_prevue: 'arrivée prévue', date_arrivee_reelle: 'arrivée réelle', client_id: 'client', camion_id: 'camion', chauffeur_id: 'chauffeur', mission_id: 'mission', nom_interne: 'nom interne', lieu_chargement: 'chargement', telephone: 'téléphone', modele: 'modèle', categorie: 'catégorie', reference: 'référence' };
const diff = (e) => !e.avant ? '' : Object.keys(e.apres).filter((k) => !/^(supprime|cree|id$|logo)/.test(k) && JSON.stringify(e.avant[k]) !== JSON.stringify(e.apres[k])).map((k) => { const v = (y) => (y == null || y === '' ? 'vide' : k === 'montant' ? fcfa(y) : /^date/.test(k) ? date(y) : y === true ? 'oui' : y === false ? 'non' : y); return `${CHAMPS[k] || k}${/_id$/.test(k) ? ' changé' : ` : ${v(e.avant[k])} → ${v(e.apres[k])}`}`; }).join(' ; ');

export function Historique() {
  const { store, brut, agir, avertir } = useApp(), [ong, sOng] = useState('ops'), [l, sl] = useState(null);
  useEffect(() => { store.journal().then((x) => sl([...x]), (e) => { sl([]); avertir(e.message, true); }); }, [store, brut]);
  const corbeille = TABLES.flatMap((t) => brut[t].filter((x) => x.supprime_le).map((x) => ({ t, x }))).sort((a, b) => b.x.supprime_le.localeCompare(a.x.supprime_le));
  return <Page titre="Historique"><div className="onglets"><button type="button" aria-pressed={ong === 'ops'} onClick={() => sOng('ops')}>Opérations</button><button type="button" aria-pressed={ong === 'corb'} onClick={() => sOng('corb')}>Corbeille ({corbeille.length})</button></div>
    {ong === 'ops' ? !l ? <p className="aide">Chargement…</p> : !l.length ? <p className="vide">Aucune opération pour l’instant. Chaque ajout, modification ou suppression apparaîtra ici.</p> :
      <ul className="lignes journal">{l.map((e) => <li key={e.id}><span><b>{e.action}</b> {OBJ[e.objet] || e.objet} {libelle(e.objet, e.apres)}{e.action === 'Modification' && <small>{diff(e)}</small>}</span><small>{dateHeure(e.le)}<br />{e.utilisateur}</small></li>)}</ul> :
      !corbeille.length ? <p className="vide">La corbeille est vide.</p> : <ul className="lignes journal">{corbeille.map(({ t, x }) => <li key={x.id}><span><b>{OBJ[t]}</b> {libelle(t, x)}<small>supprimé le {dateHeure(x.supprime_le)}</small></span><Btn g="petit" onClick={() => agir(async () => { await store.restaurer(t, x.id); return true; }, 'Fiche restaurée')}>Restaurer</Btn></li>)}</ul>}</Page>;
}

export const ROLES = { admin: 'Administrateur', gestionnaire: 'Gestionnaire', comptable: 'Comptable' };
const DROITS = [['Administrateur', 'Accès complet, utilisateurs, corbeille et sauvegarde.'], ['Gestionnaire', 'Missions, camions, chauffeurs et clients. Voit les paiements, les dépenses et les rapports, sans les modifier.'], ['Comptable', 'Recettes, dépenses, comptes des chauffeurs et rapports. Consulte les missions sans les modifier.']];
export function Utilisateurs() {
  const { store, profils, agir, moi } = useApp(), attente = profils.filter((p) => !p.actif).length;
  const maj = (p, x) => agir(async () => { await store.enregistrerProfil(p.id, x); return true; }, 'Accès mis à jour');
  return <Page titre="Utilisateurs"><dl className="droits">{DROITS.map(([r, t]) => <div key={r}><dt>{r}</dt><dd>{t}</dd></div>)}</dl>
    {store.essai ? <p className="vide">Le mode essai n’a pas de comptes. Dans la version installée, chaque personne crée son compte, puis vous choisissez ici son rôle et activez son accès. En attendant, le menu « Voir comme » montre l’écran de chaque rôle.</p> :
      <><p>Pour ajouter une personne : elle ouvre l’application, choisit « Créer un compte », puis vous l’activez ici.{attente > 0 && <b> {attente} compte{attente > 1 ? 's' : ''} sans accès.</b>}</p>
        <ul className="lignes journal">{profils.map((p) => <li key={p.id}><span><b>{p.nom}</b>{p.id === moi.id && ' (vous)'}<small>{p.email}</small></span><div className="actions"><Statut s={p.actif ? 'Actif' : 'Sans accès'} /><select aria-label={'Rôle de ' + p.nom} value={p.role} onChange={(e) => maj(p, { role: e.target.value })}>{Object.entries(ROLES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select><Btn g={p.actif ? 'petit' : 'petit plein'} onClick={() => maj(p, { actif: !p.actif })}>{p.actif ? 'Retirer l’accès' : 'Activer'}</Btn></div></li>)}</ul></>}</Page>;
}

export function Parametres() {
  const { store, ent, agir, peut, confirmer, remettreFichier, avertir, changerMdp } = useApp();
  const [f, sf] = useState({ ...ENTREPRISE, ...ent }), [m, sm] = useState({ a: '', b: '' }), [em, sem] = useState('');
  const ch = (k, l, o = {}) => <Champ key={k} l={l} {...o}>{(id) => <input id={id} value={f[k] || ''} onChange={(e) => sf({ ...f, [k]: e.target.value })} />}</Champ>;
  const sauver = () => agir(async () => { const d = await store.sauvegarde(); await remettreFichier({ nom: `sauvegarde-dt-transport-${auj()}.json`, blob: new Blob([JSON.stringify({ format: 'dt-transport', version: 1, date: new Date().toISOString(), ...d })], { type: 'application/json' }) }); return true; });
  const lire = async (e) => { const x = e.target.files[0]; e.target.value = ''; if (!x) return; let s; try { s = JSON.parse(await x.text()); if (s.format !== 'dt-transport') throw 0; } catch { return avertir('Ce fichier n’est pas une sauvegarde de ce logiciel.', true); }
    confirmer({ titre: 'Restaurer cette sauvegarde ?', texte: `Sauvegarde du ${dateHeure(s.date)} : ${s.missions.length} missions, ${s.paiements.length} paiements, ${s.depenses.length} dépenses. Seules les fiches qui manquent seront ajoutées ; rien ne sera remplacé.`, oui: 'Restaurer', faire: () => agir(async () => { const n = await store.restaurerSauvegarde(s); avertir(`${n} fiche${n > 1 ? 's' : ''} restaurée${n > 1 ? 's' : ''}`); return true; }) }); };
  return <Page titre="Paramètres">
    {peut.admin && <section className="cadre"><h2>Entreprise</h2><p className="aide">Ces informations apparaissent sur les feuilles de route, factures et reçus.</p>
      <form className="grille-form" onSubmit={(e) => { e.preventDefault(); agir(async () => { await store.enregistrerParametres(f); return true; }, 'Entreprise enregistrée'); }}>{ch('nom', 'Nom')}{ch('activite', 'Activité')}{ch('adresse', 'Adresse')}{ch('telephone', 'Téléphone')}{ch('email', 'E-mail')}{ch('mentions', 'Mentions en bas de page', { aide: 'Registre de commerce, NIF, compte bancaire…' })}
        <Champ l="Logo" large facultatif>{(id) => <div className="avec"><label className="btn"><Icone n="image" t={18} />{f.logo ? 'Changer le logo' : 'Choisir le logo'}<input id={id} className="cache" type="file" accept="image/*" onChange={async (e) => { const x = e.target.files[0]; if (x) try { sf({ ...f, logo: await reduireImage(x, 500, 600000, true) }); } catch (er) { avertir(er.message, true); } }} /></label>{f.logo && <><img className="vignette" src={f.logo} alt="Logo" /><Btn onClick={() => sf({ ...f, logo: null })}>Retirer</Btn></>}</div>}</Champ>
        <div className="pleine"><button className="btn plein">Enregistrer</button></div></form></section>}
    {!store.essai && <section className="cadre"><h2>Mon mot de passe</h2><form className="grille-form" onSubmit={async (e) => { e.preventDefault(); if (m.a.length < 8) return sem('Au moins 8 caractères'); if (m.a !== m.b) return sem('Les deux mots de passe sont différents'); sem(''); if (await agir(async () => { await changerMdp(m.a); return true; }, 'Mot de passe changé')) sm({ a: '', b: '' }); }}>
      {[['a', 'Nouveau mot de passe'], ['b', 'Répétez-le']].map(([k, l]) => <Champ key={k} l={l} err={k === 'b' && em}>{(id) => <input id={id} type="password" autoComplete="new-password" value={m[k]} onChange={(e) => sm({ ...m, [k]: e.target.value })} />}</Champ>)}<div className="pleine"><button className="btn plein">Changer le mot de passe</button></div></form></section>}
    {peut.admin && <section className="cadre"><h2>Sauvegarde</h2><p>Le fichier contient toutes les données, photos comprises. Gardez-en une copie récente hors de l’application, par exemple chaque semaine.</p><div className="actions"><Btn g="plein" onClick={sauver}>Télécharger la sauvegarde</Btn><label className="btn">Restaurer une sauvegarde<input className="cache" type="file" accept=".json,application/json" onChange={lire} /></label></div></section>}
    {store.essai && <section className="cadre"><h2>Mode essai</h2><p>Les données affichées au départ sont inventées. Tout reste sur cet appareil.</p><div className="actions"><Btn g="danger" onClick={() => confirmer({ titre: 'Tout vider ?', texte: 'Toutes les données du mode essai seront effacées de cet appareil, sans retour possible.', oui: 'Tout vider', danger: true, faire: () => agir(async () => { await store.vider(); return true; }, 'Application vidée') })}>Vider pour partir de zéro</Btn><Btn onClick={() => confirmer({ titre: 'Remettre les exemples ?', texte: 'Ce que vous avez saisi en mode essai sera remplacé par les exemples.', oui: 'Remettre les exemples', danger: true, faire: () => agir(async () => { await store.remettreExemples(); return true; }, 'Exemples remis') })}>Remettre les exemples</Btn></div></section>}
  </Page>;
}

import { useEffect, useMemo, useState } from 'react';
import { auj, date, fcfa, plusJours } from '../lib/format.js';
import { CATEGORIES, MODES, STATUTS_CAMION, STATUTS_CHAUFFEUR, STATUTS_MISSION, TYPES_MVT, conflit, empecheSuppression, verifier } from '../lib/regles.js';
import { nettoyer } from '../lib/donnees.js';
import { reduireImage } from '../lib/documents.js';
import { nomClient, trajet } from '../lib/rapports.js';
import { Btn, Champ, Fenetre, Icone, Montant, useApp } from '../ui/ui.jsx';

const txt = (n, l, o) => ({ n, l, k: 'texte', ...o }), choix = (n, l, o, p) => ({ n, l, k: 'choix', o, ...p });
const jour = (n, l, o) => ({ n, l, k: 'date', ...o }), arg = (n, l, o) => ({ n, l, k: 'montant', ...o });
const optM = (m) => ({ v: m.id, t: `${m.numero} · ${nomClient(m.client)} · ${trajet(m)}` });

const FORMES = {
  camions: { nom: 'camion', vide: () => ({ statut: 'Disponible' }), champs: () => [txt('immatriculation', 'Numéro d’immatriculation', { maj: true }), txt('nom_interne', 'Nom ou numéro interne'), txt('marque', 'Marque', { fac: true }), txt('modele', 'Modèle', { fac: true }), choix('statut', 'Statut', STATUTS_CAMION, { aide: '« En voyage » s’affiche tout seul quand une mission est en cours.' })] },
  chauffeurs: { nom: 'chauffeur', vide: () => ({ statut: 'Disponible' }), champs: () => [txt('nom', 'Nom et prénom'), txt('telephone', 'Téléphone', { type: 'tel' }), txt('adresse', 'Adresse', { fac: true }), txt('permis', 'Numéro de permis', { fac: true }), choix('statut', 'Statut', STATUTS_CHAUFFEUR, { aide: '« En mission » s’affiche tout seul quand une mission est en cours.' })] },
  clients: { nom: 'client', vide: () => ({}), champs: () => [txt('nom', 'Nom du client ou de l’entreprise', { large: true }), txt('telephone', 'Téléphone', { type: 'tel' }), txt('adresse', 'Adresse', { fac: true })] },
  missions: {
    nom: 'mission', fem: true, vide: () => ({ date_depart: auj(), date_arrivee_prevue: plusJours(auj(), 3), statut: 'En préparation' }),
    champs: (c, r) => {
      const libre = (cle, nom) => (x) => { const y = conflit(c, { ...r, statut: ['En préparation', 'En cours'].includes(r.statut) ? r.statut : 'Terminé', [cle]: x.id }, cle); return { v: x.id, t: nom(x) + (y ? ` (pris : ${y.numero})` : x.statut !== 'Disponible' ? ` (${x.statut.toLowerCase()})` : ''), non: !!y }; };
      return [
        choix('client_id', 'Client', c.clients.map((k) => ({ v: k.id, t: `${k.nom} · ${k.telephone}` })), { neuf: 'clients', large: true }),
        jour('date_depart', 'Date de départ'), jour('date_arrivee_prevue', 'Arrivée prévue'),
        txt('lieu_chargement', 'Lieu de chargement', { liste: [...new Set(c.missions.map((m) => m.lieu_chargement))] }), txt('destination', 'Destination', { liste: [...new Set(c.missions.map((m) => m.destination))] }),
        txt('marchandise', 'Nature de la marchandise', { liste: [...new Set(c.missions.map((m) => m.marchandise))] }), txt('quantite', 'Quantité', { fac: true, ex: '40 T' }),
        choix('camion_id', 'Camion', c.camions.map(libre('camion_id', (x) => `${x.nom_interne} · ${x.immatriculation}`)), { neuf: 'camions' }), choix('chauffeur_id', 'Chauffeur', c.chauffeurs.map(libre('chauffeur_id', (x) => x.nom)), { neuf: 'chauffeurs' }),
        arg('montant', 'Montant total du transport'), choix('statut', 'Statut', STATUTS_MISSION),
        ...(r.statut === 'Terminé' ? [jour('date_arrivee_reelle', 'Arrivée réelle')] : []), txt('observations', 'Observations', { fac: true, long: true, large: true }),
      ];
    },
  },
  cloture: { table: 'missions', titre: (r) => `Clôturer ${r.numero}`, bouton: 'Clôturer la mission', vide: () => ({}), champs: () => [jour('date_arrivee_reelle', 'Date d’arrivée réelle', { large: true, aide: 'Le montant du transport passera dans les recettes acquises.' }), txt('observations', 'Observations', { fac: true, long: true, large: true })] },
  depenses: {
    nom: 'dépense', fem: true, vide: () => ({ date: auj() }),
    champs: (c, r) => [arg('montant', 'Montant', { large: true, aide: ((m) => m?.route > 0 && `${fcfa(m.route)} d’argent de route sont déjà comptés pour ce voyage. N’enregistrez pas ici ce que le chauffeur a payé avec cette somme.`)(c.missions.find((m) => m.id === r.mission_id)) }), jour('date', 'Date'), choix('categorie', 'Catégorie', CATEGORIES, { k: 'tuiles', large: true }), choix('mission_id', 'Mission concernée', c.missions.map(optM), { fac: true, large: true, aucun: 'Aucune (dépense générale)' }), choix('camion_id', 'Camion concerné', c.camions.map((x) => ({ v: x.id, t: `${x.nom_interne} · ${x.immatriculation}` })), { fac: true, large: true, aucun: r.mission_id ? 'Celui de la mission' : 'Aucun' }), txt('description', 'Description', { fac: true, large: true }), { n: 'justificatif', l: 'Justificatif', k: 'photo', fac: true, large: true }],
  },
  paiements: {
    nom: 'paiement', vide: () => ({ date: auj(), mode: 'Espèces' }),
    champs: (c, r) => { const m = c.missions.find((x) => x.id === r.mission_id), ancien = m?.paiements.find((p) => p.id === r.id)?.montant || 0; return [
      choix('mission_id', 'Mission', c.missions.filter((x) => x.id === r.mission_id || x.solde > 0).map((x) => ({ v: x.id, t: `${x.numero} · ${nomClient(x.client)} · reste ${fcfa(x.solde)}` })), { large: true, fige: !!r.id }),
      arg('montant', 'Montant reçu', { aide: m && `Reste à payer : ${fcfa(m.solde + ancien)}`, tout: m && m.solde + ancien }), jour('date', 'Date du paiement'), choix('mode', 'Mode de paiement', MODES, { k: 'tuiles', large: true }), txt('reference', 'Référence', { fac: true })]; },
  },
  mouvements_chauffeur: {
    nom: 'opération', fem: true, vide: () => ({ date: auj(), type: 'Avance' }),
    champs: (c, r) => [choix('type', 'Type', TYPES_MVT, { k: 'tuiles', large: true, aide: { 'Rémunération': 'Ce que l’entreprise doit au chauffeur pour son travail.', 'Avance': 'Somme versée d’avance, déduite de sa rémunération.', 'Paiement': 'Somme versée pour régler sa rémunération.', 'Frais de mission': 'Argent remis pour la route (gasoil, péage, nourriture…). Il réduit le bénéfice du voyage.' }[r.type] }),
      choix('chauffeur_id', 'Chauffeur', c.chauffeurs.map((h) => ({ v: h.id, t: h.nom })), { large: true }), arg('montant', 'Montant'), jour('date', 'Date'), choix('mission_id', 'Mission concernée', c.missions.filter((m) => !r.chauffeur_id || m.chauffeur_id === r.chauffeur_id).map(optM), { fac: r.type !== 'Frais de mission', large: true, aucun: r.type !== 'Frais de mission' && 'Aucune' }), txt('description', 'Description', { fac: true, large: true })],
  },
};
export const nomForme = (t) => FORMES[t].nom;

export function Formulaire({ forme, ligne, apres, onFermer }) {
  const { c, store, agir, ouvrirForm, confirmer } = useApp(), F = FORMES[forme], table = F.table || forme;
  const [r, sr] = useState(() => ({ ...F.vide(), ...ligne })), [vu, sVu] = useState(false), [occupe, sOccupe] = useState(false), [photo, sPhoto] = useState(null), [ep, sEp] = useState(null), [touche, sTouche] = useState(false);
  const champs = F.champs(c, r), propre = useMemo(() => ({ ...(r.id ? { id: r.id } : {}), ...nettoyer(table, r) }), [r, table]);
  const err = vu ? verifier(table, propre, c) : {};
  const m = (n, v) => { sTouche(true); sr((x) => { const y = { ...x, [n]: v }; if (n === 'statut' && v === 'Terminé' && !y.date_arrivee_reelle) y.date_arrivee_reelle = [auj(), y.date_depart].sort()[1]; if (n === 'date_depart' && y.date_arrivee_prevue < v) y.date_arrivee_prevue = v; return y; }); };
  const envoyer = async (e) => {
    e.preventDefault(); e.stopPropagation(); sVu(true); if (occupe) return;
    if (Object.keys(verifier(table, propre, c)).length) { const f = e.currentTarget; setTimeout(() => f.querySelector('.err input,.err select,.err .tuiles button')?.focus()); return; }
    sOccupe(true);
    const n = await agir(async () => {
      const x = await store.enregistrer(table, propre);
      if (photo) try { await store.enregistrerJustificatif(x.id, photo); } catch (e2) { await store.enregistrer('depenses', { ...x, justificatif: null }); throw new Error('Dépense enregistrée, mais pas la photo : ' + e2.message); }
      return x;
    }, r.id ? 'Modification enregistrée' : F.fem ? `${F.nom[0].toUpperCase() + F.nom.slice(1)} enregistrée` : `${(F.nom || '')[0]?.toUpperCase() + (F.nom || '').slice(1)} enregistré`);
    sOccupe(false); if (n) { onFermer(); apres?.(n); }
  };
  const quitter = () => (touche ? confirmer({ titre: 'Abandonner la saisie ?', texte: 'Ce que vous avez saisi ne sera pas enregistré.', oui: 'Abandonner', danger: true, faire: onFermer }) : onFermer());
  const id = 'f-' + forme;
  return <Fenetre titre={F.titre ? F.titre(r) : r.id ? `Modifier ${r.numero || (F.fem ? 'la ' : 'le ') + F.nom}`.replace('la opération', 'l’opération') : `${F.fem ? 'Nouvelle' : 'Nouveau'} ${F.nom}`} onFermer={quitter} large={forme === 'missions'} pied={<><Btn onClick={quitter}>Annuler</Btn><button className="btn plein" form={id} disabled={occupe}>{occupe ? 'Enregistrement…' : F.bouton || 'Enregistrer'}</button></>}>
    <form id={id} className="grille-form" noValidate onSubmit={envoyer}>{champs.map((x, i) => <Champ key={x.n} l={x.l} err={err[x.n] || (x.n === 'justificatif' && ep)} aide={x.aide} large={x.large} facultatif={x.fac}>{(cid) => {
      const p = { id: cid, name: x.n, ...(i === 0 ? { 'data-auto': true } : {}) }, v = r[x.n] ?? '';
      if (x.k === 'montant') return <div className="avec"><Montant {...p} v={r[x.n]} onChange={(n) => m(x.n, n)} />{x.tout > 0 && r[x.n] !== x.tout && <Btn onClick={() => m(x.n, x.tout)}>Tout le reste</Btn>}</div>;
      if (x.k === 'tuiles') return <div className="tuiles" id={cid} role="group" aria-label={x.l}>{x.o.map((o) => <button key={o} type="button" aria-pressed={v === o} onClick={() => m(x.n, o)}><Icone n={o} t={22} />{o}</button>)}</div>;
      if (x.k === 'date') return <input type="date" {...p} value={v} onChange={(e) => m(x.n, e.target.value)} />;
      if (x.k === 'photo') return <div className="avec"><label className="btn"><Icone n="image" t={18} />{photo || r.justificatif ? 'Changer la photo' : 'Prendre ou choisir une photo'}<input {...p} className="cache" type="file" accept="image/*" onChange={async (e) => { const f = e.target.files[0]; if (!f) return; try { sPhoto(await reduireImage(f, 1400, 850000)); m('justificatif', f.name.slice(0, 80)); sEp(null); } catch (er) { sEp(er.message); } }} /></label>{photo && <img className="vignette" src={photo} alt="Justificatif choisi" />}</div>;
      if (x.k === 'choix') return <div className="avec"><select {...p} disabled={x.fige} value={v} onChange={(e) => m(x.n, e.target.value)}>{(x.aucun || !v) && <option value="">{x.aucun || 'Choisir…'}</option>}{x.o.map((o) => (typeof o === 'string' ? <option key={o}>{o}</option> : <option key={o.v} value={o.v} disabled={o.non}>{o.t}</option>))}</select>{x.neuf && <button type="button" className="btn carre" aria-label={'Ajouter un ' + nomForme(x.neuf)} title={'Ajouter un ' + nomForme(x.neuf)} onClick={() => ouvrirForm(x.neuf, {}, (n) => m(x.n, n.id))}><Icone n="plus" /></button>}</div>;
      if (x.long) return <textarea {...p} rows={3} value={v} onChange={(e) => m(x.n, e.target.value)} />;
      return <><input {...p} type={x.type || 'text'} autoComplete="off" placeholder={x.ex && 'ex. ' + x.ex} value={v} list={x.liste ? cid + 'l' : undefined} style={x.maj && v ? { textTransform: 'uppercase' } : undefined} onChange={(e) => m(x.n, e.target.value)} />{x.liste && <datalist id={cid + 'l'}>{x.liste.map((o) => <option key={o} value={o} />)}</datalist>}</>;
    }}</Champ>)}</form>
  </Fenetre>;
}

export function useSupprimer() {
  const { c, store, agir, confirmer, avertir } = useApp();
  return (table, x, nom, apres) => {
    const non = empecheSuppression(table, x.id, c); if (non) return avertir(non, true);
    confirmer({ titre: `Supprimer ${nom} ?`, texte: 'La fiche ira dans la corbeille. Un administrateur pourra la restaurer.', oui: 'Supprimer', danger: true, faire: async () => { if (await agir(async () => { await store.supprimer(table, x.id); return true; }, 'Mis à la corbeille')) apres?.(); } });
  };
}
export function Justificatif({ d }) {
  const { store } = useApp(), [s, ss] = useState();
  useEffect(() => { store.justificatif(d.id).then((x) => ss(x || null), () => ss(null)); }, [d.id, store]);
  return s === undefined ? <p className="aide">Chargement…</p> : s ? <img className="justif" src={s} alt={`Justificatif : ${d.categorie}, ${date(d.date)}`} /> : <p className="aide">Photo indisponible.</p>;
}

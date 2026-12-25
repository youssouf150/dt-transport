/** Deux façons de ranger les données, une seule interface :
 *    base  = PostgreSQL chez Supabase (utilisation réelle, plusieurs appareils et comptes)
 *    essai = mémoire de cet appareil (pour découvrir le logiciel)  */
import { calculer } from './calculs.js';
import { empecheSuppression, verifier } from './regles.js';
import { exemples } from './exemples.js';

export const TABLES = ['clients', 'camions', 'chauffeurs', 'missions', 'depenses', 'paiements', 'mouvements_chauffeur'];
const VIDE = () => Object.fromEntries(TABLES.map((t) => [t, []]));
export const ENTREPRISE = { id: 1, nom: 'D.T Transport', activite: 'Transport - Logistique', adresse: '', telephone: '', email: '', mentions: '', logo: null };
/** Recouvrement partage la mémoire du navigateur (même adresse github.io) : on lui laisse toujours de la place. */
export const PLACE = 1800000;
export class Refus extends Error {}

/** Colonnes de chaque table : on n'envoie jamais les champs calculés. */
const COL = {
  clients: ['nom', 'telephone', 'adresse'], camions: ['immatriculation', 'nom_interne', 'marque', 'modele', 'statut'], chauffeurs: ['nom', 'telephone', 'adresse', 'permis', 'statut'],
  missions: ['date_depart', 'date_arrivee_prevue', 'date_arrivee_reelle', 'client_id', 'lieu_chargement', 'destination', 'marchandise', 'quantite', 'camion_id', 'chauffeur_id', 'montant', 'statut', 'observations'],
  depenses: ['date', 'mission_id', 'camion_id', 'categorie', 'montant', 'description', 'justificatif'], paiements: ['date', 'mission_id', 'montant', 'mode', 'reference'],
  mouvements_chauffeur: ['date', 'chauffeur_id', 'mission_id', 'type', 'montant', 'description'],
};
export function nettoyer(t, r) {
  const o = {};
  for (const k of COL[t]) if (k in r) { const v = typeof r[k] === 'string' ? r[k].trim() : r[k]; o[k] = v === '' || v === undefined ? null : v; }
  if (t === 'missions' && o.statut !== 'Terminé') o.date_arrivee_reelle = null;
  if (t === 'camions' && o.immatriculation) o.immatriculation = o.immatriculation.toUpperCase();
  return o;
}

// ------------------------------------------------------------------ mode essai
export function magasinEssai(stock = globalThis.localStorage) {
  const CLE = 'dt-transport-essai-v1';
  let s;
  try { s = JSON.parse(stock.getItem(CLE)); } catch { /* stockage indisponible : on garde tout en mémoire */ }
  if (!s?.donnees) s = { ...exemples(), parametres: { ...ENTREPRISE } };
  const uid = () => crypto.randomUUID?.() ?? '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
  const garder = () => { try { const t = JSON.stringify(s); if (t.length > PLACE) throw 0; stock.setItem(CLE, t); } catch { throw new Refus('La mémoire de cet appareil est pleine ou bloquée : la modification n’est pas conservée.'); } };
  const tracer = (action, objet, avant, apres) => {
    s.journal.unshift({ id: Date.now() + Math.random(), le: new Date().toISOString(), utilisateur: 'Essai', action, objet, objet_id: apres.id, avant, apres });
    s.journal.length = Math.min(s.journal.length, 300);
  };
  const numero = (pre, jour) => { const k = `${pre}-${jour.slice(0, 4)}`; s.compteurs[k] = (s.compteurs[k] || 0) + 1; return `${k}-${String(s.compteurs[k]).padStart(4, '0')}`; };
  return {
    essai: true,
    async charger() { return { donnees: structuredClone(s.donnees), parametres: s.parametres, profils: [] }; },
    async enregistrer(t, r) {
      const o = nettoyer(t, r), l = s.donnees[t], i = r.id ? l.findIndex((x) => x.id === r.id) : -1;
      const ctx = calculer(s.donnees), err = Object.values(verifier(t, i >= 0 ? { ...l[i], ...o } : o, ctx))[0];
      if (err) throw new Refus(err);
      let n;
      if (i >= 0) { n = { ...l[i], ...o }; tracer('Modification', t, l[i], n); l[i] = n; }
      else {
        n = { id: uid(), cree_le: new Date().toISOString(), cree_par: null, supprime_le: null, supprime_par: null, ...Object.fromEntries(COL[t].map((k) => [k, null])), ...o };
        if ((t === 'camions' || t === 'chauffeurs') && !n.statut) n.statut = 'Disponible';
        if (t === 'missions') n.numero = numero('M', n.date_depart);
        if (t === 'paiements') n.numero = numero('R', n.date);
        if (t === 'depenses' && n.mission_id && !n.camion_id) n.camion_id = s.donnees.missions.find((m) => m.id === n.mission_id)?.camion_id ?? null;
        l.push(n); tracer('Création', t, null, n);
      }
      garder(); return n;
    },
    async supprimer(t, id) {
      const non = empecheSuppression(t, id, calculer(s.donnees)); if (non) throw new Refus(non);
      const l = s.donnees[t], i = l.findIndex((x) => x.id === id), n = { ...l[i], supprime_le: new Date().toISOString() };
      tracer('Suppression', t, l[i], n); l[i] = n; garder();
    },
    async restaurer(t, id) {
      const l = s.donnees[t], i = l.findIndex((x) => x.id === id), n = { ...l[i], supprime_le: null }, ctx = calculer(s.donnees);
      const parent = n.mission_id && !ctx.missions.some((m) => m.id === n.mission_id), err = Object.values(verifier(t, n, ctx))[0];
      if (parent) throw new Refus('Cette mission est dans la corbeille.');
      if (err) throw new Refus(err);
      tracer('Restauration', t, l[i], n); l[i] = n; garder();
    },
    async journal() { return s.journal; },
    async justificatif(id) { return s.justificatifs[id] || null; },
    async enregistrerJustificatif(id, contenu) { s.justificatifs[id] = contenu; try { garder(); } catch (e) { delete s.justificatifs[id]; throw e; } },
    async enregistrerParametres(p) { s.parametres = { ...s.parametres, ...p }; garder(); },
    async sauvegarde() { return { ...s.donnees, justificatifs: Object.entries(s.justificatifs).map(([depense_id, contenu]) => ({ depense_id, contenu })), parametres: s.parametres }; },
    async restaurerSauvegarde(b) {
      let n = 0;
      for (const t of TABLES) { const ids = new Set(s.donnees[t].map((x) => x.id)); for (const x of b[t] || []) if (!ids.has(x.id)) { s.donnees[t].push(x); n++; } }
      for (const j of b.justificatifs || []) s.justificatifs[j.depense_id] ??= j.contenu;
      for (const x of [...s.donnees.missions, ...s.donnees.paiements]) { const k = x.numero.slice(0, 6); s.compteurs[k] = Math.max(s.compteurs[k] || 0, +x.numero.slice(7)); }
      garder(); return n;
    },
    async vider() { s = { donnees: VIDE(), justificatifs: {}, compteurs: {}, journal: [], parametres: s.parametres }; garder(); },
    async remettreExemples() { s = { ...exemples(), parametres: s.parametres }; garder(); },
  };
}

// ------------------------------------------------------------------ base réelle
export function messageErreur(e) {
  const m = e?.message || String(e);
  if (e instanceof Refus || e?.code === 'P0001') return m;
  if (/chauffeur_(deja_pris|en_route)/.test(m)) return 'Ce chauffeur a déjà une mission à ces dates.';
  if (/camion_(deja_pris|en_route)/.test(m)) return 'Ce camion a déjà une mission à ces dates.';
  if (/camion_unique/.test(m)) return 'Cette immatriculation est déjà enregistrée.';
  if (e?.code === '42501' || e?.code === 'PGRST116') return 'Votre compte n’a pas le droit de faire cette opération.';
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou mot de passe incorrect.';
  if (/Email not confirmed/i.test(m)) return 'Confirmez d’abord votre adresse avec le lien reçu par e-mail.';
  if (/already registered/i.test(m)) return 'Un compte existe déjà avec cet e-mail.';
  if (/rate limit|too many/i.test(m)) return 'Trop de tentatives. Réessayez dans quelques minutes.';
  if (/password/i.test(m) && /(least|weak|short|characters)/i.test(m)) return 'Mot de passe trop faible : au moins 8 caractères.';
  if (/different from the old/i.test(m)) return 'Choisissez un mot de passe différent de l’ancien.';
  if (reseau(e)) return 'Pas de connexion au serveur. Rien n’a été enregistré.';
  if (e?.code === '23503') return 'Cette sauvegarde ne correspond pas aux données déjà présentes (mêmes numéros ou mêmes plaques). Restaurez-la dans une base vide.';
  if (e?.code === '23514' || e?.code === '23502') return 'Une valeur saisie n’est pas valide.';
  return 'Erreur : ' + m;
}
export const reseau = (e) => /fetch|network|Load failed|timeout/i.test(e?.message || '') && !e?.code;

export function magasinBase(sb, role) {
  const ok = ({ data, error }) => { if (error) throw error; return data; };
  const tout = async (t, ordre = 'id') => {            // la base répond par pages de 1000 lignes
    const l = [];
    for (;;) { const p = ok(await sb.from(t).select('*').order(ordre).range(l.length, l.length + 999)); l.push(...p); if (p.length < 1000) return l; }
  };
  return {
    essai: false,
    async charger() {
      const [listes, parametres, profils] = await Promise.all([
        Promise.all(TABLES.map((t) => tout(t))), sb.from('parametres').select('*').single().then(ok), role === 'admin' ? sb.from('profils').select('*').order('cree_le').then(ok) : [],
      ]);
      return { donnees: Object.fromEntries(TABLES.map((t, i) => [t, listes[i]])), parametres, profils };
    },
    async enregistrer(t, r) {
      const o = nettoyer(t, r);
      return ok(await (r.id ? sb.from(t).update(o).eq('id', r.id) : sb.from(t).insert(o)).select().single());
    },
    async supprimer(t, id) { ok(await sb.from(t).update({ supprime_le: new Date().toISOString() }).eq('id', id).select('id').single()); },
    async restaurer(t, id) { ok(await sb.from(t).update({ supprime_le: null }).eq('id', id).select('id').single()); },
    async journal() { return ok(await sb.from('journal').select('*').order('id', { ascending: false }).limit(300)); },
    async justificatif(id) { return ok(await sb.from('justificatifs').select('contenu').eq('depense_id', id).maybeSingle())?.contenu || null; },
    async enregistrerJustificatif(depense_id, contenu) { ok(await sb.from('justificatifs').upsert({ depense_id, contenu })); },
    async enregistrerParametres(p) { const { id, ...o } = p; ok(await sb.from('parametres').update(o).eq('id', 1).select('id').single()); },
    async enregistrerProfil(id, p) { ok(await sb.from('profils').update(p).eq('id', id).select('id').single()); },
    async sauvegarde() {
      const l = await Promise.all([...TABLES.map((t) => tout(t)), tout('justificatifs', 'depense_id'), sb.from('parametres').select('*').single().then(ok)]);
      return Object.fromEntries([...TABLES, 'justificatifs', 'parametres'].map((t, i) => [t, l[i]]));
    },
    async restaurerSauvegarde(s) { return ok(await sb.rpc('restaurer_sauvegarde', { s })); },
  };
}

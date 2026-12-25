/**
 * Tous les calculs financiers sont ici, et nulle part ailleurs.
 *
 *  Facturé           montant des missions non annulées, dès leur création
 *  Acquis            montant des missions terminées (le transport est fait, l'argent est gagné)
 *  Encaissé          paiements réellement reçus
 *  Solde client      facturé − encaissé
 *  Charges           dépenses + argent de route remis aux chauffeurs + rémunérations des chauffeurs
 *  Bénéfice brut     montant de la mission − toutes les charges de cette mission
 *  Bénéfice net      acquis − charges
 *  Trésorerie        encaissé − dépenses − sommes versées aux chauffeurs (route, avances, paiements)
 *
 *  Une avance ou un paiement au chauffeur n'est pas une charge : c'est le règlement de sa rémunération, déjà comptée.
 */
import { dans, auj } from './format.js';

export const somme = (l, f = (x) => x.montant) => l.reduce((a, x) => a + (f(x) || 0), 0);
const parCle = (l, f) => { const m = new Map(); for (const x of l) { const k = f(x); if (!k) continue; m.has(k) ? m.get(k).push(x) : m.set(k, [x]); } return m; };
const vivant = (x) => !x.supprime_le;

export function calculer(d) {
  const idx = (l) => new Map(l.map((x) => [x.id, x]));
  const C = idx(d.camions), H = idx(d.chauffeurs), K = idx(d.clients);
  const depM = parCle(d.depenses.filter(vivant), (x) => x.mission_id);
  const mvtM = parCle(d.mouvements_chauffeur.filter(vivant), (x) => x.mission_id);
  const paiM = parCle(d.paiements.filter(vivant), (x) => x.mission_id);

  const missions = d.missions.filter(vivant).map((m) => {
    const paiements = [...(paiM.get(m.id) || [])].sort((a, b) => (a.date + a.numero).localeCompare(b.date + b.numero));
    const depenses = depM.get(m.id) || [];
    const facture = m.statut === 'Annulé' ? 0 : m.montant;
    const encaisse = somme(paiements), totalDepenses = somme(depenses);
    const { frais: route, remunerations: paie } = compteChauffeur(mvtM.get(m.id) || []), charges = totalDepenses + route + paie;
    return {
      ...m, client: K.get(m.client_id), camion: C.get(m.camion_id), chauffeur: H.get(m.chauffeur_id), paiements, depenses, facture, encaisse, totalDepenses,
      acquis: m.statut === 'Terminé' ? m.montant : 0,
      solde: facture - encaisse,
      route, paie, charges,
      benefice: facture - charges,
      paiement: m.statut === 'Annulé' ? 'Sans objet' : facture - encaisse <= 0 ? 'Payé' : encaisse > 0 ? 'Partiel' : 'Impayé',
      retard: m.statut === 'En cours' && m.date_arrivee_prevue < auj(),
    };
  }).sort((a, b) => (b.date_depart + b.numero).localeCompare(a.date_depart + a.numero));
  const M = idx(missions);
  const recent = (a, b) => (b.date + b.cree_le).localeCompare(a.date + a.cree_le);

  const depenses = d.depenses.filter(vivant).map((x) => ({ ...x, mission: M.get(x.mission_id), camion: C.get(x.camion_id) })).sort(recent);
  const paiements = d.paiements.filter(vivant).map((x) => { const mission = M.get(x.mission_id); return { ...x, mission, client: mission?.client }; }).sort(recent);
  const mouvements = d.mouvements_chauffeur.filter(vivant).map((x) => ({ ...x, chauffeur: H.get(x.chauffeur_id), mission: M.get(x.mission_id) })).sort(recent);

  const mC = parCle(missions, (x) => x.camion_id), mH = parCle(missions, (x) => x.chauffeur_id), mK = parCle(missions, (x) => x.client_id);
  const dC = parCle(depenses, (x) => x.camion_id), vH = parCle(mouvements, (x) => x.chauffeur_id);
  const tri = (f) => (a, b) => f(a).localeCompare(f(b), 'fr', { numeric: true });

  const camions = d.camions.filter(vivant).map((c) => {
    const ms = mC.get(c.id) || [], ds = dC.get(c.id) || [], enCours = ms.find((m) => m.statut === 'En cours');
    const recettes = somme(ms, (m) => m.acquis), voyages = somme(ms, (m) => m.route + m.paie), charges = somme(ds) + voyages;
    return { ...c, etat: enCours ? 'En voyage' : c.statut, enCours, missions: ms, depenses: ds, facture: somme(ms, (m) => m.facture), recettes, totalDepenses: somme(ds), voyages, charges, benefice: recettes - charges };
  }).sort(tri((c) => c.nom_interne));
  const chauffeurs = d.chauffeurs.filter(vivant).map((h) => {
    const ms = mH.get(h.id) || [], enCours = ms.find((m) => m.statut === 'En cours'), mv = vH.get(h.id) || [];
    return { ...h, etat: enCours ? 'En mission' : h.statut, enCours, missions: ms, mouvements: mv, ...compteChauffeur(mv) };
  }).sort(tri((c) => c.nom));
  const clients = d.clients.filter(vivant).map((k) => {
    const ms = mK.get(k.id) || [], facture = somme(ms, (m) => m.facture), paye = somme(ms, (m) => m.encaisse);
    return { ...k, missions: ms, facture, paye, solde: facture - paye };
  }).sort(tri((c) => c.nom));

  return { camions, chauffeurs, clients, missions, depenses, paiements, mouvements };
}

export function compteChauffeur(mv) {
  const t = (type) => somme(mv.filter((x) => x.type === type));
  const remunerations = t('Rémunération'), avances = t('Avance'), payes = t('Paiement'), frais = t('Frais de mission');
  return { remunerations, avances, payes, frais, reste: remunerations - avances - payes };
}

/** Synthèse financière d'une période. Chaque montant est rattaché à SA date :
 *  facturé → départ, acquis → arrivée réelle, encaissé → paiement, charges → date de la dépense. */
export function synthese(c, p) {
  const facture = somme(c.missions.filter((m) => dans(m.date_depart, p)), (m) => m.facture);
  const acquis = somme(c.missions.filter((m) => m.statut === 'Terminé' && dans(m.date_arrivee_reelle, p)), (m) => m.acquis);
  const encaisse = somme(c.paiements.filter((x) => dans(x.date, p)));
  const depenses = somme(c.depenses.filter((x) => dans(x.date, p)));
  const ch = compteChauffeur(c.mouvements.filter((x) => dans(x.date, p)));
  const charges = depenses + ch.frais + ch.remunerations;
  return { facture, acquis, encaisse, depenses, route: ch.frais, remunerations: ch.remunerations, charges, net: acquis - charges, verseChauffeurs: ch.frais + ch.avances + ch.payes, tresorerie: encaisse - depenses - ch.frais - ch.avances - ch.payes };
}

/** Les n derniers mois, du plus ancien au plus récent. */
export function parMois(c, n = 12, fin = auj()) {
  const [y, m] = fin.split('-').map(Number);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(y, m - n + i, 1), k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return { mois: k, ...synthese(c, { du: k + '-01', au: k + '-31' }) };
  });
}

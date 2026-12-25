/** Chaque rapport est un tableau : { titre, colonnes, lignes }.
 *  Le même objet sert à l'écran, au PDF et à Excel : les chiffres sont donc toujours identiques.
 *  colonne = { t: titre, v: valeur, f: 'fcfa' | 'date' | 'n' | undefined, tot: totaliser } */
import { dans } from './format.js';
import { somme, synthese, compteChauffeur, parMois } from './calculs.js';
import { MOIS } from './format.js';

const c = (t, v, f, tot = f === 'fcfa') => ({ t, v, f, tot });
export const nomClient = (x) => x?.nom || 'Client supprimé';
export const trajet = (m) => `${m.lieu_chargement} – ${m.destination}`;

export const COLONNES = {
  missions: [c('N°', (m) => m.numero), c('Départ', (m) => m.date_depart, 'date'), c('Arrivée prévue', (m) => m.date_arrivee_prevue, 'date'), c('Arrivée réelle', (m) => m.date_arrivee_reelle, 'date'), c('Client', (m) => nomClient(m.client)), c('Trajet', trajet), c('Marchandise', (m) => m.marchandise), c('Camion', (m) => m.camion?.nom_interne), c('Chauffeur', (m) => m.chauffeur?.nom), c('Statut', (m) => m.statut), c('Montant', (m) => m.facture, 'fcfa')],
  missionsFin: [c('Encaissé', (m) => m.encaisse, 'fcfa'), c('Reste', (m) => m.solde, 'fcfa'), c('Charges du voyage', (m) => m.charges, 'fcfa'), c('Bénéfice du voyage', (m) => m.benefice, 'fcfa')],
  camions: [c('Camion', (x) => x.nom_interne), c('Immatriculation', (x) => x.immatriculation), c('Marque', (x) => x.marque), c('Modèle', (x) => x.modele), c('Statut', (x) => x.etat), c('Missions', (x) => x.missions.length, 'n', true)],
  camionsFin: [c('Recettes acquises', (x) => x.recettes, 'fcfa'), c('Charges', (x) => x.charges, 'fcfa'), c('Bénéfice', (x) => x.benefice, 'fcfa')],
  chauffeurs: [c('Nom', (x) => x.nom), c('Téléphone', (x) => x.telephone), c('Adresse', (x) => x.adresse), c('Permis', (x) => x.permis), c('Statut', (x) => x.etat), c('Missions', (x) => x.missions.length, 'n', true)],
  chauffeursFin: [c('Rémunérations', (x) => x.remunerations, 'fcfa'), c('Avances', (x) => x.avances, 'fcfa'), c('Payé', (x) => x.payes, 'fcfa'), c('Reste à régler', (x) => x.reste, 'fcfa')],
  clients: [c('Client', (x) => x.nom), c('Téléphone', (x) => x.telephone), c('Adresse', (x) => x.adresse), c('Transports', (x) => x.missions.length, 'n', true)],
  clientsFin: [c('Facturé', (x) => x.facture, 'fcfa'), c('Payé', (x) => x.paye, 'fcfa'), c('Reste dû', (x) => x.solde, 'fcfa')],
  depenses: [c('Date', (x) => x.date, 'date'), c('Catégorie', (x) => x.categorie), c('Mission', (x) => x.mission?.numero), c('Camion', (x) => x.camion?.nom_interne), c('Description', (x) => x.description), c('Montant', (x) => x.montant, 'fcfa')],
  paiements: [c('Reçu', (x) => x.numero), c('Date', (x) => x.date, 'date'), c('Client', (x) => nomClient(x.client)), c('Mission', (x) => x.mission?.numero), c('Mode', (x) => x.mode), c('Référence', (x) => x.reference), c('Montant', (x) => x.montant, 'fcfa')],
  mouvements: [c('Date', (x) => x.date, 'date'), c('Chauffeur', (x) => x.chauffeur?.nom), c('Type', (x) => x.type), c('Mission', (x) => x.mission?.numero), c('Description', (x) => x.description), c('Montant', (x) => x.montant, 'fcfa', false)],
};

/** Résultats d'un camion ou d'un client sur la période, chaque montant à sa date. */
const surPeriode = (x, p) => ({
  x,
  n: x.missions.filter((m) => m.statut !== 'Annulé' && dans(m.date_depart, p)).length,
  facture: somme(x.missions.filter((m) => dans(m.date_depart, p)), (m) => m.facture),
  acquis: somme(x.missions.filter((m) => dans(m.date_arrivee_reelle, p)), (m) => m.acquis),
  encaisse: somme(x.missions.flatMap((m) => m.paiements).filter((y) => dans(y.date, p))),
  depenses: somme((x.depenses || []).filter((y) => dans(y.date, p))),
});

export const RAPPORTS = [
  { id: 'financier', nom: 'Financier' }, { id: 'depenses', nom: 'Dépenses' }, { id: 'dettes', nom: 'Dettes clients' }, { id: 'camions', nom: 'Par camion' },
  { id: 'chauffeurs', nom: 'Par chauffeur' }, { id: 'clients', nom: 'Par client' }, { id: 'missions', nom: 'Par mission' },
];

export function rapport(id, ctx, p) {
  if (id === 'financier') {
    const s = synthese(ctx, p), L = (k, v, note, fort) => ({ k, v, note, fort });
    return { titre: 'Rapport financier', sansTotal: true, colonnes: [c('Rubrique', (x) => x.k), c('Montant', (x) => x.v, 'fcfa'), c('Ce que cela mesure', (x) => x.note)], lignes: [
      L('Facturé', s.facture, 'Missions parties sur la période, hors annulées'), L('Recettes acquises', s.acquis, 'Missions terminées sur la période'),
      L('Dépenses', s.depenses, 'Toutes les dépenses enregistrées'), L('Argent de route', s.route, 'Frais de mission remis aux chauffeurs'), L('Rémunérations des chauffeurs', s.remunerations, 'Rémunérations dues, payées ou non'),
      L('Bénéfice net', s.net, 'Recettes acquises − dépenses − argent de route − rémunérations', true), L('Encaissé', s.encaisse, 'Paiements réellement reçus'),
      L('Versé aux chauffeurs', s.verseChauffeurs, 'Argent de route, avances et paiements'), L('Trésorerie', s.tresorerie, 'Encaissé − dépenses − versé aux chauffeurs', true),
    ] };
  }
  if (id === 'evolution') return { titre: 'Évolution sur 12 mois', colonnes: [c('Mois', (x) => `${MOIS[+x.mois.slice(5) - 1]} ${x.mois.slice(0, 4)}`), c('Recettes acquises', (x) => x.acquis, 'fcfa'), c('Encaissé', (x) => x.encaisse, 'fcfa'), c('Dépenses', (x) => x.depenses, 'fcfa'), c('Argent de route', (x) => x.route, 'fcfa'), c('Rémunérations', (x) => x.remunerations, 'fcfa'), c('Bénéfice net', (x) => x.net, 'fcfa')], lignes: parMois(ctx) };
  if (id === 'depenses') return { titre: 'Rapport de dépenses', colonnes: COLONNES.depenses, lignes: ctx.depenses.filter((x) => dans(x.date, p)) };
  if (id === 'dettes') return { titre: 'État des dettes clients', toujours: true, colonnes: [c('Client', (x) => x.nom), c('Téléphone', (x) => x.telephone), ...COLONNES.clientsFin], lignes: ctx.clients.filter((k) => k.solde > 0).sort((a, b) => b.solde - a.solde) };
  if (id === 'missions') return { titre: 'Rapport par mission', colonnes: [...COLONNES.missions.filter((x) => !/Arrivée|Marchandise|Chauffeur/.test(x.t)), ...COLONNES.missionsFin], lignes: ctx.missions.filter((m) => dans(m.date_depart, p)) };
  if (id === 'chauffeurs') return { titre: 'Rapport par chauffeur', colonnes: [c('Chauffeur', (r) => r.x.nom), c('Voyages', (r) => r.n, 'n', true), c('Facturé', (r) => r.facture, 'fcfa'), c('Rémunérations', (r) => r.remunerations, 'fcfa'), c('Avances', (r) => r.avances, 'fcfa'), c('Payé', (r) => r.payes, 'fcfa'), c('Argent de route', (r) => r.frais, 'fcfa')],
    lignes: ctx.chauffeurs.map((h) => ({ ...surPeriode(h, p), ...compteChauffeur(h.mouvements.filter((y) => dans(y.date, p))) })) };
  if (id === 'camions') return { titre: 'Rapport par camion', colonnes: [c('Camion', (r) => r.x.nom_interne), c('Immatriculation', (r) => r.x.immatriculation), c('Voyages', (r) => r.n, 'n', true), c('Recettes acquises', (r) => r.acquis, 'fcfa'), c('Dépenses', (r) => r.depenses, 'fcfa'), c('Route et chauffeurs', (r) => r.voyages, 'fcfa'), c('Bénéfice', (r) => r.acquis - r.depenses - r.voyages, 'fcfa')], lignes: ctx.camions.map((x) => { const ids = new Set(x.missions.map((m) => m.id)), k = compteChauffeur(ctx.mouvements.filter((y) => ids.has(y.mission_id) && dans(y.date, p))); return { ...surPeriode(x, p), voyages: k.frais + k.remunerations }; }) };
  return { titre: 'Rapport par client', colonnes: [c('Client', (r) => r.x.nom), c('Transports', (r) => r.n, 'n', true), c('Facturé', (r) => r.facture, 'fcfa'), c('Encaissé', (r) => r.encaisse, 'fcfa')], lignes: ctx.clients.map((x) => surPeriode(x, p)) };
}
export const total = (col, lignes) => (col.tot ? somme(lignes, col.v) : null);

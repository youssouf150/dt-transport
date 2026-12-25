/** Contrôles de saisie. La base applique les mêmes règles : ici elles donnent un message immédiat. */
import { auj, date, fcfa } from './format.js';
import { somme } from './calculs.js';

export const CATEGORIES = ['Carburant', 'Péage', 'Frais de route', 'Nourriture du chauffeur', 'Hébergement', 'Réparation', 'Entretien', 'Chargement et déchargement', 'Frais administratifs', 'Autres dépenses'];
export const MODES = ['Espèces', 'Virement', 'Mobile Money', 'Chèque', 'Autre'];
export const STATUTS_MISSION = ['En préparation', 'En cours', 'Terminé', 'Annulé'];
export const STATUTS_CAMION = ['Disponible', 'En maintenance', 'Immobilisé'];
export const STATUTS_CHAUFFEUR = ['Disponible', 'Indisponible'];
export const TYPES_MVT = ['Rémunération', 'Avance', 'Paiement', 'Frais de mission'];

const REQUIS = {
  clients: ['nom', 'telephone'], camions: ['immatriculation', 'nom_interne'], chauffeurs: ['nom', 'telephone'],
  missions: ['client_id', 'date_depart', 'date_arrivee_prevue', 'lieu_chargement', 'destination', 'marchandise', 'camion_id', 'chauffeur_id', 'montant', 'statut'],
  depenses: ['date', 'categorie', 'montant'], paiements: ['date', 'mission_id', 'montant', 'mode'], mouvements_chauffeur: ['date', 'chauffeur_id', 'type', 'montant'],
};
const plaque = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
const ACTIFS = ['En préparation', 'En cours'];

/** Mission active qui empêche d'utiliser ce camion ou ce chauffeur, ou undefined. */
export function conflit(ctx, m, cle) {
  if (!ACTIFS.includes(m.statut) || !m[cle] || !m.date_depart || !m.date_arrivee_prevue) return;
  return ctx.missions.find((x) => x.id !== m.id && x[cle] === m[cle] && ACTIFS.includes(x.statut) &&
    ((x.date_depart <= m.date_arrivee_prevue && m.date_depart <= x.date_arrivee_prevue) || (x.statut === 'En cours' && m.statut === 'En cours')));
}

export function verifier(table, r, ctx) {
  const e = {};
  for (const k of REQUIS[table] || []) if (r[k] == null || String(r[k]).trim() === '') e[k] = 'À remplir';
  if ('montant' in r && !e.montant) {
    if (!Number.isSafeInteger(r.montant) || r.montant < 0) e.montant = 'Montant invalide';
    else if (r.montant === 0 && table !== 'missions') e.montant = 'Le montant doit être supérieur à 0';
  }
  if (r.date && r.date > auj()) e.date = 'La date ne peut pas être dans le futur';

  if (table === 'mouvements_chauffeur' && r.type === 'Frais de mission' && !r.mission_id) e.mission_id = 'Choisissez la mission : cette somme réduit le bénéfice du voyage';
  if (table === 'camions' && !e.immatriculation) {
    if (ctx.camions.some((c) => c.id !== r.id && plaque(c.immatriculation) === plaque(r.immatriculation))) e.immatriculation = 'Cette immatriculation est déjà enregistrée';
  }
  if (table === 'missions') {
    const ancien = ctx.missions.find((m) => m.id === r.id);
    if (r.date_depart && r.date_arrivee_prevue && r.date_arrivee_prevue < r.date_depart) e.date_arrivee_prevue = 'Avant la date de départ';
    if (r.statut === 'Terminé') {
      if (!r.date_arrivee_reelle) e.date_arrivee_reelle = 'Indiquez la date d’arrivée réelle';
      else if (r.date_arrivee_reelle < r.date_depart) e.date_arrivee_reelle = 'Avant la date de départ';
      else if (r.date_arrivee_reelle > auj()) e.date_arrivee_reelle = 'La date ne peut pas être dans le futur';
    }
    for (const [cle, nom] of [['camion_id', 'Camion'], ['chauffeur_id', 'Chauffeur']]) {
      const x = conflit(ctx, r, cle);
      if (x) e[cle] = `${nom} déjà pris par ${x.numero}, du ${date(x.date_depart)} au ${date(x.date_arrivee_prevue)}`;
      else if (r.statut === 'En cours' && (ancien?.statut !== 'En cours' || ancien[cle] !== r[cle])) {
        const o = (cle === 'camion_id' ? ctx.camions : ctx.chauffeurs).find((y) => y.id === r[cle]);
        if (o && o.statut !== 'Disponible') e[cle] = `${nom} non disponible (${o.statut.toLowerCase()})`;
      }
    }
    if (ancien?.encaisse > 0) {
      if (r.statut === 'Annulé') e.statut = `Le client a déjà payé ${fcfa(ancien.encaisse)} : supprimez ces paiements (remboursement) avant d’annuler`;
      else if (r.montant < ancien.encaisse) e.montant = `Le client a déjà payé ${fcfa(ancien.encaisse)}`;
    }
  }
  if (table === 'paiements' && r.mission_id) {
    const m = ctx.missions.find((x) => x.id === r.mission_id);
    if (!m || m.statut === 'Annulé') e.mission_id = 'Aucun paiement possible sur cette mission';
    else {
      const reste = m.facture - somme(m.paiements.filter((p) => p.id !== r.id));
      if (r.montant > reste) e.montant = `Dépasse le reste à payer (${fcfa(reste)})`;
    }
  }
  return e;
}

/** Raison pour laquelle on ne peut pas supprimer, ou null. */
export function empecheSuppression(table, id, ctx) {
  const actives = (cle) => ctx.missions.some((m) => m[cle] === id && ACTIFS.includes(m.statut));
  const cle = { camions: 'camion_id', chauffeurs: 'chauffeur_id', clients: 'client_id' }[table];
  if (cle && actives(cle)) return 'Suppression impossible : une mission est en préparation ou en cours.';
  if (table === 'clients') { const k = ctx.clients.find((x) => x.id === id); if (k?.solde) return `Suppression impossible : ce client doit encore ${fcfa(k.solde)}.`; }
  if (table === 'chauffeurs') { const h = ctx.chauffeurs.find((x) => x.id === id); if (h?.reste) return 'Suppression impossible : le compte de ce chauffeur n’est pas soldé.'; }
  if (table === 'missions') {
    const m = ctx.missions.find((x) => x.id === id);
    if (m && (m.paiements.length || m.depenses.length || ctx.mouvements.some((x) => x.mission_id === id))) return 'Cette mission a des paiements ou des dépenses : elle ne peut pas être supprimée. Vous pouvez l’annuler.';
  }
  return null;
}

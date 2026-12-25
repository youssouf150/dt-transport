/** Données inventées pour le mode essai, datées par rapport à aujourd'hui. */
import { auj, plusJours } from './format.js';
export function exemples() {
  let n = 0;
  const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
  const J = (x) => plusJours(auj(), x);
  const base = (d) => ({ id: id(), cree_le: d + 'T08:00:00.000Z', cree_par: null, supprime_le: null, supprime_par: null });
  const cree = J(-190);
  const clients = [['Kéné Négoce', '20 00 10 01', 'Bamako, Zone industrielle'], ['Sahel Ciment', '20 00 10 02', 'Kayes'], ['Comptoir du Bélédougou', '20 00 10 03', null], ['Faso Céréales', '20 00 10 04', 'Sikasso'], ['Ets Niaré et Fils', '20 00 10 05', 'Bamako, Dabanani']]
    .map(([nom, telephone, adresse]) => ({ ...base(cree), nom, telephone, adresse }));
  const camions = [['AA 0101 MD', 'Remorque 1', 'Renault', 'Kerax'], ['AA 0202 MD', 'Remorque 2', 'Mercedes', 'Actros'], ['AA 0303 MD', '16 roues A', 'DAF', null], ['AA 0404 MD', '16 roues B', null, null], ['AA 0505 MD', 'Remorque 3', 'Volvo', 'FH']]
    .map(([immatriculation, nom_interne, marque, modele], i) => ({ ...base(cree), immatriculation, nom_interne, marque, modele, statut: i === 3 ? 'En maintenance' : 'Disponible' }));
  const chauffeurs = [['Exemple Moussa', '70 00 00 01'], ['Exemple Bakary', '70 00 00 02'], ['Exemple Adama', '70 00 00 03'], ['Exemple Seydou', '70 00 00 04'], ['Exemple Issa', '70 00 00 05']]
    .map(([nom, telephone]) => ({ ...base(cree), nom, telephone, adresse: null, permis: null, statut: 'Disponible' }));
  const missions = [], depenses = [], paiements = [], mouvements_chauffeur = [], compteurs = {};
  const num = (p, d) => { const k = `${p}-${d.slice(0, 4)}`; compteurs[k] = (compteurs[k] || 0) + 1; return `${k}-${String(compteurs[k]).padStart(4, '0')}`; };
  // [départ, prévu, réel, client, camion, chargement, destination, marchandise, quantité, montant, payé, carburant, statut]
  const V = [
    [-176, 6, 7, 0, 0, 'Dakar', 'Bamako', 'Riz', '40 T', 2600000, 1, 780000], [-168, 3, 3, 3, 2, 'Sikasso', 'Bamako', 'Maïs', '30 T', 950000, 1, 260000],
    [-150, 6, 6, 1, 1, 'Dakar', 'Kayes', 'Clinker', '42 T', 2300000, 1, 690000], [-141, 4, 5, 4, 4, 'Abidjan', 'Bamako', 'Quincaillerie', '35 T', 2450000, 1, 720000],
    [-122, 6, 6, 0, 0, 'Dakar', 'Bamako', 'Sucre', '40 T', 2700000, 1, 800000], [-115, 2, 2, 2, 2, 'Ségou', 'Bamako', 'Mil', '28 T', 700000, 1, 190000],
    [-104, 5, 9, 3, 1, 'Abidjan', 'Sikasso', 'Engrais', '40 T', 2100000, 1, 650000], [-88, 6, 6, 1, 4, 'Dakar', 'Kayes', 'Ciment', '42 T', 2350000, 1, 700000],
    [-80, 3, 3, 4, 2, 'Bamako', 'Mopti', 'Matériaux', '30 T', 1250000, 1, 340000], [-61, 6, 7, 0, 0, 'Dakar', 'Bamako', 'Riz', '40 T', 2750000, 1, 810000],
    [-54, 5, 5, 2, 1, 'Abidjan', 'Bamako', 'Huile', '36 T', 2500000, 0.6, 710000], [-40, 3, 3, 3, 2, 'Koutiala', 'Bamako', 'Coton', '25 T', 900000, 1, 240000],
    [-33, 6, 6, 1, 4, 'Dakar', 'Kayes', 'Ciment', '42 T', 2400000, 0.5, 720000], [-19, 6, 6, 0, 0, 'Dakar', 'Bamako', 'Riz', '40 T', 2800000, 0.7, 820000],
    [-12, 2, 2, 4, 2, 'Bamako', 'Ségou', 'Matériaux', '30 T', 650000, 0, 170000], [-8, 6, null, 2, 1, 'Abidjan', 'Bamako', 'Quincaillerie', '35 T', 2550000, 0.5, 730000, 'En cours'],
    [-2, 6, null, 1, 4, 'Dakar', 'Kayes', 'Ciment', '42 T', 2400000, 0.5, 700000, 'En cours'], [3, 6, null, 0, 0, 'Dakar', 'Bamako', 'Sucre', '40 T', 2800000, 0, 0, 'En préparation'],
  ];
  for (const [d, p, r, k, c, lieu_chargement, destination, marchandise, quantite, montant, part, carburant, statut = 'Terminé'] of V) {
    const m = { ...base(J(Math.min(d, 0))), numero: num('M', J(d)), date_depart: J(d), date_arrivee_prevue: J(d + p), date_arrivee_reelle: r == null ? null : J(d + r), client_id: clients[k].id, lieu_chargement, destination, marchandise, quantite, camion_id: camions[c].id, chauffeur_id: chauffeurs[c].id, montant, statut, observations: null };
    missions.push(m);
    const dep = (jour, categorie, mt, description = null) => depenses.push({ ...base(J(jour)), date: J(jour), mission_id: m.id, camion_id: m.camion_id, categorie, montant: mt, description, justificatif: null });
    if (carburant) { dep(d, 'Carburant', carburant); dep(d + 1, 'Péage', 25000); if (r != null) dep(d + r, 'Chargement et déchargement', 60000); }
    const pay = (jour, mt, mode, reference = null) => mt > 0 && paiements.push({ ...base(J(jour)), numero: num('R', J(jour)), date: J(jour), mission_id: m.id, montant: mt, mode, reference });
    const avance = Math.round(montant * Math.min(part, 0.5) / 1000) * 1000;
    pay(d, avance, 'Virement'); if (part > 0.5) pay(d + (r ?? 0), Math.round(montant * part / 1000) * 1000 - avance, 'Mobile Money');
    const mv = (type, mt, jour) => mouvements_chauffeur.push({ ...base(J(jour)), date: J(jour), chauffeur_id: m.chauffeur_id, mission_id: m.id, type, montant: mt, description: null });
    if (carburant) mv('Frais de mission', Math.round(montant * 0.04 / 1000) * 1000, d);
    if (statut === 'Terminé') {
      const paie = Math.max(75000, Math.round(montant * 0.06 / 5000) * 5000);
      mv('Avance', 50000, d); mv('Rémunération', paie, d + r); if (d < -30) mv('Paiement', paie - 50000, d + r + 1);
    }
  }
  depenses.push({ ...base(J(-5)), date: J(-5), mission_id: null, camion_id: camions[3].id, categorie: 'Réparation', montant: 420000, description: 'Embrayage', justificatif: null });
  return { donnees: { clients, camions, chauffeurs, missions, depenses, paiements, mouvements_chauffeur }, justificatifs: {}, compteurs, journal: [] };
}

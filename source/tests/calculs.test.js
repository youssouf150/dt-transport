import { describe, expect, it } from 'vitest';
import { calculer, parMois, somme, synthese } from '../src/lib/calculs.js';
import { magasinEssai } from '../src/lib/donnees.js';
import { rapport, RAPPORTS } from '../src/lib/rapports.js';
import { auj, periode, plusJours, decaler } from '../src/lib/format.js';
const mem = () => { const m = {}; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };
const neuf = async () => { const s = magasinEssai(mem()); await s.vider(); return s; };
const J = (n) => plusJours(auj(), n);
async function base() {
  const s = await neuf(), k = await s.enregistrer('clients', { nom: 'K', telephone: '1' }), a = await s.enregistrer('camions', { immatriculation: 'ab 1', nom_interne: 'A' }), b = await s.enregistrer('camions', { immatriculation: 'B 2', nom_interne: 'B' }), h = await s.enregistrer('chauffeurs', { nom: 'H', telephone: '1' }), h2 = await s.enregistrer('chauffeurs', { nom: 'H2', telephone: '2' });
  const m = (o) => s.enregistrer('missions', { client_id: k.id, camion_id: a.id, chauffeur_id: h.id, lieu_chargement: 'X', destination: 'Y', marchandise: 'Z', montant: 1000000, statut: 'En préparation', date_depart: J(-5), date_arrivee_prevue: J(-1), ...o });
  return { s, k, a, b, h, h2, m, ctx: async () => calculer((await s.charger()).donnees) };
}
describe('Calculs financiers', () => {
  it('distingue facturé, acquis et encaissé ; paiements partiels puis complet', async () => {
    const { s, m, h, k, ctx } = await base(), x = await m({ statut: 'En cours' });
    await s.enregistrer('paiements', { mission_id: x.id, date: J(-5), montant: 400000, mode: 'Espèces' });
    await s.enregistrer('depenses', { mission_id: x.id, date: J(-4), categorie: 'Carburant', montant: 250000 });
    let c = await ctx(), y = c.missions[0];
    expect([y.solde, y.benefice, y.paiement]).toEqual([600000, 750000, 'Partiel']);
    expect(synthese(c)).toMatchObject({ facture: 1000000, acquis: 0, encaisse: 400000, net: -250000, tresorerie: 150000 });
    await s.enregistrer('missions', { ...x, statut: 'Terminé', date_arrivee_reelle: J(0) });
    await s.enregistrer('mouvements_chauffeur', { chauffeur_id: h.id, type: 'Rémunération', date: J(0), montant: 60000 });
    await s.enregistrer('mouvements_chauffeur', { chauffeur_id: h.id, type: 'Avance', date: J(0), montant: 20000 });
    await expect(s.enregistrer('mouvements_chauffeur', { chauffeur_id: h.id, type: 'Frais de mission', date: J(0), montant: 99000 })).rejects.toThrow('mission');
    await s.enregistrer('mouvements_chauffeur', { chauffeur_id: h.id, mission_id: x.id, type: 'Frais de mission', date: J(0), montant: 99000 });
    c = await ctx();
    expect(synthese(c)).toMatchObject({ acquis: 1000000, charges: 409000, net: 591000, tresorerie: 31000 });
    expect(c.missions[0]).toMatchObject({ route: 99000, charges: 349000, benefice: 651000 }); expect(c.camions[0].benefice).toBe(651000);
    expect(c.chauffeurs.find((z) => z.id === h.id).reste).toBe(40000);
    await expect(s.enregistrer('paiements', { mission_id: x.id, date: J(0), montant: 600001, mode: 'Espèces' })).rejects.toThrow('reste à payer');
    await s.enregistrer('paiements', { mission_id: x.id, date: J(0), montant: 600000, mode: 'Virement' });
    c = await ctx(); expect(c.missions[0].paiement).toBe('Payé'); expect(c.clients.find((z) => z.id === k.id).solde).toBe(0);
  });
  it('une mission annulée ne compte plus, ses dépenses restent', async () => {
    const { s, m, ctx } = await base(), x = await m({ statut: 'En cours' });
    await s.enregistrer('depenses', { mission_id: x.id, date: J(-4), categorie: 'Péage', montant: 5000 });
    await s.enregistrer('missions', { ...x, statut: 'Annulé' });
    const c = await ctx(); expect(synthese(c)).toMatchObject({ facture: 0, acquis: 0, net: -5000 }); expect(c.clients[0].solde).toBe(0);
  });
  it('les totaux des rapports concordent entre eux et avec le tableau de bord', async () => {
    const c = calculer((await magasinEssai(mem()).charger()).donnees), t = periode('tout'), s = synthese(c);
    const tot = (id, titre) => { const r = rapport(id, c, t), k = r.colonnes.find((x) => x.t === titre); return somme(r.lignes, k.v); };
    expect(tot('camions', 'Recettes acquises')).toBe(s.acquis); expect(tot('camions', 'Dépenses')).toBe(s.depenses); expect(tot('camions', 'Bénéfice')).toBe(s.net); expect(somme(c.camions, (x) => x.benefice)).toBe(s.net); expect(tot('clients', 'Facturé')).toBe(s.facture); expect(tot('clients', 'Encaissé')).toBe(s.encaisse);
    expect(tot('dettes', 'Reste dû')).toBe(s.facture - s.encaisse); expect(tot('missions', 'Montant')).toBe(s.facture); expect(tot('chauffeurs', 'Rémunérations')).toBe(s.remunerations); expect(tot('depenses', 'Montant')).toBe(s.depenses);
    expect(somme(parMois(c), (x) => x.net)).toBe(s.net); expect(RAPPORTS).toHaveLength(7);
  });
  it('périodes', () => {
    expect(periode('semaine', '2026-12-25')).toMatchObject({ du: '2026-12-21', au: '2026-12-27' }); expect(periode('mois', '2028-02-10').au).toBe('2028-02-29'); expect(decaler('mois', '2026-01-31', 1)).toBe('2026-02-01'); expect(decaler('mois', '2026-01-15', -1)).toBe('2025-12-01');
  });
});
describe('Règles', () => {
  it('refuse le même camion ou chauffeur sur deux missions actives', async () => {
    const { m, b, h2 } = await base(); await m({ statut: 'En cours' });
    await expect(m({ chauffeur_id: h2.id, date_depart: J(-1), date_arrivee_prevue: J(3) })).rejects.toThrow('Camion déjà pris');
    await expect(m({ camion_id: b.id, date_depart: J(-1), date_arrivee_prevue: J(3) })).rejects.toThrow('Chauffeur déjà pris');
    await expect(m({ chauffeur_id: h2.id, statut: 'En cours', date_depart: J(0), date_arrivee_prevue: J(3) })).rejects.toThrow('déjà pris');
    expect((await m({ date_depart: J(2), date_arrivee_prevue: J(4) })).numero).toMatch(/^M-\d{4}-0002$/);
  });
  it('protège les suppressions et permet de restaurer', async () => {
    const { s, m, a, k, ctx } = await base(), x = await m({});
    await expect(s.supprimer('camions', a.id)).rejects.toThrow('impossible'); await expect(s.supprimer('clients', k.id)).rejects.toThrow('impossible');
    await s.supprimer('missions', x.id); expect((await ctx()).missions).toHaveLength(0); await s.restaurer('missions', x.id); expect((await ctx()).missions).toHaveLength(1);
    const d = await s.enregistrer('depenses', { mission_id: x.id, date: J(0), categorie: 'Péage', montant: 5 }); expect(d.camion_id).toBe(a.id);
    await expect(s.supprimer('missions', x.id)).rejects.toThrow('annuler');
    await expect(s.enregistrer('camions', { immatriculation: 'AB-1', nom_interne: 'Z' })).rejects.toThrow('déjà enregistrée');
  });
});

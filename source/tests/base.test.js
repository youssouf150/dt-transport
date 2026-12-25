// Le vrai code de l'application contre une vraie base PostgreSQL (lancer tests/base.sh d'abord).
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { serveur } from './faux-supabase.mjs';
import { magasinBase, magasinEssai, messageErreur } from '../src/lib/donnees.js';
import { calculer, synthese } from '../src/lib/calculs.js';
import { auj, plusJours } from '../src/lib/format.js';
const J = (n) => plusJours(auj(), n), U = {}; let A, G, C, k, a, b, h, h2, m;
const compte = async (n) => { const sb = createClient('http://localhost:3066', 'cle-publique', { auth: { storageKey: n, persistSession: false } }); const { data, error } = await sb.auth.signUp({ email: n + '@t.ml', password: 'motdepasse', options: { data: { nom: n } } }); if (error) throw error; U[n] = { sb, id: data.user.id }; return sb; };
const refuse = async (p, t) => { let e; try { await p; } catch (x) { e = x; } expect(e, 'aurait dû être refusé').toBeTruthy(); expect(messageErreur(e)).toMatch(t); };
const mis = (o) => ({ client_id: k.id, camion_id: a.id, chauffeur_id: h.id, lieu_chargement: 'Dakar', destination: 'Bamako', marchandise: 'Riz', montant: 1000000, statut: 'En préparation', date_depart: J(-5), date_arrivee_prevue: J(-1), ...o });
beforeAll(async () => { await new Promise((r) => serveur.listen(3066, r)); A = magasinBase(await compte('admin'), 'admin'); G = magasinBase(await compte('gest'), 'gestionnaire'); C = magasinBase(await compte('compta'), 'comptable'); });
afterAll(() => serveur.close());

it('premier compte administrateur, les suivants sans accès jusqu’à activation', async () => {
  const p = (await A.charger()).profils; expect(p.map((x) => [x.nom, x.role, x.actif])).toEqual([['admin', 'admin', true], ['gest', 'gestionnaire', false], ['compta', 'gestionnaire', false]]);
  expect((await U.gest.sb.from('missions').select('*')).data).toEqual([]); await refuse(G.enregistrer('clients', { nom: 'x', telephone: '1' }), /droit/);
  await refuse(magasinBase(U.gest.sb).enregistrerProfil(U.gest.id, { actif: true, role: 'admin' }), /droit/);
  await A.enregistrerProfil(U.gest.id, { actif: true }); await A.enregistrerProfil(U.compta.id, { actif: true, role: 'comptable' });
  await refuse(A.enregistrerProfil(U.admin.id, { role: 'comptable' }), /au moins un administrateur/);
});
it('sans compte, rien n’est lisible', async () => { const x = createClient('http://localhost:3066', 'cle', { auth: { storageKey: 'anon', persistSession: false } }); for (const t of ['missions', 'profils', 'journal']) expect((await x.from(t).select('*')).error).toBeTruthy(); });
it('gestionnaire : modifie l’exploitation, pas les finances', async () => {
  k = await G.enregistrer('clients', { nom: 'K', telephone: '1' }); a = await G.enregistrer('camions', { immatriculation: 'aa 1', nom_interne: 'A', statut: 'Disponible' }); b = await G.enregistrer('camions', { immatriculation: 'BB 2', nom_interne: 'B', statut: 'Disponible' });
  h = await G.enregistrer('chauffeurs', { nom: 'H', telephone: '1', statut: 'Disponible' }); h2 = await G.enregistrer('chauffeurs', { nom: 'H2', telephone: '1', statut: 'Disponible' });
  m = await G.enregistrer('missions', mis({ statut: 'En cours' })); expect(m.numero).toMatch(/^M-\d{4}-0001$/);
  await refuse(G.enregistrer('depenses', { date: J(0), categorie: 'Péage', montant: 5 }), /droit/); await refuse(G.enregistrer('camions', { immatriculation: 'AA-1', nom_interne: 'Z', statut: 'Disponible' }), /déjà enregistrée/);
});
it('comptable : finances oui, exploitation en lecture seule', async () => {
  await refuse(C.enregistrer('missions', { id: m.id, montant: 5 }), /droit/); await refuse(C.enregistrer('clients', { nom: 'x', telephone: '1' }), /droit/); expect((await C.charger()).donnees.missions).toHaveLength(1);
  const d = await C.enregistrer('depenses', { mission_id: m.id, date: J(-4), categorie: 'Carburant', montant: 250000 }); expect(d.camion_id).toBe(a.id);
  await C.enregistrerJustificatif(d.id, 'data:image/png;base64,AA'); expect(await C.justificatif(d.id)).toContain('base64'); expect(await G.justificatif(d.id)).toContain('base64'); expect((await G.charger()).donnees.depenses).toHaveLength(1); await refuse(G.enregistrer('depenses', { id: d.id, montant: 1 }), /droit/); await refuse(G.supprimer('depenses', d.id), /droit/); await refuse(C.enregistrer('mouvements_chauffeur', { chauffeur_id: h.id, type: 'Frais de mission', date: J(0), montant: 5 }), /pas valide/);
});
it('conflits de camion et de chauffeur bloqués par la base', async () => {
  await refuse(G.enregistrer('missions', mis({ chauffeur_id: h2.id })), /camion a déjà/); await refuse(G.enregistrer('missions', mis({ camion_id: b.id })), /chauffeur a déjà/);
  await refuse(G.enregistrer('missions', mis({ chauffeur_id: h2.id, statut: 'En cours', date_depart: J(0), date_arrivee_prevue: J(2) })), /camion a déjà/);
  const r = await Promise.allSettled([1, 2, 3, 4].map(() => G.enregistrer('missions', mis({ date_depart: J(5), date_arrivee_prevue: J(9) })))); expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
});
it('paiements : jamais plus que le reste, même en simultané', async () => {
  const p = (n) => C.enregistrer('paiements', { mission_id: m.id, date: J(-3), montant: n, mode: 'Espèces' });
  await p(400000); await refuse(p(600001), /reste à payer \(600000/); const r = await Promise.allSettled([p(600000), p(600000), p(600000)]); expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
  await refuse(G.enregistrer('missions', { id: m.id, montant: 900000 }), /déjà payé/); await refuse(G.enregistrer('missions', { id: m.id, statut: 'Annulé' }), /déjà des paiements/); await refuse(G.supprimer('missions', m.id), /ne peut pas être supprimée/);
});
it('clôture et calculs sur les données de la base', async () => {
  await G.enregistrer('missions', { ...m, statut: 'Terminé', date_arrivee_reelle: J(0) });
  await C.enregistrer('mouvements_chauffeur', { chauffeur_id: h.id, mission_id: m.id, type: 'Rémunération', date: J(0), montant: 60000 });
  expect(synthese(calculer((await C.charger()).donnees))).toMatchObject({ acquis: 1000000, encaisse: 1000000, charges: 310000, net: 690000 }); await refuse(G.supprimer('chauffeurs', h.id), /impossible/);
});
it('corbeille, historique, effacement interdit', async () => {
  const x = await G.enregistrer('clients', { nom: 'Erreur', telephone: '1' }); await G.supprimer('clients', x.id); await refuse(G.restaurer('clients', x.id), /administrateur/); await A.restaurer('clients', x.id);
  for (const u of ['admin', 'gest']) expect((await U[u].sb.from('clients').delete().eq('id', x.id)).error).toBeTruthy();
  const j = await A.journal(); expect(j.slice(0, 3).map((e) => [e.action, e.utilisateur])).toEqual([['Restauration', 'admin'], ['Suppression', 'gest'], ['Création', 'gest']]); expect(await G.journal()).toEqual([]); expect((await U.admin.sb.from('journal').update({ action: 'x' }).gt('id', 0)).error).toBeTruthy();
  const f = await U.gest.sb.from('missions').update({ numero: 'FAUX', cree_par: null }).eq('id', m.id).select().single(); expect(f.data.numero).toBe(m.numero); expect(f.data.cree_par).toBe(U.gest.id);
});
it('sauvegarde du mode essai restaurée dans la base, sans doublon', async () => {
  const memo = {}, e = magasinEssai({ getItem: (x) => memo[x] ?? null, setItem: (x, v) => { memo[x] = v; } }), s = await e.sauvegarde(), avant = calculer((await A.charger()).donnees);
  // Les numéros M-…-0001 existent déjà dans cette base : la restauration vise une base neuve ou la même base.
  for (const t of ['missions', 'paiements']) for (const x of s[t]) x.numero = x.numero.replace(/-(\d{4})$/, (_, n) => '-' + (+n + 5000));
  await refuse(G.restaurerSauvegarde(s), /administrateur/); expect(await A.restaurerSauvegarde(s)).toBeGreaterThan(100); expect(await A.restaurerSauvegarde(s)).toBe(0);
  const c = calculer((await A.charger()).donnees); expect(synthese(c).net).toBe(synthese(avant).net + synthese(calculer((await e.charger()).donnees)).net);
  expect(+(await G.enregistrer('missions', mis({ camion_id: b.id, chauffeur_id: h2.id, date_depart: J(-90), date_arrivee_prevue: J(-89) }))).numero.slice(7)).toBeGreaterThan(5000);
});
it('plus de 1000 lignes : tout est chargé', async () => {
  const { error } = await U.compta.sb.from('depenses').insert(Array.from({ length: 1300 }, () => ({ date: J(-1), categorie: 'Péage', montant: 1 }))); expect(error).toBeNull(); expect((await C.charger()).donnees.depenses.length).toBeGreaterThan(1300);
});

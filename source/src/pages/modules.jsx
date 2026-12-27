import { date, fcfa } from '../lib/format.js';
import { CATEGORIES, MODES, STATUTS_MISSION, TYPES_MVT } from '../lib/regles.js';
import { COLONNES as K, nomClient, trajet } from '../lib/rapports.js';
import { somme } from '../lib/calculs.js';
import { useMemo, useState } from 'react';
import { Initiales, Pastille } from '../ui/icones.jsx';
import { Argent, Btn, Liste, Num, Statut, useApp } from '../ui/ui.jsx';

/** Garde certaines colonnes et remplace leur affichage. */
const vues = (cols, r = {}, noms) => (noms ? noms.map((n) => cols.find((c) => c.t === n)) : cols).map((c) => (r[c.t] ? { ...c, r: r[c.t] } : c));
export const Page = ({ titre, action, children }) => <><header className="tete"><h1>{titre}</h1>{action}</header>{children}</>;
const etat = { Statut: (x) => <Statut s={x.etat} /> };

export function Missions() {
  const { c, peut, ouvrirForm, ouvrirFiche } = useApp();
  const tout = [...K.missions, ...(peut.finances ? K.missionsFin : [])];
  const cols = useMemo(() => vues(tout, { 'N°': (m) => <Num>{m.numero}</Num>, Statut: (m) => <><Statut s={m.statut} />{m.retard && <Statut s="En retard" />}</> }, ['N°', 'Départ', 'Client', 'Trajet', 'Camion', 'Chauffeur', 'Statut', 'Montant', ...(peut.finances ? ['Reste'] : [])]), [peut.finances]);
  return <Page titre="Missions" action={peut.exploit && <Btn g="plein" i="plus" onClick={() => ouvrirForm('missions')}>Nouvelle mission</Btn>}>
    <Liste titre="Missions" colonnes={cols} exporter={tout} lignes={c.missions} icone={im} dater={dep} onLigne={(m) => ouvrirFiche('mission', m.id)} vide="Aucune mission. Créez la première avec « Nouvelle mission »." filtres={FM}
      cherche={cm} carte={(m) => ({ titre: <Num>{m.numero}</Num>, droite: <Argent v={m.facture} />, sous: <>{nomClient(m.client)}<br />{trajet(m)} · {date(m.date_depart)}</>, statut: <><Statut s={m.statut} />{m.retard && <Statut s="En retard" />}{peut.finances && m.statut === 'Terminé' && <Statut s={m.paiement} />}</> })}
      total={(l) => <>{l.length} mission{l.length > 1 ? 's' : ''} · facturé <b>{fcfa(somme(l, (m) => m.facture))}</b>{peut.finances && <> · reste à encaisser <b>{fcfa(somme(l, (m) => m.solde))}</b></>}</>} /></Page>;
}
const ip = (x) => <Initiales nom={x.nom} />, id = (x) => <Pastille n={x.categorie} />, io = (x) => <Pastille n={x.mode} />, it = (x) => <Pastille n={x.type} />, ic = (x) => <Pastille n="camions" ton={{ 'En voyage': 'bleu', 'Disponible': 'vert', 'En maintenance': 'orange' }[x.etat] || 'rouge'} />;
const im = (m) => (m.retard ? <Pastille n="retard" ton="rouge" /> : <Pastille n={{ 'En cours': 'camions', 'Terminé': 'arrivee', 'Annulé': 'annuler' }[m.statut] || 'date'} ton={{ 'En cours': 'bleu', 'Terminé': 'vert' }[m.statut] || ''} />);
const dep = (m) => m.date_depart, jourDe = (x) => x.date;
const cm = (m) => [m.numero, nomClient(m.client), m.client?.telephone, m.lieu_chargement, m.destination, m.marchandise, m.camion?.nom_interne, m.camion?.immatriculation, m.chauffeur?.nom, date(m.date_depart), m.observations].join(' ');
const FM = [{ t: 'Statut', o: STATUTS_MISSION, v: (m) => m.statut }];

export function Camions() {
  const { c, peut, ouvrirForm, ouvrirFiche } = useApp(), tout = [...K.camions, ...(peut.finances ? K.camionsFin : [])];
  const cols = useMemo(() => vues(tout, etat, ['Camion', 'Immatriculation', 'Statut', 'Missions', ...(peut.finances ? ['Recettes acquises', 'Charges', 'Bénéfice'] : [])]), [peut.finances]);
  return <Page titre="Camions" action={peut.exploit && <Btn g="plein" i="plus" onClick={() => ouvrirForm('camions')}>Nouveau camion</Btn>}>
    <Liste titre="Camions" colonnes={cols} exporter={tout} icone={ic} lignes={c.camions} onLigne={(x) => ouvrirFiche('camion', x.id)} vide="Aucun camion enregistré." filtres={FC} cherche={cc}
      carte={(x) => ({ titre: x.nom_interne, sous: <>{x.immatriculation}{peut.finances && <> · {x.benefice < 0 ? 'perte' : 'bénéfice'} {fcfa(Math.abs(x.benefice))}</>}</>, statut: <Statut s={x.etat} /> })} /></Page>;
}
const cc = (x) => [x.immatriculation, x.nom_interne, x.marque, x.modele].join(' ');
const FC = [{ t: 'Statut', o: ['Disponible', 'En voyage', 'En maintenance', 'Immobilisé'], v: (x) => x.etat }];

export function Chauffeurs() {
  const { c, peut, ouvrirForm, ouvrirFiche } = useApp(), [ong, sOng] = useState('liste'), tout = [...K.chauffeurs, ...(peut.finances ? K.chauffeursFin : [])];
  const cols = useMemo(() => vues(tout, etat, ['Nom', 'Téléphone', 'Statut', 'Missions', ...(peut.finances ? ['Rémunérations', 'Avances', 'Payé', 'Reste à régler'] : [])]), [peut.finances]);
  return <Page titre="Chauffeurs" action={<div className="actions">{peut.compta && <Btn g={peut.exploit ? '' : 'plein'} i="plus" onClick={() => ouvrirForm('mouvements_chauffeur')}>Argent remis ou paie</Btn>}{peut.exploit && <Btn g="plein" i="plus" onClick={() => ouvrirForm('chauffeurs')}>Nouveau chauffeur</Btn>}</div>}>
    {peut.finances && <div className="onglets"><button type="button" aria-pressed={ong === 'liste'} onClick={() => sOng('liste')}>Chauffeurs</button><button type="button" aria-pressed={ong === 'mvt'} onClick={() => sOng('mvt')}>Argent remis et paie</button></div>}
    {ong === 'liste' ? <Liste key="l" titre="Chauffeurs" colonnes={cols} exporter={tout} icone={ip} lignes={c.chauffeurs} onLigne={(x) => ouvrirFiche('chauffeur', x.id)} vide="Aucun chauffeur enregistré." filtres={FH} cherche={ch}
      carte={(x) => ({ titre: x.nom, sous: <>{x.telephone}{peut.finances && <> · {x.reste < 0 ? 'trop versé' : 'à régler'} {fcfa(Math.abs(x.reste))}</>}</>, statut: <Statut s={x.etat} /> })} /> :
      <Liste key="m" titre="Argent remis et paie" icone={it} colonnes={K.mouvements} lignes={c.mouvements} dater={jourDe} onLigne={(x) => ouvrirFiche('mouvement', x.id)} vide="Aucune opération." filtres={FV} cherche={cv}
        carte={(x) => ({ titre: x.chauffeur?.nom, droite: <Argent v={x.montant} />, sous: `${x.type} · ${date(x.date)}${x.mission ? ' · ' + x.mission.numero : ''}` })} />}</Page>;
}
const ch = (x) => [x.nom, x.telephone, x.adresse, x.permis].join(' '), cv = (x) => [x.chauffeur?.nom, x.type, x.mission?.numero, x.description].join(' ');
const FH = [{ t: 'Statut', o: ['Disponible', 'En mission', 'Indisponible'], v: (x) => x.etat }], FV = [{ t: 'Type', o: TYPES_MVT, v: (x) => x.type }];

export function Clients() {
  const { c, peut, ouvrirForm, ouvrirFiche } = useApp(), tout = [...K.clients, ...(peut.finances ? K.clientsFin : [])];
  const cols = useMemo(() => vues(tout, {}, ['Client', 'Téléphone', 'Transports', ...(peut.finances ? ['Facturé', 'Payé', 'Reste dû'] : [])]), [peut.finances]);
  return <Page titre="Clients" action={peut.exploit && <Btn g="plein" i="plus" onClick={() => ouvrirForm('clients')}>Nouveau client</Btn>}>
    <Liste titre="Clients" colonnes={cols} exporter={tout} icone={ip} lignes={c.clients} onLigne={(x) => ouvrirFiche('client', x.id)} vide="Aucun client enregistré." filtres={peut.finances ? FK : []} cherche={ck}
      carte={(x) => ({ titre: x.nom, droite: peut.finances && <Argent v={x.solde} />, sous: `${x.telephone} · ${x.missions.length} transport${x.missions.length > 1 ? 's' : ''}`, statut: peut.finances && <Statut s={x.solde > 0 ? 'Doit' : 'À jour'} /> })}
      total={peut.finances && ((l) => <>Reste dû par ces clients : <b>{fcfa(somme(l, (x) => x.solde))}</b></>)} /></Page>;
}
const ck = (x) => [x.nom, x.telephone, x.adresse].join(' '), FK = [{ t: 'Compte', o: ['Doit', 'À jour'], v: (x) => (x.solde > 0 ? 'Doit' : 'À jour') }];

export function Depenses() {
  const { c, peut, ouvrirForm, ouvrirFiche } = useApp(), cams = [...new Set(c.depenses.map((d) => d.camion?.nom_interne).filter(Boolean))].sort();
  const F = useMemo(() => [{ t: 'Catégorie', o: CATEGORIES, v: (x) => x.categorie }, { t: 'Camion', o: cams, v: (x) => x.camion?.nom_interne }], [cams.join()]);
  return <Page titre="Dépenses" action={peut.compta && <Btn g="plein" i="plus" onClick={() => ouvrirForm('depenses')}>Nouvelle dépense</Btn>}>
    <Liste titre="Dépenses" icone={id} colonnes={K.depenses} lignes={c.depenses} dater={jourDe} onLigne={(x) => ouvrirFiche('depense', x.id)} vide="Aucune dépense enregistrée." filtres={F} cherche={cd}
      carte={(x) => ({ titre: x.categorie, droite: <Argent v={x.montant} />, sous: [date(x.date), x.mission?.numero, x.camion?.nom_interne, x.description].filter(Boolean).join(' · ') })} total={(l) => <>{l.length} dépense{l.length > 1 ? 's' : ''} · total <b>{fcfa(somme(l))}</b></>} /></Page>;
}
const cd = (x) => [x.categorie, x.description, x.mission?.numero, x.camion?.nom_interne, x.camion?.immatriculation, date(x.date)].join(' ');

export function Recettes() {
  const { c, peut, ouvrirForm, ouvrirFiche } = useApp(), [ong, sOng] = useState('recus');
  const dus = useMemo(() => c.missions.filter((m) => m.solde > 0), [c]);
  const cols = useMemo(() => vues([...K.missions, ...K.missionsFin], { 'N°': (m) => <Num>{m.numero}</Num> }, ['N°', 'Départ', 'Client', 'Statut', 'Montant', 'Encaissé', 'Reste']), []);
  return <Page titre="Recettes" action={peut.compta && <Btn g="plein" i="plus" onClick={() => ouvrirForm('paiements')}>Enregistrer un paiement</Btn>}>
    <div className="onglets"><button type="button" aria-pressed={ong === 'recus'} onClick={() => sOng('recus')}>Paiements reçus</button><button type="button" aria-pressed={ong === 'dus'} onClick={() => sOng('dus')}>À encaisser ({dus.length})</button></div>
    {ong === 'recus' ? <Liste key="r" titre="Paiements reçus" icone={io} colonnes={K.paiements} lignes={c.paiements} dater={jourDe} onLigne={(x) => ouvrirFiche('paiement', x.id)} vide="Aucun paiement enregistré." filtres={FP} cherche={cp}
      carte={(x) => ({ titre: nomClient(x.client), droite: <Argent v={x.montant} />, sous: `${date(x.date)} · ${x.mode} · ${x.mission?.numero}` })} total={(l) => <>{l.length} paiement{l.length > 1 ? 's' : ''} · encaissé <b>{fcfa(somme(l))}</b></>} /> :
      <Liste key="d" titre="Montants à encaisser" colonnes={cols} lignes={dus} icone={im} dater={dep} onLigne={(m) => ouvrirFiche('mission', m.id)} vide="Tous les transports sont payés." filtres={FM} cherche={cm}
        carte={(m) => ({ titre: nomClient(m.client), droite: <Argent v={m.solde} />, sous: `${m.numero} · payé ${fcfa(m.encaisse)} sur ${fcfa(m.facture)}`, statut: <Statut s={m.statut} /> })} total={(l) => <>Reste à encaisser : <b>{fcfa(somme(l, (m) => m.solde))}</b></>} />}</Page>;
}
const cp = (x) => [x.numero, nomClient(x.client), x.mission?.numero, x.mode, x.reference, date(x.date)].join(' '), FP = [{ t: 'Mode', o: MODES, v: (x) => x.mode }];

import { useMemo, useState } from 'react';
import { auj, date, fcfa, nombre, periode } from '../lib/format.js';
import { parMois, somme, synthese } from '../lib/calculs.js';
import { RAPPORTS, nomClient, rapport, trajet } from '../lib/rapports.js';
import { Benefices, Comparaison, Evolution } from '../ui/graphiques.jsx';
import { Icone, Initiales, Pastille } from '../ui/icones.jsx';
import { Compte, Scene, Trajet } from '../ui/route.jsx';
import { Btn, ChoixPeriode, Num, Points, Statut, Tableau, useApp } from '../ui/ui.jsx';
import { Page } from './modules.jsx';

const Parts = ({ l }) => { const n = l.reduce((a, x) => a + x[1], 0); return <><div className="parts" aria-hidden="true">{l.map(([s, v, t]) => v > 0 && <i key={s} className={t} style={{ flexGrow: v }} />)}</div><ul className="parts-l">{l.map(([s, v, t]) => <li key={s}><i className={t} /><b>{v}</b> {s}</li>)}{!n && <li>Rien d’enregistré</li>}</ul></>; };

const Tuile = ({ i, l, v, onClick, ton }) => { const T = onClick ? 'button' : 'div'; return <T className="tuile" {...(onClick ? { type: 'button', onClick } : {})}><Pastille n={i} ton={ton} /><span>{l}</span><b><Compte v={v} f={fcfa} /></b></T>; };

export function Accueil() {
  const { c, peut, aller, ouvrirFiche, ouvrirForm } = useApp(), [quand, sQuand] = useState('tout');
  const s = useMemo(() => synthese(c, periode(quand)), [c, quand]), mois = useMemo(() => synthese(c, periode('mois')), [c]), M = useMemo(() => parMois(c), [c]);
  const n = (l, k, v) => l.filter((x) => x[k] === v).length, creances = somme(c.clients, (k) => k.solde), route = c.missions.filter((m) => m.statut === 'En cours');
  const attente = c.missions.filter((m) => m.statut === 'En préparation' && m.date_depart <= auj()), suivre = [...route].sort((a, b) => b.retard - a.retard || a.date_arrivee_prevue.localeCompare(b.date_arrivee_prevue));
  const dettes = [...c.clients].filter((k) => k.solde > 0).sort((a, b) => b.solde - a.solde);
  const cams = [...c.camions].sort((a, b) => b.benefice - a.benefice).slice(0, 8), fin = c.missions.filter((m) => m.statut === 'Terminé').slice(0, 6);
  return <Page titre="Tableau de bord" action={<div className="actions">{peut.compta && <Btn i="plus" onClick={() => ouvrirForm('depenses')}>Dépense</Btn>}{peut.exploit && <Btn g="plein" i="plus" onClick={() => ouvrirForm('missions')}>Mission</Btn>}</div>}>
    <Scene roule={route.length > 0}><div className="haut"><div><h2>Bénéfice net</h2><p className="geant"><Compte v={s.net} /> <small>FCFA</small></p></div>
      <div className="segments" role="group" aria-label="Période">{[['mois', 'Ce mois'], ['annee', 'Cette année'], ['tout', 'Tout']].map(([k, t]) => <button key={k} type="button" aria-pressed={quand === k} onClick={() => sQuand(k)}>{t}</button>)}</div></div>
      <button type="button" className="panneau-route" onClick={() => aller('missions')}>{route.length ? `${route.length} camion${route.length > 1 ? 's' : ''} sur la route` : 'Aucun camion sur la route'}</button></Scene>
    <div className="tuiles-bord"><Tuile i="facture" l="Chiffre d’affaires facturé" v={s.facture} onClick={() => aller('missions')} /><Tuile i="recettes" l="Paiements reçus" v={s.encaisse} onClick={() => aller('recettes')} /><Tuile i="creances" l="Créances clients" v={creances} onClick={() => aller('clients')} /><Tuile i="depenses" l="Dépenses du mois" v={mois.depenses} onClick={() => aller('depenses')} /></div>
    <div className="duo">
      <section className="cadre"><h2>Comment se forme le bénéfice</h2><p className="aide">{{ mois: 'Ce mois-ci', annee: 'Cette année', tout: 'Depuis le début' }[quand]}</p>
        <dl><Points l="Recettes acquises" note="missions terminées" v={<Compte v={s.acquis} f={fcfa} />} /><Points l="Dépenses" v={<>− <Compte v={s.depenses} f={fcfa} /></>} /><Points l="Argent de route" v={<>− <Compte v={s.route} f={fcfa} /></>} /><Points l="Rémunérations des chauffeurs" v={<>− <Compte v={s.remunerations} f={fcfa} /></>} /><Points l="Bénéfice net" v={<Compte v={s.net} f={fcfa} />} fort /></dl></section>
      <section className="cadre parc">
        <div><h2><button type="button" className="lien avec-ic" onClick={() => aller('camions')}><Icone n="camions" />{c.camions.length} camion{c.camions.length > 1 ? 's' : ''}</button></h2><Parts l={[['en voyage', n(c.camions, 'etat', 'En voyage'), 'bleu'], ['disponibles', n(c.camions, 'etat', 'Disponible'), 'vert'], ['en maintenance', n(c.camions, 'etat', 'En maintenance'), 'orange'], ['immobilisés', n(c.camions, 'etat', 'Immobilisé'), 'rouge']]} /></div>
        <div><h2><button type="button" className="lien avec-ic" onClick={() => aller('chauffeurs')}><Icone n="chauffeurs" />{c.chauffeurs.length} chauffeur{c.chauffeurs.length > 1 ? 's' : ''}</button></h2><Parts l={[['en mission', n(c.chauffeurs, 'etat', 'En mission'), 'bleu'], ['disponibles', n(c.chauffeurs, 'etat', 'Disponible'), 'vert'], ['indisponibles', n(c.chauffeurs, 'etat', 'Indisponible'), 'rouge']]} /></div>
        <div><h2><button type="button" className="lien avec-ic" onClick={() => aller('missions')}><Icone n="missions" />{c.missions.length} mission{c.missions.length > 1 ? 's' : ''}</button></h2><Parts l={[['en cours', route.length, 'bleu'], ['en préparation', n(c.missions, 'statut', 'En préparation'), 'gris'], ['terminées', n(c.missions, 'statut', 'Terminé'), 'vert']]} /></div></section>
    </div>
    <div className="duo">
      <section className="cadre"><h2>Sur la route</h2>{route.length > 0 && <p className="aide">Avancement estimé d’après les dates</p>}<ul className="lignes voyages">{suivre.slice(0, 6).map((m) => <li key={m.id}><button type="button" onClick={() => ouvrirFiche('mission', m.id)}><span className="qui-roule"><Num>{m.numero}</Num><small>{m.camion?.nom_interne}, {m.chauffeur?.nom}</small><Statut s={m.retard ? 'En retard' : m.statut} /></span><Trajet m={m} /></button></li>)}
        {attente.slice(0, 3).map((m) => <li key={m.id}><button type="button" onClick={() => ouvrirFiche('mission', m.id)}><Pastille n="date" ton="orange" /><span><Num>{m.numero}</Num> {trajet(m)}<small>Départ prévu le {date(m.date_depart)}, pas encore démarrée</small></span></button></li>)}{!route.length && !attente.length && <li className="vide">Aucun camion sur la route.</li>}</ul></section>
      {peut.finances && <section className="cadre"><h2>Clients qui doivent le plus</h2><ul className="lignes">{dettes.slice(0, 5).map((k) => <li key={k.id}><button type="button" onClick={() => ouvrirFiche('client', k.id)}><Initiales nom={k.nom} /><span className="pousse">{nomClient(k)}<span className="mini"><i style={{ width: (k.paye / k.facture) * 100 + '%' }} /></span><small>payé {fcfa(k.paye)} sur {fcfa(k.facture)}</small></span><b className="argent">{nombre(k.solde)}</b></button></li>)}{!dettes.length && <li className="vide">Aucune créance.</li>}</ul></section>}
    </div>
    {peut.finances && <><div className="duo"><section className="cadre"><h2>Recettes et charges</h2><p className="aide">Recettes des missions terminées et toutes les charges, 12 derniers mois</p><Evolution donnees={M} /></section><section className="cadre"><h2>Bénéfice net par mois</h2><p className="aide">Recettes acquises, moins toutes les charges</p><Benefices donnees={M} /></section></div>
      <div className="duo"><section className="cadre"><h2>Performance des camions</h2><p className="aide">Bénéfice à droite, en FCFA</p><Comparaison onClic={(id) => ouvrirFiche('camion', id)} lignes={cams.map((x) => ({ id: x.id, nom: x.nom_interne, recettes: x.recettes, depenses: x.charges }))} /></section>
        <section className="cadre"><h2>Dernières missions terminées</h2><p className="aide">Bénéfice du voyage à droite, en FCFA</p><Comparaison onClic={(id) => ouvrirFiche('mission', id)} lignes={fin.map((m) => ({ id: m.id, nom: m.numero, detail: trajet(m), recettes: m.facture, depenses: m.charges }))} /></section></div></>}
  </Page>;
}

export function Rapports() {
  const { c, exporterTableau } = useApp(), [id, sId] = useState('financier'), [p, sP] = useState({ type: 'mois', refe: auj() });
  const per = periode(p.type, p.refe), r = useMemo(() => rapport(id, c, per), [id, c, per.du, per.au]), evo = useMemo(() => rapport('evolution', c), [c]);
  const doc = { ...r, sousTitre: r.toujours ? 'Situation au ' + date(auj()) : per.libelle };
  const Exp = ({ d }) => <div className="actions"><Btn g="petit" i="pdf" onClick={() => exporterTableau(d, 'pdf')}>PDF</Btn><Btn g="petit" i="excel" onClick={() => exporterTableau(d, 'excel')}>Excel</Btn></div>;
  return <Page titre="Rapports"><div className="onglets rap" role="group" aria-label="Type de rapport">{RAPPORTS.map((x) => <button key={x.id} type="button" aria-pressed={x.id === id} onClick={() => sId(x.id)}>{x.nom}</button>)}</div>
    {!r.toujours && <ChoixPeriode {...p} onChange={(type, refe) => sP({ type, refe })} />}
    <section className="cadre"><header className="entete"><div><h2>{r.titre}</h2><p className="aide">{doc.sousTitre} · montants en FCFA</p></div><Exp d={doc} /></header><Tableau {...r} vide={r.toujours ? 'Aucun client ne doit d’argent.' : undefined} /></section>
    {id === 'financier' && <section className="cadre"><header className="entete"><div><h2>{evo.titre}</h2><p className="aide">Montants en FCFA</p></div><Exp d={evo} /></header><Tableau {...evo} /></section>}</Page>;
}

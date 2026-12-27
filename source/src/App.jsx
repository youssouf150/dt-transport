import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { calculer } from './lib/calculs.js';
import { ENTREPRISE, PLACE, magasinBase, magasinEssai, messageErreur, reseau } from './lib/donnees.js';
import * as documents from './lib/documents.js';
import { Btn, Ctx, Fenetre, Icone } from './ui/ui.jsx';
import { Formulaire } from './pages/formulaires.jsx';
import { Fiche } from './pages/fiches.jsx';
import { Accueil, Rapports } from './pages/bilan.jsx';
import { Camions, Chauffeurs, Clients, Depenses, Missions, Recettes } from './pages/modules.jsx';
import { Historique, Parametres, ROLES, Utilisateurs } from './pages/admin.jsx';
import { Connexion, Porte } from './pages/connexion.jsx';

const PAGES = [['tableau', 'Tableau de bord', Accueil], ['missions', 'Missions', Missions], ['camions', 'Camions', Camions], ['chauffeurs', 'Chauffeurs', Chauffeurs], ['clients', 'Clients', Clients], ['recettes', 'Recettes', Recettes, 'finances'], ['depenses', 'Dépenses', Depenses, 'finances'], ['rapports', 'Rapports', Rapports, 'finances'], ['utilisateurs', 'Utilisateurs', Utilisateurs, 'admin'], ['historique', 'Historique', Historique, 'admin'], ['parametres', 'Paramètres', Parametres]];
const conf = globalThis.DT_CONFIG || {}, relie = /^https?:\/\//.test(conf.url || '') && !!conf.cle;
const CACHE = 'dt-transport-copie';
const lireCopie = () => { try { return JSON.parse(localStorage.getItem(CACHE)); } catch { return null; } };

export default function App() { return relie ? <Reliee /> : <Essai />; }

function Essai() {
  const store = useMemo(() => { let s; try { s = localStorage; } catch { /* bloqué */ } return magasinEssai(s); }, []), [role, sRole] = useState('admin');
  return <Logiciel store={store} role={role} moi={{ id: null, nom: 'Mode essai' }} voir={sRole} />;
}

function Reliee() {
  const sb = useMemo(() => createClient(conf.url, conf.cle), []), [ses, sSes] = useState(), [moi, sMoi] = useState(), [rec, sRec] = useState(false), [err, sErr] = useState(null), [essai, sEssai] = useState(0);
  useEffect(() => { const { data } = sb.auth.onAuthStateChange((ev, s) => { if (ev === 'PASSWORD_RECOVERY') sRec(true); sSes((a) => (a?.user?.id === s?.user?.id && a !== undefined ? a : s)); }); return () => data.subscription.unsubscribe(); }, [sb]);
  const uid = ses?.user?.id;
  useEffect(() => {
    let vivant = true; sErr(null);
    if (!uid) { sMoi(null); return; }
    sMoi(undefined);
    sb.from('profils').select('*').eq('id', uid).maybeSingle().then(({ data, error }) => {
      if (!vivant) return; const copie = lireCopie();
      if (!error) sMoi(data || { actif: false }); else if (reseau(error) || !navigator.onLine) copie?.moi?.id === uid ? sMoi(copie.moi) : sErr('Pas de connexion au serveur.'); else sErr(messageErreur(error));
    });
    return () => { vivant = false; };
  }, [uid, sb, essai]);
  const sortir = async () => { try { localStorage.removeItem(CACHE); } catch { /* rien */ } await sb.auth.signOut({ scope: 'local' }); };
  const store = useMemo(() => moi?.actif && magasinBase(sb, moi.role), [sb, moi]);
  if (rec) return <Connexion sb={sb} recuperation onFini={() => sRec(false)} />;
  if (ses === undefined) return <Porte><p className="attente">Ouverture…</p></Porte>;
  if (!ses) return <Connexion sb={sb} key="c" />;
  if (err) return <Porte><h1>Impossible d’ouvrir</h1><p>{err}</p><div className="actions"><Btn g="plein" onClick={() => sEssai((x) => x + 1)}>Réessayer</Btn><Btn onClick={sortir}>Se déconnecter</Btn></div></Porte>;
  if (!moi) return <Porte><p className="attente">Ouverture…</p></Porte>;
  if (!moi.actif) return <Porte><h1>Compte en attente</h1><p>Votre compte existe. L’administrateur doit maintenant activer votre accès.</p><div className="actions"><Btn g="plein" onClick={() => sEssai((x) => x + 1)}>Vérifier</Btn><Btn onClick={sortir}>Se déconnecter</Btn></div></Porte>;
  return <Logiciel key={moi.id + moi.role} store={store} role={moi.role} moi={moi} sortir={sortir} changerMdp={async (password) => { const { error } = await sb.auth.updateUser({ password }); if (error) throw error; }} />;
}

function Logiciel({ store, role, moi, voir, sortir, changerMdp }) {
  const [d, sd] = useState(null), [panne, sPanne] = useState(null), [hors, sHors] = useState(null), [page, sPage] = useState(() => location.hash.slice(1) || 'tableau'), [menu, sMenu] = useState(false), [ajout, sAjout] = useState(false), [tourne, sTourne] = useState(false);
  const [formes, sFormes] = useState([]), [fiche, sFiche] = useState(null), [conf1, sConf] = useState(null), [avis, sAvis] = useState([]), [doc, sDoc] = useState(null), cle = useRef(0), tour = useRef(0);
  const peut = useMemo(() => ({ // finances = voir l'argent (tous les rôles) ; compta = le saisir
    admin: role === 'admin', exploit: role === 'admin' || role === 'gestionnaire', finances: true, compta: role === 'admin' || role === 'comptable' }), [role]);

  const avertir = useCallback((t, grave) => { const id = ++cle.current; sAvis((l) => [...l.slice(-2), { id, t, grave }]); setTimeout(() => sAvis((l) => l.filter((x) => x.id !== id)), grave ? 7000 : 3000); }, []);
  const charger = useCallback(async () => {
    const n = ++tour.current;
    try { const x = await store.charger(); if (n !== tour.current) return; sd(x); sPanne(null); sHors(null); if (!store.essai) try { const t = JSON.stringify({ moi, le: new Date().toISOString(), d: x }); t.length < PLACE ? localStorage.setItem(CACHE, t) : localStorage.removeItem(CACHE); } catch { /* copie trop grande : tant pis, elle ne sert que hors connexion */ } }
    catch (e) { if (n !== tour.current) return; const co = !store.essai && reseau(e) && lireCopie(); if (co?.moi?.id === moi.id && co.d) { sd((a) => a || co.d); sHors(co.le); } else sPanne(messageErreur(e)); }
  }, [store, moi]);
  useEffect(() => { charger(); }, [charger]);
  useEffect(() => {                                     // voir ce que les autres appareils ont saisi
    if (store.essai) return; const f = () => document.visibilityState === 'visible' && charger(); const t = setInterval(f, 60000);
    document.addEventListener('visibilitychange', f); addEventListener('online', f); return () => { clearInterval(t); document.removeEventListener('visibilitychange', f); removeEventListener('online', f); };
  }, [store, charger]);
  useEffect(() => { const f = () => { sPage(location.hash.slice(1) || 'tableau'); sFiche(null); scrollTo(0, 0); if (!store.essai) charger(); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, [store, charger]);

  const c = useMemo(() => d && calculer(d.donnees), [d]);
  const agir = useCallback(async (f, ok) => { try { const r = await f(); await charger(); if (ok) avertir(ok); return r ?? true; } catch (e) { avertir(messageErreur(e), true); return null; } }, [charger, avertir]);
  const remettreFichier = documents.remettre;
  const ent = { ...ENTREPRISE, ...d?.parametres };
  const faireDocument = async (f) => { try { sDoc(await f(documents, ent)); } catch (e) { avertir('Le document n’a pas pu être créé : ' + e.message, true); } };
  const app = {
    c, brut: d?.donnees, profils: d?.profils || [], ent, store, peut, moi, agir, avertir, changerMdp, remettreFichier, faireDocument, aller: (p) => { location.hash = p; sMenu(false); },
    ouvrirForm: (forme, ligne, apres) => { sFormes((l) => [...l, { cle: ++cle.current, forme, ligne, apres }]); if (!store.essai) charger(); }, ouvrirFiche: (type, id) => sFiche({ type, id }), confirmer: sConf,
    exporterTableau: (x, quoi) => faireDocument((m, e) => (quoi === 'pdf' ? m.pdfTableau(e, x) : m.excelTableau(e, x))),
  };
  const vis = PAGES.filter((p) => !p[3] || peut[p[3]]), P = vis.find((p) => p[0] === page) || vis[0], Corps = P[2];
  if (panne && !d) return <Porte><h1>Impossible de charger</h1><p>{panne}</p><div className="actions"><Btn g="plein" onClick={charger}>Réessayer</Btn>{sortir && <Btn onClick={sortir}>Se déconnecter</Btn>}</div></Porte>;
  if (!c) return <Porte><p className="attente">Chargement des données…</p></Porte>;
  return <Ctx.Provider value={app}>
    <div className={'cadre-app' + (menu ? ' ouvert' : '')}>
      <aside><p className="marque">{ent.logo && <img src={ent.logo} alt="" />}<span>{ent.nom}<small>{ent.activite}</small></span></p>
        <nav aria-label="Menu principal"><i className="curseur" style={{ transform: `translateY(${vis.indexOf(P) * 46}px)` }} />{vis.map(([k, t]) => <a key={k} href={'#' + k} aria-current={k === P[0] ? 'page' : undefined} onClick={() => sMenu(false)}><Icone n={k} />{t}</a>)}</nav>
        <div className="qui">{voir ? <label>Voir comme<select value={role} onChange={(e) => voir(e.target.value)}>{Object.entries(ROLES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label> : <><span><b>{moi.nom}</b><small>{ROLES[role]}</small></span><button type="button" className="rond" aria-label="Se déconnecter" title="Se déconnecter" onClick={sortir}><Icone n="sortie" /></button></>}</div></aside>
      <div className="fond" onClick={() => sMenu(false)} />
      <div className="barre"><button type="button" className="rond" aria-label="Ouvrir le menu" aria-expanded={menu} onClick={() => sMenu(!menu)}><Icone n="menu" /></button><b>{P[1]}</b><span className="pousse" />{!store.essai && <button type="button" className="rond" aria-label="Actualiser" onClick={async () => { sTourne(true); await charger(); setTimeout(() => sTourne(false), 500); }}><span className={tourne ? 'tourne' : ''}><Icone n="recharge" /></span></button>}</div>
      <main>{store.essai && <p className="bandeau">Mode essai : données inventées, gardées sur cet appareil seulement. <a href="#parametres">Vider ou remettre les exemples</a></p>}{hors && <p className="bandeau alerte">Pas de connexion. Données du {new Date(hors).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}, en lecture seule.</p>}<div className="page" key={P[0]}><Corps /></div></main>
      <nav className="bas" aria-label="Accès rapide">{[['tableau', 'Accueil'], ['missions', 'Missions'], null, ['recettes', 'Recettes'], ['depenses', 'Dépenses']].map((x) => (x ? <a key={x[0]} href={'#' + x[0]} aria-current={x[0] === P[0] ? 'page' : undefined}><Icone n={x[0]} t={23} />{x[1]}</a> : <button key="+" type="button" aria-label="Ajouter" onClick={() => sAjout(true)}><Icone n="plus" t={27} /></button>))}</nav>
    </div>
    {ajout && <Fenetre doux titre="Ajouter" onFermer={() => sAjout(false)}><div className="tuiles">{[['missions', 'Mission', 'missions', 'exploit'], ['paiements', 'Paiement reçu', 'recettes', 'compta'], ['depenses', 'Dépense', 'depenses', 'compta'], ['mouvements_chauffeur', 'Argent remis ou paie', 'compte', 'compta'], ['clients', 'Client', 'clients', 'exploit'], ['camions', 'Camion', 'camions', 'exploit'], ['chauffeurs', 'Chauffeur', 'chauffeurs', 'exploit']].filter((x) => peut[x[3]]).map(([f, t, i]) => <button key={f} type="button" onClick={() => { sAjout(false); app.ouvrirForm(f); }}><Icone n={i} t={24} />{t}</button>)}</div></Fenetre>}
    {fiche && <Fiche key={fiche.type + fiche.id} {...fiche} onFermer={() => sFiche(null)} />}
    {formes.map((f) => <Formulaire key={f.cle} {...f} onFermer={() => sFormes((l) => l.filter((x) => x.cle !== f.cle))} />)}
    {doc && <Fenetre doux titre={doc.pdf ? 'Document prêt' : 'Fichier prêt'} onFermer={() => sDoc(null)}><p className="nomdoc">{doc.nom}</p><div className="actions"><button type="button" data-auto className="btn plein" onClick={async () => { try { await documents.remettre(doc); sDoc(null); } catch (e) { avertir(e.message, true); } }}>{documents.peutImprimer() || window.claude ? 'Télécharger' : 'Enregistrer ou partager'}</button>{doc.pdf && documents.peutImprimer() && <Btn onClick={() => documents.imprimer(doc)}>Imprimer</Btn>}</div></Fenetre>}
    {conf1 && <Fenetre titre={conf1.titre} onFermer={() => sConf(null)} pied={<><button type="button" className="btn" data-auto onClick={() => sConf(null)}>Retour</button><Btn g={conf1.danger ? 'danger plein' : 'plein'} onClick={() => { const f = conf1.faire; sConf(null); f(); }}>{conf1.oui}</Btn></>}><p>{conf1.texte}</p></Fenetre>}
    <div className="avis" role="status" aria-live="polite">{avis.map((a) => <p key={a.id} className={a.grave ? 'grave' : ''}><Icone n={a.grave ? 'non' : 'ok'} />{a.t}</p>)}</div>
  </Ctx.Provider>;
}

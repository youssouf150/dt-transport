import { createContext, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Icone } from './icones.jsx';
import { auj, date as fdate, fcfa, nombre, norm, periode, dans, decaler } from '../lib/format.js';

export const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export { Icone } from './icones.jsx';

export const Btn = ({ g = '', i, children, ...p }) => <button type="button" className={'btn ' + g} {...p}>{i && <Icone n={i} t={18} />}{children}</button>;

const TON = { 'Disponible': 'vert', 'En voyage': 'bleu', 'En mission': 'bleu', 'En cours': 'bleu', 'En maintenance': 'orange', 'Immobilisé': 'rouge', 'Indisponible': 'rouge', 'En préparation': 'gris', 'Terminé': 'vert', 'Annulé': 'barre', 'Payé': 'vert', 'Partiel': 'orange', 'Impayé': 'rouge', 'Sans objet': 'gris', 'En retard': 'rouge' };
export const Statut = ({ s }) => <span className={'statut ' + (TON[s] || 'gris')}>{s}</span>;
export const Num = ({ children }) => <span className="num">{children}</span>;
export const Argent = ({ v, signe }) => <span className={'argent' + (signe && v < 0 ? ' neg' : '')}>{nombre(v)}</span>;

export function useEtroit(l = 760) {
  const q = useMemo(() => matchMedia(`(max-width:${l}px)`), [l]); const [e, s] = useState(q.matches);
  useEffect(() => { const f = () => s(q.matches); q.addEventListener('change', f); return () => q.removeEventListener('change', f); }, [q]);
  return e;
}

/** Fenêtre (ou panneau latéral) : Échap ferme, le focus reste dedans et revient où il était. */
let pile = [];
export function Fenetre({ titre, onFermer: finir, panneau, doux = panneau, children, pied, large }) {
  const [sort, sSort] = useState(false), doigt = useRef(null);
  // Une fiche se referme en glissant ; un formulaire peut d'abord demander confirmation, il ferme donc lui-même.
  const onFermer = () => { if (!doux) return finir(); if (sort) return; sSort(true); setTimeout(finir, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 190); };
  const toucher = panneau && {
    onTouchStart: (e) => { doigt.current = e.target.closest('.defile,input,select,textarea') ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY, d: 0 }; },
    onTouchMove: (e) => { const o = doigt.current; if (!o) return; const d = e.touches[0].clientX - o.x, v = Math.abs(e.touches[0].clientY - o.y); if (!o.ok && v > 12) { doigt.current = null; return; } if (d > 12) o.ok = true; if (o.ok) { o.d = Math.max(0, d); ref.current.style.transform = `translateX(${o.d}px)`; ref.current.style.transition = 'none'; } },
    onTouchEnd: () => { const o = doigt.current; doigt.current = null; if (!o?.ok) return; ref.current.style.transition = ''; ref.current.style.transform = ''; if (o.d > 90) onFermer(); },
  };
  const ref = useRef(), moi = useRef({}), id = useId(), fermer = useRef(onFermer); fermer.current = onFermer;
  useEffect(() => {
    const avant = document.activeElement, k = moi.current; pile.push(k); document.body.classList.add('fige');
    ref.current.querySelector('[data-auto]')?.focus() ?? ref.current.focus();
    const f = (e) => {
      if (pile.at(-1) !== k) return;
      if (e.key === 'Escape') { e.preventDefault(); fermer.current(); }
      if (e.key === 'Tab') {
        const l = [...ref.current.querySelectorAll('button,a[href],input,select,textarea')].filter((x) => !x.disabled && x.offsetParent); if (!l.length) return;
        if (e.shiftKey && (document.activeElement === l[0] || document.activeElement === ref.current)) { e.preventDefault(); l.at(-1).focus(); } else if (!e.shiftKey && document.activeElement === l.at(-1)) { e.preventDefault(); l[0].focus(); }
      }
    };
    document.addEventListener('keydown', f);
    return () => { document.removeEventListener('keydown', f); pile = pile.filter((x) => x !== k); if (!pile.length) document.body.classList.remove('fige'); avant?.isConnected && avant.focus(); };
  }, []);
  return <div className={'voile' + (panneau ? ' cote' : '') + (sort ? ' sort' : '')} onPointerDown={(e) => { if (e.target === e.currentTarget && panneau) onFermer(); }}>
    <section ref={ref} {...toucher} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id} className={(panneau ? 'panneau' : 'fenetre') + (large ? ' large' : '')}>
      <header><h2 id={id}>{titre}</h2><button type="button" className="rond" aria-label="Fermer" onClick={onFermer}><Icone n="x" /></button></header>
      <div className="corps">{children}</div>{pied && <footer>{pied}</footer>}
    </section></div>;
}

export function Champ({ l, err, aide, large, facultatif, children }) {
  const id = useId();
  return <div className={'champ' + (large ? ' pleine' : '') + (err ? ' err' : '')}><label htmlFor={id}>{l}{facultatif && <i> (facultatif)</i>}</label>{children(id)}{err ? <p className="msg" role="alert">{err}</p> : aide && <p className="aide">{aide}</p>}</div>;
}
export const Montant = ({ v, onChange, ...p }) => <div className="montant"><input inputMode="numeric" autoComplete="off" value={v == null ? '' : nombre(v)} onChange={(e) => { const n = e.target.value.replace(/\D/g, '').slice(0, 13); onChange(n ? +n : null); }} {...p} /><span>FCFA</span></div>;

/** Choix d'une période : jour, semaine, mois, année ou tout. */
export function ChoixPeriode({ type, refe, onChange }) {
  const p = periode(type, refe);
  return <div className="periode"><div className="onglets" role="group" aria-label="Période">{[['jour', 'Jour'], ['semaine', 'Semaine'], ['mois', 'Mois'], ['annee', 'Année'], ['tout', 'Tout']].map(([k, t]) => <button key={k} type="button" aria-pressed={type === k} onClick={() => onChange(k, refe)}>{t}</button>)}</div>
    {type !== 'tout' && <div className="pas"><button type="button" className="rond" aria-label="Période précédente" onClick={() => onChange(type, decaler(type, refe, -1))}><Icone n="gauche" /></button><strong>{p.libelle}</strong><button type="button" className="rond" aria-label="Période suivante" onClick={() => onChange(type, decaler(type, refe, 1))}><Icone n="droite" /></button></div>}</div>;
}

const cellule = (c, l) => { if (c.r) return c.r(l); const v = c.v(l); return v == null || v === '' ? '' : c.f === 'fcfa' ? <Argent v={v} signe /> : c.f === 'n' ? nombre(v) : c.f === 'date' ? fdate(v) : v; };

/** Liste d'un module : recherche, filtres, tri, sélection et export de la sélection. */
export function Liste({ titre, colonnes, exporter, lignes, onLigne, carte, cherche, filtres = [], dater, vide, total, icone }) {
  const { exporterTableau } = useApp(), etroit = useEtroit();
  const [q, sq] = useState(''), [f, sf] = useState({}), [quand, sQuand] = useState('tout'), [sel, sSel] = useState(new Set()), [tri, sTri] = useState(null), [n, sn] = useState(50), [choix, sChoix] = useState(false);
  const vues = useMemo(() => {
    const mots = norm(q).split(/\s+/).filter(Boolean), p = quand === 'dernier' ? periode('mois', decaler('mois', auj(), -1)) : periode(quand);
    let l = lignes.filter((x) => { const s = norm(cherche(x)); return mots.every((m) => s.includes(m)) && filtres.every((g) => !f[g.t] || g.v(x) === f[g.t]) && (quand === 'tout' || dans(dater(x), p)); });
    if (tri) { const c = colonnes[tri.i]; l = [...l].sort((a, b) => { const x = c.v(a) ?? '', y = c.v(b) ?? ''; return tri.s * (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'fr', { numeric: true })); }); }
    return l;
  }, [lignes, q, f, quand, tri, colonnes, cherche, dater, filtres]);
  const choisis = vues.filter((x) => sel.has(x.id)), pour = choisis.length ? choisis : vues;
  const cocher = (id) => { const s = new Set(sel); s.has(id) ? s.delete(id) : s.add(id); sSel(s); };
  const tous = choisis.length === vues.length && vues.length > 0;
  const Coche = ({ x }) => <label className="coche" onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={sel.has(x.id)} onChange={() => cocher(x.id)} aria-label={'Sélectionner ' + (x.numero || x.nom || x.nom_interne || x.categorie || '')} /></label>;
  const doc = { titre, sousTitre: choisis.length ? `Sélection de ${choisis.length}` : undefined, colonnes: exporter || colonnes, lignes: pour };
  return <div className="liste">
    <div className="outils">
      <div className="rech"><Icone n="cherche" t={18} /><input type="search" placeholder="Rechercher" aria-label="Rechercher" value={q} onChange={(e) => { sq(e.target.value); sn(50); }} /></div>
      {filtres.map((g) => <select key={g.t} aria-label={g.t} value={f[g.t] || ''} onChange={(e) => sf({ ...f, [g.t]: e.target.value })}><option value="">{g.t} : tous</option>{g.o.map((o) => <option key={o}>{o}</option>)}</select>)}
      {dater && <select aria-label="Période" value={quand} onChange={(e) => sQuand(e.target.value)}><option value="tout">Toutes les dates</option><option value="jour">Aujourd’hui</option><option value="semaine">Cette semaine</option><option value="mois">Ce mois</option><option value="dernier">Mois dernier</option><option value="annee">Cette année</option></select>}
      <div className="exp"><span>{choisis.length ? `${choisis.length} sélectionné${choisis.length > 1 ? 's' : ''}` : 'Exporter'}</span>{etroit && <Btn g={'petit' + (choix ? ' actif' : '')} i="choisir" aria-pressed={choix} aria-label="Sélectionner des lignes" onClick={() => { sChoix(!choix); if (choix) sSel(new Set()); }} />}<Btn g="petit" i="pdf" disabled={!vues.length} onClick={() => exporterTableau(doc, 'pdf')}>PDF</Btn><Btn g="petit" i="excel" disabled={!vues.length} onClick={() => exporterTableau(doc, 'excel')}>Excel</Btn></div>
    </div>
    {!vues.length ? <div className="vide grand"><Icone n={lignes.length ? 'cherche' : 'vide'} t={34} /><p>{lignes.length ? 'Aucun résultat pour cette recherche.' : vide}</p></div> : etroit ?
      <>{choix && <label className="coche tous"><input type="checkbox" checked={tous} onChange={() => sSel(tous ? new Set() : new Set(vues.map((x) => x.id)))} />Tout sélectionner ({vues.length})</label>}
        <ul className="cartes">{vues.slice(0, n).map((x) => { const c = carte(x); return <li key={x.id} className={sel.has(x.id) ? 'choisi' : ''}>{choix && <Coche x={x} />}<button type="button" onClick={() => (choix ? cocher(x.id) : onLigne(x))}>{icone && icone(x)}<span className="ct">{c.titre}</span><span className="cd">{c.droite}</span><span className="cs">{c.sous}</span>{c.statut && <span className="cb">{c.statut}</span>}</button></li>; })}</ul></> :
      <div className="defile"><table><thead><tr><th className="cc"><label className="coche"><input type="checkbox" aria-label="Tout sélectionner" checked={tous} onChange={() => sSel(tous ? new Set() : new Set(vues.map((x) => x.id)))} /></label></th>{colonnes.map((c, i) => <th key={c.t} className={c.f === 'fcfa' || c.f === 'n' ? 'd' : ''} aria-sort={tri?.i === i ? (tri.s > 0 ? 'ascending' : 'descending') : undefined}><button type="button" onClick={() => sTri(tri?.i === i ? (tri.s === 1 ? { i, s: -1 } : null) : { i, s: 1 })}>{c.t}{tri?.i === i && (tri.s > 0 ? ' ↑' : ' ↓')}</button></th>)}</tr></thead>
        <tbody>{vues.slice(0, n).map((x) => <tr key={x.id} className={sel.has(x.id) ? 'choisi' : ''} onClick={() => onLigne(x)}><td className="cc"><Coche x={x} /></td>{colonnes.map((c, i) => <td key={c.t} className={c.f === 'fcfa' || c.f === 'n' ? 'd' : c.large ? 'l' : ''}>{i === 0 ? <button type="button" className="lien avec-ic" onClick={(e) => { e.stopPropagation(); onLigne(x); }}>{icone && icone(x)}<span>{cellule(c, x)}</span></button> : cellule(c, x)}</td>)}</tr>)}</tbody></table></div>}
    {vues.length > n && <Btn g="petit" onClick={() => sn(n + 100)}>Afficher plus ({vues.length - n})</Btn>}
    {total && vues.length > 0 && <p className="total">{total(pour)}</p>}
  </div>;
}

/** Tableau simple en lecture seule (rapports, fiches). */
export function Tableau({ colonnes, lignes, sansTotal, vide = 'Aucune donnée sur cette période.', onLigne }) {
  if (!lignes.length) return <p className="vide">{vide}</p>;
  const pied = !sansTotal && lignes.length > 1 && colonnes.some((c) => c.tot);
  return <div className="defile"><table className="simple"><thead><tr>{colonnes.map((c) => <th key={c.t} className={c.f === 'fcfa' || c.f === 'n' ? 'd' : ''}>{c.t}</th>)}</tr></thead>
    <tbody>{lignes.map((l, i) => <tr key={i} className={(l.fort ? 'fort' : '') + (onLigne ? ' clic' : '')} onClick={onLigne && (() => onLigne(l))}>{colonnes.map((c) => <td key={c.t} className={c.f === 'fcfa' || c.f === 'n' ? 'd' : ''}>{cellule(c, l)}</td>)}</tr>)}</tbody>
    {pied && <tfoot><tr>{colonnes.map((c, i) => <td key={c.t} className={c.tot ? 'd' : ''}>{c.tot ? nombre(lignes.reduce((a, l) => a + (c.v(l) || 0), 0)) : i === 0 ? 'Total' : ''}</td>)}</tr></tfoot>}</table></div>;
}
/** Ligne de formulaire à pointillés, comme sur la feuille de route papier. */
export const Points = ({ l, v, fort, note }) => <div className={'points' + (fort ? ' fort' : '')}><dt>{l}{note && <small>{note}</small>}</dt><dd>{v}</dd></div>;
export { fcfa };

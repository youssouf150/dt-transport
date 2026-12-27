import { useEffect, useRef, useState } from 'react';
import { court, fcfa, MOIS, moisCourt, nombre } from '../lib/format.js';

function useLargeur() { const r = useRef(), [w, s] = useState(0); useEffect(() => { const o = new ResizeObserver(([e]) => s(Math.round(e.contentRect.width))); o.observe(r.current); return () => o.disconnect(); }, []); return [r, w]; }
/** Graduations rondes couvrant [min, max]. */
export function graduations(min, max, n = 4) {
  if (max <= min) max = min + 1; const brut = (max - min) / n, p = 10 ** Math.floor(Math.log10(brut)), pas = [1, 2, 2.5, 5, 10].find((k) => k * p >= brut) * p, g = [];
  for (let v = Math.floor(min / pas) * pas; v < max + pas * 0.999; v += pas) g.push(Math.round(v)); return g;
}
const nomMois = (k) => `${MOIS[+k.slice(5) - 1]} ${k.slice(0, 4)}`;

function Cadre({ donnees, H = 220, vals, bulle, children, titre }) {
  const [ref, W] = useLargeur(), [i, si] = useState(null), g = graduations(Math.min(0, ...vals), Math.max(100000, ...vals)), G = 52, B = 24, T = 8;
  const y = (v) => T + (H - T - B) * (1 - (v - g[0]) / (g.at(-1) - g[0])), pas = (W - G) / donnees.length, x = (k) => G + pas * (k + 0.5), saut = pas < 38 ? 2 : 1;
  const bouger = (e) => { const r = ref.current.getBoundingClientRect(); si(Math.max(0, Math.min(donnees.length - 1, Math.floor((e.clientX - r.left - G) / pas)))); };
  return <div className="graphe" ref={ref} style={{ height: H }}>{W > 0 && <svg width={W} height={H} role="img" aria-label={titre} tabIndex={0} onPointerMove={bouger} onPointerDown={bouger} onPointerLeave={() => si(null)} onBlur={() => si(null)}
    onKeyDown={(e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); si((k) => Math.max(0, Math.min(donnees.length - 1, (k ?? (d > 0 ? -1 : donnees.length)) + d))); } }}>
    {g.map((v) => <g key={v}><line x1={G} x2={W} y1={y(v)} y2={y(v)} className={v === 0 ? 'zero' : 'grille'} /><text x={G - 8} y={y(v) + 4} textAnchor="end">{court(v)}</text></g>)}
    {donnees.map((d, k) => (donnees.length - 1 - k) % saut === 0 && <text key={d.mois} x={x(k)} y={H - 6} textAnchor="middle">{moisCourt(d.mois)}</text>)}
    {i != null && <line x1={x(i)} x2={x(i)} y1={T} y2={H - B} className="repere" />}{children({ x, y, pas, i })}</svg>}
    {i != null && W > 0 && <div className="bulle" style={x(i) > W / 2 ? { right: W - x(i) + 10 } : { left: x(i) + 10 }}><b>{nomMois(donnees[i].mois)}</b>{bulle(donnees[i])}</div>}</div>;
}
export const Legende = ({ l }) => <ul className="legende">{l.map(([c, t]) => <li key={t}><i className={c} />{t}</li>)}</ul>;

export function Evolution({ donnees }) {
  const S = [['acquis', 'rec', 'Recettes'], ['charges', 'dep', 'Charges']];
  return <><Legende l={S.map(([, c, t]) => [c, t])} /><Cadre titre="Recettes acquises et charges, mois par mois" donnees={donnees} vals={donnees.flatMap((d) => [d.acquis, d.charges])} bulle={(d) => S.map(([k, c, t]) => <span key={k}><i className={c} />{t} <em>{fcfa(d[k])}</em></span>)}>
    {({ x, y, i }) => S.map(([k, c]) => <g key={k} className={c}>{c === 'rec' && <path className="aire" d={`M${x(0)},${y(0)}L${donnees.map((d, j) => `${x(j)},${y(d[k])}`).join('L')}L${x(donnees.length - 1)},${y(0)}Z`} />}<polyline pathLength="1" points={donnees.map((d, j) => `${x(j)},${y(d[k])}`).join(' ')} />{donnees.map((d, j) => (j === i || j === donnees.length - 1) && <circle key={j} cx={x(j)} cy={y(d[k])} r="4.5" />)}</g>)}</Cadre></>;
}
export function Benefices({ donnees }) {
  return <Cadre titre="Bénéfice net, mois par mois" donnees={donnees} vals={donnees.map((d) => d.net)} bulle={(d) => <span>{d.net < 0 ? 'Perte' : 'Bénéfice'} <em>{fcfa(d.net)}</em></span>}>
    {({ x, y, pas, i }) => donnees.map((d, j) => { const l = Math.min(26, pas * 0.62), h = Math.abs(y(d.net) - y(0)), r = Math.min(4, h), a = x(j) - l / 2, z = y(0), s = d.net < 0 ? 1 : -1; if (h < 0.5) return null;
      return <path key={d.mois} style={{ transformOrigin: `0 ${z}px` }} className={(d.net < 0 ? 'moins' : 'rec') + (i != null && i !== j ? ' pale' : '')} d={`M${a},${z}V${z + s * (h - r)}Q${a},${z + s * h} ${a + r},${z + s * h}H${a + l - r}Q${a + l},${z + s * h} ${a + l},${z + s * (h - r)}V${z}Z`} />; })}</Cadre>;
}
/** Barres horizontales : recettes au-dessus, dépenses en dessous, bénéfice écrit à droite. */
export function Comparaison({ lignes, onClic }) {
  const max = Math.max(1, ...lignes.flatMap((l) => [l.recettes, l.depenses]));
  return <><Legende l={[['rec', 'Recettes'], ['dep', 'Charges']]} /><ul className="compare">{lignes.map((l) => <li key={l.id}><button type="button" onClick={() => onClic(l.id)} title={`Recettes ${fcfa(l.recettes)}\nCharges ${fcfa(l.depenses)}`}>
    <span className="cn">{l.nom}{l.detail && <small>{l.detail}</small>}</span><span className="cbar"><i className="rec" style={{ width: (l.recettes / max) * 100 + '%' }} /><i className="dep" style={{ width: (l.depenses / max) * 100 + '%' }} /></span><span className={'cv' + (l.recettes < l.depenses ? ' neg' : '')}>{nombre(l.recettes - l.depenses)}</span></button></li>)}</ul></>;
}

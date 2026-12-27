import { useEffect, useRef, useState } from 'react';
import { auj, date, enDate, nombre } from '../lib/format.js';

const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Nombre qui glisse vers sa nouvelle valeur quand elle change. */
export function Compte({ v, f = nombre }) {
  const [n, sn] = useState(v), de = useRef(0);
  useEffect(() => {
    if (calme() || document.hidden) { de.current = v; sn(v); return; }
    const a = de.current, t0 = performance.now(); let r;
    const pas = (t) => { const k = Math.min(1, (t - t0) / 650), x = k === 1 ? v : Math.round(a + (v - a) * (1 - (1 - k) ** 4)); de.current = x; sn(x); if (k < 1) r = requestAnimationFrame(pas); };
    r = requestAnimationFrame(pas); return () => cancelAnimationFrame(r);
  }, [v]);
  return <span aria-label={f(v)}>{f(n)}</span>;
}

export const Camion = ({ roule }) => <svg className={'camion' + (roule ? ' roule' : '')} viewBox="0 0 250 78" aria-hidden="true">
  <g className="caisse"><rect x="2" y="6" width="166" height="48" rx="3" fill="#f7f7f4" /><rect x="2" y="44" width="166" height="10" fill="#b41e3c" /><text x="85" y="35" textAnchor="middle" fontSize="24" fontWeight="600" fill="#1b2f6e" fontFamily="Barlow Condensed, Arial Narrow, sans-serif">D.T TRANSPORT</text>
    <path d="M176 54V18q0-5 5-5h30q5 0 8 5l12 19q8 1 12 5 3 3 3 8v11h-70z" fill="#2f5fd0" /><path d="M199 20h11q3 0 5 3l9 14h-25z" fill="#cfe2ff" /><rect x="166" y="50" width="80" height="11" rx="2" fill="#1c2233" /><rect x="238" y="44" width="7" height="6" rx="2" fill="#ffe08a" /></g>
  <rect x="8" y="54" width="160" height="6" fill="#1c2233" />{[26, 48, 128, 150, 188, 226].map((x) => <g key={x} transform={`translate(${x} 65)`}><g className="roue"><circle r="11" fill="#14171f" /><circle r="4.6" fill="#aab0bf" /><path d="M-4.6 0H4.6M0-4.6V4.6" stroke="#5d6475" strokeWidth="1.6" /></g></g>)}</svg>;

const Baobab = ({ x, s = 1 }) => <g transform={`translate(${x} 100) scale(${s})`}><path d="M-9 0Q-7-26-9-40L-26-58M-3-40V-64M4-40L18-62M8-36L32-50M9 0Q7-26 8-40H-9" /><g className="feuille"><ellipse cx="-27" cy="-62" rx="15" ry="7" /><ellipse cx="-3" cy="-69" rx="17" ry="8" /><ellipse cx="21" cy="-66" rx="14" ry="7" /><ellipse cx="35" cy="-53" rx="11" ry="5" /></g></g>;
const Case = ({ x }) => <g className="case" transform={`translate(${x} 100)`}><rect x="-14" y="-18" width="28" height="18" /><path d="M-20-17L0-38 20-17z" className="toit" /><rect x="-4" y="-11" width="8" height="11" className="porte-c" /></g>;
const Fond = () => <><Baobab x={90} s={0.9} /><Baobab x={420} s={1.15} /><Case x={560} /><Case x={606} /><Baobab x={860} s={0.75} /><Case x={1010} /></>;

/** Paysage de la route. Le camion ne roule que si au moins un camion est en voyage ; le ciel suit l'heure. */
export function Scene({ roule, children, className = '' }) {
  const h = new Date().getHours(), ciel = h >= 6 && h < 17 ? 'jour' : h >= 17 && h < 19 ? 'soir' : 'nuit';
  return <div className={`scene ${ciel} ${roule ? 'roule' : ''} ${className}`}><div className="astre" />
    <svg className="couche collines" viewBox="0 0 2400 80" preserveAspectRatio="none" aria-hidden="true">{[0, 1200].map((x) => <path key={x} transform={`translate(${x})`} d="M0 80V52Q110 20 230 44T470 40Q600 6 740 38T980 46Q1100 28 1200 52V80z" />)}</svg>
    <svg className="couche arbres" viewBox="0 0 2400 100" aria-hidden="true"><Fond /><g transform="translate(1200)"><Fond /></g></svg>
    <div className="terre" /><div className="chaussee"><i /></div><Camion roule={roule} /><div className="devant">{children}</div></div>;
}

/** Part du voyage déjà écoulée, d'après les dates seulement (aucun suivi GPS). */
export function avancement(m) {
  if (m.statut === 'Terminé') return 1; if (m.statut !== 'En cours') return 0;
  const a = +enDate(m.date_depart), b = +enDate(m.date_arrivee_prevue), n = +enDate(auj());
  return Math.max(0.06, Math.min(0.94, (n - a + 432e5) / (b - a + 864e5)));
}
export function Trajet({ m }) {
  const p = avancement(m), [x, sx] = useState(0); useEffect(() => { const r = requestAnimationFrame(() => sx(p)); return () => cancelAnimationFrame(r); }, [p]);
  return <div className={'trajet' + (m.retard ? ' tard' : '') + (m.statut === 'Annulé' ? ' annule' : '')}><div className="villes"><b>{m.lieu_chargement}</b><b>{m.destination}</b></div>
    <div className="voie"><span className="mobile" style={{ transform: `translateX(${x * 100}%)` }}><i /><Camion /></span></div>
    <div className="villes"><small>{date(m.date_depart)}</small><small>{date(m.date_arrivee_reelle || m.date_arrivee_prevue)}</small></div></div>;
}

const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
export const nombre = (n) => nf.format(n || 0).replace(/\u202f/g, '\u00a0').replace('-', '−');
export const fcfa = (n) => nombre(n) + '\u00a0FCFA';
/** Forme courte pour les axes et les tuiles : 1,2 M / 850 k */
export const court = (n) => {
  const a = Math.abs(n), s = n < 0 ? '−' : '';
  const d = (x) => x.toLocaleString('fr-FR', { maximumFractionDigits: x < 10 ? 1 : 0 });
  return s + (a >= 1e9 ? d(a / 1e9) + '\u00a0Md' : a >= 1e6 ? d(a / 1e6) + '\u00a0M' : a >= 1e3 ? d(a / 1e3) + '\u00a0k' : String(a));
};
const p2 = (x) => String(x).padStart(2, '0');
export const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const auj = () => iso(new Date());
export const enDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const plusJours = (s, n) => { const d = enDate(s); d.setDate(d.getDate() + n); return iso(d); };
export const date = (s) => (s ? s.slice(0, 10).split('-').reverse().join('/') : '');
export const dateHeure = (s) => new Date(s).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
export const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MC = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const moisCourt = (k) => MC[+k.slice(5, 7) - 1];
export const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Période d'un rapport : { du, au, libelle } bornes incluses ; null = depuis le début. */
export function periode(type, ref = auj()) {
  const d = enDate(ref), y = d.getFullYear(), m = d.getMonth();
  if (type === 'jour') return { du: ref, au: ref, libelle: 'Journée du ' + date(ref) };
  if (type === 'semaine') {
    const du = plusJours(ref, -((d.getDay() + 6) % 7)), au = plusJours(du, 6);
    return { du, au, libelle: `Semaine du ${date(du)} au ${date(au)}` };
  }
  if (type === 'mois') return { du: iso(new Date(y, m, 1)), au: iso(new Date(y, m + 1, 0)), libelle: MOIS[m][0].toUpperCase() + MOIS[m].slice(1) + ' ' + y };
  if (type === 'annee') return { du: `${y}-01-01`, au: `${y}-12-31`, libelle: 'Année ' + y };
  return { du: null, au: null, libelle: 'Depuis le début' };
}
export function decaler(type, ref, sens) {
  if (type === 'jour') return plusJours(ref, sens);
  if (type === 'semaine') return plusJours(ref, 7 * sens);
  const d = enDate(ref);
  return iso(type === 'mois' ? new Date(d.getFullYear(), d.getMonth() + sens, 1) : new Date(d.getFullYear() + sens, 0, 1));
}
export const dans = (d, p) => !!d && (!p?.du || d >= p.du) && (!p?.au || d <= p.au);

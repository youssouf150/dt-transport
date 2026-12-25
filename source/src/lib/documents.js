/** Fabrication des PDF et des fichiers Excel. */
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import writeXlsxFile from 'write-excel-file/browser';
import { auj, date, enDate, fcfa, nombre } from './format.js';
import { nomClient, total } from './rapports.js';

const BLEU = [31, 58, 138], ROUGE = [180, 30, 60], ENCRE = [24, 28, 40], GRIS = [105, 112, 128];
// Les polices standard d'un PDF ne connaissent ni les espaces fines ni les lettres bambara.
const tx = (s) => String(s ?? '').replace(/[\u202f\u00a0]/g, ' ').replace(/−/g, '-').replace(/→/g, '-').replace(/ɛ/g, 'è').replace(/Ɛ/g, 'È').replace(/ɔ/g, 'o').replace(/Ɔ/g, 'O').replace(/ŋ/g, 'n').replace(/ɲ/g, 'gn');
const val = (col, l) => { const v = col.v(l); return v == null || v === '' ? '' : col.f === 'fcfa' || col.f === 'n' ? nombre(v) : col.f === 'date' ? date(v) : v; };
const propre = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._ -]+/g, ' ').replace(/ +/g, '-');

function logo(doc, ent, x, y, lmax, hmax) {
  if (!ent.logo) return 0;
  try {
    const p = doc.getImageProperties(ent.logo), k = Math.min(lmax / p.width, hmax / p.height);
    doc.addImage(ent.logo, p.fileType, x, y + (hmax - p.height * k) / 2, p.width * k, p.height * k);
    return p.width * k + 5;
  } catch { return 0; }
}
function entete(doc, ent) {
  const L = doc.internal.pageSize.getWidth(), x = 14 + logo(doc, ent, 14, 11, 34, 19);
  doc.setTextColor(...BLEU).setFont('helvetica', 'bold').setFontSize(17).text(tx(ent.nom.toUpperCase()), x, 18);
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...GRIS);
  doc.text(tx(ent.activite), x, 23);
  doc.text(tx([ent.adresse, ent.telephone && 'Tél. ' + ent.telephone, ent.email].filter(Boolean).join('  ·  ')), x, 27.5);
  doc.setDrawColor(...BLEU).setLineWidth(0.7).line(14, 33, L - 14, 33);
}
function pieds(doc, ent) {
  const n = doc.getNumberOfPages(), L = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i).setFont('helvetica', 'normal').setFontSize(8).setTextColor(...GRIS);
    if (ent.mentions) doc.text(tx(ent.mentions), 14, H - 8, { maxWidth: L - 60 });
    doc.text(`Édité le ${date(auj())}   ${i}/${n}`, L - 14, H - 8, { align: 'right' });
  }
}
const fini = (doc, nom) => ({ nom: propre(nom) + '.pdf', blob: doc.output('blob'), pdf: true });

/** Tableau quelconque : rapport ou sélection d'un module. */
export function pdfTableau(ent, { titre, sousTitre, colonnes, lignes, sansTotal }) {
  const doc = new jsPDF({ orientation: colonnes.length > 7 ? 'landscape' : 'portrait' });
  entete(doc, ent);
  doc.setTextColor(...ENCRE).setFont('helvetica', 'bold').setFontSize(14).text(tx(titre), 14, 42);
  doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(...GRIS).text(tx([sousTitre, 'Montants en FCFA'].filter(Boolean).join('  ·  ')), 14, 47.5);
  const droite = (c) => (c.f === 'fcfa' || c.f === 'n' ? 'right' : 'left');
  const avecTotal = !sansTotal && lignes.length > 0 && colonnes.some((c) => c.tot);
  autoTable(doc, {
    startY: 52, margin: { left: 14, right: 14, bottom: 16 },
    head: [colonnes.map((c) => ({ content: tx(c.t), styles: { halign: droite(c) } }))],
    body: lignes.length ? lignes.map((l) => colonnes.map((c) => ({ content: tx(val(c, l)), styles: { halign: droite(c), fontStyle: l.fort ? 'bold' : 'normal', cellWidth: c.f ? 'wrap' : 'auto' } }))) : [[{ content: 'Aucune donnée sur cette période', colSpan: colonnes.length }]],
    foot: avecTotal ? [colonnes.map((c, i) => ({ content: c.tot ? nombre(total(c, lignes)).replace(/−/, '-').replace(/\u00a0/g, ' ') : i === 0 ? `Total (${lignes.length})` : '', styles: { halign: droite(c) } }))] : [],
    showFoot: 'lastPage', theme: 'plain',
    styles: { font: 'helvetica', fontSize: colonnes.length > 11 ? 7 : 8.5, textColor: ENCRE, cellPadding: 1.8, lineColor: [215, 219, 230], lineWidth: { bottom: 0.15 } },
    headStyles: { fillColor: BLEU, textColor: 255, fontStyle: 'bold' }, footStyles: { fillColor: [232, 236, 247], fontStyle: 'bold' },
  });
  pieds(doc, ent);
  return fini(doc, `${titre} ${auj()}`);
}

/** Feuille de route, sur le modèle du carnet papier : une page par mission.
 *  Le gestionnaire n'a pas accès aux paiements : l'avance et le reliquat restent à remplir à la main. */
export function pdfFiches(ent, missions, finances) {
  const doc = new jsPDF();
  missions.forEach((m, i) => {
    if (i) doc.addPage();
    doc.setDrawColor(...BLEU).setLineWidth(0.6).roundedRect(12, 12, 186, 32, 2, 2);
    const l = logo(doc, ent, 16, 15, 34, 26), cx = l ? 105 + l / 2 : 105, nom = tx(ent.nom.toUpperCase());
    doc.setTextColor(...BLEU).setFont('helvetica', 'bold').setFontSize(28);
    const large = doc.getTextWidth(nom), place = 170 - 2 * (l ? l / 2 : 0); if (large > place) doc.setFontSize((28 * place) / large);
    doc.text(nom, cx, 29, { align: 'center' });
    doc.setFontSize(10.5).text(tx([ent.activite, ent.telephone].filter(Boolean).join('  ·  ')), cx, 38, { align: 'center' });
    doc.setFontSize(20).text('FEUILLE DE ROUTE', 16, 57);
    doc.setTextColor(...ROUGE).setFontSize(14).text(`N° ${m.numero}`, 194, 57, { align: 'right' });
    doc.setDrawColor(...BLEU).roundedRect(12, 63, 186, 180, 2, 2);
    const av = m.paiements.filter((p) => m.statut !== 'Terminé' || p.date < m.date_arrivee_reelle).reduce((a, p) => a + p.montant, 0);
    const D = m.destination.toUpperCase();
    const F = [['DATE DE DÉPART', date(m.date_depart)], ['ARRIVÉE PRÉVUE', date(m.date_arrivee_prevue)], ['CLIENT', `${nomClient(m.client)}${m.client?.telephone ? '   ·   ' + m.client.telephone : ''}`],
      ['MARCHANDISE', m.marchandise], ['QUANTITÉ / TONNAGE', m.quantite], ['CHARGEMENT', m.lieu_chargement.toUpperCase()], ['DESTINATION', D],
      ['MONTANT TRANSPORT', fcfa(m.montant)], ['AVANCE AU CHARGEMENT', finances ? fcfa(av) : ''], ['RELIQUAT À L’ARRIVÉE', finances ? fcfa(m.montant - av) : ''],
      ['NOM DU CHAUFFEUR', `${m.chauffeur?.nom || ''}   ·   ${m.chauffeur?.telephone || ''}`], ['NUMÉRO CAMION', m.camion?.immatriculation], ['CONTACT FRONTIÈRE', ''], ['CONTACT DESTINATION', ''], ['OBSERVATIONS', m.observations]];
    F.forEach(([k, v], j) => {
      const y = 73.5 + j * 11.7;
      doc.setTextColor(...BLEU).setFont('helvetica', 'bold').setFontSize(10.5).text(tx(k) + ' :', 17, y);
      doc.setFont('helvetica', 'normal').setFontSize(12).setTextColor(...ENCRE).text(doc.splitTextToSize(tx(v), 118)[0] || '', 74, y - 0.5);
      doc.setDrawColor(140).setLineWidth(0.2).setLineDashPattern([0.6, 1], 0).line(17, y + 2, 193, y + 2).setLineDashPattern([], 0);
    });
    doc.setTextColor(...BLEU).setFont('helvetica', 'bolditalic').setFontSize(11.5);
    doc.text('Signature Transporteur', 16, 252); doc.text('Signature Agent Transit', 194, 252, { align: 'right' });
  });
  return fini(doc, missions.length === 1 ? `Feuille-de-route ${missions[0].numero}` : `Feuilles-de-route ${auj()}`);
}

const bloc = (doc, titre, lignes, x, y) => {
  doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...GRIS).text(tx(titre), x, y);
  doc.setTextColor(...ENCRE).setFontSize(11.5).text(tx(lignes[0]), x, y + 6);
  doc.setFont('helvetica', 'normal').setFontSize(10).text(lignes.slice(1).filter(Boolean).map(tx), x, y + 11.5);
};

export function pdfFacture(ent, m) {
  const doc = new jsPDF(); entete(doc, ent);
  doc.setTextColor(...BLEU).setFont('helvetica', 'bold').setFontSize(22).text('FACTURE', 14, 47);
  doc.setTextColor(...ROUGE).setFontSize(13).text('N° ' + m.numero.replace('M-', 'F-'), 196, 47, { align: 'right' });
  bloc(doc, 'Facturé à', [nomClient(m.client), m.client?.telephone, m.client?.adresse], 14, 58);
  bloc(doc, 'Transport', [`Mission ${m.numero}`, `Départ : ${date(m.date_depart)}`, `Arrivée : ${m.date_arrivee_reelle ? date(m.date_arrivee_reelle) : date(m.date_arrivee_prevue) + ' (prévue)'}`, `Camion : ${m.camion?.immatriculation ?? ''}`], 120, 58);
  autoTable(doc, { startY: 86, margin: { left: 14, right: 14 }, theme: 'plain', styles: { fontSize: 10.5, textColor: ENCRE, cellPadding: 3, lineColor: [215, 219, 230], lineWidth: { bottom: 0.15 } }, headStyles: { fillColor: BLEU, textColor: 255 },
    head: [['Désignation', 'Quantité', { content: 'Montant (FCFA)', styles: { halign: 'right' } }]],
    body: [[tx(`Transport de ${m.marchandise}\n${m.lieu_chargement} - ${m.destination}`), tx(m.quantite || ''), { content: tx(nombre(m.facture)), styles: { halign: 'right' } }]] });
  let y = doc.lastAutoTable.finalY + 10;
  const L = (k, v, fort) => { doc.setFont('helvetica', fort ? 'bold' : 'normal').setFontSize(fort ? 13 : 11).setTextColor(...(fort ? BLEU : ENCRE)).text(k, 118, y).text(tx(fcfa(v)), 193, y, { align: 'right' }); y += 8; };
  L('Total facturé', m.facture); L('Déjà payé', m.encaisse); doc.setDrawColor(...BLEU).setLineWidth(0.4).line(118, y - 4, 196, y - 4); y += 3; L('Reste à payer', m.solde, true);
  if (m.paiements.length) autoTable(doc, { startY: y + 6, margin: { left: 14, right: 14 }, theme: 'plain', styles: { fontSize: 9.5, textColor: ENCRE, lineColor: [215, 219, 230], lineWidth: { bottom: 0.15 } }, headStyles: { textColor: GRIS },
    head: [['Paiements reçus', 'Date', 'Mode', 'Référence', { content: 'Montant', styles: { halign: 'right' } }]], body: m.paiements.map((p) => [p.numero, date(p.date), p.mode, tx(p.reference), { content: tx(nombre(p.montant)), styles: { halign: 'right' } }]) });
  const fin = (m.paiements.length ? doc.lastAutoTable.finalY : y) + 22;
  if (fin > 262) doc.addPage();
  doc.setFont('helvetica', 'bolditalic').setFontSize(11).setTextColor(...BLEU).text('Signature et cachet', 194, fin > 262 ? 30 : fin, { align: 'right' });
  pieds(doc, ent); return fini(doc, `Facture ${m.numero.replace('M-', 'F-')} ${nomClient(m.client)}`);
}

export function pdfRecu(ent, p) {
  const doc = new jsPDF({ format: 'a5', orientation: 'landscape' }), m = p.mission; entete(doc, ent);
  // Reste à payer juste après CE paiement, même si d'autres ont suivi.
  const i = m.paiements.findIndex((x) => x.id === p.id), verse = m.paiements.slice(0, i + 1).reduce((a, x) => a + x.montant, 0);
  doc.setTextColor(...BLEU).setFont('helvetica', 'bold').setFontSize(18).text('REÇU DE PAIEMENT', 14, 45);
  doc.setTextColor(...ROUGE).setFontSize(13).text('N° ' + p.numero, 196, 45, { align: 'right' });
  const F = [['Reçu de', nomClient(p.client)], ['La somme de', fcfa(p.montant)], ['Pour', `Mission ${m.numero}, ${m.lieu_chargement} - ${m.destination}`], ['Date et mode', `${date(p.date)}, ${p.mode}${p.reference ? ' (réf. ' + p.reference + ')' : ''}`], ['Total du transport', fcfa(m.facture)], ['Reste à payer', fcfa(m.facture - verse)]];
  F.forEach(([k, v], j) => {
    const y = 57 + j * 10;
    doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...BLEU).text(k, 14, y);
    doc.setFont('helvetica', j === 1 || j === 5 ? 'bold' : 'normal').setFontSize(j === 1 ? 14 : 11.5).setTextColor(...ENCRE).text(doc.splitTextToSize(tx(v), 135)[0], 58, y);
    doc.setDrawColor(140).setLineWidth(0.2).setLineDashPattern([0.6, 1], 0).line(14, y + 2.4, 196, y + 2.4).setLineDashPattern([], 0);
  });
  doc.setFont('helvetica', 'bolditalic').setFontSize(11).setTextColor(...BLEU).text('Le client', 14, 121).text('Signature et cachet', 196, 121, { align: 'right' });
  pieds(doc, ent); return fini(doc, `Recu ${p.numero}`);
}

export async function excelTableau(ent, { titre, sousTitre, colonnes, lignes, sansTotal }) {
  const cel = (c, v, plus = {}) => {
    if (v == null || v === '') return { value: '', type: String, ...plus };
    if (c.f === 'fcfa' || c.f === 'n') return { value: v, type: Number, format: '#,##0', align: 'right', ...plus };
    if (c.f === 'date') { const d = enDate(v); return { value: new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), type: Date, format: 'dd/mm/yyyy', ...plus }; }
    return { value: String(v), type: String, ...plus };
  };
  const data = [
    [{ value: `${ent.nom} : ${titre}`, type: String, fontWeight: 'bold', fontSize: 14 }], [{ value: [sousTitre, 'Montants en FCFA', 'Édité le ' + date(auj())].filter(Boolean).join(' · '), type: String, textColor: '#69707f' }], [],
    colonnes.map((c) => ({ value: c.t, type: String, fontWeight: 'bold', backgroundColor: '#1f3a8a', textColor: '#ffffff', align: c.f === 'fcfa' || c.f === 'n' ? 'right' : 'left' })),
    ...lignes.map((l) => colonnes.map((c) => cel(c, c.v(l), l.fort ? { fontWeight: 'bold' } : {}))),
  ];
  if (!sansTotal && lignes.length && colonnes.some((c) => c.tot)) data.push(colonnes.map((c, i) => (c.tot ? cel(c, total(c, lignes), { fontWeight: 'bold', backgroundColor: '#e8ecf7' }) : { value: i ? '' : 'Total', type: String, fontWeight: 'bold', backgroundColor: '#e8ecf7' })));
  const columns = colonnes.map((c) => ({ width: Math.min(44, Math.max(12, c.t.length + 3, ...lignes.slice(0, 200).map((l) => String(val(c, l)).length + 3))) }));
  const blob = await writeXlsxFile(data, { columns, sheet: titre.slice(0, 31), stickyRowsCount: 4 }).toBlob();
  return { nom: propre(`${titre} ${auj()}`) + '.xlsx', blob };
}

/** Remet le fichier à l'utilisateur, selon l'endroit où tourne l'application. */
export async function remettre({ nom, blob }) {
  if (window.claude?.use) {
    const d = await window.claude.use('downloads');
    if (!d) throw new Error('Le téléchargement n’est pas disponible ici.');
    try { await d.save({ filename: nom, data: await blob.arrayBuffer() }); } catch (e) { if (e?.code !== 'declined') throw new Error('Le fichier n’a pas pu être enregistré.'); }
    return;
  }
  const f = new File([blob], nom, { type: blob.type });
  if (navigator.maxTouchPoints > 1 && navigator.canShare?.({ files: [f] })) {   // iPhone, iPad, Android : feuille de partage
    try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
export const peutImprimer = () => !window.claude?.use && !(navigator.maxTouchPoints > 1);
export function imprimer({ blob }) {
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;right:0;bottom:0'; f.src = URL.createObjectURL(blob);
  f.onload = () => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => { URL.revokeObjectURL(f.src); f.remove(); }, 120000); };
  document.body.append(f);
}
/** Réduit une photo (justificatif, logo) avant de l'enregistrer. */
export async function reduireImage(fichier, cote, max, png) {
  const url = URL.createObjectURL(fichier);
  try {
    const img = await new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => non(new Error('Cette image ne peut pas être lue. Utilisez une photo JPEG ou PNG.')); i.src = url; });
    for (let c = cote; c > 100; c *= 0.75) {
      const k = Math.min(1, c / Math.max(img.width, img.height)), cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      const s = png ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.72); if (s.length < max) return s;
    }
    throw new Error('Cette image est trop lourde.');
  } finally { URL.revokeObjectURL(url); }
}

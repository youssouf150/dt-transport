import { ArrowDownToLine, ArrowUpFromLine, Banknote, BedDouble, Building2, Camera, ChartColumn, CheckCheck, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, CircleEllipsis, CircleX, ClipboardList, Clock3, Ellipsis, FileText, Forklift, Fuel, HandCoins, History, Landmark, LayoutDashboard, ListChecks, LogOut, Menu, PackageOpen, Pencil, Play, Plus, Printer, Receipt, RefreshCw, Route, Search, Settings, Smartphone, SquarePen, Trash2, TrafficCone, TriangleAlert, Truck, UserRound, UsersRound, Utensils, Wallet, Wrench, X, Droplets, FileSpreadsheet, Download, CalendarDays, Flag } from 'lucide-react';

const N = {
  tableau: LayoutDashboard, missions: Route, camions: Truck, chauffeurs: UserRound, clients: Building2, recettes: ArrowDownToLine, depenses: ArrowUpFromLine, rapports: ChartColumn, utilisateurs: UsersRound, historique: History, parametres: Settings,
  plus: Plus, x: X, menu: Menu, cherche: Search, gauche: ChevronLeft, droite: ChevronRight, alerte: TriangleAlert, image: Camera, recharge: RefreshCw, sortie: LogOut, ok: CircleCheck, non: CircleAlert, choisir: ListChecks, vide: PackageOpen, modifier: Pencil, supprimer: Trash2, imprimer: Printer, partir: Play, arrivee: Flag, pdf: FileText, excel: FileSpreadsheet, telecharger: Download, date: CalendarDays, retard: Clock3, creances: HandCoins, facture: ClipboardList, annuler: CircleX, compte: Wallet,
  // catégories de dépenses
  'Carburant': Fuel, 'Péage': TrafficCone, 'Frais de route': Route, 'Nourriture du chauffeur': Utensils, 'Hébergement': BedDouble, 'Réparation': Wrench, 'Entretien': Droplets, 'Chargement et déchargement': Forklift, 'Frais administratifs': FileText, 'Autres dépenses': Ellipsis,
  // modes de paiement
  'Espèces': Banknote, 'Virement': Landmark, 'Mobile Money': Smartphone, 'Chèque': SquarePen, 'Autre': CircleEllipsis,
  // comptes des chauffeurs
  'Rémunération': Wallet, 'Avance': HandCoins, 'Paiement': CheckCheck, 'Frais de mission': Receipt,
};
export const Icone = ({ n, t = 20 }) => { const I = N[n] || CircleEllipsis; return <I className="ic" size={t} strokeWidth={1.9} aria-hidden="true" />; };
/** Icône dans un carré teinté ; le ton indique un état, jamais une simple décoration. */
export const Pastille = ({ n, ton = '', t = 20 }) => <span className={'pastille ' + ton}><Icone n={n} t={t} /></span>;
export const Initiales = ({ nom }) => <span className="pastille init" aria-hidden="true">{String(nom || '?').split(/\s+/).filter((x) => /^[\p{L}\d]/u.test(x)).slice(0, 2).map((x) => x[0].toUpperCase()).join('') || '?'}</span>;

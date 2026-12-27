import { useState } from 'react';
import { messageErreur } from '../lib/donnees.js';
import { Champ } from '../ui/ui.jsx';
import { Scene } from '../ui/route.jsx';

export const Porte = ({ children }) => <main className="porte"><Scene roule /><div className="carte-porte"><p className="marque">D.T TRANSPORT<small>Transport - Logistique</small></p>{children}</div></main>;
const T = { entrer: ['Connexion', 'Se connecter'], creer: ['Créer un compte', 'Créer mon compte'], oubli: ['Mot de passe oublié', 'Recevoir le lien'], nouveau: ['Nouveau mot de passe', 'Enregistrer'] };
export function Connexion({ sb, recuperation, onFini }) {
  const [mode, sMode] = useState(recuperation ? 'nouveau' : 'entrer'), [f, sf] = useState({ nom: '', email: '', mdp: '' }), [e, se] = useState(''), [info, sInfo] = useState(''), [occ, sOcc] = useState(false);
  const va = (m) => { sMode(m); se(''); sInfo(''); };
  const envoyer = async (ev) => {
    ev.preventDefault(); se(''); sInfo(''); const email = f.email.trim();
    if (mode === 'creer' && !f.nom.trim()) return se('Indiquez votre nom.');
    if ((mode === 'creer' || mode === 'nouveau') && f.mdp.length < 8) return se('Mot de passe : au moins 8 caractères.');
    sOcc(true);
    try {
      const vers = location.origin + location.pathname;
      const { data, error } = mode === 'entrer' ? await sb.auth.signInWithPassword({ email, password: f.mdp }) : mode === 'creer' ? await sb.auth.signUp({ email, password: f.mdp, options: { data: { nom: f.nom.trim() }, emailRedirectTo: vers } }) : mode === 'oubli' ? await sb.auth.resetPasswordForEmail(email, { redirectTo: vers }) : await sb.auth.updateUser({ password: f.mdp });
      if (error) throw error;
      if (mode === 'oubli') sInfo('Si un compte existe avec cet e-mail, un lien vient d’être envoyé.');
      if (mode === 'creer' && !data.session) { sMode('entrer'); sInfo('Compte créé. Ouvrez l’e-mail reçu pour le confirmer, puis connectez-vous.'); }
      if (mode === 'nouveau') onFini();
    } catch (er) { se(messageErreur(er)); } finally { sOcc(false); }
  };
  const champ = (k, l, p) => <Champ l={l}>{(id) => <input id={id} required value={f[k]} onChange={(x) => sf({ ...f, [k]: x.target.value })} {...p} />}</Champ>;
  return <Porte><h1>{T[mode][0]}</h1><form onSubmit={envoyer}>{mode === 'creer' && champ('nom', 'Nom et prénom', { autoComplete: 'name' })}{mode !== 'nouveau' && champ('email', 'E-mail', { type: 'email', autoComplete: 'username' })}{mode !== 'oubli' && champ('mdp', mode === 'nouveau' ? 'Nouveau mot de passe' : 'Mot de passe', { type: 'password', autoComplete: mode === 'entrer' ? 'current-password' : 'new-password' })}
    {e && <p className="msg" role="alert">{e}</p>}{info && <p className="info" role="status">{info}</p>}<button className="btn plein" disabled={occ}>{occ ? 'Un instant…' : T[mode][1]}</button></form>
    {mode !== 'nouveau' && <p className="liens">{mode === 'entrer' ? <><button type="button" className="lien" onClick={() => va('creer')}>Créer un compte</button><button type="button" className="lien" onClick={() => va('oubli')}>Mot de passe oublié</button></> : <button type="button" className="lien" onClick={() => va('entrer')}>Retour à la connexion</button>}</p>}</Porte>;
}

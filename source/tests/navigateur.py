# Parcours complet dans un vrai navigateur : comptes, mission, dépense, paiement, documents.
from playwright.sync_api import sync_playwright, expect
import re, sys
V='/tmp/vues/'
with sync_playwright() as p:
    b=p.chromium.launch(); errs=[]
    def page(url,w=1360,h=900,**k):
        c=b.new_context(viewport={'width':w,'height':h},locale='fr-FR',timezone_id='Africa/Bamako',accept_downloads=True,**k); q=c.new_page()
        q.on('pageerror',lambda e:errs.append(str(e))); q.on('console',lambda m:m.type=='error' and errs.append(m.text)); q.goto(url); return q
    champ=lambda q,l:q.get_by_role('dialog').last.get_by_label(l,exact=False).first
    btn=lambda q,n:q.get_by_role('button',name=n,exact=True)
    def compte(q,nom):
        btn(q,'Créer un compte').click(); q.get_by_label('Nom et prénom').fill(nom); q.get_by_label('E-mail').fill(nom.lower()+'@t.ml'); q.get_by_label('Mot de passe').fill('motdepasse'); btn(q,'Créer mon compte').click()
    a=page('http://localhost:8101/'); a.screenshot(path=V+'connexion.png'); compte(a,'Patron'); expect(a.get_by_role('heading',name='Tableau de bord')).to_be_visible(); a.screenshot(path=V+'vide.png')
    g=page('http://localhost:8101/'); compte(g,'Compta'); expect(g.get_by_text('Compte en attente')).to_be_visible()
    a.goto('http://localhost:8101/#utilisateurs'); a.reload(); a.get_by_label('Rôle de Compta').select_option('comptable'); expect(a.get_by_text('Accès mis à jour')).to_be_visible(); btn(a,'Activer').click(); expect(btn(a,'Activer')).to_have_count(0); a.screenshot(path=V+'utilisateurs.png')
    btn(g,'Vérifier').click(); expect(g.get_by_role('heading',name='Tableau de bord')).to_be_visible(); assert g.get_by_role('link',name='Utilisateurs').count()==0
    # mission complète avec création en cascade
    a.goto('http://localhost:8101/#missions'); btn(a,'Nouvelle mission').click(); d=a.get_by_role('dialog'); btn(a,'Enregistrer').click(); assert d.get_by_text('À remplir').count()>=5
    btn(a,'Ajouter un client').click(); champ(a,'Nom du client').fill('Client Test'); champ(a,'Téléphone').fill('70'); a.get_by_role('dialog').last.get_by_role('button',name='Enregistrer').click(); expect(a.get_by_role('dialog')).to_have_count(1)
    btn(a,'Ajouter un camion').click(); champ(a,'Numéro d’imm').fill('zz 99'); champ(a,'Nom ou').fill('Remorque T'); a.get_by_role('dialog').last.get_by_role('button',name='Enregistrer').click(); expect(a.get_by_role('dialog')).to_have_count(1)
    btn(a,'Ajouter un chauffeur').click(); champ(a,'Nom et').fill('Chauffeur T'); champ(a,'Téléphone').fill('71'); a.get_by_role('dialog').last.get_by_role('button',name='Enregistrer').click(); expect(a.get_by_role('dialog')).to_have_count(1)
    champ(a,'Lieu de').fill('Dakar'); champ(a,'Destination').fill('Bamako'); champ(a,'Nature').fill('Riz'); champ(a,'Montant').press_sequentially('2500000'); a.screenshot(path=V+'form.png'); btn(a,'Enregistrer').click(); expect(a.get_by_role('dialog')).to_have_count(0)
    a.get_by_role('row').nth(1).click(); btn(a,'Démarrer').click(); expect(a.get_by_role('dialog').get_by_text('En cours').first).to_be_visible(); btn(a,'Paiement').click(); champ(a,'Montant').press_sequentially('9000000'); btn(a,'Enregistrer').click(); expect(a.get_by_text('Dépasse le reste')).to_be_visible(); btn(a,'Tout le reste').click(); btn(a,'Enregistrer').click(); expect(a.get_by_role('dialog').get_by_text('Payé',exact=True)).to_be_visible()
    # la comptable ajoute une dépense avec photo
    g.goto('http://localhost:8101/#depenses'); btn(g,'Nouvelle dépense').click(); champ(g,'Montant').press_sequentially('700000'); btn(g,'Carburant').click(); champ(g,'Mission').select_option(index=1); g.locator('input[type=file]').set_input_files('public/icone-512.png'); g.wait_for_selector('.vignette'); btn(g,'Enregistrer').click(); expect(g.get_by_text('Dépense enregistrée')).to_be_visible(); g.get_by_role('row').nth(1).click(); expect(g.locator('img.justif')).to_be_visible()
    btn(a,'Argent de route').click(); champ(a,'Montant').press_sequentially('100000'); btn(a,'Enregistrer').click(); expect(a.get_by_role('dialog')).to_have_count(1); btn(a,'Clôturer').click(); btn(a,'Clôturer la mission').click(); expect(a.get_by_role('dialog').get_by_text('Terminé')).to_be_visible(); expect(a.get_by_role('dialog').get_by_text('1 700 000',exact=False)).to_be_visible(); a.screenshot(path=V+'mission.png')
    # l'autre compte est rattrapé : réseau coupé = lecture seule
    a.keyboard.press('Escape'); a.goto('http://localhost:8101/#tableau'); a.wait_for_timeout(300); a.screenshot(path=V+'base.png'); a.context.route('**/rest/v1/**',lambda r:r.abort()); a.evaluate("dispatchEvent(new Event('online'))"); expect(a.get_by_text('en lecture seule')).to_be_visible(timeout=20000); a.context.unroute('**/rest/v1/**')
    a.goto('http://localhost:8101/#historique'); a.reload(); expect(a.locator('.journal li').first).to_be_visible(); a.screenshot(path=V+'historique.png')
    n_reseau=[e for e in errs if 'ERR_FAILED' not in e and 'Failed to load' not in e]; print('ERREURS base',n_reseau); errs.clear()
    # mode essai : captures et documents
    e=page('http://localhost:8102/'); e.wait_for_timeout(1500); e.screenshot(path=V+'accueil.png',full_page=True)
    def doc(q,n): q.get_by_role('dialog',name=re.compile('prêt')).wait_for(); 
    def tele(q,nom):
        with q.expect_download() as x: btn(q,'Télécharger').click()
        x.value.save_as(V+nom)
    e.goto('http://localhost:8102/#missions'); e.wait_for_timeout(200); e.screenshot(path=V+'missions.png'); btn(e,'PDF').click(); tele(e,'missions.pdf'); btn(e,'Excel').click(); tele(e,'missions.xlsx')
    e.get_by_role('row').nth(6).click(); btn(e,'Feuille de route').click(); tele(e,'fiche.pdf'); btn(e,'Facture').click(); tele(e,'facture.pdf'); e.screenshot(path=V+'panneau.png'); e.keyboard.press('Escape')
    e.goto('http://localhost:8102/#recettes'); e.get_by_role('row').nth(1).click(); btn(e,'Reçu de paiement').click(); tele(e,'recu.pdf'); e.keyboard.press('Escape')
    e.goto('http://localhost:8102/#rapports'); btn(e,'Année').click(); btn(e,'PDF').first.click(); tele(e,'financier.pdf'); e.screenshot(path=V+'rapports.png',full_page=True); btn(e,'Par camion').click(); btn(e,'Excel').first.click(); tele(e,'camions.xlsx')
    e.goto('http://localhost:8102/#chauffeurs'); e.get_by_label('Voir comme').select_option('gestionnaire'); e.goto('http://localhost:8102/#depenses'); assert btn(e,'Nouvelle dépense').count()==0; e.get_by_role('row').nth(1).click(); assert btn(e,'Modifier').count()==0; e.keyboard.press('Escape'); e.goto('http://localhost:8102/#tableau'); e.screenshot(path=V+'gestionnaire.png')
    n=page('http://localhost:8102/',color_scheme='dark'); n.wait_for_timeout(1400); n.screenshot(path=V+'nuit.png')
    m=page('http://localhost:8102/',390,844,has_touch=True,is_mobile=True)
    for k in ['tableau','missions','camions','chauffeurs','clients','recettes','depenses','rapports','utilisateurs','historique','parametres']:
        m.goto('http://localhost:8102/#'+k); m.wait_for_timeout(1000 if k=='tableau' else 400); w=m.evaluate('document.documentElement.scrollWidth'); 
        if w>390: print('DÉBORDE',k,w)
        m.screenshot(path=V+f'm-{k}.png')
    m.goto('http://localhost:8102/#tableau'); m.wait_for_timeout(900); m.screenshot(path=V+'m-haut.png'); btn(m,'Ajouter').click(); m.wait_for_timeout(400); m.screenshot(path=V+'m-ajout.png'); btn(m,'Dépense').last.click(); m.wait_for_timeout(500); m.screenshot(path=V+'m-depense.png'); m.keyboard.press('Escape'); m.wait_for_timeout(300); m.get_by_role('button',name='Ouvrir le menu').click(); m.wait_for_timeout(300); m.screenshot(path=V+'m-menu.png'); m.locator('aside').get_by_role('link',name='Missions').click(); btn(m,'Nouvelle mission').click(); m.wait_for_timeout(200); m.screenshot(path=V+'m-form.png'); m.keyboard.press('Escape'); m.locator('.cartes li>button').nth(1).click(); m.wait_for_timeout(1200); m.screenshot(path=V+'m-fiche.png')
    print('ERREURS essai',errs); b.close(); print('PARCOURS OK')

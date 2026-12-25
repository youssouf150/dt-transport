# D.T Transport

Gestion de transport routier : missions, camions, chauffeurs, clients, recettes, dépenses, rapports.

- `index.html`, `config.js`, `sw.js`… : l'application en ligne (GitHub Pages, branche `main`, dossier racine)
- `config.js` : adresse et clé **publique** de la base. Vide = mode essai. Ne jamais y mettre la clé secrète.
- `base/schema.sql` : à exécuter une seule fois dans Supabase, SQL Editor
- `source/` : le code, à reconstruire avec `npm install` puis `npx vite build`
- `Guide-D.T-Transport.pdf` : installation et fonctionnement

# Tests
1. `npm install`, puis `npx vitest run tests/calculs.test.js` : calculs et règles, sans base.
2. `tests/base.sh` (PostgreSQL 16 et PostgREST dans /tmp/pgr) puis `npx vitest run` : le code réel contre une vraie base, avec les trois rôles.
3. `tests/navigateur.py` : parcours complet dans Chromium (Playwright), site servi sur les ports 8101 (relié à la base) et 8102 (mode essai), `node tests/faux-supabase.mjs 3066` lancé.

Construire l'application : `npx vite build` (résultat dans `dist/`).

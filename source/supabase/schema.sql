-- ============================================================================
--  D.T TRANSPORT : base de données (PostgreSQL / Supabase)
--  À coller UNE FOIS dans Supabase > SQL Editor > New query > Run.
--
--  clients ──< missions >── camions
--                 │ └────── chauffeurs ──< mouvements_chauffeur
--                 ├──< paiements
--                 └──< depenses >── camions ;  depenses ──1 justificatifs
-- ============================================================================
create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;
set search_path = public, extensions;

-- ---------- Utilisateurs et rôles -------------------------------------------
create table profils (
  id      uuid primary key references auth.users(id) on delete cascade,
  nom     text not null,
  email   text not null,
  role    text not null default 'gestionnaire' check (role in ('admin','gestionnaire','comptable')),
  actif   boolean not null default false,
  cree_le timestamptz not null default now()
);

create function mon_role() returns text language sql stable security definer set search_path = public as
$$ select role from profils where id = auth.uid() and actif $$;

-- Le premier compte créé devient administrateur ; les suivants attendent son accord.
create function nouveau_compte() returns trigger language plpgsql security definer set search_path = public as $$
declare premier boolean;
begin
  perform pg_advisory_xact_lock(7261);
  premier := not exists (select 1 from profils);
  insert into profils (id, nom, email, role, actif)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data->>'nom'), ''), split_part(new.email, '@', 1)), new.email,
          case when premier then 'admin' else 'gestionnaire' end, premier);
  return new;
end $$;
create trigger dt_nouveau_compte after insert on auth.users for each row execute function nouveau_compte();

create function garder_un_admin() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(7261);
  new.id := old.id; new.email := old.email; new.cree_le := old.cree_le;
  if old.role = 'admin' and old.actif and (new.role <> 'admin' or not new.actif)
     and not exists (select 1 from profils where role = 'admin' and actif and id <> old.id) then
    raise exception 'Il doit rester au moins un administrateur actif.';
  end if;
  return new;
end $$;
create trigger t_admin before update on profils for each row execute function garder_un_admin();

-- ---------- Entreprise --------------------------------------------------------
create table parametres (
  id        int primary key default 1 check (id = 1),
  nom       text not null default 'D.T Transport',
  activite  text not null default 'Transport - Logistique',
  adresse   text not null default '',
  telephone text not null default '',
  email     text not null default '',
  mentions  text not null default '',
  logo      text check (logo is null or (logo like 'data:image/%' and length(logo) < 700000))
);
insert into parametres default values;

create table compteurs (cle text primary key, valeur int not null);
create function numero_suivant(prefixe text, jour date) returns text language plpgsql security definer set search_path = public as $$
declare k text := prefixe || '-' || to_char(jour, 'YYYY'); n int;
begin
  insert into compteurs values (k, 1) on conflict (cle) do update set valeur = compteurs.valeur + 1 returning valeur into n;
  return k || '-' || lpad(n::text, 4, '0');
end $$;

-- ---------- Tables métier -------------------------------------------------------
-- supprime_le : une suppression met la fiche à la corbeille, rien n'est jamais effacé.
create table clients (
  id uuid primary key default gen_random_uuid(),
  nom text not null check (trim(nom) <> ''),
  telephone text not null check (trim(telephone) <> ''),
  adresse text,
  cree_le timestamptz not null default now(), cree_par uuid default auth.uid(),
  supprime_le timestamptz, supprime_par uuid
);
create table camions (
  id uuid primary key default gen_random_uuid(),
  immatriculation text not null check (trim(immatriculation) <> ''),
  nom_interne text not null check (trim(nom_interne) <> ''),
  marque text, modele text,
  -- « En voyage » n'est pas saisi : il se déduit d'une mission en cours.
  statut text not null default 'Disponible' check (statut in ('Disponible','En maintenance','Immobilisé')),
  cree_le timestamptz not null default now(), cree_par uuid default auth.uid(),
  supprime_le timestamptz, supprime_par uuid
);
create unique index camion_unique on camions (upper(regexp_replace(immatriculation, '[^A-Za-z0-9]', '', 'g'))) where supprime_le is null;
create table chauffeurs (
  id uuid primary key default gen_random_uuid(),
  nom text not null check (trim(nom) <> ''),
  telephone text not null check (trim(telephone) <> ''),
  adresse text, permis text,
  -- « En mission » se déduit d'une mission en cours.
  statut text not null default 'Disponible' check (statut in ('Disponible','Indisponible')),
  cree_le timestamptz not null default now(), cree_par uuid default auth.uid(),
  supprime_le timestamptz, supprime_par uuid
);
create table missions (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique,
  date_depart date not null,
  date_arrivee_prevue date not null,
  date_arrivee_reelle date,
  client_id uuid not null references clients(id),
  lieu_chargement text not null check (trim(lieu_chargement) <> ''),
  destination text not null check (trim(destination) <> ''),
  marchandise text not null check (trim(marchandise) <> ''),
  quantite text,
  camion_id uuid not null references camions(id),
  chauffeur_id uuid not null references chauffeurs(id),
  montant bigint not null check (montant >= 0),
  statut text not null default 'En préparation' check (statut in ('En préparation','En cours','Terminé','Annulé')),
  observations text,
  cree_le timestamptz not null default now(), cree_par uuid default auth.uid(),
  supprime_le timestamptz, supprime_par uuid,
  constraint dates_coherentes check (date_arrivee_prevue >= date_depart and (date_arrivee_reelle is null or date_arrivee_reelle >= date_depart)),
  constraint termine_avec_date check (statut <> 'Terminé' or date_arrivee_reelle is not null),
  -- Un camion ou un chauffeur ne peut pas avoir deux missions actives aux mêmes dates.
  constraint camion_deja_pris exclude using gist (camion_id with =, daterange(date_depart, date_arrivee_prevue, '[]') with &&)
    where (statut in ('En préparation','En cours') and supprime_le is null),
  constraint chauffeur_deja_pris exclude using gist (chauffeur_id with =, daterange(date_depart, date_arrivee_prevue, '[]') with &&)
    where (statut in ('En préparation','En cours') and supprime_le is null)
);
-- ... ni deux voyages en cours en même temps, même si le premier est en retard.
create unique index camion_en_route on missions (camion_id) where statut = 'En cours' and supprime_le is null;
create unique index chauffeur_en_route on missions (chauffeur_id) where statut = 'En cours' and supprime_le is null;
create index on missions (client_id);

create table depenses (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  mission_id uuid references missions(id),
  camion_id uuid references camions(id),
  categorie text not null check (categorie in ('Carburant','Péage','Frais de route','Nourriture du chauffeur','Hébergement','Réparation','Entretien','Chargement et déchargement','Frais administratifs','Autres dépenses')),
  montant bigint not null check (montant > 0),
  description text, justificatif text,
  cree_le timestamptz not null default now(), cree_par uuid default auth.uid(),
  supprime_le timestamptz, supprime_par uuid
);
create index on depenses (mission_id); create index on depenses (camion_id);
create table justificatifs (
  depense_id uuid primary key references depenses(id),
  contenu text not null check (contenu like 'data:image/%' and length(contenu) < 900000)
);
create table paiements (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique,
  date date not null,
  mission_id uuid not null references missions(id),
  montant bigint not null check (montant > 0),
  mode text not null check (mode in ('Espèces','Virement','Mobile Money','Chèque','Autre')),
  reference text,
  cree_le timestamptz not null default now(), cree_par uuid default auth.uid(),
  supprime_le timestamptz, supprime_par uuid
);
create index on paiements (mission_id);
create table mouvements_chauffeur (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  chauffeur_id uuid not null references chauffeurs(id),
  mission_id uuid references missions(id),
  type text not null check (type in ('Rémunération','Avance','Paiement','Frais de mission')),
  montant bigint not null check (montant > 0),
  description text,
  cree_le timestamptz not null default now(), cree_par uuid default auth.uid(),
  supprime_le timestamptz, supprime_par uuid,
  -- L'argent de route réduit le bénéfice d'un voyage : il faut savoir lequel.
  constraint route_avec_mission check (type <> 'Frais de mission' or mission_id is not null)
);
create index on mouvements_chauffeur (chauffeur_id);

-- ---------- Historique des opérations ------------------------------------------
create table journal (
  id bigint generated always as identity primary key,
  le timestamptz not null default now(),
  utilisateur_id uuid, utilisateur text not null,
  action text not null, objet text not null, objet_id text, avant jsonb, apres jsonb
);
create index on journal (le desc);
create function tracer() returns trigger language plpgsql security definer set search_path = public as $$
declare a jsonb; b jsonb := to_jsonb(new) - 'logo'; act text := 'Création';
begin
  if tg_op = 'UPDATE' then
    if new is not distinct from old then return null; end if;
    a := to_jsonb(old) - 'logo';
    act := case when a->>'supprime_le' is null and b->>'supprime_le' is not null then 'Suppression'
                when a->>'supprime_le' is not null and b->>'supprime_le' is null then 'Restauration' else 'Modification' end;
  end if;
  insert into journal (utilisateur_id, utilisateur, action, objet, objet_id, avant, apres)
  values (auth.uid(), coalesce((select nom from profils where id = auth.uid()), 'Système'), act, tg_table_name, b->>'id', a, b);
  return null;
end $$;

-- ---------- Règles de gestion ----------------------------------------------------
create function en_restauration() returns boolean language sql stable as
$$ select coalesce(current_setting('dt.restauration', true), '') = 'oui' $$;

-- Champs que personne ne peut falsifier ; la restauration est réservée à l'administrateur.
create function proteger() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if en_restauration() then return new; end if;
  if tg_op = 'INSERT' then
    new.cree_le := now(); new.cree_par := auth.uid(); new.supprime_le := null; new.supprime_par := null;
    return new;
  end if;
  new.id := old.id; new.cree_le := old.cree_le; new.cree_par := old.cree_par;
  if old.supprime_le is not null then
    if new.supprime_le is not null then raise exception 'Cette fiche est dans la corbeille.'; end if;
    if coalesce(mon_role(), '') <> 'admin' then raise exception 'Seul un administrateur peut restaurer une fiche.'; end if;
    new.supprime_par := null;
  elsif new.supprime_le is not null then
    new.supprime_le := now(); new.supprime_par := auth.uid();
  else new.supprime_par := null;
  end if;
  return new;
end $$;

create function encaisse(m uuid) returns bigint language sql stable security definer set search_path = public as
$$ select coalesce(sum(montant), 0)::bigint from paiements where mission_id = m and supprime_le is null $$;

create function regles_missions() returns trigger language plpgsql security definer set search_path = public as $$
declare paye bigint; actif boolean := new.statut in ('En préparation','En cours');
begin
  if en_restauration() then return new; end if;
  if tg_op = 'INSERT' then new.numero := numero_suivant('M', new.date_depart); else new.numero := old.numero; end if;
  if new.statut <> 'Terminé' then new.date_arrivee_reelle := null; end if;
  if new.date_arrivee_reelle > current_date + 1 then raise exception 'La date d''arrivée réelle ne peut pas être dans le futur.'; end if;

  if new.supprime_le is not null then
    if exists (select 1 from paiements where mission_id = new.id and supprime_le is null)
       or exists (select 1 from depenses where mission_id = new.id and supprime_le is null)
       or exists (select 1 from mouvements_chauffeur where mission_id = new.id and supprime_le is null) then
      raise exception 'Cette mission a des paiements ou des dépenses : elle ne peut pas être supprimée. Vous pouvez l''annuler.';
    end if;
    return new;
  end if;

  if exists (select 1 from clients where id = new.client_id and supprime_le is not null) then raise exception 'Ce client est dans la corbeille.'; end if;
  if actif and exists (select 1 from camions where id = new.camion_id and supprime_le is not null) then raise exception 'Ce camion est dans la corbeille.'; end if;
  if actif and exists (select 1 from chauffeurs where id = new.chauffeur_id and supprime_le is not null) then raise exception 'Ce chauffeur est dans la corbeille.'; end if;
  if new.statut = 'En cours' and (tg_op = 'INSERT' or old.statut <> 'En cours' or old.camion_id <> new.camion_id)
     and exists (select 1 from camions where id = new.camion_id and statut <> 'Disponible') then
    raise exception 'Ce camion est en maintenance ou immobilisé : il ne peut pas partir.'; end if;
  if new.statut = 'En cours' and (tg_op = 'INSERT' or old.statut <> 'En cours' or old.chauffeur_id <> new.chauffeur_id)
     and exists (select 1 from chauffeurs where id = new.chauffeur_id and statut <> 'Disponible') then
    raise exception 'Ce chauffeur est indisponible : il ne peut pas partir.'; end if;

  if tg_op = 'UPDATE' then
    paye := encaisse(new.id);
    if new.statut = 'Annulé' and paye > 0 then raise exception 'Cette mission a déjà des paiements encaissés : supprimez-les (remboursement) avant de l''annuler.'; end if;
    if new.montant < paye then raise exception 'Le montant ne peut pas être inférieur à ce que le client a déjà payé (% FCFA).', paye; end if;
  end if;
  return new;
end $$;

create function regles_paiements() returns trigger language plpgsql security definer set search_path = public as $$
declare m missions; autres bigint;
begin
  if en_restauration() then return new; end if;
  if tg_op = 'INSERT' then new.numero := numero_suivant('R', new.date);
  else new.numero := old.numero; new.mission_id := old.mission_id; end if;
  if new.supprime_le is not null then return new; end if;
  if new.date > current_date + 1 then raise exception 'La date du paiement ne peut pas être dans le futur.'; end if;
  select * into m from missions where id = new.mission_id for update;  -- évite deux encaissements simultanés
  if m.supprime_le is not null then raise exception 'Cette mission est dans la corbeille.'; end if;
  if m.statut = 'Annulé' then raise exception 'Cette mission est annulée : aucun paiement possible.'; end if;
  select coalesce(sum(montant), 0) into autres from paiements where mission_id = new.mission_id and supprime_le is null and id <> new.id;
  if autres + new.montant > m.montant then
    raise exception 'Le paiement dépasse le reste à payer (% FCFA).', m.montant - autres; end if;
  return new;
end $$;

create function regles_charges() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if en_restauration() or new.supprime_le is not null then return new; end if;
  if new.date > current_date + 1 then raise exception 'La date ne peut pas être dans le futur.'; end if;
  if new.mission_id is not null and (tg_op = 'INSERT' or old.supprime_le is not null or new.mission_id is distinct from old.mission_id) then
    perform 1 from missions where id = new.mission_id and supprime_le is null for update;
    if not found then raise exception 'Cette mission est dans la corbeille.'; end if;
  end if;
  if tg_table_name = 'depenses' and new.mission_id is not null and to_jsonb(new)->>'camion_id' is null then
    new.camion_id := (select camion_id from missions where id = new.mission_id);
  end if;
  return new;
end $$;

create function regles_suppression() returns trigger language plpgsql security definer set search_path = public as $$
declare solde bigint;
begin
  if en_restauration() or old.supprime_le is not null or new.supprime_le is null then return new; end if;
  if exists (select 1 from missions where supprime_le is null and statut in ('En préparation','En cours') and
      case tg_table_name when 'camions' then camion_id when 'chauffeurs' then chauffeur_id else client_id end = new.id) then
    raise exception 'Suppression impossible : une mission est en préparation ou en cours.'; end if;
  if tg_table_name = 'clients' then
    select coalesce(sum(montant - encaisse(id)), 0) into solde from missions where client_id = new.id and supprime_le is null and statut <> 'Annulé';
    if solde <> 0 then raise exception 'Suppression impossible : ce client doit encore % FCFA.', solde; end if;
  elsif tg_table_name = 'chauffeurs' then
    select coalesce(sum(case type when 'Rémunération' then montant when 'Frais de mission' then 0 else -montant end), 0) into solde
      from mouvements_chauffeur where chauffeur_id = new.id and supprime_le is null;
    if solde <> 0 then raise exception 'Suppression impossible : le compte de ce chauffeur n''est pas soldé.'; end if;
  end if;
  return new;
end $$;

do $$ declare t text; begin
  foreach t in array array['clients','camions','chauffeurs','missions','depenses','paiements','mouvements_chauffeur'] loop
    execute format('create trigger a_proteger before insert or update on %I for each row execute function proteger()', t);
    execute format('create trigger z_tracer after insert or update on %I for each row execute function tracer()', t);
  end loop;
  foreach t in array array['clients','camions','chauffeurs'] loop
    execute format('create trigger b_suppression before update on %I for each row execute function regles_suppression()', t);
  end loop;
end $$;
create trigger b_regles before insert or update on missions for each row execute function regles_missions();
create trigger b_regles before insert or update on paiements for each row execute function regles_paiements();
create trigger b_regles before insert or update on depenses for each row execute function regles_charges();
create trigger b_regles before insert or update on mouvements_chauffeur for each row execute function regles_charges();
create trigger z_tracer after update on profils for each row execute function tracer();
create trigger z_tracer after update on parametres for each row execute function tracer();

-- ---------- Restaurer une sauvegarde -----------------------------------------------
-- Remet les fiches manquantes sans jamais écraser celles qui existent déjà.
create function restaurer_sauvegarde(s jsonb) returns int language plpgsql security definer set search_path = public, extensions as $$
declare t text; n int; total int := 0;
begin
  if coalesce(mon_role(), '') <> 'admin' then raise exception 'Réservé à l''administrateur.'; end if;
  perform set_config('dt.restauration', 'oui', true);
  foreach t in array array['clients','camions','chauffeurs','missions','depenses','justificatifs','paiements','mouvements_chauffeur'] loop
    execute format('insert into %1$I select * from jsonb_populate_recordset(null::%1$I, coalesce($1->%1$L, ''[]''::jsonb)) on conflict do nothing', t) using s;
    get diagnostics n = row_count; total := total + n;
  end loop;
  insert into compteurs select left(numero, 6), max(substr(numero, 8)::int) from (select numero from missions union all select numero from paiements) x group by 1
    on conflict (cle) do update set valeur = greatest(compteurs.valeur, excluded.valeur);
  perform set_config('dt.restauration', '', true);
  return total;
end $$;

-- ---------- Droits d'accès ------------------------------------------------------------
-- Aucun droit d'effacement n'est donné à qui que ce soit.
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant usage on schema public to authenticated;
grant execute on function mon_role(), restaurer_sauvegarde(jsonb) to authenticated;
grant select on all tables in schema public to authenticated;
revoke select on compteurs from authenticated;
grant insert, update on clients, camions, chauffeurs, missions, depenses, justificatifs, paiements, mouvements_chauffeur to authenticated;
grant update on profils, parametres to authenticated;

do $$ declare t text; begin
  foreach t in array array['profils','parametres','compteurs','clients','camions','chauffeurs','missions','depenses','justificatifs','paiements','mouvements_chauffeur','journal'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
  -- Exploitation : lue par tous les comptes actifs, modifiée par admin et gestionnaire.
  foreach t in array array['clients','camions','chauffeurs','missions'] loop
    execute format('create policy lire on %I for select to authenticated using ((select mon_role()) is not null)', t);
    execute format('create policy creer on %I for insert to authenticated with check ((select mon_role()) in (''admin'',''gestionnaire''))', t);
    execute format('create policy modifier on %I for update to authenticated using ((select mon_role()) in (''admin'',''gestionnaire''))', t);
  end loop;
  -- Finances : lues par tous les comptes actifs, modifiées par admin et comptable.
  foreach t in array array['depenses','justificatifs','paiements','mouvements_chauffeur'] loop
    execute format('create policy lire on %I for select to authenticated using ((select mon_role()) is not null)', t);
    execute format('create policy creer on %I for insert to authenticated with check ((select mon_role()) in (''admin'',''comptable''))', t);
    execute format('create policy modifier on %I for update to authenticated using ((select mon_role()) in (''admin'',''comptable''))', t);
  end loop;
end $$;
create policy lire on parametres for select to authenticated using ((select mon_role()) is not null);
create policy modifier on parametres for update to authenticated using ((select mon_role()) = 'admin');
create policy lire on profils for select to authenticated using (id = auth.uid() or (select mon_role()) = 'admin');
create policy modifier on profils for update to authenticated using ((select mon_role()) = 'admin');
create policy lire on journal for select to authenticated using ((select mon_role()) = 'admin');

notify pgrst, 'reload schema';

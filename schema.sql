create table if not exists members(id uuid primary key, identity text unique not null, consent boolean not null default false, enabled boolean not null default true);
create table if not exists invites(token text primary key, expires timestamptz default now()+interval '7 days', used boolean default false);
create table if not exists sessions(token text primary key, member uuid references members(id), expires timestamptz default now()+interval '30 days');
create table if not exists flows(token text primary key, provider text, invitation text, member uuid, expires timestamptz default now()+interval '10 minutes');
create table if not exists usage(day date,provider text,task text,calls bigint default 1,primary key(day,provider,task));

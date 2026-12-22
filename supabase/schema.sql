-- =====================================================================
-- Calculadora de Variável Comercial · Revenda Mais
-- Rode este arquivo INTEIRO no Supabase: SQL Editor > New query > Run
-- =====================================================================

-- ---------- Tabelas ----------
create table if not exists public.vendedores (
  id        text primary key,                       -- é o USUÁRIO de login, ex.: 'allan'
  nome      text not null,
  email     text,                                   -- opcional (não usado no login)
  equipe    text not null default '',
  ativo     boolean not null default true,
  perfil    text not null default 'vendedor' check (perfil in ('vendedor','admin')),
  pesos     jsonb not null default '{}'::jsonb,     -- pesos padrão por indicador (fração: 0.5 = 50%)
  metas     jsonb not null default '{}'::jsonb,     -- metas padrão por indicador
  user_id   uuid unique references auth.users(id) on delete set null,  -- preenchido no 1º acesso
  criado_em timestamptz not null default now()
);
create unique index if not exists vendedores_email_uq
  on public.vendedores (lower(email)) where email is not null and email <> '';

create table if not exists public.indicadores (
  id         text primary key,                      -- ex.: 'lojas'
  nome       text not null,
  ordem      int  not null default 0,
  ativo      boolean not null default true,
  teto_linha numeric                                -- opcional: limita o % de cada linha (1.5 = 150%)
);

create table if not exists public.lancamentos (
  id          text primary key,                     -- '<vendedor>_<AAAA-MM>'
  vendedor_id text not null references public.vendedores(id) on update cascade on delete cascade,
  mes         text not null check (mes ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  meta        jsonb not null default '{}'::jsonb,
  real        jsonb not null default '{}'::jsonb,
  pesos       jsonb not null default '{}'::jsonb,
  status      text not null default '',
  obs         text not null default '',
  override    numeric,                              -- ajuste manual do resultado final (1.0 = 100%)
  atualizado_em timestamptz not null default now(),
  unique (vendedor_id, mes)
);
create index if not exists lancamentos_mes_idx on public.lancamentos (mes);

create table if not exists public.config (
  id   text primary key,                            -- 'regras'
  data jsonb not null default '{}'::jsonb
);

create or replace function public.touch_atualizado() returns trigger language plpgsql as $$
begin new.atualizado_em := now(); return new; end $$;
drop trigger if exists lancamentos_touch on public.lancamentos;
create trigger lancamentos_touch before update on public.lancamentos
  for each row execute function public.touch_atualizado();

-- ---------- Funções de apoio ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.vendedores
                 where user_id = auth.uid() and perfil = 'admin' and ativo);
$$;

create or replace function public.my_vendedor_id() returns text
language sql stable security definer set search_path = public as $$
  select id from public.vendedores where user_id = auth.uid() and ativo limit 1;
$$;

-- ---------- Acesso por USUÁRIO + código de primeiro acesso (sem e-mail) ----------
-- O Supabase Auth exige um e-mail; o site monta um e-mail "de mentira" = usuario@dominio-interno.
-- Para ninguém assumir o usuário de outra pessoa, o 1º acesso e a troca de senha exigem um CÓDIGO
-- de uso único (10 caracteres, validade de 7 dias, 5 tentativas) gerado pelo administrador.
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.codigos (
  vendedor_id text primary key references public.vendedores(id) on update cascade on delete cascade,
  hash        text not null,
  exp         timestamptz not null,
  tentativas  int not null default 0
);
alter table public.codigos enable row level security;      -- sem policies: só as funções abaixo enxergam
revoke all on public.codigos from anon, authenticated;

-- Já vinculado a um login? devolve o id do vendedor
create or replace function public.claim_vendedor() returns text
language sql stable security definer set search_path = public as $$
  select id from public.vendedores where user_id = auth.uid() and ativo limit 1;
$$;

-- (interna) confere o código; só devolve texto, nunca dá erro, para a contagem de tentativas valer
create or replace function public._verifica_codigo(p_usuario text, p_codigo text, p_consumir boolean)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare c public.codigos%rowtype; v public.vendedores%rowtype;
begin
  select * into v from public.vendedores where id = lower(trim(p_usuario)) and ativo;
  if not found then return 'invalido'; end if;
  select * into c from public.codigos where vendedor_id = v.id for update;
  if not found or c.exp < now() then return 'invalido'; end if;
  if c.tentativas >= 5 then return 'bloqueado'; end if;
  if c.hash <> crypt(upper(trim(coalesce(p_codigo,''))), c.hash) then
    update public.codigos set tentativas = tentativas + 1 where vendedor_id = v.id;
    return 'invalido';
  end if;
  if p_consumir then delete from public.codigos where vendedor_id = v.id; end if;
  return 'ok';
end $$;

-- Passo 1 do primeiro acesso (sem login): valida o código e limpa contas "fantasma" desse usuário
create or replace function public.preparar_acesso(p_usuario text, p_codigo text) returns text
language plpgsql security definer set search_path = public, auth, extensions as $$
declare r text;
begin
  if exists (select 1 from public.vendedores where id = lower(trim(p_usuario)) and user_id is not null) then
    return 'ja_ativo';
  end if;
  r := public._verifica_codigo(p_usuario, p_codigo, false);
  if r <> 'ok' then return r; end if;
  delete from auth.users u
   where lower(split_part(u.email, '@', 1)) = lower(trim(p_usuario))
     and not exists (select 1 from public.vendedores v where v.user_id = u.id);
  return 'ok';
end $$;

-- Passo 2 (já logado com a senha recém-criada): consome o código e vincula o login ao vendedor
create or replace function public.vincular_acesso(p_codigo text) returns text
language plpgsql security definer set search_path = public, auth, extensions as $$
declare u text := lower(split_part(coalesce(auth.jwt() ->> 'email', ''), '@', 1)); r text;
begin
  if auth.uid() is null or u = '' then return 'invalido'; end if;
  r := public._verifica_codigo(u, p_codigo, true);
  if r <> 'ok' then return r; end if;
  update public.vendedores set user_id = auth.uid() where id = u and ativo and user_id is null;
  if not found then return 'ja_ativo'; end if;
  return 'ok';
end $$;

-- Esqueci a senha (sem login): com um código NOVO do administrador, define nova senha
create or replace function public.redefinir_senha(p_usuario text, p_codigo text, p_senha text) returns text
language plpgsql security definer set search_path = public, auth, extensions as $$
declare uid uuid; r text;
begin
  if length(coalesce(p_senha, '')) < 8 then return 'curta'; end if;
  select user_id into uid from public.vendedores where id = lower(trim(p_usuario)) and ativo;
  if uid is null then return 'sem_conta'; end if;
  r := public._verifica_codigo(p_usuario, p_codigo, true);
  if r <> 'ok' then return r; end if;
  update auth.users set encrypted_password = crypt(p_senha, gen_salt('bf', 10)), updated_at = now() where id = uid;
  delete from auth.sessions where user_id = uid;
  return 'ok';
end $$;

-- Administrador: gera um código novo (devolvido uma única vez)
create or replace function public.gerar_codigo(p_vendedor text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare alfabeto constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; b bytea := gen_random_bytes(10); cod text := ''; i int;
begin
  if not public.is_admin() then raise exception 'apenas administradores' using errcode = '42501'; end if;
  if not exists (select 1 from public.vendedores where id = p_vendedor) then raise exception 'vendedor inexistente'; end if;
  for i in 0..9 loop cod := cod || substr(alfabeto, (get_byte(b, i) % 31) + 1, 1); end loop;
  insert into public.codigos (vendedor_id, hash, exp, tentativas)
  values (p_vendedor, crypt(cod, gen_salt('bf', 8)), now() + interval '7 days', 0)
  on conflict (vendedor_id) do update set hash = excluded.hash, exp = excluded.exp, tentativas = 0;
  return cod;
end $$;

-- Administrador: quais códigos estão ativos (sem revelar o código)
create or replace function public.status_codigos() returns table (vendedor_id text, exp timestamptz, tentativas int)
language sql stable security definer set search_path = public as $$
  select vendedor_id, exp, tentativas from public.codigos where public.is_admin();
$$;

revoke all on function public.is_admin(), public.my_vendedor_id(), public.claim_vendedor(),
  public._verifica_codigo(text, text, boolean), public.preparar_acesso(text, text), public.vincular_acesso(text),
  public.redefinir_senha(text, text, text), public.gerar_codigo(text), public.status_codigos() from public, anon, authenticated;
grant execute on function public.is_admin(), public.my_vendedor_id(), public.claim_vendedor(),
  public.vincular_acesso(text), public.gerar_codigo(text), public.status_codigos() to authenticated;
grant execute on function public.preparar_acesso(text, text), public.redefinir_senha(text, text, text) to anon, authenticated;

-- ---------- Segurança por linha (RLS) ----------
alter table public.vendedores  enable row level security;
alter table public.indicadores enable row level security;
alter table public.lancamentos enable row level security;
alter table public.config      enable row level security;

-- vendedores: admin vê/edita todos; vendedor vê só o próprio cadastro
drop policy if exists vend_select on public.vendedores;
create policy vend_select on public.vendedores for select to authenticated
  using (public.is_admin() or user_id = auth.uid());
drop policy if exists vend_write on public.vendedores;
create policy vend_write on public.vendedores for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- lancamentos: admin vê/edita todos; vendedor vê só os seus (somente leitura)
drop policy if exists lanc_select on public.lancamentos;
create policy lanc_select on public.lancamentos for select to authenticated
  using (public.is_admin() or vendedor_id = public.my_vendedor_id());
drop policy if exists lanc_write on public.lancamentos;
create policy lanc_write on public.lancamentos for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- indicadores e config: qualquer usuário logado lê; só admin grava
drop policy if exists ind_select on public.indicadores;
create policy ind_select on public.indicadores for select to authenticated using (true);
drop policy if exists ind_write on public.indicadores;
create policy ind_write on public.indicadores for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists cfg_select on public.config;
create policy cfg_select on public.config for select to authenticated using (true);
drop policy if exists cfg_write on public.config;
create policy cfg_write on public.config for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Visitantes sem login (anon) não enxergam nada
revoke all on public.vendedores, public.indicadores, public.lancamentos, public.config from anon;

-- ---------- Tempo real ----------
do $$ begin
  alter publication supabase_realtime add table public.vendedores;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.indicadores;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.lancamentos;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.config;
exception when duplicate_object then null; end $$;

-- 2) Função do administrador: troca o usuário e mantém login, senha, histórico e códigos
create or replace function public.renomear_usuario(p_antigo text, p_novo text) returns text
language plpgsql security definer set search_path = public, auth as $$
declare
  novo text := lower(trim(coalesce(p_novo, '')));
  uid uuid; oldmail text; newmail text;
begin
  if not public.is_admin() then raise exception 'apenas administradores' using errcode = '42501'; end if;
  if novo !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(novo) > 40 then return 'invalido'; end if;
  select user_id into uid from public.vendedores where id = p_antigo;
  if not found then return 'inexistente'; end if;
  if novo = p_antigo then return 'ok'; end if;
  if exists (select 1 from public.vendedores where id = novo) then return 'existe'; end if;

  update public.vendedores set id = novo where id = p_antigo;            -- lançamentos/códigos seguem por cascade
  update public.lancamentos set id = novo || '_' || mes where vendedor_id = novo;

  if uid is not null then                                                -- quem já acessou: atualiza o login
    select email into oldmail from auth.users where id = uid;
    newmail := novo || '@' || split_part(oldmail, '@', 2);
    delete from auth.users u                                             -- remove conta "fantasma" com o mesmo login
     where lower(u.email) = newmail and u.id <> uid
       and not exists (select 1 from public.vendedores v where v.user_id = u.id);
    update auth.users set email = newmail, updated_at = now() where id = uid;
    update auth.identities
       set identity_data = identity_data || jsonb_build_object('email', newmail),
           provider_id = case when provider_id = oldmail then newmail else provider_id end,
           updated_at = now()
     where user_id = uid and provider = 'email';
    delete from auth.sessions where user_id = uid;                       -- a pessoa entra de novo com o novo usuário
  end if;
  return 'ok';
end $$;

revoke all on function public.renomear_usuario(text, text) from public, anon, authenticated;
grant execute on function public.renomear_usuario(text, text) to authenticated;

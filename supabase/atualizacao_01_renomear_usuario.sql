-- =====================================================================
-- Atualização 01: permite ao administrador ALTERAR O USUÁRIO (login) dos vendedores.
-- Rode no SQL Editor do Supabase (uma vez). É seguro rodar de novo.
-- =====================================================================

-- 1) Ao trocar o id do vendedor, lançamentos e códigos acompanham automaticamente
alter table public.lancamentos drop constraint if exists lancamentos_vendedor_id_fkey;
alter table public.lancamentos add constraint lancamentos_vendedor_id_fkey
  foreign key (vendedor_id) references public.vendedores(id) on update cascade on delete cascade;
alter table public.codigos drop constraint if exists codigos_vendedor_id_fkey;
alter table public.codigos add constraint codigos_vendedor_id_fkey
  foreign key (vendedor_id) references public.vendedores(id) on update cascade on delete cascade;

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

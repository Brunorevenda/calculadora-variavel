-- Cadastra o PRIMEIRO administrador. Rode no SQL Editor.
-- 1) Troque 'Seu Nome' e o CÓDIGO (invente um de 10 letras/números, ex.: K7M2Q9X4TB; maiúsculas ou minúsculas tanto faz).
-- 2) No site: "Primeiro acesso" > usuário 'admin' + esse código + a senha que você quiser.
-- O código vale 2 dias e só funciona uma vez.
insert into public.vendedores (id, nome, perfil, equipe, ativo)
values ('admin', 'Seu Nome', 'admin', '', true)
on conflict (id) do update set nome = excluded.nome, perfil = 'admin', ativo = true;

insert into public.codigos (vendedor_id, hash, exp, tentativas)
values ('admin', extensions.crypt(upper('K7M2Q9X4TB'), extensions.gen_salt('bf', 8)), now() + interval '2 days', 0)
on conflict (vendedor_id) do update set hash = excluded.hash, exp = excluded.exp, tentativas = 0;

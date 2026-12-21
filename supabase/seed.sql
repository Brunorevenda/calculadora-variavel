-- Carga inicial: 22 vendedores (SEM e-mail), indicadores, regras e lançamentos de nov/2026.
-- Rode DEPOIS do schema.sql. Os e-mails são preenchidos depois, na tela Vendedores.

insert into public.indicadores (id,nome,ordem,ativo) values
  ('lojas','Lojas novas',1,true),
  ('reunioes','Reuniões',2,true),
  ('renovacao','Renovação',3,true),
  ('ia_sdr','IA SDR',4,true)
on conflict (id) do nothing;

insert into public.config (id,data) values ('regras','{"tetoTotal":1.5,"faixaVermelha":0.85,"faixaVerde":1.0,"equipes":["Externos","Inside Sales"],"ano":2026}'::jsonb) on conflict (id) do nothing;

insert into public.vendedores (id,nome,equipe,ativo,perfil,pesos,metas) values
  ('bianca','Bianca','Inside Sales',true,'vendedor','{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'{"lojas":11,"reunioes":20,"renovacao":6,"ia_sdr":1}'::jsonb),
  ('jabez','Jabez','Inside Sales',true,'vendedor','{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'{"lojas":11,"reunioes":20,"renovacao":4,"ia_sdr":1}'::jsonb),
  ('maria','Maria Lucia','Inside Sales',true,'vendedor','{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'{"lojas":11,"reunioes":20,"renovacao":5,"ia_sdr":1}'::jsonb),
  ('moises','Moises','Inside Sales',true,'vendedor','{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'{"lojas":11,"reunioes":20,"renovacao":6,"ia_sdr":1}'::jsonb),
  ('ramon','Ramon','Inside Sales',true,'vendedor','{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'{"lojas":11,"reunioes":20,"renovacao":2,"ia_sdr":1}'::jsonb),
  ('renatha','Renatha','Inside Sales',true,'vendedor','{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'{"lojas":11,"reunioes":15,"renovacao":5,"ia_sdr":1}'::jsonb),
  ('thyago','Thyago','Inside Sales',true,'vendedor','{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'{"lojas":12,"reunioes":20,"renovacao":5,"ia_sdr":1}'::jsonb),
  ('leonardo','Leonardo','Inside Sales',true,'vendedor','{"lojas":1.0}'::jsonb,'{"lojas":5}'::jsonb),
  ('allan','Allan','Externos',true,'vendedor','{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'{"lojas":6,"reunioes":15,"renovacao":2,"ia_sdr":1}'::jsonb),
  ('aricely','Aricely','Externos',true,'vendedor','{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'{"lojas":8,"reunioes":20,"renovacao":6,"ia_sdr":1}'::jsonb),
  ('bruna','Bruna Campinas','Externos',true,'vendedor','{"lojas":1.0}'::jsonb,'{"lojas":6}'::jsonb),
  ('camila','Camila Curitiba','Externos',true,'vendedor','{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'{"lojas":5,"reunioes":20,"renovacao":1,"ia_sdr":1}'::jsonb),
  ('cindy','Cindy Uberlandia','Externos',true,'vendedor','{"lojas":1.0}'::jsonb,'{"lojas":6}'::jsonb),
  ('fabiola','Fabiola Ribeirão','Externos',true,'vendedor','{"lojas":1.0}'::jsonb,'{"lojas":6}'::jsonb),
  ('felipe','Felipe','Externos',true,'vendedor','{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'{"lojas":6,"reunioes":15,"renovacao":2,"ia_sdr":1}'::jsonb),
  ('juliane','Juliane BH','Externos',true,'vendedor','{"lojas":0.6,"reunioes":0.2,"renovacao":0.2}'::jsonb,'{"lojas":4,"reunioes":20,"renovacao":1}'::jsonb),
  ('gelindo','Gelindo','Externos',true,'vendedor','{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'{"lojas":6,"reunioes":20,"renovacao":5,"ia_sdr":1}'::jsonb),
  ('hemerson','Hemerson','Externos',true,'vendedor','{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'{"lojas":8,"reunioes":15,"renovacao":2,"ia_sdr":1}'::jsonb),
  ('leticia','Leticia','Externos',true,'vendedor','{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'{"lojas":7,"reunioes":15,"renovacao":1,"ia_sdr":1}'::jsonb),
  ('tomaz','Tomaz','Externos',true,'vendedor','{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'{"lojas":6,"reunioes":20,"renovacao":1,"ia_sdr":1}'::jsonb),
  ('walace','Walace','Externos',true,'vendedor','{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'{"lojas":7,"reunioes":20,"renovacao":6,"ia_sdr":1}'::jsonb),
  ('wesley','Wesley','Externos',true,'vendedor','{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'{"lojas":8,"reunioes":15,"renovacao":4,"ia_sdr":1}'::jsonb)
on conflict (id) do nothing;

insert into public.lancamentos (id,vendedor_id,mes,meta,real,pesos,status) values
  ('bianca_2026-11','bianca','2026-11','{"lojas":11,"reunioes":20,"renovacao":6,"ia_sdr":1}'::jsonb,'{"lojas":4,"reunioes":21,"renovacao":6,"ia_sdr":1}'::jsonb,'{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'OK'),
  ('jabez_2026-11','jabez','2026-11','{"lojas":11,"reunioes":20,"renovacao":4,"ia_sdr":1}'::jsonb,'{"lojas":12,"reunioes":30,"renovacao":4,"ia_sdr":5}'::jsonb,'{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'OK'),
  ('maria_2026-11','maria','2026-11','{"lojas":11,"reunioes":20,"renovacao":5,"ia_sdr":1}'::jsonb,'{"lojas":9,"reunioes":27,"renovacao":5,"ia_sdr":2}'::jsonb,'{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'OK'),
  ('moises_2026-11','moises','2026-11','{"lojas":11,"reunioes":20,"renovacao":6,"ia_sdr":1}'::jsonb,'{"lojas":5,"reunioes":6,"renovacao":6,"ia_sdr":1}'::jsonb,'{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,''),
  ('ramon_2026-11','ramon','2026-11','{"lojas":11,"reunioes":20,"renovacao":2,"ia_sdr":1}'::jsonb,'{"lojas":3,"reunioes":30,"renovacao":3,"ia_sdr":1}'::jsonb,'{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'ok'),
  ('renatha_2026-11','renatha','2026-11','{"lojas":11,"reunioes":15,"renovacao":5,"ia_sdr":1}'::jsonb,'{"lojas":13,"reunioes":18,"renovacao":4,"ia_sdr":2}'::jsonb,'{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'aguardando confirmação'),
  ('thyago_2026-11','thyago','2026-11','{"lojas":12,"reunioes":20,"renovacao":5,"ia_sdr":1}'::jsonb,'{"lojas":8,"reunioes":28,"renovacao":6,"ia_sdr":0}'::jsonb,'{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'validado com joel'),
  ('leonardo_2026-11','leonardo','2026-11','{"lojas":5}'::jsonb,'{"lojas":1}'::jsonb,'{"lojas":1.0}'::jsonb,'OK'),
  ('allan_2026-11','allan','2026-11','{"lojas":6,"reunioes":15,"renovacao":2,"ia_sdr":1}'::jsonb,'{"lojas":4,"reunioes":9,"renovacao":2,"ia_sdr":0}'::jsonb,'{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'OK'),
  ('aricely_2026-11','aricely','2026-11','{"lojas":8,"reunioes":20,"renovacao":6,"ia_sdr":1}'::jsonb,'{"lojas":5,"reunioes":17,"renovacao":6,"ia_sdr":0}'::jsonb,'{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'OK'),
  ('bruna_2026-11','bruna','2026-11','{"lojas":6}'::jsonb,'{"lojas":6}'::jsonb,'{"lojas":1.0}'::jsonb,'OK'),
  ('camila_2026-11','camila','2026-11','{"lojas":5,"reunioes":20,"renovacao":1,"ia_sdr":1}'::jsonb,'{"lojas":4,"reunioes":30,"renovacao":1,"ia_sdr":0}'::jsonb,'{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'OK'),
  ('cindy_2026-11','cindy','2026-11','{"lojas":6}'::jsonb,'{"lojas":3}'::jsonb,'{"lojas":1.0}'::jsonb,'OK'),
  ('fabiola_2026-11','fabiola','2026-11','{"lojas":6}'::jsonb,'{"lojas":1}'::jsonb,'{"lojas":1.0}'::jsonb,'OK'),
  ('felipe_2026-11','felipe','2026-11','{"lojas":6,"reunioes":15,"renovacao":2,"ia_sdr":1}'::jsonb,'{"lojas":2,"reunioes":16,"renovacao":2,"ia_sdr":0}'::jsonb,'{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'OK'),
  ('juliane_2026-11','juliane','2026-11','{"lojas":4,"reunioes":20,"renovacao":1}'::jsonb,'{"lojas":2,"reunioes":17,"renovacao":1}'::jsonb,'{"lojas":0.6,"reunioes":0.2,"renovacao":0.2}'::jsonb,'OK'),
  ('gelindo_2026-11','gelindo','2026-11','{"lojas":6,"reunioes":20,"renovacao":5,"ia_sdr":1}'::jsonb,'{"lojas":5,"reunioes":30,"renovacao":5,"ia_sdr":0}'::jsonb,'{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'OK'),
  ('hemerson_2026-11','hemerson','2026-11','{"lojas":8,"reunioes":15,"renovacao":2,"ia_sdr":1}'::jsonb,'{"lojas":6,"reunioes":25,"renovacao":2,"ia_sdr":1}'::jsonb,'{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'OK'),
  ('leticia_2026-11','leticia','2026-11','{"lojas":7,"reunioes":15,"renovacao":1,"ia_sdr":1}'::jsonb,'{"lojas":4,"reunioes":23,"renovacao":1,"ia_sdr":1}'::jsonb,'{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'OK'),
  ('tomaz_2026-11','tomaz','2026-11','{"lojas":6,"reunioes":20,"renovacao":1,"ia_sdr":1}'::jsonb,'{"lojas":4,"reunioes":30,"renovacao":1,"ia_sdr":1}'::jsonb,'{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'OK'),
  ('walace_2026-11','walace','2026-11','{"lojas":7,"reunioes":20,"renovacao":6,"ia_sdr":1}'::jsonb,'{"lojas":3,"reunioes":30,"renovacao":8,"ia_sdr":0}'::jsonb,'{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'ok'),
  ('wesley_2026-11','wesley','2026-11','{"lojas":8,"reunioes":15,"renovacao":4,"ia_sdr":1}'::jsonb,'{"lojas":7,"reunioes":23,"renovacao":5,"ia_sdr":4}'::jsonb,'{"lojas":0.5,"reunioes":0.2,"renovacao":0.2,"ia_sdr":0.1}'::jsonb,'OK')
on conflict (id) do nothing;

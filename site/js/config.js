/* Configuração do Supabase.
   Cole aqui a URL do projeto e a chave PÚBLICA (anon / publishable) em
   Supabase > Project Settings > API. Esta chave pode ficar no código: quem protege
   os dados são as regras de segurança (RLS) criadas em supabase/schema.sql.
   NUNCA coloque aqui a chave service_role / secret. */
window.RM_CONFIG = {
  url: 'https://dqtmgnkulqwtzocjajdl.supabase.co',
  anonKey: 'sb_publishable_5jXyTYwrLRRPDPay1zWvmg_X6omvt2j',
  // O login é por usuário. Internamente o Supabase usa usuario@<dominio abaixo> (e-mail fictício, nunca recebe mensagens).
  dominio: 'login.revendamais.app'
};

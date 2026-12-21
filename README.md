# Calculadora de Variável Comercial · Revenda Mais

Sistema web (HTML/JS puro) com login por **usuário e senha**, calculadora individual, dashboards e área do administrador.
Dados no **Supabase** (Postgres + Auth + Realtime) e site hospedado no **GitHub Pages**. Não precisa de e-mail nem de servidor de e-mail.

```
site/                 -> o site (é esta pasta que vai ao ar)
  js/config.js        -> ÚNICO arquivo que você edita (URL e chave pública do Supabase)
supabase/
  schema.sql          -> tabelas, regras de segurança (RLS), funções de acesso e tempo real
  seed.sql            -> carga inicial: 22 vendedores, indicadores, regras e nov/2026
  primeiro_admin.sql  -> cria o primeiro administrador (com um código de primeiro acesso)
.github/workflows/pages.yml -> publica o site automaticamente a cada alteração
```

## Como o acesso funciona
- Cada pessoa tem um **usuário** (o campo "Usuário (login)" do cadastro, ex.: `allan`).
- Para criar a senha, ela precisa de um **código de acesso** gerado pelo administrador (tela *Vendedores* > *Gerar código*).
  O código tem 10 caracteres, vale **7 dias**, funciona **uma única vez** e **bloqueia após 5 erros**.
- Primeiro acesso: tela de login > *Primeiro acesso* > usuário + código + senha nova (mín. 8 caracteres).
- Esqueceu a senha: o administrador gera um novo código e a pessoa usa *Esqueci minha senha*.
- Dentro do sistema, o botão **Senha** altera a senha de quem está logado.
- Por trás, o Supabase Auth recebe um e-mail fictício `usuario@login.revendamais.app` (configurável em `config.js`). Esse endereço nunca recebe mensagem.

## Passo a passo (cerca de 30 minutos)

### 1. Criar o projeto no Supabase
1. Crie uma conta em supabase.com **com um e-mail da empresa** e um projeto novo (sugestão de região: *South America (São Paulo)*).
2. Guarde a senha do banco no gerenciador de senhas da empresa.

### 2. Criar as tabelas
**SQL Editor > New query**. Cole e rode, nesta ordem:
1. `supabase/schema.sql`
2. `supabase/seed.sql`
3. `supabase/primeiro_admin.sql` (antes, troque o nome e invente o código de 10 letras/números)

### 3. Configurar o login (Authentication)
- **Sign In / Providers > Email**: **DESLIGUE** *Confirm email* (não há e-mail real) e mantenha *Allow new users to sign up* **ligado**.
  Isso é seguro aqui porque quem se cadastra sem código não é vinculado a nenhum vendedor e não enxerga nada.
- (Opcional, recomendado) Em *Authentication > Attack Protection* ative o CAPTCHA contra cadastros em massa.

### 4. Ligar o site ao Supabase
Em **Project Settings > API** copie a *Project URL* e a chave pública (*anon* ou *publishable*) para `site/js/config.js`.
Essa chave pode ficar no código; quem protege os dados são as regras RLS do `schema.sql`.
**Nunca** use a chave `service_role` / `secret` no site.

### 5. Publicar no GitHub
1. Crie um repositório (de preferência na conta/organização da empresa) e envie estes arquivos.
2. Em **Settings > Pages > Source**, escolha **GitHub Actions**.
3. A cada push na branch `main` o site é publicado em `https://SUA-ORG.github.io/NOME-DO-REPO/`.
   - Repositório privado com Pages depende do plano do GitHub. Se não for possível, Netlify, Vercel ou Cloudflare Pages publicam a pasta `site/` do mesmo jeito.

### 6. Colocar o time para usar
1. Abra o site: *Primeiro acesso* > usuário `admin` + o código do `primeiro_admin.sql` + sua senha.
2. Em **Vendedores**, clique em **Gerar códigos pendentes**, use **Copiar tudo** e envie a cada pessoa o usuário e o código **em mensagem individual** (WhatsApp/Teams direto, nunca em grupo).
3. Cada vendedor faz o primeiro acesso em até 7 dias. Se o código vencer, gere outro com *Gerar código*.

## Como a segurança funciona
- O banco só responde a usuários logados. Visitantes sem login não leem nada.
- **Vendedor**: lê apenas o próprio cadastro e os próprios lançamentos, sempre em modo leitura.
- **Administrador**: lê e grava tudo. O perfil fica na tabela `vendedores`; ninguém consegue se promover pelo site.
- Os códigos ficam guardados apenas como hash, em uma tabela que nenhum usuário do site consegue ler.
- Quem perder o acesso de administrador pode gerar um novo código de primeiro acesso pelo SQL Editor (repita o `primeiro_admin.sql`).

## Cuidados
- **O código é a chave**: quem tiver o código de alguém consegue criar a senha dessa pessoa. Envie por canal individual, não reutilize e peça para usar logo.
- **Sem e-mail, sem recuperação automática**: toda troca de senha esquecida passa pelo administrador. É o preço de dispensar o e-mail.
- **Troca de senha direto no banco**: o "Esqueci minha senha" grava a nova senha na tabela de usuários do Supabase Auth via função SQL. Funciona hoje, mas confirme no seu projeto (passo "Teste de aceite" abaixo) e reteste se o Supabase mudar o formato de senhas.
- **LGPD**: metas e resultados são dados pessoais dos colaboradores. Valide com jurídico/TI a base legal, a região do projeto e quem terá acesso ao painel do Supabase.
- **Backup**: ative os backups do projeto (planos pagos têm backup diário) ou exporte as tabelas periodicamente.
- **Exclusão**: excluir um vendedor apaga também seus lançamentos. Para só bloquear, desmarque *Acesso ativo*.
- **Ano**: o sistema trabalha com o ano da tabela `config` (`ano`: 2026). Para virar o ano, altere esse valor no Table Editor (`config` > `regras`).

## Teste de aceite (faça antes de liberar para o time)
1. Primeiro acesso do `admin` com o código. Deve entrar na Visão geral.
2. Gere um código para um vendedor de teste, faça o primeiro acesso dele em uma janela anônima: deve ver só a própria calculadora.
3. Nessa janela, tente abrir a aba de administração: ela não deve existir e os dados dos colegas não devem aparecer.
4. Gere um novo código para esse vendedor, use *Esqueci minha senha* e entre com a senha nova.
5. Tente usar o mesmo código duas vezes: deve ser recusado.

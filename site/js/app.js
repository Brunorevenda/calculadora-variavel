/* App: dados, login, telas do vendedor e do administrador */
(function () {
  'use strict';
  const RM = window.RM, h = RM.h, pct = RM.pct;

  const S = {
    sb: null, session: null, ready: false, recovery: false, loadedFor: null, ch: null, mode: 'in', linking: false, codes: {},
    ind: [], vend: [], vendMap: {}, lanc: [], lancMap: {},
    cfg: { tetoTotal: 1.5, faixaVermelha: 0.85, faixaVerde: 1, equipes: ['Externos', 'Inside Sales'], ano: 2026 },
    sess: null, noReg: false, view: null, mes: null, equipe: 'Todas', indSel: null,
    sim: {}, drafts: {}, modal: null, stale: false, loginErr: '', loginMsg: ''
  };
  const root = document.getElementById('app');

  /* ---------- utilidades ---------- */
  function store(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { /* sem storage */ } }
  function load(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function theme(toggle) {
    let t = ''; try { t = localStorage.getItem('rm_theme') || ''; } catch (e) { /* */ }
    if (toggle) { t = t === 'dark' ? '' : 'dark'; try { localStorage.setItem('rm_theme', t); } catch (e) { /* */ } }
    document.documentElement.dataset.theme = t;
  }
  const activeInds = function () { return S.ind.filter(function (i) { return i.ativo !== false; }).sort(RM.byOrd); };
  const isAdmin = function () { return S.sess && S.sess.perfil === 'admin'; };
  const me = function () { return S.vendMap[S.sess.id]; };
  const sellers = function (eq) {
    return S.vend.filter(function (v) { return (v.perfil || 'vendedor') === 'vendedor' && v.ativo !== false && (!eq || eq === 'Todas' || v.equipe === eq); })
      .sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
  };
  const fmtIn = function (v) { return v == null || v === 0 ? '' : String(v).replace('.', ','); };
  const logo = function () {
    return h('div', { class: 'logo' }, h('img', { class: 'lg-l', src: 'img/logo-light.png', alt: 'Revenda Mais' }), h('img', { class: 'lg-d', src: 'img/logo-dark.png', alt: 'Revenda Mais' }));
  };
  const chk = function (r) { if (r && r.error) throw r.error; return r; };
  async function guard(fn) {
    try { return await fn(); } catch (e) {
      RM.toast(e && e.code === '42501' ? 'Sem permissão para gravar (apenas administradores).' : 'Não foi possível salvar. ' + ((e && e.message) || ''), true);
      return undefined;
    }
  }

  /* ---------- modal ---------- */
  function openModal(title, build) {
    const bg = h('div', { class: 'mbg' });
    const close = function () { bg.remove(); S.modal = null; if (S.stale) render(); };
    bg.addEventListener('mousedown', function (e) { if (e.target === bg) close(); });
    const r = build(close);
    bg.append(h('div', { class: 'card modal', role: 'dialog', 'aria-label': title }, h('h2', { text: title }), r.body, h('div', { class: 'mf' }, r.actions)));
    S.modal = bg; document.body.append(bg);
    const f = bg.querySelector('input,select'); if (f) f.focus();
    return close;
  }
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.modal) { S.modal.remove(); S.modal = null; if (S.stale) render(); } });

  /* ---------- dados e sessão (Supabase) ---------- */
  function fatal(msg) { root.replaceChildren(h('div', { class: 'login' }, h('div', { class: 'card lbox' }, logo(), h('h1', { text: 'Calculadora de Variável' }), h('p', { class: 's', text: msg })))); }
  const ptErr = function (m) {
    m = String(m || '');
    if (/Invalid login/i.test(m)) return 'Usuário ou senha inválidos.';
    if (/not confirmed/i.test(m)) return 'Confirme seu e-mail antes de entrar (veja a caixa de entrada).';
    if (/at least|weak|short|password should/i.test(m)) return 'Use uma senha com ao menos 8 caracteres.';
    if (/rate limit|too many|security purposes/i.test(m)) return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.';
    return 'Não foi possível concluir. ' + m;
  };
  const redirect = function () { return location.origin + location.pathname; };

  async function init() {
    theme();
    const C = window.RM_CONFIG;
    if (!window.supabase || !C || !C.url || /SEU-PROJETO/.test(C.url)) { fatal('Falta configurar o Supabase em js/config.js (veja o README).'); return; }
    S.sb = window.supabase.createClient(C.url, C.anonKey);
    S.sb.auth.onAuthStateChange(function (ev, session) {
      S.session = session;
      setTimeout(function () {
        if (ev === 'PASSWORD_RECOVERY') { S.recovery = true; S.ready = true; render(true); }
        else if (ev === 'SIGNED_OUT') { clearState(); S.ready = true; render(true); }
        else if (ev === 'INITIAL_SESSION' || ev === 'SIGNED_IN') onSession();
      }, 0);
    });
  }

  function clearState() {
    if (S.ch && S.sb) { S.sb.removeChannel(S.ch); }
    S.ch = null; S.sess = null; S.noReg = false; S.loadedFor = null;
    S.vend = []; S.vendMap = {}; S.lanc = []; S.lancMap = {}; S.mes = null; S.sim = {}; S.drafts = {};
    S.loginErr = ''; S.loginMsg = ''; S.mode = 'in'; S.view = null;
  }

  async function onSession() {
    const u = S.session && S.session.user;
    if (!u) { S.ready = true; render(true); return; }
    if (S.linking) return;
    if (S.loadedFor === u.id) { S.ready = true; render(); return; }
    S.loadedFor = u.id;
    const r = await S.sb.rpc('claim_vendedor');
    if (r.error) { fatal('Não foi possível validar seu acesso. Verifique se o schema.sql foi executado no Supabase.'); return; }
    S.sess = r.data ? { id: r.data, perfil: 'vendedor' } : null;
    await fetchAll(true);
    const v = S.sess && S.vendMap[S.sess.id];
    if (!v || v.ativo === false) { S.sess = null; S.noReg = true; }
    else {
      S.sess.perfil = v.perfil; S.noReg = false; S.view = v.perfil === 'admin' ? 'geral' : 'calc'; S.mes = null; pickMonth(); subscribeRT();
    }
    S.ready = true; render(true);
  }

  async function fetchAll(silent) {
    const sb = S.sb;
    const c = await sb.from('config').select('data').eq('id', 'regras').maybeSingle();
    if (c.data && c.data.data) Object.assign(S.cfg, c.data.data);
    const y = S.cfg.ano;
    const rs = await Promise.all([
      sb.from('vendedores').select('id,nome,email,equipe,ativo,perfil,pesos,metas,user_id').limit(5000),
      sb.from('indicadores').select('*').limit(500),
      sb.from('lancamentos').select('*').gte('mes', y + '-01').lte('mes', y + '-12').limit(5000)
    ]);
    S.codes = {};
    if (S.sess && S.sess.perfil === 'admin') { const cs = await sb.rpc('status_codigos'); (cs.data || []).forEach(function (x) { S.codes[x.vendedor_id] = x; }); }
    if (c.error || rs.some(function (r) { return r.error; })) { RM.toast('Não foi possível carregar os dados.', true); return; }
    S.vend = rs[0].data.map(function (r) { return { id: r.id, nome: r.nome, usuario: r.id, email: r.email || '', equipe: r.equipe || '', ativo: r.ativo !== false, perfil: r.perfil || 'vendedor', pesos: r.pesos || {}, metas: r.metas || {}, temAcesso: !!r.user_id }; });
    S.vendMap = {}; S.vend.forEach(function (v) { S.vendMap[v.id] = v; });
    S.ind = rs[1].data.map(function (r) { return { id: r.id, nome: r.nome, ordem: r.ordem || 0, ativo: r.ativo !== false, tetoLinha: r.teto_linha }; });
    S.lanc = rs[2].data.map(function (r) { return { id: r.id, vendedorId: r.vendedor_id, mes: r.mes, meta: r.meta || {}, real: r.real || {}, pesos: r.pesos || {}, status: r.status || '', obs: r.obs || '', override: r.override }; });
    S.lancMap = {}; S.lanc.forEach(function (l) { S.lancMap[l.id] = l; });
    if (S.sess) {
      const v = S.vendMap[S.sess.id];
      if (!v || v.ativo === false) { S.sb.auth.signOut(); return; }
      S.sess.perfil = v.perfil;
      if (!S.mes) pickMonth();
    }
    if (!silent) render();
  }
  function pickMonth() {
    const ms = S.lanc.map(function (l) { return l.mes; }).sort();
    S.mes = ms.length ? ms[ms.length - 1] : RM.months(S)[Math.min(new Date().getMonth(), 11)];
  }
  let rtTimer = null;
  function subscribeRT() {
    if (S.ch) return;
    const sched = function () { clearTimeout(rtTimer); rtTimer = setTimeout(function () { fetchAll(); }, 400); };
    let ch = S.sb.channel('rm-live');
    ['vendedores', 'indicadores', 'lancamentos', 'config'].forEach(function (t) { ch = ch.on('postgres_changes', { event: '*', schema: 'public', table: t }, sched); });
    ch.subscribe(); S.ch = ch;
  }

  function blocked() {
    const a = document.activeElement;
    return !!S.modal || !!(a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && root.contains(a) && S.sess);
  }
  function render(force) {
    if (!force && blocked()) { S.stale = true; return; }
    S.stale = false;
    if (!S.ready) return;
    root.replaceChildren(S.recovery ? recoveryView() : S.sess ? shell() : S.noReg ? noRegView() : loginView());
  }
  addEventListener('focusout', function () { if (S.stale) setTimeout(function () { if (S.stale && !blocked()) render(); }, 80); });
  function logout() { S.sb.auth.signOut(); }

  /* ---------- login (usuário + senha) ---------- */
  const loginEmail = function (u) { return u + '@' + ((window.RM_CONFIG && window.RM_CONFIG.dominio) || 'login.revendamais.app'); };
  const msgCodigo = function (s) {
    return { invalido: 'Usuário ou código inválido, ou o código expirou. Peça um novo ao gestor.', bloqueado: 'Código bloqueado por excesso de tentativas. Peça um novo ao gestor.',
      ja_ativo: 'Este usuário já fez o primeiro acesso. Se esqueceu a senha, use “Esqueci minha senha” com um novo código do gestor.', sem_conta: 'Este usuário ainda não fez o primeiro acesso. Use “Primeiro acesso”.',
      curta: 'Use uma senha com ao menos 8 caracteres.' }[s] || 'Não foi possível concluir. Tente de novo.';
  };
  function loginView() {
    const mode = S.mode;
    const err = h('div', { class: 'err', style: S.loginErr ? '' : 'display:none', text: S.loginErr });
    const msg = h('div', { class: 'okm', style: S.loginMsg ? '' : 'display:none', text: S.loginMsg });
    const fail = function (m) { err.textContent = m; err.style.display = ''; msg.style.display = 'none'; };
    const mk = function (id, type, ac) { return h('input', { class: 'inp', id: id, type: type, autocomplete: ac, autocapitalize: 'none', spellcheck: 'false' }); };
    const usr = mk('lu', 'text', 'username');
    const cod = mode === 'in' ? null : mk('lc', 'text', 'off');
    const pw = mk('lp', 'password', mode === 'in' ? 'current-password' : 'new-password');
    const pw2 = mode === 'in' ? null : mk('lp2', 'password', 'new-password');
    const btn = h('button', { class: 'btn br', type: 'submit', text: { in: 'Entrar', up: 'Criar minha senha', forgot: 'Definir nova senha' }[mode] });
    const form = h('form', {
      onsubmit: async function (e) {
        e.preventDefault(); err.style.display = 'none'; msg.style.display = 'none';
        const u = RM.slug(usr.value);
        if (!u) return fail('Informe o usuário.');
        if (mode !== 'in') {
          if (!cod.value.trim()) return fail('Informe o código de acesso que o gestor enviou.');
          if (pw.value.length < 8) return fail('Use uma senha com ao menos 8 caracteres.');
          if (pw.value !== pw2.value) return fail('As senhas não conferem.');
        }
        const label = btn.textContent; btn.disabled = true; btn.textContent = 'Aguarde…';
        try {
          if (mode === 'in') { chk(await S.sb.auth.signInWithPassword({ email: loginEmail(u), password: pw.value })); }
          else if (mode === 'up') {
            S.linking = true;
            const p = chk(await S.sb.rpc('preparar_acesso', { p_usuario: u, p_codigo: cod.value }));
            if (p.data !== 'ok') { S.linking = false; fail(msgCodigo(p.data)); btn.disabled = false; btn.textContent = label; return; }
            const su = chk(await S.sb.auth.signUp({ email: loginEmail(u), password: pw.value }));
            if (!su.data || !su.data.session) { S.linking = false; fail('Não foi possível criar o acesso agora. Tente novamente; se persistir, avise o gestor.'); btn.disabled = false; btn.textContent = label; return; }
            const v = chk(await S.sb.rpc('vincular_acesso', { p_codigo: cod.value }));
            if (v.data !== 'ok') { S.linking = false; await S.sb.auth.signOut(); await new Promise(function (r) { setTimeout(r, 80); }); S.mode = 'up'; S.loginErr = msgCodigo(v.data); render(true); return; }
            S.linking = false; S.loadedFor = null; await onSession(); return;
          } else {
            const r = chk(await S.sb.rpc('redefinir_senha', { p_usuario: u, p_codigo: cod.value, p_senha: pw.value }));
            if (r.data !== 'ok') { fail(msgCodigo(r.data)); btn.disabled = false; btn.textContent = label; return; }
            S.loginMsg = 'Senha alterada. Entre com o usuário e a nova senha.'; S.mode = 'in'; render(true); return;
          }
        } catch (er) { S.linking = false; fail(ptErr(er && er.message)); }
        btn.disabled = false; btn.textContent = label;
      }
    }, err, msg,
    h('div', { class: 'fld' }, h('label', { for: 'lu', text: 'Usuário' }), usr),
    cod ? h('div', { class: 'fld' }, h('label', { for: 'lc', text: 'Código de acesso (enviado pelo gestor)' }), cod) : null,
    h('div', { class: 'fld' }, h('label', { for: 'lp', text: mode === 'in' ? 'Senha' : 'Crie uma senha (mín. 8 caracteres)' }), pw),
    pw2 ? h('div', { class: 'fld' }, h('label', { for: 'lp2', text: 'Repita a senha' }), pw2) : null, btn);
    const go = function (m) { S.mode = m; S.loginErr = ''; S.loginMsg = ''; render(true); };
    const links = mode === 'in'
      ? [h('hr'), h('button', { class: 'lk', onclick: function () { go('up'); }, text: 'Primeiro acesso? Use seu código' }), h('br'), h('button', { class: 'lk', onclick: function () { go('forgot'); }, text: 'Esqueci minha senha' })]
      : [h('hr'), h('button', { class: 'lk', onclick: function () { go('in'); }, text: 'Voltar ao login' })];
    const sub = { in: 'Entre com seu usuário e senha.', up: 'Informe o usuário e o código que o gestor te enviou e crie sua senha.', forgot: 'Peça um novo código ao gestor e use-o aqui para criar uma nova senha.' }[mode];
    return h('div', { class: 'login' }, h('div', { class: 'card lbox' }, logo(), h('h1', { text: 'Calculadora de Variável' }), h('p', { class: 's', text: sub }), form, links));
  }

  function noRegView() {
    return h('div', { class: 'login' }, h('div', { class: 'card lbox' }, logo(), h('h1', { text: 'Acesso não liberado' }),
      h('p', { class: 's', text: 'Seu usuário não está vinculado a um cadastro ativo. Procure o gestor.' }),
      h('button', { class: 'btn br', onclick: logout, text: 'Sair' })));
  }

  function newPwForm(onDone, cancel) {
    const pw = h('input', { class: 'inp', type: 'password', autocomplete: 'new-password' }), pw2 = h('input', { class: 'inp', type: 'password', autocomplete: 'new-password' });
    const err = h('div', { class: 'err', style: 'display:none' });
    const go = async function () {
      err.style.display = 'none';
      const fail = function (m) { err.textContent = m; err.style.display = ''; };
      if (pw.value.length < 8) return fail('Use uma senha com ao menos 8 caracteres.');
      if (pw.value !== pw2.value) return fail('As senhas não conferem.');
      try { chk(await S.sb.auth.updateUser({ password: pw.value })); onDone(); } catch (e) { fail(ptErr(e && e.message)); }
    };
    return { err: err, pw: pw, pw2: pw2, go: go };
  }
  function recoveryView() {
    const f = newPwForm(function () { S.recovery = false; S.loginMsg = ''; RM.toast('Senha alterada.'); render(true); });
    return h('div', { class: 'login' }, h('div', { class: 'card lbox' }, logo(), h('h1', { text: 'Nova senha' }), h('p', { class: 's', text: 'Defina a nova senha de acesso.' }),
      h('form', { onsubmit: function (e) { e.preventDefault(); f.go(); } }, f.err,
        h('div', { class: 'fld' }, h('label', { text: 'Nova senha (mín. 8 caracteres)' }), f.pw), h('div', { class: 'fld' }, h('label', { text: 'Repita a senha' }), f.pw2),
        h('button', { class: 'btn br', type: 'submit', text: 'Salvar senha' }))));
  }
  function pwModal() {
    openModal('Alterar minha senha', function (close) {
      const f = newPwForm(function () { RM.toast('Senha alterada.'); close(); });
      return { body: h('div', null, h('div', { class: 'fld' }, h('label', { text: 'Nova senha (mín. 8 caracteres)' }), f.pw), h('div', { class: 'fld' }, h('label', { text: 'Repita a senha' }), f.pw2), f.err),
        actions: [h('button', { class: 'btn gh', onclick: close, text: 'Cancelar' }), h('button', { class: 'btn br', onclick: f.go, text: 'Salvar' })] };
    });
  }

  /* ---------- shell ---------- */
  function shell() {
    const adm = isAdmin();
    const views = adm ? [['geral', 'Visão geral'], ['indiv', 'Individual'], ['metas', 'Metas e pesos'], ['vend', 'Vendedores'], ['param', 'Parâmetros']] : [['calc', 'Minha calculadora'], ['dash', 'Meu dashboard']];
    if (!views.some(function (x) { return x[0] === S.view; })) S.view = views[0][0];
    const monthly = S.view !== 'vend' && S.view !== 'param';
    const withData = {}; S.lanc.forEach(function (l) { withData[l.mes] = 1; });
    const msel = !monthly ? null : h('select', { class: 'sel', 'aria-label': 'Mês', onchange: function (e) { S.mes = e.target.value; S.sim = {}; render(true); } },
      RM.months(S).map(function (m) { return h('option', { value: m, selected: m === S.mes, text: RM.mesLabel(m) + (withData[m] ? ' •' : '') }); }));
    const top = h('div', { class: 'top' }, logo(),
      h('div', { class: 'tabs', role: 'tablist' }, views.map(function (x) { return h('button', { class: 'pill' + (S.view === x[0] ? ' on' : ''), role: 'tab', onclick: function () { S.view = x[0]; render(true); }, text: x[1] }); })),
      h('span', { class: 'sp' }), msel,
      h('button', { class: 'ic', title: 'Alternar tema', 'aria-label': 'Alternar tema', onclick: function () { theme(true); }, text: '☾' }),
      h('div', { class: 'who' }, 'Olá, ', h('b', { text: me().nome }), h('button', { class: 'pill', onclick: pwModal, text: 'Senha' }), h('button', { class: 'pill', onclick: logout, text: 'Sair' })));
    const V = { calc: vCalcOnly, dash: vDashOnly, geral: aGeral, indiv: aIndiv, metas: aMetas, vend: aVend, param: aParam }[S.view];
    const banner = null;
    return h('div', null, top, h('main', { class: 'wrap', id: 'main' }, banner, V()));
  }
  const ttl = function (t, s, right) { return h('div', { class: 'ttl' }, h('div', null, h('h1', { text: t }), h('p', { text: s })), right || null); };
  const kpi = function (label, val, sub) { return h('div', { class: 'card kc' }, h('div', { class: 'kl', text: label }), h('div', { class: 'kv tnum', text: val }), h('div', { class: 'ks' }, sub)); };
  const tag = function (cls, text) { return h('em', { class: 'tag ' + cls, text: text }); };

  /* ---------- vendedor ---------- */
  function vCalcOnly() { const v = me(); return h('div', null, ttl('Minha calculadora', 'Resultado de ' + RM.mesLabel(S.mes) + ' · ' + v.nome + (v.equipe ? ' · ' + v.equipe : '')), calcView(v)); }
  function vDashOnly() { const v = me(); return h('div', null, ttl('Meu dashboard', 'Evolução e atingimento · ' + v.nome), dashView(v)); }

  // Calculadora com simulador local (não grava nada)
  function calcView(v) {
    const key = v.id + '_' + S.mes;
    const sim = S.sim[key] || (S.sim[key] = {});
    let r = RM.calc(S, v, S.mes, sim);
    const gaugeBox = h('div');
    const topTag = h('span');
    const body = h('tbody'), foot = h('tfoot');
    const cells = {};
    const paint = function () {
      r = RM.calc(S, v, S.mes, sim);
      r.lines.forEach(function (l) { const c = cells[l.id]; if (c) { c.pc.textContent = pct(l.pc); c.ct.textContent = pct(l.contrib); } });
      cells.tot.textContent = pct(r.tot); cells.fin.textContent = pct(r.fin);
      const b = RM.band(S, r.fin);
      topTag.replaceChildren(tag(b, RM.bandText[b]));
      gaugeBox.replaceChildren(RM.gauge(r.fin, b));
      cells.cap.textContent = r.ov != null ? 'Ajuste manual do gestor aplicado' + (r.obs ? ': ' + r.obs : '') : (r.tot > S.cfg.tetoTotal ? 'Limitado ao teto de ' + pct(S.cfg.tetoTotal, 0) : '');
      cells.dirty.style.display = Object.keys(sim).length ? '' : 'none';
    };
    r.lines.forEach(function (l) {
      const inp = h('input', { class: 'inp', inputmode: 'decimal', 'aria-label': 'Realizado de ' + l.nome, value: fmtIn(l.real), oninput: function (e) {
        sim[l.id] = RM.parse(e.target.value); e.target.classList.add('sim'); paint();
      } });
      const pc = h('td', { class: 'tnum', text: pct(l.pc) }), ct = h('td', { class: 'tnum', text: pct(l.contrib) });
      cells[l.id] = { pc: pc, ct: ct, inp: inp };
      body.append(h('tr', null, h('td', { class: 'l', text: l.nome }), h('td', { class: 'tnum', text: RM.num(l.meta) }), h('td', null, inp), pc, h('td', { class: 'tnum', text: pct(l.peso, 0) }), ct));
    });
    cells.tot = h('td', { class: 'tnum' }); cells.fin = h('td', { class: 'tnum' });
    foot.append(h('tr', null, h('td', { class: 'l', text: 'Total' }), h('td'), h('td'), h('td'), h('td', { class: 'tnum', text: pct(r.soma, 0) }), cells.tot));
    foot.append(h('tr', null, h('td', { class: 'l', text: 'Resultado final' }), h('td'), h('td'), h('td'), h('td'), cells.fin));
    cells.cap = h('p', { class: 'note' });
    cells.dirty = h('button', { class: 'btn gh sm', style: 'display:none', onclick: function () { S.sim[key] = {}; render(true); }, text: 'Restaurar valores oficiais' });
    const status = r.status ? tag(r.status.toLowerCase() === 'ok' ? 'up' : 'nu', r.status.toLowerCase() === 'ok' ? 'confirmado' : r.status) : null;
    const tbl = r.lines.length ? h('div', { class: 'tw' }, h('table', { class: 'big' },
      h('thead', null, h('tr', null, ['Indicador', 'Meta', 'Realizado', '% Resultado', 'Peso', '% do total'].map(function (t, i) { return h('th', { class: i ? '' : 'l', text: t }); }))), body, foot))
      : h('p', { class: 'note', text: 'Ainda não há metas cadastradas para você neste mês.' });
    const card = h('div', { class: 'card cc' },
      h('div', { class: 'sim-bar' }, h('div', { style: 'flex:1' }, h('h3', { text: 'Indicadores de ' + RM.mesLabel(S.mes) }), h('div', { class: 'mu', text: 'Altere o “Realizado” para simular. A simulação não altera os dados oficiais.' })), status, cells.dirty),
      tbl, cells.cap,
      !r.has ? h('p', { class: 'note', text: 'Ainda não há lançamento oficial neste mês; exibindo suas metas padrão.' }) : null,
      r.lines.length && Math.abs(r.soma - 1) > 0.0001 ? h('p', { class: 'note', text: 'Atenção: a soma dos pesos é ' + pct(r.soma, 0) + ' (o esperado é 100%).' }) : null);
    const gcard = h('div', { class: 'card cc' }, h('h3', { text: '% do total' }), h('div', { class: 'mu', text: 'Resultado em ' + RM.mesLabel(S.mes) }), h('div', { style: 'max-width:340px;margin:10px auto 0' }, gaugeBox), h('div', { style: 'text-align:center;margin-top:6px' }, topTag),
      h('p', { class: 'note', text: 'Verde a partir de ' + pct(S.cfg.faixaVerde, 0) + ' · amarelo a partir de ' + pct(S.cfg.faixaVermelha, 0) + ' · teto de ' + pct(S.cfg.tetoTotal, 0) + '.' }));
    paint();
    return h('div', { class: 'grid g21' }, card, gcard);
  }

  // Dashboard individual
  function dashView(v) {
    const ser = RM.series(S, v), have = ser.filter(function (p) { return p.v != null; });
    const cur = RM.calc(S, v, S.mes), cb = RM.band(S, cur.fin);
    const avg = have.length ? have.reduce(function (a, p) { return a + p.v; }, 0) / have.length : null;
    const best = have.slice().sort(function (a, b) { return b.v - a.v; })[0];
    const hit = have.filter(function (p) { return p.v >= S.cfg.faixaVerde; }).length;
    const line = RM.lineChart([{ name: v.nome, color: 'var(--brand)', points: ser.map(function (p) { return { label: p.label, v: p.v }; }) }], { refLine: S.cfg.faixaVerde, aria: '% do total por mês de ' + v.nome });
    const bars = RM.hbars(cur.lines.map(function (l) { return { label: l.nome, value: l.pc, cls: RM.band(S, l.pc), right: pct(l.pc, 0), mark: 1 }; }), 1.5);
    return h('div', null,
      h('div', { class: 'grid g4' },
        kpi('Resultado do mês', pct(cur.fin, 1), tag(cb, RM.bandText[cb])),
        kpi('Média do ano', pct(avg, 1), have.length + ' mês(es) com resultado'),
        kpi('Melhor mês', best ? pct(best.v, 1) : '–', best ? RM.mesLabel(best.mes) : ''),
        kpi('Meta batida', String(hit), 'de ' + have.length + ' mês(es)')),
      h('div', { class: 'grid g21 mt' },
        h('div', { class: 'card cc' }, h('h3', { text: '% do total' }), h('div', { class: 'mu', text: '% do total por mês · linha tracejada = 100%' }), line),
        h('div', { class: 'card cc' }, h('h3', { text: 'Atingimento por indicador' }), h('div', { class: 'mu', text: RM.mesLabel(S.mes) + ' · marca = 100% da meta' }), h('div', { style: 'margin-top:10px' }, cur.lines.length ? bars : h('p', { class: 'note', text: 'Sem indicadores neste mês.' })))));
  }

  /* ---------- administrador: visão geral ---------- */
  function aGeral() {
    const eqs = S.cfg.equipes || [];
    const list = sellers(S.equipe);
    const rows = list.filter(function (v) { return S.lancMap[v.id + '_' + S.mes]; }).map(function (v) { const r = RM.calc(S, v, S.mes); return { v: v, r: r, b: RM.band(S, r.fin) }; }).sort(function (a, b) { return b.r.fin - a.r.fin; });
    const n = rows.length, avg = n ? rows.reduce(function (a, x) { return a + x.r.fin; }, 0) / n : null;
    const cnt = { up: 0, wa: 0, dn: 0 }; rows.forEach(function (x) { cnt[x.b]++; });
    const sel = h('select', { class: 'sel', onchange: function (e) { S.equipe = e.target.value; render(true); } }, ['Todas'].concat(eqs).map(function (q) { return h('option', { value: q, selected: q === S.equipe, text: q === 'Todas' ? 'Todas as equipes' : q }); }));
    const share = function (c) { return n ? pct(c / n, 0) + ' do time' : ''; };

    // linha: média mensal por equipe
    const mkSeries = function (name, color, vs) {
      return { name: name, color: color, points: RM.months(S).map(function (m) {
        const vals = vs.filter(function (v) { return S.lancMap[v.id + '_' + m]; }).map(function (v) { return RM.calc(S, v, m).fin; });
        return { label: RM.MESES[+m.slice(5) - 1].toLowerCase(), v: vals.length ? vals.reduce(function (a, b) { return a + b; }, 0) / vals.length : null };
      }) };
    };
    const series = S.equipe === 'Todas' ? [mkSeries('Geral', 'var(--brand)', list)].concat(eqs.map(function (q, i) { return mkSeries(q, 'var(--k' + i + ')', sellers(q)); })) : [mkSeries(S.equipe, 'var(--brand)', list)];
    const lgx = h('div', { class: 'lgx' }, series.map(function (s) { return h('span', null, h('i', { style: 'background:' + s.color }), s.name); }));
    const line = RM.lineChart(series, { labels: series.length === 1, refLine: S.cfg.faixaVerde, aria: 'Média mensal' });

    // distribuição por equipe
    const dist = (S.equipe === 'Todas' ? eqs : [S.equipe]).map(function (q) {
      const rs = rows.filter(function (x) { return x.v.equipe === q; });
      const c = { dn: 0, wa: 0, up: 0 }; rs.forEach(function (x) { c[x.b]++; });
      return h('div', { style: 'margin-top:14px' }, h('div', { class: 'mu', style: 'margin-bottom:6px', text: q + ' · ' + rs.length + ' vendedor(es)' }),
        rs.length ? h('div', { class: 'stack' }, ['dn', 'wa', 'up'].filter(function (k) { return c[k]; }).map(function (k) { return h('div', { class: k, style: 'flex:' + c[k], text: String(c[k]) }); })) : h('div', { class: 'mu', text: 'sem lançamentos' }));
    });

    // atingimento agregado por indicador
    const aggr = activeInds().map(function (i) {
      let m = 0, r = 0;
      rows.forEach(function (x) { const l = x.r.lines.find(function (z) { return z.id === i.id; }); if (l) { m += l.meta; r += l.real; } });
      return { label: i.nome, value: m ? r / m : 0, cls: RM.band(S, m ? r / m : 0), right: m ? pct(r / m, 0) : '–', mark: 1, m: m, r: r };
    }).filter(function (x) { return x.m > 0; });

    const rank = RM.hbars(rows.map(function (x) { return { label: x.v.nome, value: x.r.fin, cls: x.b, right: pct(x.r.fin, 1), mark: 1 }; }), 1.5);
    const tb = h('tbody', null, rows.map(function (x) {
      return h('tr', null, h('td', { class: 'l', text: x.v.nome }), h('td', { class: 'l', text: x.v.equipe || '' }), h('td', { class: 'tnum', text: pct(x.r.fin) }),
        h('td', { class: 'l' }, tag(x.b, RM.bandText[x.b]), x.r.ov != null ? h('em', { class: 'tag nu', style: 'margin-left:6px', text: 'ajustado' }) : null),
        h('td', { class: 'l', text: x.r.status || '' }), h('td', null, h('button', { class: 'btn gh sm', onclick: function () { S.indSel = x.v.id; S.view = 'indiv'; render(true); }, text: 'Ver' })));
    }));
    const noLanc = list.length - n;
    return h('div', null,
      ttl('Visão geral', 'Resultado do time em ' + RM.mesLabel(S.mes), h('div', { class: 'filters' }, sel)),
      h('div', { class: 'grid g4' },
        kpi('Média do time', pct(avg, 1), n + ' vendedor(es) com lançamento' + (noLanc ? ' · ' + noLanc + ' sem lançamento' : '')),
        kpi('Meta batida', String(cnt.up), share(cnt.up)), kpi('Perto da meta', String(cnt.wa), share(cnt.wa)), kpi('Abaixo da meta', String(cnt.dn), share(cnt.dn))),
      h('div', { class: 'grid g12 mt' },
        h('div', { class: 'card cc' }, h('h3', { text: 'Ranking do mês' }), h('div', { class: 'mu', text: 'Resultado final por vendedor · marca = 100%' }), h('div', { style: 'margin-top:10px' }, n ? rank : h('p', { class: 'note', text: 'Sem lançamentos neste mês.' }))),
        h('div', { class: 'grid', style: 'align-content:start' },
          h('div', { class: 'card cc' }, h('h3', { text: 'Distribuição por faixa' }), h('div', { class: 'mu' }, 'vermelho < ' + pct(S.cfg.faixaVermelha, 0) + ' · amarelo < ' + pct(S.cfg.faixaVerde, 0) + ' · verde acima'), dist),
          h('div', { class: 'card cc' }, h('h3', { text: 'Atingimento por indicador' }), h('div', { class: 'mu', text: 'Total realizado ÷ total das metas do time' }), h('div', { style: 'margin-top:8px' }, aggr.length ? RM.hbars(aggr, 1.5) : h('p', { class: 'note', text: 'Sem dados.' }))))),
      h('div', { class: 'card cc mt' }, h('h3', { text: '% do total por mês' }), h('div', { class: 'mu', text: 'Média dos vendedores com lançamento no mês' }), lgx, line),
      h('div', { class: 'card cc mt' }, h('h3', { text: 'Resultados do mês' }), h('div', { class: 'tw', style: 'margin-top:8px' }, h('table', null,
        h('thead', null, h('tr', null, ['Vendedor', 'Equipe', 'Resultado', 'Faixa', 'Confirmação', ''].map(function (t, i) { return h('th', { class: i === 2 ? '' : 'l', text: t }); }))), tb))));
  }

  function aIndiv() {
    const list = sellers();
    if (!list.length) return h('div', null, ttl('Individual', 'Nenhum vendedor cadastrado.'));
    if (!S.indSel || !S.vendMap[S.indSel]) S.indSel = list[0].id;
    const v = S.vendMap[S.indSel];
    const sel = h('select', { class: 'sel', 'aria-label': 'Vendedor', onchange: function (e) { S.indSel = e.target.value; S.sim = {}; render(true); } }, list.map(function (x) { return h('option', { value: x.id, selected: x.id === S.indSel, text: x.nome + (x.equipe ? ' · ' + x.equipe : '') }); }));
    return h('div', null, ttl('Individual', 'Dashboard e calculadora de ' + v.nome, h('div', { class: 'filters' }, sel)), dashView(v), h('div', { class: 'mt' }, calcView(v)));
  }

  /* ---------- administrador: metas e pesos ---------- */
  function composeL(v, key) {
    const L = S.lancMap[key], d = S.drafts[key] || {};
    const base = L || { meta: v.metas || {}, pesos: v.pesos || {}, real: {} };
    const ov = d.override !== undefined ? d.override : (L && L.override != null ? L.override : null);
    return { vendedorId: v.id, mes: S.mes, meta: Object.assign({}, base.meta, d.meta), pesos: Object.assign({}, base.pesos, d.pesos), real: Object.assign({}, base.real, d.real),
      status: d.status !== undefined ? d.status : (L && L.status) || '', obs: d.obs !== undefined ? d.obs : (L && L.obs) || '', override: ov };
  }
  async function saveRow(v) {
    const key = v.id + '_' + S.mes, L = composeL(v, key);
    const ov = L.override != null && !isNaN(L.override) ? L.override : null;
    const row = { id: key, vendedor_id: v.id, mes: S.mes, meta: L.meta, pesos: L.pesos, real: L.real, status: L.status || '', obs: L.obs || '', override: ov };
    const ok = await guard(async function () { chk(await S.sb.from('lancamentos').upsert(row)); return true; });
    if (ok) {
      delete S.drafts[key];
      const lm = { id: key, vendedorId: v.id, mes: S.mes, meta: L.meta, real: L.real, pesos: L.pesos, status: L.status || '', obs: L.obs || '', override: ov };
      S.lancMap[key] = lm; S.lanc = S.lanc.filter(function (x) { return x.id !== key; }).concat([lm]);
    }
    return !!ok;
  }

  function aMetas() {
    const inds = activeInds(), list = sellers(S.equipe);
    const sel = h('select', { class: 'sel', onchange: function (e) { S.equipe = e.target.value; render(true); } }, ['Todas'].concat(S.cfg.equipes || []).map(function (q) { return h('option', { value: q, selected: q === S.equipe, text: q === 'Todas' ? 'Todas as equipes' : q }); }));
    const dirtyKeys = function () { return list.map(function (v) { return v.id + '_' + S.mes; }).filter(function (k) { return S.drafts[k]; }); };
    const saveAll = h('button', { class: 'btn br', text: 'Salvar alterações', onclick: async function (e) {
      const btn = e.target; btn.disabled = true; let n = 0;
      for (const v of list) { if (S.drafts[v.id + '_' + S.mes]) { if (await saveRow(v)) n++; else break; } }
      btn.disabled = false; if (n) RM.toast(n + ' lançamento(s) salvo(s).'); render(true);
    } });
    const seedBtn = h('button', { class: 'btn gh', text: 'Criar mês com as metas padrão', title: 'Cria o lançamento deste mês, com as metas e pesos padrão, para quem ainda não tem', onclick: async function (e) {
      const btn = e.target; btn.disabled = true;
      const rows = list.filter(function (v) { return !S.lancMap[v.id + '_' + S.mes]; }).map(function (v) { return { id: v.id + '_' + S.mes, vendedor_id: v.id, mes: S.mes, meta: v.metas || {}, pesos: v.pesos || {}, real: {}, status: 'Aguardando' }; });
      if (rows.length) { const ok = await guard(async function () { chk(await S.sb.from('lancamentos').upsert(rows)); return true; }); if (ok) { RM.toast(rows.length + ' lançamento(s) criado(s).'); await fetchAll(); } }
      else RM.toast('Todos já têm lançamento neste mês.');
      btn.disabled = false;
    } });

    const head1 = [h('th', { class: 'l stk', rowspan: 2, text: 'Vendedor' })];
    const head2 = [];
    inds.forEach(function (i) { head1.push(h('th', { class: 'grp', colspan: 3, text: i.nome })); head2.push(h('th', { class: 'gl', text: 'Meta' }), h('th', { text: 'Peso %' }), h('th', { text: 'Real.' })); });
    ['Σ pesos', 'Resultado', 'Ajuste %', 'Status', ''].forEach(function (t) { head1.push(h('th', { class: 'gl', rowspan: 2, text: t })); });

    const body = list.map(function (v) {
      const key = v.id + '_' + S.mes;
      const tr = h('tr', { class: S.drafts[key] ? 'dirty' : '' });
      const resC = h('td', { class: 'tnum gl' }), sumC = h('td', { class: 'tnum gl' });
      const L0 = composeL(v, key);
      const paint = function () {
        const L = composeL(v, key), r = RM.calc(S, v, S.mes, null, L);
        resC.textContent = pct(r.fin, 1); resC.className = 'tnum gl'; resC.style.color = 'var(--' + RM.band(S, r.fin) + ')'; resC.style.fontWeight = '600';
        sumC.textContent = pct(r.soma, 0); sumC.style.color = Math.abs(r.soma - 1) > 0.0001 && r.lines.length ? 'var(--dn)' : '';
        tr.classList.toggle('dirty', !!S.drafts[key]); save.disabled = !S.drafts[key];
      };
      const touch = function (fn) { const d = S.drafts[key] || (S.drafts[key] = { meta: {}, pesos: {}, real: {} }); fn(d); paint(); };
      const save = h('button', { class: 'btn gh sm', text: 'Salvar', onclick: async function () { save.disabled = true; if (await saveRow(v)) { RM.toast('Salvo: ' + v.nome); paint(); } else save.disabled = false; } });
      tr.append(h('td', { class: 'stk', text: v.nome }));
      inds.forEach(function (i) {
        tr.append(h('td', { class: 'gl' }, h('input', { class: 'inp sm', inputmode: 'decimal', 'aria-label': 'Meta ' + i.nome + ' ' + v.nome, value: fmtIn(L0.meta[i.id]), oninput: function (e) { touch(function (d) { d.meta[i.id] = RM.parse(e.target.value); }); } })));
        tr.append(h('td', null, h('input', { class: 'inp sm', inputmode: 'decimal', 'aria-label': 'Peso ' + i.nome + ' ' + v.nome, value: fmtIn(L0.pesos[i.id] != null ? Math.round(L0.pesos[i.id] * 10000) / 100 : 0), oninput: function (e) { touch(function (d) { d.pesos[i.id] = RM.parse(e.target.value) / 100; }); } })));
        tr.append(h('td', null, h('input', { class: 'inp sm', inputmode: 'decimal', 'aria-label': 'Realizado ' + i.nome + ' ' + v.nome, value: fmtIn(L0.real[i.id]), oninput: function (e) { touch(function (d) { d.real[i.id] = RM.parse(e.target.value); }); } })));
      });
      tr.append(sumC, resC,
        h('td', { class: 'gl' }, h('input', { class: 'inp sm', inputmode: 'decimal', placeholder: '–', title: 'Ajuste manual do resultado final (% do total). Deixe em branco para usar o cálculo.', 'aria-label': 'Ajuste manual ' + v.nome, value: L0.override != null ? fmtIn(Math.round(L0.override * 10000) / 100) : '', oninput: function (e) { const t = e.target.value.trim(); touch(function (d) { d.override = t === '' ? null : RM.parse(t) / 100; }); } })),
        h('td', { class: 'gl' }, h('select', { class: 'sel2', 'aria-label': 'Status ' + v.nome, onchange: function (e) { touch(function (d) { d.status = e.target.value; }); } }, ['', 'Aguardando', 'OK'].map(function (s) { return h('option', { value: s, selected: s === (L0.status || ''), text: s || '–' }); }))),
        h('td', null, save));
      paint(); save.disabled = !S.drafts[key];
      return tr;
    });
    return h('div', null,
      ttl('Metas e pesos', 'Metas, pesos e realizado de ' + RM.mesLabel(S.mes) + ' por vendedor', h('div', { class: 'filters' }, sel, seedBtn, saveAll)),
      h('div', { class: 'card cc' }, h('div', { class: 'tw ag' }, h('table', null, h('thead', null, h('tr', null, head1), h('tr', null, head2)), h('tbody', null, body))),
        h('p', { class: 'note', text: 'Pesos em %, por vendedor; a soma deve fechar 100%. O “Ajuste %” substitui o resultado calculado (use para acertos combinados com o gestor). Mudanças ficam destacadas até serem salvas.' })));
  }

  /* ---------- administrador: vendedores ---------- */
  function aVend() {
    const list = S.vend.slice().sort(function (a, b) { return (a.perfil === 'admin' ? 0 : 1) - (b.perfil === 'admin' ? 0 : 1) || a.nome.localeCompare(b.nome, 'pt-BR'); });
    const fmtD = function (iso) { const d = new Date(iso); return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2); };
    const rows = list.map(function (v) {
      const c = S.codes[v.id], valido = c && new Date(c.exp) > new Date();
      return h('tr', null, h('td', { class: 'l', text: v.nome }), h('td', { class: 'l pw', text: v.id }), h('td', { class: 'l', text: v.equipe || '–' }),
        h('td', { class: 'l' }, tag(v.perfil === 'admin' ? 'wa' : 'nu', v.perfil === 'admin' ? 'administrador' : 'vendedor')),
        h('td', { class: 'l' }, v.ativo === false ? tag('dn', 'inativo') : tag('up', 'ativo')),
        h('td', { class: 'l' }, v.temAcesso ? tag('up', 'já acessou') : tag('dn', 'não acessou'), valido ? h('em', { class: 'tag wa', style: 'margin-left:6px', text: c.tentativas >= 5 ? 'código bloqueado' : 'código até ' + fmtD(c.exp) }) : null),
        h('td', null, h('button', { class: 'btn gh sm', onclick: function () { codesModal([v]); }, text: v.temAcesso ? 'Novo código' : 'Gerar código' }), ' ', h('button', { class: 'btn gh sm', onclick: function () { vendModal(v); }, text: 'Editar' })));
    });
    const pend = list.filter(function (v) { return v.ativo !== false && !v.temAcesso && !(S.codes[v.id] && new Date(S.codes[v.id].exp) > new Date() && S.codes[v.id].tentativas < 5); });
    return h('div', null,
      ttl('Vendedores', 'Cadastro, acesso por usuário e código, e metas e pesos padrão', h('div', { class: 'filters' }, h('button', { class: 'btn gh', onclick: bulkModal, text: 'Editar usuários' }), h('button', { class: 'btn gh', onclick: function () { if (pend.length) codesModal(pend); else RM.toast('Todos já acessaram ou têm código válido.'); }, text: 'Gerar códigos pendentes (' + pend.length + ')' }), h('button', { class: 'btn br', onclick: function () { vendModal(null); }, text: 'Novo vendedor' }))),
      h('div', { class: 'card cc' }, h('div', { class: 'tw' }, h('table', null, h('thead', null, h('tr', null, ['Nome', 'Usuário', 'Equipe', 'Perfil', 'Situação', 'Acesso', ''].map(function (t) { return h('th', { class: t ? 'l' : '', text: t }); }))), h('tbody', null, rows))),
        h('p', { class: 'note', text: 'Como funciona: gere um código para a pessoa e envie a ela em mensagem individual. No primeiro acesso ela informa usuário + código e cria a própria senha. O código vale 7 dias, serve uma só vez e bloqueia após 5 erros. Esqueceu a senha? Gere um novo código.' })));
  }

  function codesModal(targets) {
    openModal('Códigos de acesso', function (close) {
      const out = h('div'), prog = h('p', { class: 'note', style: 'margin:0 0 10px' });
      const go = h('button', { class: 'btn br', text: 'Gerar ' + targets.length + ' código(s)', onclick: async function () {
        go.disabled = true; const res = [];
        for (let i = 0; i < targets.length; i++) {
          prog.textContent = 'Gerando ' + (i + 1) + ' de ' + targets.length + '…';
          const v = targets[i];
          const c = await guard(async function () { return chk(await S.sb.rpc('gerar_codigo', { p_vendedor: v.id })).data; });
          if (!c) break; res.push([v, c]);
        }
        prog.textContent = res.length + ' código(s) gerado(s). Anote agora: eles não ficam visíveis depois. Valem por 7 dias e funcionam uma única vez.';
        out.replaceChildren(h('div', { class: 'tw' }, h('table', null, h('thead', null, h('tr', null, h('th', { class: 'l', text: 'Nome' }), h('th', { class: 'l', text: 'Usuário' }), h('th', { class: 'l', text: 'Código' }))),
          h('tbody', null, res.map(function (x) { return h('tr', null, h('td', { class: 'l', text: x[0].nome }), h('td', { class: 'l pw', text: x[0].id }), h('td', { class: 'l pw', text: x[1] })); })))),
        h('div', { class: 'mf' }, h('button', { class: 'btn gh', text: 'Copiar tudo', onclick: function () {
          const txt = res.map(function (x) { return x[0].nome + '\tusuário: ' + x[0].id + '\tcódigo: ' + x[1]; }).join('\n');
          try { navigator.clipboard.writeText(txt).then(function () { RM.toast('Copiado.'); }, function () { RM.toast('Não foi possível copiar.', true); }); } catch (e) { RM.toast('Não foi possível copiar.', true); }
        } })));
        go.style.display = 'none'; fetchAll();
      } });
      return { body: h('div', null, h('p', { class: 'note', style: 'margin:0 0 12px', text: targets.length === 1 ? 'Um novo código para ' + targets[0].nome + ' substitui qualquer código anterior.' : 'Um código novo para cada pessoa da lista, sem alterar quem já tem acesso.' }), prog, out),
        actions: [h('button', { class: 'btn gh', onclick: close, text: 'Fechar' }), go] };
    });
  }

  function vendModal(v) {
    const novo = !v, inds = activeInds();
    openModal(novo ? 'Novo vendedor' : 'Editar ' + v.nome, function (close) {
      v = v || { pesos: {}, metas: {}, perfil: 'vendedor', ativo: true, equipe: (S.cfg.equipes || [])[0] || '' };
      const nome = h('input', { class: 'inp w', value: v.nome || '' });
      const user = h('input', { class: 'inp w', value: v.id || '', placeholder: 'ex.: joao (deixe vazio para usar o nome)', autocapitalize: 'none', spellcheck: 'false' });
      const eq = h('select', { class: 'inp w' }, [''].concat(S.cfg.equipes || []).map(function (q) { return h('option', { value: q, selected: q === (v.equipe || ''), text: q || '–' }); }));
      const perfil = h('select', { class: 'inp w' }, [['vendedor', 'Vendedor'], ['admin', 'Administrador']].map(function (o) { return h('option', { value: o[0], selected: o[0] === (v.perfil || 'vendedor'), text: o[1] }); }));
      const ativo = h('input', { type: 'checkbox', checked: v.ativo !== false });
      const err = h('div', { class: 'err', style: 'display:none' });
      const pesoIn = {}, metaIn = {};
      const grid = h('div', { class: 'indgrid' }, h('span', { class: 'h' }), h('span', { class: 'h', text: 'Meta padrão' }), h('span', { class: 'h', text: 'Peso padrão %' }));
      inds.forEach(function (i) {
        metaIn[i.id] = h('input', { class: 'inp sm', inputmode: 'decimal', value: fmtIn((v.metas || {})[i.id]) });
        pesoIn[i.id] = h('input', { class: 'inp sm', inputmode: 'decimal', value: fmtIn((v.pesos || {})[i.id] != null ? Math.round(v.pesos[i.id] * 10000) / 100 : 0) });
        grid.append(h('span', { text: i.nome }), metaIn[i.id], pesoIn[i.id]);
      });
      const ok = h('button', { class: 'btn br', text: 'Salvar', onclick: async function () {
        err.style.display = 'none';
        const fail = function (m) { err.textContent = m; err.style.display = ''; };
        if (!nome.value.trim()) return fail('Informe o nome.');
        let id = v.id, renameTo = null;
        if (!novo) {
          const nu = (user.value || '').trim().toLowerCase();
          if (nu && nu !== v.id) {
            if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(nu) || nu.length > 40) return fail('Usuário inválido: use só letras minúsculas, números e hífen (sem espaços nem acentos).');
            if (S.vendMap[nu]) return fail('Esse usuário já existe.');
            renameTo = nu;
          }
        }
        if (novo) { id = RM.slug(user.value || nome.value); if (!id) return fail('Informe um usuário válido (letras e números).'); if (S.vendMap[id]) return fail('Esse usuário já existe.'); }
        if (!novo && (!ativo.checked || perfil.value !== 'admin') && v.perfil === 'admin' && S.vend.filter(function (x) { return x.perfil === 'admin' && x.ativo !== false && x.id !== v.id; }).length < 1) return fail('Mantenha ao menos um administrador ativo.');
        if (!novo && id === S.sess.id && (perfil.value !== 'admin' || !ativo.checked)) return fail('Você não pode remover seu próprio acesso de administrador.');
        const pesos = {}, metas = {};
        inds.forEach(function (i) { pesos[i.id] = RM.parse(pesoIn[i.id].value) / 100; metas[i.id] = RM.parse(metaIn[i.id].value); });
        Object.keys(v.pesos || {}).forEach(function (k) { if (!(k in pesos)) pesos[k] = v.pesos[k]; });
        Object.keys(v.metas || {}).forEach(function (k) { if (!(k in metas)) metas[k] = v.metas[k]; });
        const row = { id: id, nome: nome.value.trim(), equipe: eq.value, perfil: perfil.value, ativo: ativo.checked, pesos: pesos, metas: metas };
        const run = async function () {
          ok.disabled = true;
          const done = await guard(async function () {
            chk(await S.sb.from('vendedores').upsert(row));
            if (renameTo) {
              const r = chk(await S.sb.rpc('renomear_usuario', { p_antigo: v.id, p_novo: renameTo })).data;
              if (r !== 'ok') throw new Error({ existe: 'Esse usuário já existe.', invalido: 'Usuário inválido.', inexistente: 'Cadastro não encontrado.' }[r] || 'Falha ao alterar o usuário.');
            }
            return true;
          });
          ok.disabled = false;
          if (!done) { await fetchAll(); return; }
          close();
          if (renameTo && v.id === S.sess.id) { RM.toast('Seu usuário mudou. Entre novamente com o novo usuário.'); await S.sb.auth.signOut(); return; }
          RM.toast(novo ? 'Vendedor salvo. Gere o código de acesso dele na lista.' : 'Vendedor salvo.'); await fetchAll();
        };
        if (renameTo && v.temAcesso) confirmModal('Alterar o usuário de ' + v.nome + '?', 'Ela(e) passa a entrar com o usuário “' + renameTo + '” (a senha continua a mesma) e será desconectada(o). Avise a pessoa.', run);
        else run();
      } });
      const del = novo ? null : h('button', { class: 'btn dg', text: 'Excluir', onclick: function () {
        if (v.id === S.sess.id) { err.textContent = 'Você não pode excluir o próprio acesso.'; err.style.display = ''; return; }
        confirmModal('Excluir ' + v.nome + '?', 'O cadastro e TODOS os lançamentos mensais dessa pessoa serão apagados. Para só bloquear o acesso, use “Acesso ativo”.', async function () {
          const r = await guard(async function () { chk(await S.sb.from('vendedores').delete().eq('id', v.id)); return true; });
          if (r) { RM.toast('Vendedor excluído.'); close(); await fetchAll(); }
        });
      } });
      return {
        body: h('div', null,
          h('div', { class: 'row2' }, h('div', { class: 'fld' }, h('label', { text: 'Nome' }), nome), h('div', { class: 'fld' }, h('label', { text: 'Usuário (login)' }), user)),
          h('div', { class: 'row2' }, h('div', { class: 'fld' }, h('label', { text: 'Equipe' }), eq), h('div', { class: 'fld' }, h('label', { text: 'Perfil' }), perfil)),
          h('label', { style: 'display:flex;gap:8px;align-items:center;font-size:14px;margin-bottom:16px' }, ativo, 'Acesso ativo'),
          h('div', { class: 'kl', style: 'margin:4px 0 8px', text: 'Metas e pesos padrão' }), grid,
          h('p', { class: 'note', text: 'Os padrões valem para meses sem lançamento. Cada mês pode ser ajustado em “Metas e pesos”.' }), err),
        actions: [del, h('button', { class: 'btn gh', onclick: close, text: 'Cancelar' }), ok]
      };
    });
  }


  // Edição em lote de nomes e usuários (logins)
  function bulkModal() {
    const list = S.vend.slice().sort(function (a, b) { return (a.perfil === 'admin' ? 0 : 1) - (b.perfil === 'admin' ? 0 : 1) || a.nome.localeCompare(b.nome, 'pt-BR'); });
    openModal('Editar usuários', function (close) {
      const rows = list.map(function (v) {
        return { v: v, nome: h('input', { class: 'inp w', value: v.nome, 'aria-label': 'Nome de ' + v.nome }), user: h('input', { class: 'inp w pw', value: v.id, autocapitalize: 'none', spellcheck: 'false', 'aria-label': 'Usuário de ' + v.nome }) };
      });
      const err = h('div', { class: 'err', style: 'display:none' });
      const fail = function (m) { err.textContent = m; err.style.display = ''; };
      const ok = h('button', { class: 'btn br', text: 'Salvar alterações', onclick: async function () {
        err.style.display = 'none';
        const plan = rows.map(function (r) { return { v: r.v, nome: r.nome.value.trim(), novo: r.user.value.trim().toLowerCase() }; });
        const rx = /^[a-z0-9]+(-[a-z0-9]+)*$/;
        for (const x of plan) {
          if (!x.nome) return fail('Há um nome em branco.');
          if (!rx.test(x.novo) || x.novo.length > 40) return fail('Usuário inválido para ' + x.v.nome + ': use só letras minúsculas, números e hífen (sem espaços nem acentos).');
        }
        const finals = plan.map(function (x) { return x.novo; });
        const dup = finals.filter(function (f, i) { return finals.indexOf(f) !== i; })[0];
        if (dup) return fail('O usuário “' + dup + '” aparece mais de uma vez.');
        const nomes = plan.filter(function (x) { return x.nome !== x.v.nome; });
        const ren = plan.filter(function (x) { return x.novo !== x.v.id; });
        if (!nomes.length && !ren.length) { close(); return; }
        const meChanged = ren.some(function (x) { return x.v.id === S.sess.id; });
        const proceed = async function () {
          ok.disabled = true; let fim = false;
          const done = await guard(async function () {
            for (const x of nomes) chk(await S.sb.from('vendedores').update({ nome: x.nome }).eq('id', x.v.id));
            const olds = ren.map(function (x) { return x.v.id; });
            const chain = ren.some(function (x) { return olds.indexOf(x.novo) >= 0; });   // troca em cadeia/cruzada: passa por nomes temporários
            const call = async function (de, para) {
              const r = chk(await S.sb.rpc('renomear_usuario', { p_antigo: de, p_novo: para })).data;
              if (r !== 'ok') throw new Error({ existe: 'O usuário ' + para + ' já existe.', invalido: 'Usuário inválido: ' + para, inexistente: 'Cadastro não encontrado: ' + de }[r] || 'Falha ao renomear ' + de);
            };
            if (chain) {
              const tag = Date.now().toString(36);
              for (let i = 0; i < ren.length; i++) { await call(ren[i].v.id, 'tmp-' + tag + '-' + i); }
              for (let i = 0; i < ren.length; i++) { await call('tmp-' + tag + '-' + i, ren[i].novo); }
            } else { for (const x of ren) await call(x.v.id, x.novo); }
            return true;
          });
          ok.disabled = false;
          if (done) {
            close();
            if (meChanged) { RM.toast('Seu usuário mudou. Entre novamente com o novo usuário.'); await S.sb.auth.signOut(); return; }
            RM.toast('Alterações salvas.'); await fetchAll();
          } else { await fetchAll(); }
        };
        if (ren.length) confirmModal('Alterar ' + ren.length + ' usuário(s)?', 'Quem já acessou passa a entrar com o novo usuário (a senha continua a mesma) e será desconectado. Avise as pessoas. Lançamentos e códigos acompanham a troca.', proceed);
        else proceed();
      } });
      return {
        body: h('div', null,
          h('p', { class: 'note', style: 'margin:0 0 12px', text: 'Altere o nome e/ou o usuário de login de quem precisar. Usuário: só letras minúsculas, números e hífen. Deixe como está quem não muda.' }),
          h('div', { class: 'tw', style: 'max-height:52vh;overflow:auto' }, h('table', null, h('thead', null, h('tr', null, h('th', { class: 'l', text: 'Nome' }), h('th', { class: 'l', text: 'Usuário (login)' }))),
            h('tbody', null, rows.map(function (r) { return h('tr', null, h('td', null, r.nome), h('td', null, r.user)); })))), err),
        actions: [h('button', { class: 'btn gh', onclick: close, text: 'Cancelar' }), ok]
      };
    });
  }

  function confirmModal(title, text, onYes) {
    const bg = h('div', { class: 'mbg', style: 'z-index:60' });
    const close = function () { bg.remove(); };
    bg.append(h('div', { class: 'card modal', style: 'max-width:440px' }, h('h2', { text: title }), h('p', { class: 'note', style: 'margin:0', text: text }),
      h('div', { class: 'mf' }, h('button', { class: 'btn gh', onclick: close, text: 'Cancelar' }), h('button', { class: 'btn dg', text: 'Confirmar', onclick: async function () { close(); await onYes(); } }))));
    document.body.append(bg);
  }

  /* ---------- administrador: parâmetros ---------- */
  function aParam() {
    const cfgDraft = { teto: Math.round(S.cfg.tetoTotal * 100), verm: Math.round(S.cfg.faixaVermelha * 100), verde: Math.round(S.cfg.faixaVerde * 100) };
    const num = function (key, label) { return h('div', { class: 'fld' }, h('label', { text: label }), h('input', { class: 'inp', inputmode: 'decimal', value: String(cfgDraft[key]), oninput: function (e) { cfgDraft[key] = RM.parse(e.target.value); } })); };
    const saveCfg = async function (patch, msg) {
      const next = Object.assign({}, S.cfg, patch);
      const ok = await guard(async function () { chk(await S.sb.from('config').upsert({ id: 'regras', data: next })); return true; });
      if (ok) { RM.toast(msg || 'Regras salvas.'); await fetchAll(); }
    };
    const rules = h('div', { class: 'card cc' }, h('h3', { text: 'Regras gerais' }), h('div', { class: 'mu', text: 'Valem para todos os vendedores' }),
      h('div', { class: 'grid g3 mt' }, num('teto', 'Teto do resultado (%)'), num('verm', 'Abaixo disto = vermelho (%)'), num('verde', 'A partir disto = verde (%)')),
      h('button', { class: 'btn br', text: 'Salvar regras', onclick: function () {
        if (cfgDraft.teto <= 0 || cfgDraft.verm <= 0 || cfgDraft.verde < cfgDraft.verm) { RM.toast('Confira os valores: o verde deve ser maior ou igual ao vermelho.', true); return; }
        saveCfg({ tetoTotal: cfgDraft.teto / 100, faixaVermelha: cfgDraft.verm / 100, faixaVerde: cfgDraft.verde / 100 });
      } }));

    const eqIn = h('input', { class: 'inp', placeholder: 'Nova equipe' });
    const eqs = h('div', { class: 'card cc' }, h('h3', { text: 'Equipes' }), h('div', { class: 'mu', text: 'Usadas no cadastro de vendedores e nos filtros' }),
      h('div', { class: 'chips mt' }, (S.cfg.equipes || []).map(function (q) { return h('span', { class: 'chip' }, q, h('button', { 'aria-label': 'Remover ' + q, title: 'Remover', text: '×', onclick: function () {
        const emUso = S.vend.some(function (v) { return v.equipe === q; });
        confirmModal('Remover a equipe “' + q + '”?', emUso ? 'Há vendedores nessa equipe; eles continuam cadastrados, mas sem aparecer nos filtros dessa equipe.' : 'A equipe será removida da lista.', function () { return saveCfg({ equipes: S.cfg.equipes.filter(function (x) { return x !== q; }) }, 'Equipe removida.'); });
      } })); })),
      h('div', { style: 'display:flex;gap:8px;margin-top:14px' }, eqIn, h('button', { class: 'btn gh', text: 'Adicionar', onclick: function () {
        const n = eqIn.value.trim(); if (!n) return;
        if ((S.cfg.equipes || []).indexOf(n) >= 0) { RM.toast('Essa equipe já existe.', true); return; }
        saveCfg({ equipes: (S.cfg.equipes || []).concat([n]) }, 'Equipe adicionada.');
      } })));

    const inds = S.ind.slice().sort(RM.byOrd).map(function (i) {
      const d = { nome: i.nome, ordem: i.ordem || 0, ativo: i.ativo !== false, teto: i.tetoLinha ? Math.round(i.tetoLinha * 100) : 0 };
      return h('tr', null,
        h('td', null, h('input', { class: 'inp sm', inputmode: 'numeric', value: String(d.ordem), 'aria-label': 'Ordem', oninput: function (e) { d.ordem = RM.parse(e.target.value); } })),
        h('td', { class: 'l' }, h('input', { class: 'inp w', value: d.nome, 'aria-label': 'Nome do indicador', oninput: function (e) { d.nome = e.target.value; } })),
        h('td', null, h('input', { class: 'inp sm', inputmode: 'decimal', value: d.teto ? String(d.teto) : '', placeholder: '–', 'aria-label': 'Teto da linha', title: 'Limita o % Resultado desta linha (ex.: 150). Em branco = sem limite.', oninput: function (e) { d.teto = RM.parse(e.target.value); } })),
        h('td', null, h('input', { type: 'checkbox', checked: d.ativo, 'aria-label': 'Ativo', onchange: function (e) { d.ativo = e.target.checked; } })),
        h('td', null, h('button', { class: 'btn gh sm', text: 'Salvar', onclick: async function () {
          if (!d.nome.trim()) { RM.toast('Informe o nome.', true); return; }
          const ok = await guard(async function () { chk(await S.sb.from('indicadores').upsert({ id: i.id, nome: d.nome.trim(), ordem: d.ordem, ativo: d.ativo, teto_linha: d.teto > 0 ? d.teto / 100 : null })); return true; });
          if (ok) { RM.toast('Indicador salvo.'); await fetchAll(); }
        } })));
    });
    const nn = h('input', { class: 'inp w', placeholder: 'ex.: Upgrade de plano' }), nt = h('input', { class: 'inp sm', inputmode: 'decimal', placeholder: '–' });
    const add = h('button', { class: 'btn br', text: 'Cadastrar indicador', onclick: async function () {
      const nome = nn.value.trim(); if (!nome) { RM.toast('Informe o nome do indicador.', true); return; }
      let id = RM.slug(nome).replace(/-/g, '_') || 'ind', k = 2; const base = id;
      while (S.ind.some(function (x) { return x.id === id; })) id = base + '_' + k++;
      const ord = S.ind.reduce(function (a, x) { return Math.max(a, x.ordem || 0); }, 0) + 1, teto = RM.parse(nt.value);
      const ok = await guard(async function () { chk(await S.sb.from('indicadores').upsert({ id: id, nome: nome, ordem: ord, ativo: true, teto_linha: teto > 0 ? teto / 100 : null })); return true; });
      if (ok) { await fetchAll(); nn.value = ''; nt.value = ''; RM.toast('Indicador cadastrado. Defina meta e peso de cada vendedor em “Vendedores” ou “Metas e pesos”.'); }
    } });
    const indCard = h('div', { class: 'card cc mt' }, h('h3', { text: 'Indicadores de meta' }), h('div', { class: 'mu', text: 'Cada indicador vira uma linha na calculadora. Desativar esconde o indicador dos novos lançamentos; o histórico é mantido.' }),
      h('div', { class: 'tw', style: 'margin-top:8px' }, h('table', null, h('thead', null, h('tr', null, h('th', { text: 'Ordem' }), h('th', { class: 'l', text: 'Nome' }), h('th', { text: 'Teto da linha %' }), h('th', { text: 'Ativo' }), h('th'))), h('tbody', null, inds))),
      h('div', { class: 'kl', style: 'margin:22px 0 8px', text: 'Novo indicador' }),
      h('div', { style: 'display:flex;gap:10px;align-items:center;flex-wrap:wrap' }, h('div', { style: 'flex:1;min-width:220px' }, nn), h('label', { class: 'mu', style: 'display:flex;gap:8px;align-items:center' }, 'Teto da linha %', nt), add));
    return h('div', null, ttl('Parâmetros', 'Indicadores de meta, regras de faixa e equipes'), h('div', { class: 'grid g2' }, rules, eqs), indCard);
  }

  init();
})();

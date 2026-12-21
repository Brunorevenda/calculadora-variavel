/* Núcleo: helpers de DOM, formatação, cálculo e senha */
(function () {
  'use strict';
  const RM = (window.RM = {});

  RM.MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

  RM.h = function (tag, props, ...kids) {
    const e = document.createElement(tag);
    for (const k in props || {}) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else if (k === 'value') e.value = v;
      else if (k === 'checked') e.checked = !!v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat(Infinity)) {
      if (c == null || c === false) continue;
      e.append(c.nodeType ? c : document.createTextNode(String(c)));
    }
    return e;
  };

  RM.svg = function (tag, attrs, ...kids) {
    const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
    for (const c of kids.flat(Infinity)) {
      if (c == null) continue;
      e.append(c.nodeType ? c : document.createTextNode(String(c)));
    }
    return e;
  };

  RM.pct = function (v, d) {
    if (v == null || isNaN(v)) return '–';
    d = d == null ? 2 : d;
    return (v * 100).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }) + '%';
  };
  RM.num = function (v) {
    if (v == null || isNaN(v)) return '–';
    return Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  };
  RM.parse = function (s) {
    if (s === '' || s == null) return 0;
    const n = Number(String(s).replace(',', '.'));
    return isNaN(n) ? 0 : n;
  };
  RM.slug = function (s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  };
  RM.mesLabel = function (m) {
    const p = String(m).split('-');
    return RM.MESES[+p[1] - 1] + '/' + p[0];
  };

  /* ---------- cálculo ---------- */
  RM.byOrd = function (a, b) { return (a.ordem || 0) - (b.ordem || 0); };

  // Calcula o resultado de um vendedor em um mês. `sim` = valores "realizado" simulados.
  RM.calc = function (S, v, mes, sim, Lover) {
    const L = Lover || S.lancMap[v.id + '_' + mes];
    const meta = L ? L.meta || {} : v.metas || {};
    const pesos = L ? L.pesos || {} : v.pesos || {};
    const real = Object.assign({}, L ? L.real || {} : {}, sim || {});
    const lines = [];
    let tot = 0;
    S.ind.slice().sort(RM.byOrd).forEach(function (i) {
      const p = +pesos[i.id] || 0, m = +meta[i.id] || 0;
      if (!p && !m) return;
      if (i.ativo === false && !L) return;
      const r = +real[i.id] || 0;
      const pc = m > 0 ? r / m : 0;
      const pcL = i.tetoLinha > 0 ? Math.min(pc, i.tetoLinha) : pc;
      const c = pcL * p;
      tot += c;
      lines.push({ id: i.id, nome: i.nome, meta: m, real: r, pc: pc, peso: p, contrib: c });
    });
    const soma = lines.reduce(function (a, l) { return a + l.peso; }, 0);
    const ov = L && L.override != null && L.override !== '' ? +L.override : null;
    const fin = ov != null ? ov : Math.min(tot, S.cfg.tetoTotal);
    return { lines: lines, tot: tot, fin: fin, soma: soma, ov: ov, has: !!L, status: (L && L.status) || '', obs: (L && L.obs) || '' };
  };

  RM.band = function (S, v) {
    if (v < S.cfg.faixaVermelha) return 'dn';
    if (v < S.cfg.faixaVerde) return 'wa';
    return 'up';
  };
  RM.bandText = { dn: 'abaixo da meta', wa: 'perto da meta', up: 'meta batida' };

  RM.months = function (S) {
    const out = [];
    for (let i = 1; i <= 12; i++) out.push(S.cfg.ano + '-' + String(i).padStart(2, '0'));
    return out;
  };

  RM.series = function (S, v) {
    return RM.months(S).map(function (m) {
      const has = !!S.lancMap[v.id + '_' + m];
      return { mes: m, label: RM.MESES[+m.slice(5) - 1].toLowerCase(), v: has ? RM.calc(S, v, m).fin : null };
    });
  };

  /* ---------- senha (PBKDF2) ---------- */
  function hex(buf) { return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join(''); }
  function unhex(s) { const a = new Uint8Array(s.length / 2); for (let i = 0; i < a.length; i++) a[i] = parseInt(s.substr(i * 2, 2), 16); return a; }
  RM.ITER = 120000;
  RM.derive = async function (pw, saltHex, iter) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(saltHex), iterations: iter }, key, 256);
    return hex(bits);
  };
  RM.makeCred = async function (pw) {
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    return { salt: salt, iter: RM.ITER, hash: await RM.derive(pw, salt, RM.ITER) };
  };
  RM.checkCred = async function (pw, cred) {
    if (!cred || !cred.hash) return false;
    const h = await RM.derive(pw, cred.salt, cred.iter || RM.ITER);
    let d = 0;
    for (let i = 0; i < h.length; i++) d |= h.charCodeAt(i) ^ cred.hash.charCodeAt(i);
    return d === 0 && h.length === cred.hash.length;
  };
  RM.genPw = function () {
    const al = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const r = crypto.getRandomValues(new Uint8Array(8));
    return Array.from(r).map(function (b) { return al[b % al.length]; }).join('');
  };

  /* ---------- toast ---------- */
  let tt;
  RM.toast = function (msg, bad) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.className = 'on' + (bad ? ' bad' : '');
    clearTimeout(tt);
    tt = setTimeout(function () { t.className = ''; }, bad ? 5000 : 2400);
  };
})();

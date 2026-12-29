/* ============================================================
   INVESTQUEST v3 — estado do jogo, XP/nível, fases, conquistas,
   recorde compartilhável e persistência
   ============================================================ */

let state = null;

function novoEstado() {
  const missoes = {};
  MISSOES.forEach((m) => (missoes[m.id] = false));

  return {
    cash: CONFIG.cashInicial,
    mes: 1,
    faseIdx: 0,
    faseConcluida: [],
    infinito: false,
    fim: false,
    venceu: false,
    introVisto: false,

    posicoes: {},
    custoMedio: {},
    ordens: [],              // ordens de compra condicionais
    divida: 0,               // empréstimo em aberto
    jaPegouEmprestimo: false,

    ciclos: JSON.parse(JSON.stringify(CICLOS_INICIAL)),
    npcPat: NPCS.reduce((patrimonios, n) => {
      patrimonios[n.id] = CONFIG.cashInicial;
      return patrimonios;
    }, {}),

    missoes,
    conquistas: [],          // ids de conquistas desbloqueadas
    rendaMes: 0,
    recorde: CONFIG.cashInicial,
    piorDrawdown: 0,
    picoPatrimonio: CONFIG.cashInicial,

    precosHist: {},          // { idAtivo: [últimos 12 preços] }
    rets: [],                // retornos mensais da carteira (p/ Sharpe)
    totalOps: 0,

    historico: [],
    equityCurve: [CONFIG.cashInicial],
    xp: 0,
    level: 1,
    totalMesesJogados: 0,
  };
}

function faseAtual() {
  return FASES[Math.min(state.faseIdx, FASES.length - 1)];
}

function temCorretagem() { return faseAtual().corretagem; }
function temIR() { return faseAtual().ir; }

function emprestimoLiberado() {
  return state.faseIdx >= CONFIG.emprestimo.liberadoNaFase - 1 ||
         state.faseConcluida.length > 0 ||
         state.infinito;
}

/* ---------- Patrimônio ---------- */
function patrimonio() {
  const ativos = state.cash + ATIVOS.reduce((s, a) => {
    const q = state.posicoes[a.id] || 0;
    return s + q * a.preco;
  }, 0);
  return ativos - state.divida;
}

function lucroTotal() { return patrimonio() - CONFIG.cashInicial; }

function ativosDiversificados() {
  return Object.keys(state.posicoes).filter((id) => state.posicoes[id] > 0).length;
}

function ativoDesbloqueado(a) {
  return !a.desbloqueiaNivel || state.level >= a.desbloqueiaNivel;
}

/* ---------- Oportunidade: preço vs média histórica ---------- */
function mediaHistorica(id) {
  const serie = state.precosHist[id];
  if (!serie || serie.length < 3) return null;
  return serie.reduce((s, v) => s + v, 0) / serie.length;
}

function vsMedia(id) {
  const m = mediaHistorica(id);
  if (m == null) return null;
  const a = ATIVOS.find((x) => x.id === id);
  return (a.preco - m) / m;
}

/* ---------- XP e nível ---------- */
function xpNecessario(level) {
  return CONFIG.xpPorNivel + (level - 1) * 75;
}

function ganharXP(qtd, motivo) {
  state.xp += Math.max(0, Math.round(qtd));
  let subiu = false;
  while (state.xp >= xpNecessario(state.level)) {
    state.xp -= xpNecessario(state.level);
    state.level++;
    subiu = true;
  }
  if (subiu) {
    adicionarEvento(`⭐ Você subiu para o nível ${state.level}! (${motivo})`, 'win');
    verificarDesbloqueios();
    if (typeof Efeitos !== 'undefined') Efeitos.subirNivel();
  }
}

function verificarDesbloqueios() {
  ATIVOS.forEach((a) => {
    if (a.desbloqueiaNivel && state.level === a.desbloqueiaNivel) {
      adicionarEvento(`🔓 Novo ativo desbloqueado: ${a.nome} (${a.ticker})!`, 'win');
    }
  });
}

/* ---------- Missões mensais ---------- */
function concluirMissao(id) {
  if (state.missoes[id]) return;
  const m = MISSOES.find((x) => x.id === id);
  if (!m) return;
  state.missoes[id] = true;
  ganharXP(m.xp, 'missão completa');
  adicionarEvento(`✅ Missão cumprida: "${m.texto}" (+${m.xp} XP)`, 'win');
}

function resetarMissoes() {
  MISSOES.forEach((m) => (state.missoes[m.id] = false));
}

function verificarMissaoDiversificacao() {
  if (ativosDiversificados() >= CONFIG.bonusDiversificacao) {
    concluirMissao('diversificada');
  }
}

/* ---------- Conquistas ---------- */
function verificarConquistas() {
  CONQUISTAS.forEach((c) => {
    if (state.conquistas.includes(c.id)) return;
    let ok = false;
    try { ok = c.test(state); } catch (e) { ok = false; }
    if (ok) {
      state.conquistas.push(c.id);
      adicionarEvento(`🏅 Conquista desbloqueada: ${c.icone} ${c.nome}!`, 'win');
      ganharXP(25, 'conquista');
      if (typeof Efeitos !== 'undefined') Efeitos.lucro();
    }
  });
}

/* ---------- Feed de eventos ---------- */
function adicionarEvento(texto, tipo = 'event') {
  state.historico.unshift({ texto, tipo, data: `Mês ${Math.min(state.mes, 999)}` });
  if (state.historico.length > 60) state.historico.pop();
}

/* ---------- Recorde e drawdown ---------- */
function atualizarRecorde() {
  const eq = patrimonio();
  if (eq > state.recorde) state.recorde = eq;
  if (eq > state.picoPatrimonio) state.picoPatrimonio = eq;
  const dd = ((eq - state.picoPatrimonio) / state.picoPatrimonio) * 100;
  if (dd < state.piorDrawdown) state.piorDrawdown = dd;
}

/* ---------- Nota do investidor (Sharpe) ---------- */
function notaInvestidor() {
  const r = state.rets;
  if (r.length < 3) return null;
  const media = r.reduce((s, v) => s + v, 0) / r.length;
  const variancia = r.reduce((s, v) => s + Math.pow(v - media, 2), 0) / r.length;
  const desvio = Math.sqrt(variancia);
  if (desvio < 1e-9) return 50;
  const sharpeAnual = ((media - CONFIG.riskFreeMes) / desvio) * Math.sqrt(12);
  // mapeia sharpe de -1 (0 pts) a 2,5 (100 pts)
  return Math.round(Math.max(0, Math.min(100, ((sharpeAnual + 1) / 3.5) * 100)));
}

/* ---------- Recorde compartilhável ---------- */
function gerarCodigoRecorde() {
  const dados = {
    v: 3,
    p: Math.round(patrimonio()),
    r: Math.round(state.recorde),
    l: state.level,
    f: faseAtual().id,
    c: state.conquistas.length,
    m: state.totalMesesJogados,
  };
  try {
    return btoa(JSON.stringify(dados));
  } catch (e) { return ''; }
}

function lerCodigoRecorde(codigo) {
  try {
    const d = JSON.parse(atob(codigo.trim()));
    if (typeof d.p !== 'number') return null;
    return d;
  } catch (e) { return null; }
}

/* ---------- Persistência ---------- */
const SAVE_KEY = 'investquest.v3';

function salvar() {
  try {
    const dados = JSON.stringify(Object.assign({}, state, {
      precos: ATIVOS.map((a) => a.preco),
      vars: ATIVOS.map((a) => a.ultimaVar == null ? null : a.ultimaVar),
    }));
    localStorage.setItem(SAVE_KEY, dados);
  } catch (e) { /* segue sem salvar */ }
}

function carregar() {
  try {
    const antigo = localStorage.getItem('investquest.v2') || localStorage.getItem('jogoFinanceiro.v1');
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) {
      if (!antigo) return false;
      const d = JSON.parse(antigo);
      if (typeof d.cash !== 'number') return false;
      state = Object.assign(novoEstado(), d, { introVisto: true });
      if (Array.isArray(d.precos)) d.precos.forEach((p, i) => { if (ATIVOS[i]) ATIVOS[i].preco = p; });
      return true;
    }
    const d = JSON.parse(raw);
    if (typeof d.cash !== 'number') return false;
    state = Object.assign(novoEstado(), d);
    if (Array.isArray(d.precos)) d.precos.forEach((p, i) => { if (ATIVOS[i]) ATIVOS[i].preco = p; });
    if (Array.isArray(d.vars)) d.vars.forEach((v, i) => { if (ATIVOS[i] && v != null) ATIVOS[i].ultimaVar = v; });
    return true;
  } catch (e) {
    return false;
  }
}

function resetar() {
  [SAVE_KEY, 'investquest.v2', 'jogoFinanceiro.v1'].forEach((k) => localStorage.removeItem(k));
  ATIVOS.forEach((a, i) => {
    a.preco = ATIVOS_BASE[i].preco;
    a.ultimaVar = undefined;
  });
  const vistoIntro = state ? state.introVisto : false;
  state = novoEstado();
  state.introVisto = vistoIntro;
  adicionarEvento('🔄 Novo jogo iniciado. Boa sorte!', 'event');
  salvar();
  renderizar();
}

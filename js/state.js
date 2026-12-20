/* ============================================================
   INVESTQUEST — estado do jogo, XP/nível, fases, persistência
   ============================================================ */

let state = null;

function novoEstado() {
  const missoes = {};
  MISSOES.forEach((m) => (missoes[m.id] = false));

  return {
    cash: CONFIG.cashInicial,
    mes: 1,
    faseIdx: 0,
    faseConcluida: [],        // índices de fases já vencidas
    infinito: false,          // modo infinito pós-jogo
    fim: false,
    venceu: false,

    posicoes: {},
    custoMedio: {},

    ciclos: JSON.parse(JSON.stringify(CICLOS_INICIAL)),
    npcPat: Object.fromEntries(NPCS.map((n) => [n.id, CONFIG.cashInicial])),

    missoes,                   // missões do mês atual
    rendaMes: 0,               // juros/dividendos recebidos no último mês
    recorde: CONFIG.cashInicial, // maior patrimônio já atingido (global)
    piorDrawdown: 0,           // maior queda desde o pico (em %, negativo)
    picoPatrimonio: CONFIG.cashInicial,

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

function temCorretagem() {
  return faseAtual().corretagem;
}

function temIR() {
  return faseAtual().ir;
}

/* ---------- Patrimônio ---------- */
function patrimonio() {
  return state.cash + ATIVOS.reduce((s, a) => {
    const q = state.posicoes[a.id] || 0;
    return s + q * a.preco;
  }, 0);
}

function lucroTotal() {
  return patrimonio() - CONFIG.cashInicial;
}

function ativosDiversificados() {
  return Object.keys(state.posicoes).filter((id) => state.posicoes[id] > 0).length;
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
    if (typeof Efeitos !== 'undefined') Efeitos.subirNivel();
  }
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

/* ---------- Feed de eventos ---------- */
function adicionarEvento(texto, tipo = 'event') {
  state.historico.unshift({
    texto,
    tipo,
    data: `Mês ${Math.min(state.mes, 999)}`,
  });
  if (state.historico.length > 50) state.historico.pop();
}

/* ---------- Recorde e drawdown ---------- */
function atualizarRecorde() {
  const eq = patrimonio();
  if (eq > state.recorde) state.recorde = eq;
  if (eq > state.picoPatrimonio) state.picoPatrimonio = eq;
  const dd = ((eq - state.picoPatrimonio) / state.picoPatrimonio) * 100;
  if (dd < state.piorDrawdown) state.piorDrawdown = dd;
}

/* ---------- Persistência ---------- */
const SAVE_KEY = 'investquest.v2';

function salvar() {
  try {
    const dados = JSON.stringify({
      ...state,
      precos: ATIVOS.map((a) => a.preco),
      vars: ATIVOS.map((a) => a.ultimaVar ?? null),
    });
    localStorage.setItem(SAVE_KEY, dados);
  } catch (e) { /* segue sem salvar */ }
}

function carregar() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) {
      // migra da v1 se existir
      const old = localStorage.getItem('jogoFinanceiro.v1');
      if (!old) return false;
      const d = JSON.parse(old);
      if (typeof d.cash !== 'number') return false;
      state = { ...novoEstado(), cash: d.cash, mes: d.mes, posicoes: d.posicoes || {}, custoMedio: d.custoMedio || {}, historico: d.historico || [], equityCurve: d.equityCurve || [CONFIG.cashInicial], xp: d.xp || 0, level: d.level || 1 };
      if (Array.isArray(d.precos)) d.precos.forEach((p, i) => { if (ATIVOS[i]) ATIVOS[i].preco = p; });
      return true;
    }
    const d = JSON.parse(raw);
    if (typeof d.cash !== 'number') return false;
    state = { ...novoEstado(), ...d };
    if (Array.isArray(d.precos)) d.precos.forEach((p, i) => { if (ATIVOS[i]) ATIVOS[i].preco = p; });
    if (Array.isArray(d.vars)) d.vars.forEach((v, i) => { if (ATIVOS[i] && v != null) ATIVOS[i].ultimaVar = v; });
    return true;
  } catch (e) {
    return false;
  }
}

function resetar() {
  localStorage.removeItem(SAVE_KEY);
  localStorage.removeItem('jogoFinanceiro.v1');
  ATIVOS.forEach((a, i) => {
    a.preco = ATIVOS_BASE[i].preco;
    a.ultimaVar = undefined;
  });
  state = novoEstado();
  adicionarEvento('🔄 Novo jogo iniciado. Boa sorte!', 'event');
  salvar();
  renderizar();
}

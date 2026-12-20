/* ============================================================
   JOGO FINANCEIRO — v1 (simples)
   Simulador de investimentos em 24 meses.
   Estrutura pensada para crescer: cada "melhoria" costuma
   mexer em um bloco separado abaixo.
   ============================================================ */

/* ---------- 1. CONFIGURAÇÃO (balanceamento) ---------- */
const CONFIG = {
  cashInicial: 10000,
  mesesTotais: 24,
  xpPorNivel: 100, // XP base para subir de nível (escala crescente)
  volGlobal: 1,    // multiplicador geral da volatilidade
};

/* ---------- 2. CATÁLOGO DE ATIVOS ----------
   drift  = tendência média mensal (ex.: 0.01 = +1% ao mês)
   vol    = ruído mensal (ex.: 0.03 = ±3% de variação aleatória)
*/
const ATIVOS = [
  { id: 'selic',   nome: 'Tesouro Selic',  tipo: 'Renda fixa',        preco: 145.00,  drift: 0.0075, vol: 0.002, risco: 'baixo', cor: '#2ea043' },
  { id: 'cdb',     nome: 'CDB 120% CDI',   tipo: 'Renda fixa',        preco: 100.00,  drift: 0.0100, vol: 0.003, risco: 'baixo', cor: '#3fb950' },
  { id: 'fii',     nome: 'Fundo Imobiliário', tipo: 'Fundos',         preco: 95.00,   drift: 0.0150, vol: 0.022, risco: 'medio', cor: '#d29922' },
  { id: 'acoes',   nome: 'ETF de Ações',   tipo: 'Renda variável',    preco: 110.00,  drift: 0.0200, vol: 0.060, risco: 'alto',  cor: '#58a6ff' },
  { id: 'dolar',   nome: 'Dólar (USD)',    tipo: 'Câmbio',            preco: 5.20,    drift: 0.0040, vol: 0.032, risco: 'medio', cor: '#bc8cff' },
  { id: 'cripto',  nome: 'Cripto',         tipo: 'Cripto',            preco: 250.00,  drift: 0.0330, vol: 0.130, risco: 'alto',  cor: '#f0883e' },
];

/* ---------- 3. EVENTOS DE MERCADO (notícias) ----------
   Eventos simples que dão vida à simulação.
*/
const EVENTOS = [
  { txt: '🏛️ Copom corta a Selic: títulos públicos sobem.', afeta: 'selic',   forca: 0.02 },
  { txt: '📉 Copom eleva a Selic: renda variável reage mal.', afeta: 'acoes',  forca: -0.04 },
  { txt: '🏦 Banco central corta juros: mercado comemora.',   afeta: 'acoes',  forca: 0.05 },
  { txt: '🌍 Crise geopolítica: investidores correm pro dólar.', afeta: 'dolar', forca: 0.035 },
  { txt: '🔥 Alta do Bitcoin atrai novos investidores.',      afeta: 'cripto', forca: 0.09 },
  { txt: '🪙 Correção no mercado cripto após alta demais.',   afeta: 'cripto', forca: -0.11 },
  { txt: '🏠 Setor imobiliário aquece: FIIs em alta.',        afeta: 'fii',    forca: 0.035 },
  { txt: '🏗️ Incerteza no mercado imobiliário: FIIs recuam.', afeta: 'fii',    forca: -0.03 },
  { txt: '💼 Empresas reportam bons resultados: ações em alta.', afeta: 'acoes', forca: 0.045 },
  { txt: '😱 Pânico no mercado: ações em forte queda.',      afeta: 'acoes',  forca: -0.06 },
  { txt: '💵 Real se fortalece com fluxo de capital estrangeiro.', afeta: 'dolar', forca: -0.03 },
  { txt: '🌾 Boa safra e inflamação em queda.',              afeta: null,     forca: 0 },
];

/* ---------- 4. ESTADO DO JOGO ---------- */
let state = null;

function novoEstado() {
  return {
    cash: CONFIG.cashInicial,
    mes: 1,
    posicoes: {},              // { idAtivo: quantidade }
    custoMedio: {},            // { idAtivo: preço médio pago } — p/ cálculo de lucro
    historico: [],             // eventos para o feed
    equityCurve: [CONFIG.cashInicial], // patrimônio por mês
    xp: 0,
    level: 1,
    fim: false,
    venceu: false,
  };
}

/* ---------- 5. UTILIDADES ---------- */
const fmtBRL = (v) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const fmtPct = (v) =>
  (v >= 0 ? '+' : '') + (v * 100).toFixed(2) + '%';

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

// Normal aproximado (Box-Muller) — sorteio de variação
function randn() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function patrimonio() {
  return state.cash + ATIVOS.reduce((s, a) => {
    const q = state.posicoes[a.id] || 0;
    return s + q * a.preco;
  }, 0);
}

function lucroTotal() {
  return patrimonio() - CONFIG.cashInicial;
}

/* ---------- 6. XP E NÍVEL (evolução do jogador) ---------- */
// Cada nível exige mais XP que o anterior → "vai melhorando com os ganhos".
function xpNecessario(level) {
  return CONFIG.xpPorNivel + (level - 1) * 75;
}

function ganharXP(qtd, motivo) {
  state.xp += qtd;
  let subiu = false;
  while (state.xp >= xpNecessario(state.level)) {
    state.xp -= xpNecessario(state.level);
    state.level++;
    subiu = true;
  }
  if (subiu) {
    adicionarEvento(`⭐ Você subiu para o nível ${state.level}! (${motivo})`, 'win');
  }
}

/* ---------- 7. FEED DE EVENTOS ---------- */
function adicionarEvento(texto, tipo = 'event') {
  state.historico.unshift({
    texto,
    tipo,
    data: `Mês ${state.mes}`,
  });
  if (state.historico.length > 40) state.historico.pop();
}

/* ---------- 8. LÓGICA DE MERCADO ---------- */
function avancarMes() {
  if (state.fim) return;

  // 8.1 — Evento da notícia do mês (35% de chance)
  let evento = null;
  if (Math.random() < 0.35) {
    const candidatos = EVENTOS.filter((e) => e.forca !== 0);
    evento = candidatos[Math.floor(Math.random() * candidatos.length)];
    adicionarEvento(evento.txt, 'event');
  }

  // 8.2 — Precificação de todos os ativos
  ATIVOS.forEach((a) => {
    const antes = a.preco;
    const ruido = a.vol * CONFIG.volGlobal * randn();
    let nova = a.preco * (1 + a.drift + ruido);
    if (evento && evento.afeta === a.id) nova *= 1 + evento.forca;
    a.preco = Math.max(0.5, nova); // nunca zera
    a.ultimaVar = (a.preco - antes) / antes;
  });

  // 8.3 — Avança o mês
  state.mes++;
  const eq = patrimonio();
  state.equityCurve.push(eq);

  // 8.4 — Renda fixa "rende" todo mês já embutida no drift; bônus deXP
  ganharXP(5, 'meses jogados');

  // 8.5 — Verifica fim de jogo
  if (state.mes > CONFIG.mesesTotais) {
    finalizarJogo();
  } else if (eq >= CONFIG.cashInicial * 2) {
    // vitória antecipada
    state.fim = true;
    state.venceu = true;
    ganharXP(150, 'meta atingida!');
    adicionarEvento('🏆 VOCÊ DOBROU O PATRIMÔNIO! Vitória antecipada!', 'win');
  }

  salvar();
  renderizar();
}

function finalizarJogo() {
  state.fim = true;
  const dobrou = patrimonio() >= CONFIG.cashInicial * 2;
  state.venceu = dobrou;
  ganharXP(dobrou ? 150 : 20, dobrou ? 'meta atingida' : 'fim de jogo');
  adicionarEvento(
    dobrou
      ? '🏆 FIM DE JOGO — Você dobrou o patrimônio!'
      : '🏁 FIM DE JOGO — Você chegou ao mês 24.',
    'win'
  );
}

/* ---------- 9. COMPRA E VENDA ---------- */
function podeComprar(ativo) {
  return Math.floor(state.cash / ativo.preco);
}

function comprar(id, qtd) {
  const a = ATIVOS.find((x) => x.id === id);
  const custo = a.preco * qtd;
  if (qtd <= 0 || custo > state.cash + 1e-9) return false;

  state.cash -= custo;
  const anterior = state.posicoes[id] || 0;
  const custoAnterior = (state.custoMedio[id] || 0) * anterior;
  state.posicoes[id] = anterior + qtd;
  state.custoMedio[id] = (custoAnterior + custo) / (anterior + qtd); // média móvel

  adicionarEvento(`Compra: ${qtd}× ${a.nome} por ${fmtBRL(custo)}`, 'buy');
  ganharXP(1, 'operacao');
  salvar();
  renderizar();
  return true;
}

function vender(id, qtd) {
  const a = ATIVOS.find((x) => x.id === id);
  const atual = state.posicoes[id] || 0;
  qtd = Math.min(qtd, atual);
  if (qtd <= 0) return false;

  const receita = a.preco * qtd;
  const lucro = (a.preco - (state.custoMedio[id] || a.preco)) * qtd;
  state.cash += receita;
  state.posicoes[id] = atual - qtd;
  if (state.posicoes[id] === 0) delete state.custoMedio[id];

  const sinal = lucro >= 0 ? 'lucro' : 'prejuízo';
  adicionarEvento(
    `Venda: ${qtd}× ${a.nome} por ${fmtBRL(receita)} (${sinal} de ${fmtBRL(Math.abs(lucro))})`,
    'sell'
  );

  // XP recompensa o ganho (não perde XP por prejuízo — só não ganha)
  if (lucro > 0) ganharXP(Math.min(50, Math.ceil(lucro / 100)), 'lucro realizado');

  salvar();
  renderizar();
  return true;
}

/* ---------- 10. PERSISTÊNCIA ---------- */
function salvar() {
  try {
    const { cash, mes, posicoes, custoMedio, historico, equityCurve, xp, level, fim, venceu } = state;
    const precos = ATIVOS.map((a) => a.preco);
    localStorage.setItem('jogoFinanceiro.v1', JSON.stringify({
      cash, mes, posicoes, custoMedio, historico, equityCurve, xp, level, fim, venceu, precos,
    }));
  } catch (e) { /* sem localStorage, segue sem salvar */ }
}

function carregar() {
  try {
    const raw = localStorage.getItem('jogoFinanceiro.v1');
    if (!raw) return false;
    const d = JSON.parse(raw);
    if (typeof d.cash !== 'number') return false;
    state = { ...novoEstado(), ...d };
    if (Array.isArray(d.precos)) {
      d.precos.forEach((p, i) => { if (ATIVOS[i]) ATIVOS[i].preco = p; });
    }
    return true;
  } catch (e) {
    return false;
  }
}

function resetar() {
  localStorage.removeItem('jogoFinanceiro.v1');
  ATIVOS.forEach((a, i) => { a.preco = ATIVOS_BASE[i].preco; });
  state = novoEstado();
  adicionarEvento('🔄 Novo jogo iniciado. Boa sorte!', 'event');
  renderizar();
}

// Guarda os preços iniciais para reset
const ATIVOS_BASE = ATIVOS.map((a) => ({ ...a }));

/* ---------- 11. RENDERIZAÇÃO ---------- */
const $ = (sel) => document.querySelector(sel);

function renderizar() {
  const eq = patrimonio();
  const investido = eq - state.cash;
  const lucro = lucroTotal();

  // Resumo
  $('#netWorth').textContent = fmtBRL(eq);
  $('#cash').textContent = fmtBRL(state.cash);
  $('#invested').textContent = fmtBRL(investido);
  $('#profit').textContent = fmtBRL(lucro);
  $('#profit').className = 'stat-value ' + (lucro >= 0 ? 'pos' : 'neg');
  $('#month').textContent = `${Math.min(state.mes, CONFIG.mesesTotais)} / ${CONFIG.mesesTotais}`;

  // Delta do patrimônio
  const prev = state.equityCurve[state.equityCurve.length - 2] ?? CONFIG.cashInicial;
  const delta = eq - prev;
  const deltaEl = $('#netWorthDelta');
  deltaEl.textContent = (delta >= 0 ? '▲ ' : '▼ ') + fmtBRL(Math.abs(delta)) + ' no último mês';
  deltaEl.className = 'networth-delta ' + (delta >= 0 ? 'pos' : 'neg');

  // Meta
  const pct = clamp(eq / (CONFIG.cashInicial * 2), 0, 1);
  $('#goalPct').textContent = Math.round(pct * 100) + '%';
  $('#goalFill').style.width = (pct * 100) + '%';
  const restantes = CONFIG.mesesTotais - state.mes + 1;
  $('#goalHint').textContent = state.fim
    ? (state.venceu ? 'Parabéns! Meta concluída.' : 'Tempo esgotado — tente de novo!')
    : `Faltam ${Math.max(0, restantes)} meses para a data limite.`;

  // Nível / XP
  $('#level').textContent = state.level;
  const need = xpNecessario(state.level);
  $('#xpFill').style.width = clamp((state.xp / need) * 100, 0, 100) + '%';
  $('#xpText').textContent = `${state.xp} / ${need} XP`;

  renderizarMercado();
  renderizarCarteira();
  renderizarHistorico();
  desenharGrafico();

  // Aviso de fim
  if (state.fim) {
    $('#notice').innerHTML = state.venceu
      ? '🏆 <strong>Vitória!</strong> Você dobrou o patrimônio antes do tempo. <strong>Reinicie</strong> para tentar bater seu recorde de nível!'
      : '🏁 <strong>Tempo esgotado.</strong> Seu patrimônio final foi de <strong>' + fmtBRL(eq) + '</strong>. Reinicie para tentar de novo!';
    $('#btnAdvance').disabled = true;
  } else {
    $('#btnAdvance').disabled = false;
  }
}

function renderizarMercado() {
  const tbody = $('#assetsBody');
  tbody.innerHTML = '';

  ATIVOS.forEach((a) => {
    // variação do mês = preço atual vs. preço do mês anterior guardado na curva? 
    // Simples: guardamos variação direta no objeto durante avancarMes.
    const varMes = a.ultimaVar;
    const q = state.posicoes[a.id] || 0;
    const max = podeComprar(a);

    const tr = document.createElement('tr');

    const riskClass = a.risco === 'baixo' ? 'risk-baixo' : a.risco === 'medio' ? 'risk-medio' : 'risk-alto';

    tr.innerHTML = `
      <td>
        <div class="asset-name">
          <strong>${a.nome}</strong>
          <span>${a.tipo}</span>
        </div>
      </td>
      <td>${fmtBRL(a.preco)}</td>
      <td class="change ${varMes === undefined ? '' : varMes >= 0 ? 'pos' : 'neg'}">${varMes === undefined ? '—' : fmtPct(varMes)}</td>
      <td><span class="risk ${riskClass}">${a.risco}</span></td>
      <td class="position-cell">
        ${q > 0 ? `<strong>${q} un.</strong><br>${fmtBRL(q * a.preco)}` : '—'}
      </td>
      <td>
        <div class="trade-btns">
          <button class="buy" ${max < 1 ? 'disabled' : ''} data-act="buy" data-id="${a.id}">Comprar</button>
          <button class="sell" ${q < 1 ? 'disabled' : ''} data-act="sell" data-id="${a.id}">Vender</button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function renderizarCarteira() {
  const box = $('#positions');
  const ids = Object.keys(state.posicoes).filter((id) => state.posicoes[id] > 0);

  if (ids.length === 0) {
    box.innerHTML = '<p class="empty">Nenhuma compra ainda. Escolha um ativo no mercado.</p>';
    return;
  }

  box.innerHTML = ids.map((id) => {
    const a = ATIVOS.find((x) => x.id === id);
    const q = state.posicoes[id];
    const valor = q * a.preco;
    const cm = state.custoMedio[id] || a.preco;
    const ret = ((a.preco - cm) / cm) * 100;
    const cls = ret >= 0 ? 'pos' : 'neg';
    return `
      <div class="position">
        <div class="p-name">
          <strong>${a.nome}</strong>
          <span>${q} un. · média ${fmtBRL(cm)}</span>
        </div>
        <div class="p-right">
          <span class="p-value">${fmtBRL(valor)}</span>
          <span class="p-return ${cls}">${ret >= 0 ? '+' : ''}${ret.toFixed(2)}%</span>
        </div>
      </div>
    `;
  }).join('');
}

function renderizarHistorico() {
  const ul = $('#history');
  if (state.historico.length === 0) {
    ul.innerHTML = '<li class="empty">Sem eventos ainda.</li>';
    return;
  }
  ul.innerHTML = state.historico.map((h) => `
    <li class="${h.tipo}">
      <span class="h-date">${h.data}</span>
      ${h.texto}
    </li>
  `).join('');
}

/* ---------- 12. GRÁFICO (canvas puro) ---------- */
function desenharGrafico() {
  const canvas = $('#chart');
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth || 320;
  const h = canvas.clientHeight || 140;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const dados = state.equityCurve;
  if (dados.length < 2) {
    ctx.fillStyle = '#8b949e';
    ctx.font = '12px sans-serif';
    ctx.fillText('Avance um mês para ver a curva...', 10, h / 2);
    return;
  }

  const min = Math.min(...dados, CONFIG.cashInicial) * 0.98;
  const max = Math.max(...dados, CONFIG.cashInicial * 2) * 1.02;
  const px = (i) => (i / (dados.length - 1)) * (w - 10) + 5;
  const py = (v) => h - 8 - ((v - min) / (max - min)) * (h - 20);

  // linha da meta (dobro)
  const metaY = py(CONFIG.cashInicial * 2);
  ctx.strokeStyle = 'rgba(210,153,34,0.5)';
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(0, metaY);
  ctx.lineTo(w, metaY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#d29922';
  ctx.font = '9px sans-serif';
  ctx.fillText('meta', 6, metaY - 4);

  // curva
  ctx.beginPath();
  dados.forEach((v, i) => (i === 0 ? ctx.moveTo(px(i), py(v)) : ctx.lineTo(px(i), py(v))));
  ctx.strokeStyle = '#3fb950';
  ctx.lineWidth = 2;
  ctx.stroke();

  // preenchimento
  ctx.lineTo(px(dados.length - 1), h);
  ctx.lineTo(px(0), h);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(63,185,80,0.30)');
  grad.addColorStop(1, 'rgba(63,185,80,0)');
  ctx.fillStyle = grad;
  ctx.fill();
}

/* ---------- 13. MODAL DE NEGOCIAÇÃO ---------- */
let modalAtual = null; // { id, modo: 'buy' | 'sell' }

function abrirModal(id, modo) {
  const a = ATIVOS.find((x) => x.id === id);
  modalAtual = { id, modo };

  $('#modalTitle').textContent = (modo === 'buy' ? 'Comprar ' : 'Vender ') + a.nome;
  $('#modalPrice').textContent = fmtBRL(a.preco);
  $('#modalConfirm').textContent = modo === 'buy' ? 'Confirmar compra' : 'Confirmar venda';
  $('#modalQty').value = 1;
  $('#modalError').textContent = '';

  const disp = modo === 'buy' ? podeComprar(a) : (state.posicoes[id] || 0);
  $('#qtyMax').textContent = `Máx (${disp})`;
  $('#modalAvail').textContent = modo === 'buy'
    ? `Disponível: ${fmtBRL(state.cash)}`
    : `Você tem ${disp} un.`;

  atualizarTotalModal();
  $('#modal').hidden = false;
  $('#modalQty').focus();
}

function fecharModal() {
  $('#modal').hidden = true;
  modalAtual = null;
}

function atualizarTotalModal() {
  if (!modalAtual) return;
  const a = ATIVOS.find((x) => x.id === modalAtual.id);
  const q = Math.max(1, parseInt($('#modalQty').value, 10) || 0);
  $('#modalTotal').textContent = fmtBRL(a.preco * q);
}

function confirmarModal() {
  if (!modalAtual) return;
  const q = Math.max(1, parseInt($('#modalQty').value, 10) || 0);
  const ok = modalAtual.modo === 'buy'
    ? comprar(modalAtual.id, q)
    : vender(modalAtual.id, q);

  if (!ok) {
    $('#modalError').textContent = modalAtual.modo === 'buy'
      ? 'Saldo insuficiente.'
      : 'Quantidade insuficiente.';
    return;
  }
  fecharModal();
}

/* ---------- 14. EVENTOS DA INTERFACE ---------- */
function bindUI() {
  $('#btnAdvance').addEventListener('click', avancarMes);

  $('#btnReset').addEventListener('click', () => {
    if (confirm('Reiniciar o jogo? Todo o progresso será perdido.')) resetar();
  });

  $('#assetsBody').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    abrirModal(btn.dataset.id, btn.dataset.act);
  });

  $('#modalClose').addEventListener('click', fecharModal);
  $('#modalCancel').addEventListener('click', fecharModal);
  $('#modalConfirm').addEventListener('click', confirmarModal);
  $('#modalQty').addEventListener('input', atualizarTotalModal);
  $('#modalQty').addEventListener('keydown', (e) => { if (e.key === 'Enter') confirmarModal(); });

  document.querySelectorAll('.qty-btn').forEach((b) => {
    b.addEventListener('click', () => {
      if (!modalAtual) return;
      const a = ATIVOS.find((x) => x.id === modalAtual.id);
      const max = modalAtual.modo === 'buy' ? podeComprar(a) : (state.posicoes[modalAtual.id] || 0);
      $('#modalQty').value = b.dataset.q === 'max' ? Math.max(1, max) : b.dataset.q;
      atualizarTotalModal();
    });
  });

  $('#modal').addEventListener('click', (e) => {
    if (e.target.id === 'modal') fecharModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#modal').hidden) fecharModal();
  });

  window.addEventListener('resize', desenharGrafico);
}

/* ---------- 15. INICIALIZAÇÃO ---------- */
function init() {
  if (!carregar()) {
    state = novoEstado();
  }
  bindUI();
  renderizar();
}

init();

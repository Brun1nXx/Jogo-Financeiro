/* ============================================================
   INVESTQUEST — renderização, modais, gráfico, sons e efeitos
   ============================================================ */

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

const fmtBRL = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const fmtPct = (v) => (v >= 0 ? '+' : '') + (v * 100).toFixed(2) + '%';
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/* ============================================================
   EFEITOS — sons sintetizados (Web Audio) + animações
   ============================================================ */
const Efeitos = (() => {
  let audioCtx = null;

  function ctx() {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return audioCtx;
    } catch (e) { return null; }
  }

  // toca uma sequência de notas: [[freq, inicioSeg, durSeg], ...]
  function tocar(notas, tipo = 'sine', volume = 0.08) {
    const ac = ctx();
    if (!ac) return;
    notas.forEach(([f, t, d]) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = tipo;
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0, ac.currentTime + t);
      gain.gain.linearRampToValueAtTime(volume, ac.currentTime + t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + t + d);
      osc.connect(gain).connect(ac.destination);
      osc.start(ac.currentTime + t);
      osc.stop(ac.currentTime + t + d + 0.05);
    });
  }

  function flashNetWorth(classe) {
    const el = $('#netWorth');
    if (!el) return;
    el.classList.remove('flash-pos', 'flash-neg');
    void el.offsetWidth; // reinicia animação
    el.classList.add(classe);
    setTimeout(() => el.classList.remove(classe), 700);
  }

  function confetti(qtd = 40) {
    const cores = ['#3fb950', '#58a6ff', '#d29922', '#f0883e', '#bc8cff'];
    for (let i = 0; i < qtd; i++) {
      const d = document.createElement('div');
      d.className = 'confetti';
      d.style.left = Math.random() * 100 + 'vw';
      d.style.background = cores[Math.floor(Math.random() * cores.length)];
      d.style.animationDelay = Math.random() * 0.5 + 's';
      d.style.animationDuration = 1.5 + Math.random() + 's';
      document.body.appendChild(d);
      setTimeout(() => d.remove(), 3000);
    }
  }

  return {
    compra() { tocar([[523, 0, 0.12], [659, 0.1, 0.15]], 'triangle'); flashNetWorth('flash-neg'); },
    venda()  { tocar([[440, 0, 0.12], [330, 0.1, 0.15]], 'triangle'); flashNetWorth('flash-pos'); },
    lucro()  { tocar([[523, 0, 0.1], [659, 0.09, 0.1], [784, 0.18, 0.2]], 'sine', 0.1); },
    erro()   { tocar([[180, 0, 0.18]], 'sawtooth', 0.06); },
    avanco() { tocar([[392, 0, 0.08]], 'sine', 0.05); },
    renda()  { tocar([[784, 0, 0.1], [988, 0.1, 0.16]], 'sine', 0.07); },
    subirNivel() {
      tocar([[523, 0, 0.12], [659, 0.12, 0.12], [784, 0.24, 0.12], [1047, 0.36, 0.3]], 'triangle', 0.1);
      confetti(25);
    },
    vitoria() {
      tocar([[523, 0, 0.15], [659, 0.15, 0.15], [784, 0.3, 0.15], [1047, 0.45, 0.4]], 'triangle', 0.12);
      confetti(80);
    },
    escolha() { tocar([[330, 0, 0.12], [392, 0.12, 0.18]], 'square', 0.05); },
    confetti,
  };
})();

/* ============================================================
   RENDERIZAÇÃO PRINCIPAL
   ============================================================ */
function renderizar() {
  const eq = patrimonio();
  const f = faseAtual();
  const investido = eq - state.cash;
  const lucro = lucroTotal();

  // Topo: nível/XP
  $('#level').textContent = state.level;
  const need = xpNecessario(state.level);
  $('#xpFill').style.width = clamp((state.xp / need) * 100, 0, 100) + '%';
  $('#xpText').textContent = `${state.xp} / ${need} XP`;

  // Patrimônio
  $('#netWorth').textContent = fmtBRL(eq);

  const prev = state.equityCurve[state.equityCurve.length - 2] ?? CONFIG.cashInicial;
  const delta = eq - prev;
  const deltaEl = $('#netWorthDelta');
  deltaEl.textContent = (delta >= 0 ? '▲ ' : '▼ ') + fmtBRL(Math.abs(delta)) + ' no último mês';
  deltaEl.className = 'networth-delta ' + (delta >= 0 ? 'pos' : 'neg');

  // Stats
  $('#cash').textContent = fmtBRL(state.cash);
  $('#invested').textContent = fmtBRL(investido);
  $('#profit').textContent = fmtBRL(lucro);
  $('#profit').className = 'stat-value ' + (lucro >= 0 ? 'pos' : 'neg');
  const mesesMostrar = state.infinito ? state.mes - 1 : Math.min(state.mes - 1, f.meses);
  $('#month').textContent = state.infinito ? `${mesesMostrar} ♾️` : `${mesesMostrar} / ${f.meses}`;
  $('#record').textContent = fmtBRL(state.recorde);
  $('#drawdown').textContent = state.piorDrawdown.toFixed(1) + '%';
  $('#drawdown').className = 'stat-value neg';

  // Fase
  $('#phaseName').textContent = f.nome;
  $('#phaseDesc').textContent = f.descricao;
  const metaPct = clamp(eq / f.meta, 0, 1);
  $('#goalPct').textContent = Math.round(metaPct * 100) + '%';
  $('#goalFill').style.width = metaPct * 100 + '%';
  $('#goalLabel').textContent = `Meta: ${fmtBRL(f.meta)}`;
  const restantes = Math.max(0, f.meses - (state.mes - 1));
  $('#goalHint').textContent = state.infinito
    ? `♾️ Modo infinito — recorde pessoal: ${fmtBRL(state.recorde)}.`
    : state.fim
      ? (state.venceu ? 'Fase concluída!' : 'Tempo esgotado.')
      : `Faltam ${restantes} meses.`;

  // Missões
  renderizarMissoes();

  // Mercado
  renderizarCiclos();
  renderizarMercado();

  // Painéis
  renderizarCarteira();
  renderizarRanking();
  renderizarHistorico();
  desenharGrafico();

  // Aviso / fim de jogo
  renderizarAviso();

  // Seta de fase na topbar
  $('#phaseBadge').textContent = `Fase ${f.id}/${FASES.length}`;
}

function renderizarAviso() {
  const el = $('#notice');
  const btnAvancar = $('#btnAdvance');

  if (state.fim) {
    btnAvancar.disabled = true;
    $('#btnInfinite').hidden = state.infinito;
    if (state.venceu) {
      const proxima = state.faseIdx < FASES.length && !state.faseConcluida.includes(state.faseIdx);
      el.innerHTML = `🏆 <strong>Fase vencida!</strong> ${fmtBRL(patrimonio())} no bolso. ` +
        (proxima ? `Próxima missão: <strong>${FASES[state.faseIdx].nome}</strong>. ` : `Você zerou todas as fases! 🥇 `) +
        `Ou continue no <strong>modo infinito</strong> para bater seu recorde.`;
    } else {
      el.innerHTML = `🏁 <strong>Tempo esgotado.</strong> Patrimônio final: <strong>${fmtBRL(patrimonio())}</strong> ` +
        `(meta ${fmtBRL(faseAtual().meta)}). Você pode tentar de novo ou seguir no <strong>modo infinito</strong>.`;
    }
    return;
  }

  $('#btnInfinite').hidden = true;
  btnAvancar.disabled = false;

  if (state.infinito) {
    el.innerHTML = `♾️ <strong>Modo infinito.</strong> Mês ${state.mes - 1} — recorde pessoal: <strong>${fmtBRL(state.recorde)}</strong>.`;
  } else if (state.mes === 1) {
    el.innerHTML = `👋 <strong>${faseAtual().nome}:</strong> ${faseAtual().descricao} ` +
      `Você começa com <strong>${fmtBRL(CONFIG.cashInicial)}</strong>.`;
  } else {
    const f = faseAtual();
    el.innerHTML = `📅 Mês ${state.mes - 1}/${f.meses} — renda do último mês: <strong>${fmtBRL(state.rendaMes)}</strong> · ` +
      `patrimônio <strong>${fmtBRL(patrimonio())}</strong> de meta ${fmtBRL(f.meta)}.`;
  }
}

function renderizarMissoes() {
  const box = $('#missions');
  box.innerHTML = MISSOES.map((m) => {
    const ok = state.missoes[m.id];
    let prog = '';
    if (m.id === 'diversificada' && !ok) {
      prog = ` (${Math.min(ativosDiversificados(), CONFIG.bonusDiversificacao)}/${CONFIG.bonusDiversificacao})`;
    }
    return `
      <div class="mission ${ok ? 'done' : ''}">
        <span class="mission-check">${ok ? '✅' : '⬜'}</span>
        <span class="mission-text">${m.texto}${prog}</span>
        <span class="mission-xp">+${m.xp} XP</span>
      </div>`;
  }).join('');
}

function renderizarCiclos() {
  const box = $('#cycles');
  const ativos = Object.keys(SETORES).filter((s) => s !== 'renda-fixa');
  box.innerHTML = ativos.map((s) => {
    const c = state.ciclos[s];
    const cls = c.modo === 'alta' ? 'cycle-up' : c.modo === 'baixa' ? 'cycle-down' : 'cycle-flat';
    const txt = c.modo === 'neutro' ? 'neutro' : `${c.modo} · ${c.meses}m`;
    return `<span class="cycle ${cls}" title="${SETORES[s].nome}">${SETORES[s].icone} ${txt}</span>`;
  }).join('');
}

function renderizarMercado() {
  const tbody = $('#assetsBody');
  tbody.innerHTML = '';

  ATIVOS.forEach((a) => {
    const varMes = a.ultimaVar;
    const q = state.posicoes[a.id] || 0;
    const max = podeComprar(a);
    const ciclo = state.ciclos[a.setor];
    const riscoClass = a.risco === 'baixo' ? 'risk-baixo' : a.risco === 'medio' ? 'risk-medio' : 'risk-alto';

    let cicloTag = '';
    if (a.setor !== 'renda-fixa' && ciclo.modo !== 'neutro') {
      cicloTag = ciclo.modo === 'alta'
        ? '<span class="tag-up" title="Ciclo de alta">🔥</span>'
        : '<span class="tag-down" title="Ciclo de queda">❄️</span>';
    }

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td data-label="Ativo">
        <div class="asset-name">
          <strong>${a.nome} ${cicloTag}</strong>
          <span>${a.tipo}</span>
        </div>
      </td>
      <td data-label="Preço">${fmtBRL(a.preco)}</td>
      <td data-label="Var. mês" class="change ${varMes === undefined ? '' : varMes >= 0 ? 'pos' : 'neg'}">
        ${varMes === undefined ? '—' : fmtPct(varMes)}
      </td>
      <td data-label="Volatilidade">${(a.vol * 100).toFixed(1)}%</td>
      <td data-label="Risco"><span class="risk ${riscoClass}">${a.risco}</span></td>
      <td data-label="Sua posição" class="position-cell">
        ${q > 0 ? `<strong>${q} un.</strong><br>${fmtBRL(q * a.preco)}` : '—'}
      </td>
      <td data-label="Operar">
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

  const totalInv = ids.reduce((s, id) => {
    const a = ATIVOS.find((x) => x.id === id);
    return s + state.posicoes[id] * a.preco;
  }, 0);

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
          <span>${q} un. · média ${fmtBRL(cm)} · ${((valor / totalInv) * 100).toFixed(0)}% da carteira</span>
        </div>
        <div class="p-right">
          <span class="p-value">${fmtBRL(valor)}</span>
          <span class="p-return ${cls}">${ret >= 0 ? '+' : ''}${ret.toFixed(2)}%</span>
        </div>
      </div>`;
  }).join('');
}

function renderizarRanking() {
  const eu = { nome: 'Você', avatar: '🎯', pat: patrimonio(), eu: true };
  const lista = [...NPCS.map((n) => ({ nome: n.nome, avatar: n.avatar, pat: state.npcPat[n.id] || CONFIG.cashInicial, eu: false })), eu]
    .sort((a, b) => b.pat - a.pat);

  $('#ranking').innerHTML = lista.map((r, i) => `
    <div class="rank-row ${r.eu ? 'me' : ''}">
      <span class="rank-pos">${i + 1}º</span>
      <span class="rank-avatar">${r.avatar}</span>
      <span class="rank-name">${r.nome}</span>
      <span class="rank-val ${r.pat >= CONFIG.cashInicial ? 'pos' : 'neg'}">${fmtBRL(r.pat)}</span>
    </div>`).join('');
}

function renderizarHistorico() {
  const ul = $('#history');
  if (!state.historico.length) {
    ul.innerHTML = '<li class="empty">Sem eventos ainda.</li>';
    return;
  }
  ul.innerHTML = state.historico.map((h) => `
    <li class="${h.tipo}">
      <span class="h-date">${h.data}</span>${h.texto}
    </li>`).join('');
}

/* ============================================================
   GRÁFICO (canvas puro)
   ============================================================ */
function desenharGrafico() {
  const canvas = $('#chart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth || 320;
  const h = canvas.clientHeight || 140;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const dados = state.equityCurve;
  const meta = faseAtual().meta;

  if (dados.length < 2) {
    ctx.fillStyle = '#8b949e';
    ctx.font = '12px sans-serif';
    ctx.fillText('Avance um mês para ver a curva...', 10, h / 2);
    return;
  }

  const min = Math.min(...dados, CONFIG.cashInicial) * 0.97;
  const max = Math.max(...dados, meta) * 1.03;
  const px = (i) => (i / (dados.length - 1)) * (w - 10) + 5;
  const py = (v) => h - 8 - ((v - min) / (max - min || 1)) * (h - 20);

  // linha da meta
  const metaY = py(meta);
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

  ctx.lineTo(px(dados.length - 1), h);
  ctx.lineTo(px(0), h);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(63,185,80,0.30)');
  grad.addColorStop(1, 'rgba(63,185,80,0)');
  ctx.fillStyle = grad;
  ctx.fill();
}

/* ============================================================
   MODAL DE NEGOCIAÇÃO
   ============================================================ */
let modalAtual = null;

function abrirModal(id, modo) {
  const a = ATIVOS.find((x) => x.id === id);
  modalAtual = { id, modo };

  $('#modalTitle').textContent = (modo === 'buy' ? 'Comprar ' : 'Vender ') + a.nome;
  $('#modalPrice').textContent = fmtBRL(a.preco);

  const v = modo === 'buy' ? calcularCompra(a, 1) : calcularVenda(a, 1);
  let detalhes = '';
  if (temCorretagem()) detalhes += ' · corretagem 0,1%';
  if (temIR() && modo === 'sell') detalhes += ' · IR 10% sobre lucro';
  $('#modalFees').textContent = detalhes || 'sem taxas nesta fase';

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
  const v = modalAtual.modo === 'buy' ? calcularCompra(a, q) : calcularVenda(a, q);
  $('#modalTotal').textContent = fmtBRL(v.total);
  let extra = [];
  if (modalAtual.modo === 'buy' && v.taxa > 0.005) extra.push(`taxa ${fmtBRL(v.taxa)}`);
  if (modalAtual.modo === 'sell' && v.taxa > 0.005) extra.push(`taxa ${fmtBRL(v.taxa)}`);
  if (modalAtual.modo === 'sell' && v.ir > 0.005) extra.push(`IR ${fmtBRL(v.ir)}`);
  if (modalAtual.modo === 'sell') extra.push(`lucro ${fmtBRL(v.lucro)}`);
  $('#modalBreakdown').textContent = extra.length ? ' = ' + extra.join(' · ') : '';
}

function confirmarModal() {
  if (!modalAtual) return;
  const q = Math.max(1, parseInt($('#modalQty').value, 10) || 0);
  const ok = modalAtual.modo === 'buy'
    ? comprar(modalAtual.id, q)
    : vender(modalAtual.id, q);

  if (!ok) {
    Efeitos.erro();
    $('#modalError').textContent = modalAtual.modo === 'buy'
      ? 'Saldo insuficiente.'
      : 'Quantidade insuficiente.';
    return;
  }
  fecharModal();
}

/* ============================================================
   MODAL DE ESCOLHA (notícia com decisão)
   ============================================================ */
function abrirEscolha(evento, aoEscolher) {
  $('#escolhaTitulo').textContent = evento.titulo;
  $('#escolhaTexto').textContent = evento.texto;
  const ativo = ATIVOS.find((a) => a.id === evento.ativo);
  $('#escolhaAtivo').innerHTML = `Ativo afetado: <strong>${ativo.nome}</strong> (${fmtBRL(ativo.preco)})`;

  const box = $('#escolhaOps');
  box.innerHTML = '';
  evento.opcoes.forEach((op, i) => {
    const btn = document.createElement('button');
    btn.className = 'escolha-op';
    btn.innerHTML = `<strong>${op.label}</strong><span>${op.desc}</span>`;
    btn.addEventListener('click', () => {
      $('#escolha').hidden = true;
      aoEscolher(i);
    });
    box.appendChild(btn);
  });

  $('#escolha').hidden = false;
  Efeitos.escolha();
}

/* ============================================================
   FLUXO DO BOTÃO AVANÇAR (considera eventos com escolha)
   ============================================================ */
function tentarAvancar() {
  if (state.fim) return;
  const ev = sortearEventoEscolha();
  if (ev) {
    abrirEscolha(ev, (idx) => {
      const choque = aplicarEscolha(ev, idx);
      avancarMes(choque);
    });
    return;
  }
  avancarMes(null);
}

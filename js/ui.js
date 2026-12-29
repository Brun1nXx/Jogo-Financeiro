/* ============================================================
   INVESTQUEST v3 — renderização, modais, gráfico, sons e efeitos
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

  function semMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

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
    if (!el || semMotion()) return;
    el.classList.remove('flash-pos', 'flash-neg');
    void el.offsetWidth;
    el.classList.add(classe);
    setTimeout(() => el.classList.remove(classe), 700);
  }

  function confetti(qtd = 40) {
    if (semMotion()) return;
    const cores = ['#3fb950', '#58a6ff', '#d29922', '#f0883e', '#bc8cff'];
    for (let i = 0; i < qtd; i++) {
      const d = document.createElement('div');
      d.className = 'confetti';
      d.setAttribute('aria-hidden', 'true');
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

  // Nível/XP
  $('#level').textContent = state.level;
  const need = xpNecessario(state.level);
  $('#xpFill').style.width = clamp((state.xp / need) * 100, 0, 100) + '%';
  $('#xpText').textContent = `${state.xp} / ${need} XP`;

  // Patrimônio
  $('#netWorth').textContent = fmtBRL(eq);

  const previous = state.equityCurve[state.equityCurve.length - 2];
  const prev = previous == null ? CONFIG.cashInicial : previous;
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

  // Nota do investidor (Sharpe)
  const nota = notaInvestidor();
  $('#notaInvestidor').textContent = nota == null ? '—' : `${nota}/100`;
  $('#notaInvestidor').className = 'stat-value ' + (nota == null ? '' : nota >= 60 ? 'pos' : nota < 35 ? 'neg' : '');

  // Dívida
  $('#dividaStat').textContent = state.divida > 0 ? fmtBRL(state.divida) : '—';
  $('#dividaStat').className = 'stat-value ' + (state.divida > 0 ? 'neg' : '');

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

  renderizarMissoes();
  renderizarConquistas();
  renderizarCiclos();
  renderizarMercado();
  renderizarCarteira();
  renderizarOrdens();
  renderizarRanking();
  renderizarHistorico();
  desenharGrafico();
  renderizarAviso();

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
    return;
  }

  const f = faseAtual();
  const dica = dicaDoMes(state.mes - 1, state.faseIdx);
  if (state.mes === 1) {
    el.innerHTML = `👋 <strong>${f.nome}:</strong> ${f.descricao} ` +
      `Você começa com <strong>${fmtBRL(CONFIG.cashInicial)}</strong>.`;
  } else {
    el.innerHTML = `📅 Mês ${state.mes - 1}/${f.meses} — renda do último mês: <strong>${fmtBRL(state.rendaMes)}</strong> · ` +
      `patrimônio <strong>${fmtBRL(patrimonio())}</strong> de meta ${fmtBRL(f.meta)}.`;
  }
  if (dica) el.innerHTML += `<br>${dica}`;
}

function renderizarMissoes() {
  $('#missions').innerHTML = MISSOES.map((m) => {
    const ok = state.missoes[m.id];
    let prog = '';
    if (m.id === 'diversificada' && !ok) {
      prog = ` (${Math.min(ativosDiversificados(), CONFIG.bonusDiversificacao)}/${CONFIG.bonusDiversificacao})`;
    }
    return `
      <div class="mission ${ok ? 'done' : ''}">
        <span class="mission-check" aria-hidden="true">${ok ? '✅' : '⬜'}</span>
        <span class="mission-text">${m.texto}${prog}</span>
        <span class="mission-xp">+${m.xp} XP</span>
      </div>`;
  }).join('');
}

function renderizarConquistas() {
  $('#achievements').innerHTML = CONQUISTAS.map((c) => {
    const ok = state.conquistas.includes(c.id);
    return `<div class="ach ${ok ? 'unlocked' : 'locked'}" title="${c.nome}: ${c.desc}"
      aria-label="Conquista ${c.nome}: ${ok ? 'desbloqueada' : 'bloqueada'}">
      <span class="ach-icone">${ok ? c.icone : '🔒'}</span>
      <span class="ach-nome">${ok ? c.nome : '???'}</span>
    </div>`;
  }).join('');
}

function renderizarCiclos() {
  $('#cycles').innerHTML = Object.keys(SETORES)
    .filter((s) => s !== 'renda-fixa' && s !== 'global')
    .map((s) => {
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
    const desbloq = ativoDesbloqueado(a);
    const varMes = a.ultimaVar;
    const q = state.posicoes[a.id] || 0;
    const max = desbloq ? podeComprar(a) : 0;
    const riscoClass = a.risco === 'baixo' ? 'risk-baixo' : a.risco === 'medio' ? 'risk-medio' : 'risk-alto';
    const vm = vsMedia(a.id);

    // badge de oportunidade (vs média histórica)
    let vsTag = '';
    if (desbloq && vm != null) {
      const cls = vm <= -0.03 ? 'vs-opor' : vm >= 0.03 ? 'vs-caro' : 'vs-neutro';
      vsTag = `<span class="vs-media ${cls}">${fmtPct(vm)} vs média</span>`;
    }

    const ciclo = state.ciclos[a.setor];
    let cicloTag = '';
    if (desbloq && a.setor !== 'renda-fixa' && a.setor !== 'global' && ciclo.modo !== 'neutro') {
      cicloTag = ciclo.modo === 'alta'
        ? '<span class="tag-up" title="Ciclo de alta">🔥</span>'
        : '<span class="tag-down" title="Ciclo de queda">❄️</span>';
    }

    const tr = document.createElement('tr');
    if (!desbloq) tr.classList.add('locked');

    tr.innerHTML = `
      <td data-label="Ativo">
        <div class="asset-name">
          <strong>${a.nome} ${cicloTag}</strong>
          <span>${a.ticker} · ${a.tipo}</span>
        </div>
      </td>
      <td data-label="Preço">
        ${desbloq ? fmtBRL(a.preco) : '🔒 —'}
        ${vsTag}
      </td>
      <td data-label="Var. mês" class="change ${!desbloq || varMes === undefined ? '' : varMes >= 0 ? 'pos' : 'neg'}">
        ${!desbloq ? '—' : varMes === undefined ? '—' : fmtPct(varMes)}
      </td>
      <td data-label="Volatilidade">${desbloq ? (a.vol * 100).toFixed(1) + '%' : '—'}</td>
      <td data-label="Risco"><span class="risk ${riscoClass}">${a.risco}</span></td>
      <td data-label="Sua posição" class="position-cell">
        ${q > 0 ? `<strong>${q} un.</strong><br>${fmtBRL(q * a.preco)}` : '—'}
      </td>
      <td data-label="Operar">
        <div class="trade-btns">
          ${desbloq
            ? `<button class="buy" ${max < 1 ? 'disabled' : ''} data-act="buy" data-id="${a.id}" aria-label="Comprar ${a.nome}">Comprar</button>
               <button class="sell" ${q < 1 ? 'disabled' : ''} data-act="sell" data-id="${a.id}" aria-label="Vender ${a.nome}">Vender</button>`
            : `<button class="locked-btn" disabled aria-label="Bloqueado até o nível ${a.desbloqueiaNivel}">🔒 Nível ${a.desbloqueiaNivel}</button>`}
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

function renderizarOrdens() {
  const box = $('#orders');
  if (!state.ordens.length) {
    box.innerHTML = '<p class="empty">Nenhuma ordem ativa. Crie uma no modal de compra.</p>';
    return;
  }
  box.innerHTML = state.ordens.map((o, i) => {
    const a = ATIVOS.find((x) => x.id === o.id);
    return `
      <div class="order">
        <div class="p-name">
          <strong>${a.nome}</strong>
          <span>comprar ${o.qtd} un. se chegar a ${fmtBRL(o.alvo)} (hoje: ${fmtBRL(a.preco)})</span>
        </div>
        <button class="order-x" data-idx="${i}" aria-label="Cancelar ordem de ${a.nome}">✕</button>
      </div>`;
  }).join('');
}

function renderizarRanking() {
  const eu = { nome: 'Você', avatar: '🎯', pat: patrimonio(), eu: true };
  const lista = NPCS.map((n) => ({ nome: n.nome, avatar: n.avatar, pat: state.npcPat[n.id] || CONFIG.cashInicial, eu: false }))
    .concat([eu])
    .sort((a, b) => b.pat - a.pat);

  $('#ranking').innerHTML = lista.map((r, i) => `
    <div class="rank-row ${r.eu ? 'me' : ''}">
      <span class="rank-pos">${i + 1}º</span>
      <span class="rank-avatar" aria-hidden="true">${r.avatar}</span>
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

  const min = dados.reduce((valor, atual) => Math.min(valor, atual), CONFIG.cashInicial) * 0.97;
  const max = dados.reduce((valor, atual) => Math.max(valor, atual), meta) * 1.03;
  const px = (i) => (i / (dados.length - 1)) * (w - 10) + 5;
  const py = (v) => h - 8 - ((v - min) / (max - min || 1)) * (h - 20);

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
   MODAL DE NEGOCIAÇÃO (com ordem condicional)
   ============================================================ */
let modalAtual = null;
let ultimoFoco = null;

function abrirModal(id, modo) {
  const a = ATIVOS.find((x) => x.id === id);
  modalAtual = { id, modo };
  ultimoFoco = document.activeElement;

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

  // bloco de ordem condicional (só em compras)
  $('#orderBox').hidden = modo !== 'buy';
  if (modo === 'buy') {
    $('#orderPrice').value = (a.preco * 0.95).toFixed(2);
    $('#orderQty').value = 1;
    $('#orderCheck').checked = false;
    $('#orderBox').classList.remove('active');
  }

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
  if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus();
}

function atualizarTotalModal() {
  if (!modalAtual) return;
  const a = ATIVOS.find((x) => x.id === modalAtual.id);
  const q = Math.max(1, parseInt($('#modalQty').value, 10) || 0);
  const v = modalAtual.modo === 'buy' ? calcularCompra(a, q) : calcularVenda(a, q);
  $('#modalTotal').textContent = fmtBRL(v.total);
  const extra = [];
  if (v.taxa > 0.005) extra.push(`taxa ${fmtBRL(v.taxa)}`);
  if (modalAtual.modo === 'sell' && v.ir > 0.005) extra.push(`IR ${fmtBRL(v.ir)}`);
  if (modalAtual.modo === 'sell') extra.push(`lucro ${fmtBRL(v.lucro)}`);
  $('#modalBreakdown').textContent = extra.length ? ' = ' + extra.join(' · ') : '';
}

function confirmarModal() {
  if (!modalAtual) return;
  const q = Math.max(1, parseInt($('#modalQty').value, 10) || 0);

  // ordem condicional marcada?
  if (modalAtual.modo === 'buy' && $('#orderCheck').checked) {
    const alvo = parseFloat($('#orderPrice').value);
    const oq = Math.max(1, parseInt($('#orderQty').value, 10) || 1);
    if (!alvo || alvo <= 0) {
      Efeitos.erro();
      $('#modalError').textContent = 'Informe um preço-alvo válido para a ordem.';
      return;
    }
    state.ordens.push({ id: modalAtual.id, alvo, qtd: oq });
    adicionarEvento(`📋 Ordem criada: ${oq}× ${ATIVOS.find((x) => x.id === modalAtual.id).nome} se cair a ${fmtBRL(alvo)}.`, 'event');
    salvar();
    renderizar();
    fecharModal();
    return;
  }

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
   MODAL DE ESCOLHA
   ============================================================ */
function abrirEscolha(evento, aoEscolher) {
  $('#escolhaTitulo').textContent = evento.titulo;
  $('#escolhaTexto').textContent = evento.texto;
  const setor = SETORES[evento.setor];
  $('#escolhaAtivo').innerHTML = `Setor afetado: <strong>${setor ? setor.nome : 'mercado'}</strong>`;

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
  box.querySelector('button').focus();
  Efeitos.escolha();
}

/* ============================================================
   MODAL DE EMPRÉSTIMO
   ============================================================ */
function abrirEmprestimo() {
  const max = maximoEmprestimo();
  $('#loanMax').textContent = `Disponível: ${fmtBRL(max)} (limite total de 50% dos ativos)`;
  $('#loanValue').value = Math.floor(max / 100) * 100 || '';
  $('#loanValue').max = max;
  $('#loanDivida').textContent = state.divida > 0
    ? `Dívida atual: ${fmtBRL(state.divida)} · juros ${(CONFIG.emprestimo.jurosMes * 100).toFixed(1)}% ao mês`
    : 'Sem dívida. Juros de 2,5% ao mês; sem caixa, o mercado liquida suas posições (margin call!).';
  $('#loanPagar').hidden = state.divida <= 0;
  $('#loanPagar').textContent = `Pagar ${fmtBRL(Math.min(state.divida, state.cash))}`;
  $('#loanError').textContent = '';
  $('#loan').hidden = false;
  $('#loanValue').focus();
}

/* ============================================================
   INTRO / TELA DE ABERTURA
   ============================================================ */
function mostrarIntro() {
  $('#introTitulo').textContent = INTRO.titulo;
  $('#introTexto').textContent = INTRO.texto;
  $('#introBotao').textContent = INTRO.botao;
  $('#intro').hidden = false;
  $('#introBotao').focus();
}

function fecharIntro() {
  $('#intro').hidden = true;
  state.introVisto = true;
  salvar();
}

/* ============================================================
   COMPARTILHAR RECORDE
   ============================================================ */
function compartilharRecorde() {
  const codigo = gerarCodigoRecorde();
  const texto = `📈 InvestQuest — meu recorde!\n` +
    `Patrimônio: ${fmtBRL(patrimonio())} | Recorde: ${fmtBRL(state.recorde)}\n` +
    `Nível ${state.level} · ${state.conquistas.length}/${CONQUISTAS.length} conquistas · ${state.totalMesesJogados} meses\n` +
    `Código: ${codigo}`;

  const ok = $('#shareOk');
  const copiar = (txt) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(txt);
    }
    return new Promise((res, rej) => {
      const ta = document.createElement('textarea');
      ta.value = txt;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); res(); } catch (e) { rej(e); }
      ta.remove();
    });
  };

  copiar(texto)
    .then(() => {
      ok.hidden = false;
      ok.textContent = '✅ Recorde copiado para a área de transferência!';
      setTimeout(() => { ok.hidden = true; }, 3000);
    })
    .catch(() => {
      ok.hidden = false;
      ok.textContent = '⚠️ Não foi possível copiar automaticamente.';
      setTimeout(() => { ok.hidden = true; }, 3000);
    });
}

/* ============================================================
   FLUXO DO BOTÃO AVANÇAR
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

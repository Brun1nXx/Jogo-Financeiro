/* ============================================================
   INVESTQUEST — lógica de mercado: ciclos, eventos, escolhas,
   dividendos, NPCs, compra/venda com corretagem e IR
   ============================================================ */

/* ---------- Ciclos de mercado ---------- */
function processarCiclos() {
  Object.keys(state.ciclos).forEach((setor) => {
    if (setor === 'renda-fixa') return; // renda fixa não cicla
    const c = state.ciclos[setor];
    if (c.modo !== 'neutro') {
      c.meses--;
      if (c.meses <= 0) {
        adicionarEvento(`${SETORES[setor].icone} Ciclo de ${c.modo === 'alta' ? 'alta' : 'queda'} em ${SETORES[setor].nome} terminou.`, 'event');
        c.modo = 'neutro';
      }
    } else if (Math.random() < 0.20) {
      c.modo = Math.random() < 0.55 ? 'alta' : 'baixa';
      c.meses = 2 + Math.floor(Math.random() * 3); // 2 a 4 meses
      adicionarEvento(
        c.modo === 'alta'
          ? `🔥 Ciclo de ALTA começa em ${SETORES[setor].nome}!`
          : `❄️ Ciclo de QUEDA começa em ${SETORES[setor].nome}.`,
        'event'
      );
    }
  });
}

function efeitoCiclo(setor) {
  const c = state.ciclos[setor];
  if (!c || c.modo === 'neutro') return 0;
  return c.modo === 'alta' ? CICLO_FORCA : -CICLO_FORCA;
}

/* ---------- Sorteio de eventos do mês ---------- */
function sortearEvento() {
  if (Math.random() < 0.30) {
    const cands = EVENTOS.filter((e) => e.forca !== 0);
    return cands[Math.floor(Math.random() * cands.length)];
  }
  return null;
}

function sortearEventoEscolha() {
  if (Math.random() < 0.25) {
    return EVENTOS_ESCOLHA[Math.floor(Math.random() * EVENTOS_ESCOLHA.length)];
  }
  return null;
}

/* ---------- Precificação ---------- */
function precificarMes(choque) {
  const varPreco = {};

  ATIVOS.forEach((a) => {
    const antes = a.preco;
    const ruido = a.vol * CONFIG.volGlobal * randn();
    let nova = a.preco * (1 + a.drift + efeitoCiclo(a.setor) + ruido);
    if (choque && choque.id === a.id) nova *= 1 + choque.forca;
    a.preco = Math.max(0.5, nova);
    a.ultimaVar = (a.preco - antes) / antes;
    varPreco[a.id] = a.ultimaVar;
  });

  return varPreco;
}

/* ---------- Renda passiva: juros e dividendos em caixa ---------- */
function processarDividendos() {
  let total = 0;
  ATIVOS.forEach((a) => {
    const q = state.posicoes[a.id] || 0;
    if (q > 0 && a.divYield > 0) {
      const renda = q * a.preco * a.divYield;
      state.cash += renda;
      total += renda;
    }
  });
  state.rendaMes = total;
  if (total > 0.01) {
    adicionarEvento(`💰 Renda do mês: ${fmtBRL(total)} recebidos em juros/dividendos.`, 'event');
    Efeitos.renda();
  }
}

/* ---------- NPCs do ranking ---------- */
function processarNPCs(varPreco) {
  NPCS.forEach((n) => {
    let retorno = 0;
    Object.entries(n.alloc).forEach(([id, peso]) => {
      const a = ATIVOS.find((x) => x.id === id);
      if (a) retorno += peso * ((varPreco[id] || 0) + a.divYield);
    });
    state.npcPat[n.id] = state.npcPat[n.id] * (1 + retorno);
  });
}

/* ---------- Escolha pendente (evento com decisão) ---------- */
function aplicarEscolha(evento, idxOpcao) {
  const op = evento.opcoes[idxOpcao];
  const forca = Math.random() < 0.5 ? op.alta : op.baixa;
  adicionarEvento(
    `⚖️ ${evento.titulo} → ${op.label}: ${forca >= 0 ? '+' : ''}${(forca * 100).toFixed(1)}% em ${ATIVOS.find((a) => a.id === evento.ativo).nome}.`,
    'event'
  );
  return { id: evento.ativo, forca };
}

/* ---------- Avanço de mês ---------- */
function avancarMes(choque = null) {
  if (state.fim) return;

  processarCiclos();

  const evento = sortearEvento();
  if (evento) adicionarEvento(evento.txt, 'event');

  const varPreco = precificarMes(choque);

  processarDividendos();
  processarNPCs(varPreco);

  state.mes++;
  state.totalMesesJogados++;
  state.recorde = Math.max(state.recorde, patrimonio());

  const eq = patrimonio();
  state.equityCurve.push(eq);

  // drawdown
  if (eq > state.picoPatrimonio) state.picoPatrimonio = eq;
  const dd = ((eq - state.picoPatrimonio) / state.picoPatrimonio) * 100;
  if (dd < state.piorDrawdown) state.piorDrawdown = dd;

  ganharXP(5, 'mês jogado');
  resetarMissoes();

  const f = faseAtual();
  const limite = state.infinito ? Infinity : f.meses;

  if (!state.infinito && state.mes > f.meses) {
    finalizarFase();
  } else if (!state.infinito && eq >= f.meta) {
    vencerFase();
  }

  Efeitos.avanco();
  salvar();
  renderizar();
}

/* ---------- Fim de jogo e fases ---------- */
function vencerFase() {
  const f = faseAtual();
  state.fim = true;
  state.venceu = true;
  if (!state.faseConcluida.includes(state.faseIdx)) {
    state.faseConcluida.push(state.faseIdx);
  }
  ganharXP(150, 'fase vencida!');
  adicionarEvento(`🏆 FASE VENCIDA: ${f.nome}! Patrimônio ${fmtBRL(patrimonio())} (meta ${fmtBRL(f.meta)}).`, 'win');
  Efeitos.vitoria();

  // próxima fase
  if (state.faseIdx < FASES.length - 1) {
    state.faseIdx++;
    adicionarEvento(`🔓 Nova fase desbloqueada: ${FASES[state.faseIdx].nome}.`, 'win');
  }
}

function finalizarFase() {
  const f = faseAtual();
  state.fim = true;
  state.venceu = false;
  ganharXP(20, 'fim de fase');
  adicionarEvento(`🏁 Tempo esgotado em "${f.nome}". Patrimônio final: ${fmtBRL(patrimonio())}.`, 'event');
}

function continuarModoInfinito() {
  state.infinito = true;
  state.fim = false;
  state.venceu = false;
  adicionarEvento('♾️ Modo infinito liberado! Jogue sem limite de tempo — bata seu recorde.', 'win');
  salvar();
  renderizar();
}

/* ---------- Compra e venda (com corretagem e IR nas fases certas) ---------- */
function podeComprar(ativo) {
  const c = temCorretagem() ? 1 + CONFIG.corretagem : 1;
  return Math.floor(state.cash / (ativo.preco * c));
}

function calcularCompra(ativo, qtd) {
  const bruto = ativo.preco * qtd;
  const taxa = temCorretagem() ? bruto * CONFIG.corretagem : 0;
  return { bruto, taxa, total: bruto + taxa };
}

function calcularVenda(ativo, qtd) {
  const bruto = ativo.preco * qtd;
  const cm = state.custoMedio[ativo.id] || ativo.preco;
  const lucro = (ativo.preco - cm) * qtd;
  const taxa = temCorretagem() ? bruto * CONFIG.corretagem : 0;
  const ir = temIR() && lucro > 0 ? lucro * CONFIG.irLucro : 0;
  return { bruto, taxa, ir, lucro, total: bruto - taxa - ir };
}

function comprar(id, qtd) {
  const a = ATIVOS.find((x) => x.id === id);
  const { total } = calcularCompra(a, qtd);
  if (qtd <= 0 || total > state.cash + 1e-9) return false;

  state.cash -= total;
  const anterior = state.posicoes[id] || 0;
  const custoAnterior = (state.custoMedio[id] || 0) * anterior;
  state.posicoes[id] = anterior + qtd;
  state.custoMedio[id] = (custoAnterior + total) / (anterior + qtd);

  const taxaTxt = temCorretagem() && total - a.preco * qtd > 0.005
    ? ` (taxa ${fmtBRL(total - a.preco * qtd)})` : '';
  adicionarEvento(`Compra: ${qtd}× ${a.nome} por ${fmtBRL(total)}${taxaTxt}`, 'buy');
  concluirMissao('operacao');
  verificarMissaoDiversificacao();
  ganharXP(1, 'operação');
  Efeitos.compra();
  salvar();
  renderizar();
  return true;
}

function vender(id, qtd) {
  const a = ATIVOS.find((x) => x.id === id);
  const atual = state.posicoes[id] || 0;
  qtd = Math.min(qtd, atual);
  if (qtd <= 0) return false;

  const { total, lucro, taxa, ir } = calcularVenda(a, qtd);
  state.cash += total;
  state.posicoes[id] = atual - qtd;
  if (state.posicoes[id] === 0) delete state.custoMedio[id];

  let txt = `Venda: ${qtd}× ${a.nome} por ${fmtBRL(total)}`;
  if (taxa > 0.005) txt += ` (taxa ${fmtBRL(taxa)})`;
  if (ir > 0.005) txt += ` (IR ${fmtBRL(ir)})`;
  txt += ` — ${lucro >= 0 ? 'lucro' : 'prejuízo'} de ${fmtBRL(Math.abs(lucro))}`;
  adicionarEvento(txt, lucro >= 0 ? 'sell' : 'sell');

  if (lucro > 0) {
    concluirMissao('lucro');
    ganharXP(Math.min(50, Math.ceil(lucro / 100)), 'lucro realizado');
    Efeitos.lucro();
  } else {
    Efeitos.venda();
  }

  salvar();
  renderizar();
  return true;
}

/* ---------- Utilitários ---------- */
function randn() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

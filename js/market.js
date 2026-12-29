/* ============================================================
   INVESTQUEST v3 — motor do mercado: ciclos, eventos por setor,
   ordens condicionais, empréstimo, dividendos, NPCs e trades
   ============================================================ */

/* ---------- Ciclos de mercado ---------- */
function processarCiclos() {
  Object.keys(state.ciclos).forEach((setor) => {
    if (setor === 'renda-fixa' || setor === 'global') return;
    const c = state.ciclos[setor];
    if (c.modo !== 'neutro') {
      c.meses--;
      if (c.meses <= 0) {
        adicionarEvento(`${SETORES[setor].icone} Ciclo de ${c.modo === 'alta' ? 'alta' : 'queda'} em ${SETORES[setor].nome} terminou.`, 'event');
        c.modo = 'neutro';
      }
    } else if (Math.random() < 0.20) {
      c.modo = Math.random() < 0.55 ? 'alta' : 'baixa';
      c.meses = 2 + Math.floor(Math.random() * 3);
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

/* ---------- Sorteio de eventos ---------- */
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

/* ---------- Precificação (por setor) ---------- */
function precificarMes(choque) {
  const varPreco = {};

  ATIVOS.forEach((a) => {
    const antes = a.preco;
    const ruido = a.vol * CONFIG.volGlobal * randn();
    let nova = a.preco * (1 + a.drift + efeitoCiclo(a.setor) + ruido);
    if (choque && choque.setor === a.setor) nova *= 1 + choque.forca;
    a.preco = Math.max(0.5, nova);
    a.ultimaVar = (a.preco - antes) / antes;
    varPreco[a.id] = a.ultimaVar;

    // histórico p/ indicador de oportunidade
    if (!state.precosHist[a.id]) state.precosHist[a.id] = [];
    state.precosHist[a.id].push(a.preco);
    if (state.precosHist[a.id].length > 12) state.precosHist[a.id].shift();
  });

  return varPreco;
}

/* ---------- Renda passiva ---------- */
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

/* ---------- NPCs ---------- */
function processarNPCs(varPreco) {
  NPCS.forEach((n) => {
    let retorno = 0;
    Object.keys(n.alloc).forEach((id) => {
      const peso = n.alloc[id];
      const a = ATIVOS.find((x) => x.id === id);
      if (a) retorno += peso * ((varPreco[id] || 0) + a.divYield);
    });
    state.npcPat[n.id] = state.npcPat[n.id] * (1 + retorno);
  });
}

/* ---------- Ordens de compra condicionais ---------- */
function processarOrdens() {
  if (!state.ordens.length) return;
  const restantes = [];
  state.ordens.forEach((o) => {
    const a = ATIVOS.find((x) => x.id === o.id);
    if (!a || !ativoDesbloqueado(a)) { restantes.push(o); return; }
    if (a.preco <= o.alvo) {
      const max = podeComprar(a);
      const qtd = Math.min(o.qtd, max);
      if (qtd >= 1) {
        if (comprarSilencioso(o.id, qtd)) {
          adicionarEvento(`📋 Ordem executada: ${qtd}× ${a.nome} a ${fmtBRL(a.preco)} (alvo ${fmtBRL(o.alvo)}).`, 'buy');
          return; // remove a ordem
        }
      }
      // sem caixa suficiente: mantém a ordem para o próximo mês
      restantes.push(o);
      return;
    }
    restantes.push(o);
  });
  state.ordens = restantes;
}

function cancelarOrdem(idx) {
  state.ordens.splice(idx, 1);
  salvar();
  renderizar();
}

/* ---------- Empréstimo ---------- */
function maximoEmprestimo() {
  const ativos = patrimonio() + state.divida;
  return Math.max(0, Math.floor(
    ativos * CONFIG.emprestimo.maxPorPatrimonio - state.divida
  ));
}

function pegarEmprestimo(valor) {
  if (!emprestimoLiberado()) return false;
  const max = maximoEmprestimo();
  if (valor <= 0 || valor > max) return false;
  state.divida += valor;
  state.cash += valor;
  state.jaPegouEmprestimo = true;
  adicionarEvento(`🏦 Empréstimo de ${fmtBRL(valor)} contratado. Juros de ${(CONFIG.emprestimo.jurosMes * 100).toFixed(1)}% ao mês.`, 'event');
  verificarConquistas();
  salvar();
  renderizar();
  return true;
}

function pagarEmprestimo(valor) {
  valor = Math.min(valor, state.divida, state.cash);
  if (valor <= 0) return false;
  state.divida -= valor;
  state.cash -= valor;
  adicionarEvento(`💵 Amortização de ${fmtBRL(valor)} da dívida.`, 'event');
  if (state.divida <= 0.01) {
    state.divida = 0;
    adicionarEvento('✅ Dívida quitada por completo!', 'win');
  }
  salvar();
  renderizar();
  return true;
}

function processarDivida() {
  if (state.divida <= 0) return;
  const juros = state.divida * CONFIG.emprestimo.jurosMes;

  if (state.cash >= juros) {
    state.cash -= juros;
    adicionarEvento(`🏦 Juros do empréstimo: ${fmtBRL(juros)} (dívida: ${fmtBRL(state.divida)}).`, 'event');
    return;
  }

  // caixa insuficiente: vende posições (maior primeiro) para cobrir
  let falta = juros - state.cash;
  const valorCobertura = falta;
  state.cash = 0;
  const ordenados = ATIVOS
    .filter((a) => (state.posicoes[a.id] || 0) > 0)
    .sort((x, y) => (state.posicoes[y.id] * y.preco) - (state.posicoes[x.id] * x.preco));

  for (const a of ordenados) {
    if (falta <= 0) break;
    const q = state.posicoes[a.id];
    const venderQtd = Math.min(q, Math.ceil(falta / a.preco));
    const receita = venderQtd * a.preco;
    state.posicoes[a.id] = q - venderQtd;
    if (state.posicoes[a.id] === 0) delete state.custoMedio[a.id];
    state.cash += receita;
    falta -= receita;
    adicionarEvento(`🔥 Liquidação forçada: ${venderQtd}× ${a.nome} para cobrir juros.`, 'sell');
  }

  if (falta > 0.01) {
    // MARGIN CALL — perde parte do patrimônio e zera a dívida
    const multa = Math.max(0, patrimonio()) * CONFIG.emprestimo.multaMarginCall;
    liquidarTudoPara(Infinity);
    state.cash = Math.max(0, state.cash - state.divida - multa);
    state.divida = 0;
    adicionarEvento(`🚨 MARGIN CALL! Empréstimo liquidado e ${fmtBRL(multa)} de perda na multa.`, 'sell');
    Efeitos.erro();
  } else {
    state.cash = Math.max(0, state.cash - valorCobertura);
    adicionarEvento(`🏦 Juros de ${fmtBRL(juros)} cobertos via liquidação. Dívida: ${fmtBRL(state.divida)}.`, 'event');
  }
}

/* vende tudo até atingir o alvo; retorna o total vendido */
let vendaReal = 0;
function liquidarTudoPara(alvo) {
  vendaReal = 0;
  ATIVOS.forEach((a) => {
    const q = state.posicoes[a.id] || 0;
    if (q <= 0 || vendaReal >= alvo) return;
    const receita = q * a.preco;
    state.posicoes[a.id] = 0;
    delete state.custoMedio[a.id];
    state.cash += receita;
    vendaReal += receita;
    adicionarEvento(`🔥 Venda forçada: ${q}× ${a.nome}.`, 'sell');
  });
  return vendaReal;
}

/* ---------- Escolha pendente ---------- */
function aplicarEscolha(evento, idxOpcao) {
  const op = evento.opcoes[idxOpcao];
  const forca = Math.random() < 0.5 ? op.alta : op.baixa;
  const setor = SETORES[evento.setor] || { nome: 'mercado' };
  adicionarEvento(
    `⚖️ ${evento.titulo} → ${op.label}: ${forca >= 0 ? '+' : ''}${(forca * 100).toFixed(1)}% em ${setor.nome}.`,
    'event'
  );
  return { setor: evento.setor, forca };
}

/* ---------- Avanço de mês ---------- */
function avancarMes(choque = null) {
  if (state.fim) return;

  processarCiclos();

  const evento = sortearEvento();
  if (evento) adicionarEvento(evento.txt, 'event');

  const eqAntes = patrimonio();
  const varPreco = precificarMes(choque);

  processarDividendos();
  processarNPCs(varPreco);
  processarOrdens();
  processarDivida();

  state.mes++;
  state.totalMesesJogados++;
  state.recorde = Math.max(state.recorde, patrimonio());

  const eq = patrimonio();
  state.equityCurve.push(eq);

  // retorno mensal p/ Sharpe
  if (eqAntes > 0) {
    state.rets.push((eq - eqAntes) / eqAntes);
    if (state.rets.length > 24) state.rets.shift();
  }

  // drawdown
  if (eq > state.picoPatrimonio) state.picoPatrimonio = eq;
  const dd = ((eq - state.picoPatrimonio) / state.picoPatrimonio) * 100;
  if (dd < state.piorDrawdown) state.piorDrawdown = dd;

  ganharXP(5, 'mês jogado');
  resetarMissoes();

  const f = faseAtual();
  if (!state.infinito && state.mes > f.meses) {
    finalizarFase();
  } else if (!state.infinito && eq >= f.meta) {
    vencerFase();
  }

  verificarConquistas();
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

  if (state.faseIdx < FASES.length - 1) {
    state.faseIdx++;
    adicionarEvento(`🔓 Nova fase desbloqueada: ${FASES[state.faseIdx].nome}.`, 'win');
  }
  verificarConquistas();
}

function finalizarFase() {
  const f = faseAtual();
  state.fim = true;
  state.venceu = false;
  ganharXP(20, 'fim de fase');
  adicionarEvento(`🏁 Tempo esgotado em "${f.nome}". Patrimônio final: ${fmtBRL(patrimonio())}.`, 'event');
  verificarConquistas();
}

function continuarModoInfinito() {
  state.infinito = true;
  state.fim = false;
  state.venceu = false;
  adicionarEvento('♾️ Modo infinito liberado! Jogue sem limite de tempo — bata seu recorde.', 'win');
  salvar();
  renderizar();
}

/* ---------- Compra e venda ---------- */
function podeComprar(ativo) {
  if (!ativoDesbloqueado(ativo)) return 0;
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

/* compra silenciosa (usada pelas ordens — sem som/render por chamada) */
function comprarSilencioso(id, qtd) {
  const a = ATIVOS.find((x) => x.id === id);
  const { total } = calcularCompra(a, qtd);
  if (qtd <= 0 || total > state.cash + 1e-9) return false;
  state.cash -= total;
  const anterior = state.posicoes[id] || 0;
  const custoAnterior = (state.custoMedio[id] || 0) * anterior;
  state.posicoes[id] = anterior + qtd;
  state.custoMedio[id] = (custoAnterior + total) / (anterior + qtd);
  state.totalOps++;
  concluirMissao('operacao');
  verificarMissaoDiversificacao();
  verificarConquistas();
  return true;
}

function comprar(id, qtd) {
  const a = ATIVOS.find((x) => x.id === id);
  if (!ativoDesbloqueado(a)) return false;
  const { total } = calcularCompra(a, qtd);
  if (qtd <= 0 || total > state.cash + 1e-9) return false;

  state.cash -= total;
  const anterior = state.posicoes[id] || 0;
  const custoAnterior = (state.custoMedio[id] || 0) * anterior;
  state.posicoes[id] = anterior + qtd;
  state.custoMedio[id] = (custoAnterior + total) / (anterior + qtd);
  state.totalOps++;

  const taxaTxt = temCorretagem() && total - a.preco * qtd > 0.005
    ? ` (taxa ${fmtBRL(total - a.preco * qtd)})` : '';
  adicionarEvento(`Compra: ${qtd}× ${a.nome} por ${fmtBRL(total)}${taxaTxt}`, 'buy');
  concluirMissao('operacao');
  verificarMissaoDiversificacao();
  ganharXP(1, 'operação');
  verificarConquistas();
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
  state.totalOps++;

  let txt = `Venda: ${qtd}× ${a.nome} por ${fmtBRL(total)}`;
  if (taxa > 0.005) txt += ` (taxa ${fmtBRL(taxa)})`;
  if (ir > 0.005) txt += ` (IR ${fmtBRL(ir)})`;
  txt += ` — ${lucro >= 0 ? 'lucro' : 'prejuízo'} de ${fmtBRL(Math.abs(lucro))}`;
  adicionarEvento(txt, 'sell');

  if (lucro > 0) {
    concluirMissao('lucro');
    ganharXP(Math.min(50, Math.ceil(lucro / 100)), 'lucro realizado');
    Efeitos.lucro();
  } else {
    Efeitos.venda();
  }

  verificarConquistas();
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

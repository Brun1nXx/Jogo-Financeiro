/* ============================================================
   INVESTQUEST v3 — configuração global, fases, NPCs, missões,
   conquistas, empréstimo e dicas narrativas
   ============================================================ */

const CONFIG = {
  cashInicial: 10000,
  volGlobal: 1,
  xpPorNivel: 100,
  corretagem: 0.001,     // 0,1% por operação (a partir da fase 2)
  irLucro: 0.10,         // 10% sobre lucro realizado (fase 3)
  bonusDiversificacao: 3,

  /* Empréstimo (liberado na fase 3) */
  emprestimo: {
    liberadoNaFase: 2,   // fase índice 1 (Mercado à Vista)
    jurosMes: 0.025,     // 2,5% ao mês sobre a dívida
    maxPorPatrimonio: 0.5, // dívida total de até 50% dos ativos brutos
    multaMarginCall: 0.30, // perde 30% do patrimônio na chamada de margem
  },

  /* Renda livre de risco usada no cálculo de Sharpe */
  riskFreeMes: 0.0075,
};

/* Fases do jogo — dificuldade progressiva */
const FASES = [
  {
    id: 1, nome: 'Primeiro Passo',
    descricao: 'Dobre R$ 10.000 para R$ 20.000 em 24 meses.',
    meses: 24, meta: 20000, corretagem: false, ir: false,
  },
  {
    id: 2, nome: 'Mercado à Vista',
    descricao: 'Chegue a R$ 23.000 em 24 meses. Agora há corretagem de 0,1% e você pode pegar empréstimo.',
    meses: 24, meta: 23000, corretagem: true, ir: false,
  },
  {
    id: 3, nome: 'Mestre da B3',
    descricao: 'R$ 20.000 em apenas 18 meses, com corretagem E imposto de 10% sobre o lucro. Tempo é dinheiro!',
    meses: 18, meta: 20000, corretagem: true, ir: true,
  },
];

/* Adversários do ranking — evoluem com o mesmo mercado que você */
const NPCS = [
  { id: 'ana',   nome: 'Dona Ana',    avatar: '👵', estilo: 'Conservadora',
    alloc: { selic: 0.75, cdb: 0.25 } },
  { id: 'ze',    nome: 'Zé Trader',   avatar: '🧔', estilo: 'Equilibrado',
    alloc: { selic: 0.15, cdb: 0.10, fii: 0.20, bhz: 0.15, tvrd: 0.15, dolar: 0.25 } },
  { id: 'lari',  nome: 'Cripto Lari', avatar: '👩‍🚀', estilo: 'Agressiva',
    alloc: { cripto: 0.40, tvrd: 0.35, petn: 0.15, dolar: 0.10 } },
];

/* Missões mensais — resetam todo mês */
const MISSOES = [
  { id: 'diversificada', texto: `Tenha ${CONFIG.bonusDiversificacao} ativos diferentes`, xp: 30 },
  { id: 'operacao',      texto: 'Faça ao menos 1 compra',                        xp: 10 },
  { id: 'lucro',         texto: 'Realize lucro em uma venda',                    xp: 20 },
];

/* Conquistas permanentes (badges) */
const CONQUISTAS = [
  { id: 'primeiro-lucro',  icone: '🌱', nome: 'Primeiro lucro',
    desc: 'Realize seu primeiro lucro em uma venda.',
    test: (s) => s.historico.some((h) => h.tipo === 'sell' && h.texto.includes('lucro de R$') && !h.texto.includes('prejuízo')) },
  { id: 'lucro-1k',        icone: '💵', nome: 'Lucro de mil',
    desc: 'Lucro total de pelo menos R$ 1.000.',
    test: (s) => patrimonio() - CONFIG.cashInicial >= 1000 },
  { id: 'nivel-5',         icone: '⭐', nome: 'Nível 5',
    desc: 'Alcance o nível 5.', test: (s) => s.level >= 5 },
  { id: 'operacoes-50',    icone: '🔁', nome: 'Mercadejante',
    desc: 'Faça 50 operações (compras + vendas).',
    test: (s) => (s.totalOps || 0) >= 50 },
  { id: 'queda-20',        icone: '🪂', nome: 'Sobrevivente',
    desc: 'Sobreviva a uma queda de 20% no patrimônio.',
    test: (s) => s.piorDrawdown <= -20 },
  { id: 'cinco-ativos',    icone: '🌈', nome: 'Cinco ativos',
    desc: 'Tenha 5 ativos diferentes na carteira.',
    test: (s) => ativosDiversificados() >= 5 },
  { id: 'vencer-fase1',    icone: '🥈', nome: 'Primeira fase',
    desc: 'Vença a fase Primeiro Passo.',
    test: (s) => s.faseConcluida.includes(0) },
  { id: 'todas-fases',     icone: '👑', nome: 'Mestre da B3',
    desc: 'Vença todas as fases do jogo.',
    test: (s) => s.faseConcluida.length >= FASES.length },
  { id: 'alavancado',      icone: '🏦', nome: 'Alavancado',
    desc: 'Use um empréstimo pelo menos uma vez.',
    test: (s) => (s.jaPegouEmprestimo || false) },
  { id: 'recorde-25k',     icone: '🏆', nome: 'R$ 25 mil',
    desc: 'Batam um recorde de R$ 25.000 no patrimônio.',
    test: (s) => s.recorde >= 25000 },
];

/* Narrativa de abertura e dicas contextuais */
const INTRO = {
  titulo: 'A herança do tio Otávio',
  texto: 'Seu tio Otávio, um investidor aficionado, deixou para você um envelope com R$ 10.000 e um bilhete: "Dobre isso. O mercado é impiedoso, mas recompensa quem estuda." ' +
    'Você tem prazo, corretagem pela frente e três fases para provar seu talento.\n\n' +
    'Dicas rápidas: renda fixa é estável e paga todo mês; ações e cripto oscilam muito — ciclos 🔥/❄️ indicam a tendência do setor; ' +
    'notícias ⚖️ podem exigir sua decisão antes do mês rodar.',
  botao: '▶ Começar a investir',
};

function dicaDoMes(mes, faseIdx) {
  const dicas = [
    '💡 Dica: compre aos poucos (DCA) em vez de tentar acertar o fundo do mercado.',
    '💡 Dica: confira a coluna "vs média" — ativos bem abaixo da média histórica podem estar em oportunidade.',
    '💡 Dica: deixe ordens de compra condicionais no modal de compra para comprar na queda automaticamente.',
    '💡 Dica: missões mensais dão XP garantido — diversifique a carteira para completar a de nº 1.',
    '💡 Dica: o ranking mostra como Dona Ana, Zé Trader e Cripto Lari estão indo contra você.',
  ];
  if (faseIdx === 0 && mes <= 3) return dicas[(mes - 1) % dicas.length];
  if (faseIdx === 1 && mes === 1) return '💡 Fase nova: corretagem de 0,1% por operação come parte do lucro — faça menos, operações melhores. Você também já pode pegar empréstimo.';
  if (faseIdx === 2 && mes === 1) return '💡 Fase final: IR de 10% sobre o lucro e só 18 meses. Priorize ativos que pagam dividendos e monitore o drawdown.';
  return null;
}

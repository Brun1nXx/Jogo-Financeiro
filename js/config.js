/* ============================================================
   INVESTQUEST — configuração global, fases e NPCs
   ============================================================ */

const CONFIG = {
  cashInicial: 10000,
  volGlobal: 1,
  xpPorNivel: 100,
  corretagem: 0.001,   // 0,1% por operação (a partir da fase 2)
  irLucro: 0.10,       // 10% sobre lucro realizado (fase 3)
  bonusDiversificacao: 3, // ativos distintos para a missão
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
    descricao: 'Chegue a R$ 23.000 em 24 meses. Agora há corretagem de 0,1% em cada operação.',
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
    alloc: { selic: 0.80, cdb: 0.20 } },
  { id: 'ze',    nome: 'Zé Trader',   avatar: '🧔', estilo: 'Equilibrado',
    alloc: { selic: 0.25, cdb: 0.15, fii: 0.20, acoes: 0.25, dolar: 0.15 } },
  { id: 'lari',  nome: 'Cripto Lari', avatar: '👩‍🚀', estilo: 'Agressiva',
    alloc: { acoes: 0.45, cripto: 0.45, dolar: 0.10 } },
];

/* Missões mensais — resetam todo mês */
const MISSOES = [
  { id: 'diversificada', texto: `Tenha ${CONFIG.bonusDiversificacao} ativos diferentes`, xp: 30 },
  { id: 'operacao',      texto: 'Faça ao menos 1 compra',                        xp: 10 },
  { id: 'lucro',         texto: 'Realize lucro em uma venda',                    xp: 20 },
];

/* ============================================================
   INVESTQUEST v3 — catálogo de ativos (inclui empresas
   individuais e desbloqueáveis por nível), eventos e ciclos
   ============================================================ */

/* Setores usados pelos ciclos de mercado */
const SETORES = {
  'renda-fixa': { nome: 'Renda Fixa',          icone: '🏦' },
  fundos:       { nome: 'Fundos Imobiliários', icone: '🏠' },
  acoes:        { nome: 'Ações',               icone: '📈' },
  cambio:       { nome: 'Câmbio',              icone: '💵' },
  cripto:       { nome: 'Cripto',              icone: '₿' },
  global:       { nome: 'Global',              icone: '🌍' },
};

/* Catálogo de ativos
   drift           = tendência de PREÇO mensal
   divYield        = renda em CAIXA mensal (juros/dividendos)
   vol             = ruído mensal (volatilidade exibida)
   desbloqueiaNivel = nível mínimo para desbloquear (opcional)
*/
const ATIVOS_BASE = [
  { id: 'selic',   nome: 'Tesouro Selic',      ticker: 'SELIC', preco: 145.00, drift: 0.0025, divYield: 0.0050, vol: 0.002, risco: 'baixo',  setor: 'renda-fixa', cor: '#2ea043' },
  { id: 'cdb',     nome: 'CDB 120% CDI',       ticker: 'CDB',   preco: 100.00, drift: 0.0035, divYield: 0.0065, vol: 0.003, risco: 'baixo',  setor: 'renda-fixa', cor: '#3fb950' },
  { id: 'fii',     nome: 'Fundo Imobiliário',  ticker: 'HGLG',  preco: 95.00,  drift: 0.0090, divYield: 0.0060, vol: 0.022, risco: 'medio',  setor: 'fundos',    cor: '#d29922' },
  { id: 'bhz',     nome: 'Banco Horizonte',    ticker: 'BHZ3',  preco: 32.50,  drift: 0.0160, divYield: 0.0040, vol: 0.055, risco: 'alto',   setor: 'acoes',     cor: '#58a6ff' },
  { id: 'petn',    nome: 'Petróleo Nacional',  ticker: 'PETN4', preco: 38.20,  drift: 0.0150, divYield: 0.0050, vol: 0.065, risco: 'alto',   setor: 'acoes',     cor: '#79c0ff' },
  { id: 'tvrd',    nome: 'Tech Verde',         ticker: 'TVRD3', preco: 74.90,  drift: 0.0250, divYield: 0,      vol: 0.080, risco: 'alto',   setor: 'acoes',     cor: '#a5d6ff' },
  { id: 'dolar',   nome: 'Dólar (USD)',        ticker: 'USD',   preco: 5.20,   drift: 0.0040, divYield: 0,      vol: 0.032, risco: 'medio',  setor: 'cambio',    cor: '#bc8cff' },
  { id: 'cripto',  nome: 'Cripto',             ticker: 'BTC',   preco: 250.00, drift: 0.0330, divYield: 0,      vol: 0.130, risco: 'alto',   setor: 'cripto',    cor: '#f0883e' },

  /* Desbloqueáveis por nível */
  { id: 'global',  nome: 'Fundo Global',       ticker: 'GLB',   preco: 88.00,  drift: 0.0110, divYield: 0.0030, vol: 0.035, risco: 'medio',  setor: 'global',    cor: '#d2a8ff', desbloqueiaNivel: 3 },
  { id: 'altcoin', nome: 'Altcoin',            ticker: 'ALT',   preco: 12.40,  drift: 0.0380, divYield: 0,      vol: 0.190, risco: 'alto',   setor: 'cripto',    cor: '#ffa657', desbloqueiaNivel: 6 },
];

/* Cópia mutável em uso durante o jogo */
const ATIVOS = ATIVOS_BASE.map((a) => Object.assign({}, a));

/* Estado inicial dos ciclos por setor */
const CICLOS_INICIAL = {
  fundos: { modo: 'neutro', meses: 0 },
  acoes:  { modo: 'neutro', meses: 0 },
  cambio: { modo: 'neutro', meses: 0 },
  cripto: { modo: 'neutro', meses: 0 },
  global: { modo: 'neutro', meses: 0 },
  'renda-fixa': { modo: 'neutro', meses: 0 },
};

const CICLO_FORCA = 0.012; // ±1,2% por mês enquanto o ciclo durar

/* Notícias automáticas — afetam um SETOR inteiro */
const EVENTOS = [
  { txt: '🏛️ Copom sinaliza corte da Selic: títulos públicos sobem.', setor: 'renda-fixa', forca: 0.015 },
  { txt: '📉 Copom eleva a Selic: ações recuam com juros altos.',      setor: 'acoes',      forca: -0.035 },
  { txt: '🏦 Banco central corta juros: mercado comemora.',           setor: 'acoes',      forca: 0.040 },
  { txt: '🌍 Crise geopolítica: investidores correm pro dólar.',       setor: 'cambio',     forca: 0.035 },
  { txt: '🔥 Alta do Bitcoin atrai novos investidores.',              setor: 'cripto',     forca: 0.075 },
  { txt: '🪙 Correção no mercado cripto após alta demais.',           setor: 'cripto',     forca: -0.095 },
  { txt: '🏠 Setor imobiliário aquece: FIIs em alta.',                setor: 'fundos',     forca: 0.030 },
  { txt: '🏗️ Incerteza no mercado imobiliário: FIIs recuam.',          setor: 'fundos',     forca: -0.028 },
  { txt: '💼 Empresas reportam bons resultados: bancos em alta.',      setor: 'acoes',      forca: 0.038 },
  { txt: '😱 Pânico na bolsa: ações em forte queda.',                 setor: 'acoes',      forca: -0.050 },
  { txt: '💵 Real se fortalece com capital estrangeiro.',             setor: 'cambio',     forca: -0.028 },
  { txt: '🌍 Rally global puxa fundos internacionais.',               setor: 'global',     forca: 0.030 },
  { txt: '🌾 Boa safra derruba expectativa de inflação.',             setor: null,         forca: 0 },
];

/* Notícias com ESCOLHA — o jogador decide antes do mês rodar */
const EVENTOS_ESCOLHA = [
  {
    setor: 'acoes', titulo: '🏢 Balanço surpreende o mercado',
    texto: 'Banco Horizonte e Petro Nacional divulgam resultados hoje. O setor pode reagir forte — para cima ou para baixo.',
    opcoes: [
      { label: 'Apostar forte', desc: '+14% ou −9%', alta: 0.14, baixa: -0.09 },
      { label: 'Ficar de fora', desc: '+2,5% garantido', alta: 0.025, baixa: 0.025 },
    ],
  },
  {
    setor: 'cripto', titulo: '₿ Rumor de adoção institucional',
    texto: 'Circular interna vazou: um fundo gigante pode estar comprando Bitcoin. Se for verdade, dispara. Se não, correção.',
    opcoes: [
      { label: 'Entrar com tudo', desc: '+18% ou −12%', alta: 0.18, baixa: -0.12 },
      { label: 'Esperar o fato',  desc: '+3% garantido', alta: 0.03, baixa: 0.03 },
    ],
  },
  {
    setor: 'cambio', titulo: '🌎 Decisão do Fed hoje',
    texto: 'O Fed anuncia política monetária. O dólar pode disparar ou desabar dependendo do tom da declaração.',
    opcoes: [
      { label: 'Comprar dólares antes', desc: '+9% ou −6%', alta: 0.09, baixa: -0.06 },
      { label: 'Segurar moeda',          desc: '±0% (neutro)', alta: 0, baixa: 0 },
    ],
  },
  {
    setor: 'fundos', titulo: '🏢 Inquilino bombástico assina contrato',
    texto: 'Um fundo imobiliário está prestes a fechar contrato gigante. Pode valorizar muito — ou a negociação pode desmoronar.',
    opcoes: [
      { label: 'Comprar antes da notícia', desc: '+11% ou −7%', alta: 0.11, baixa: -0.07 },
      { label: 'Aguardar confirmação',     desc: '+2% garantido', alta: 0.02, baixa: 0.02 },
    ],
  },
  {
    setor: 'acoes', titulo: '⚡ Falha em usina nuclear vizinha',
    texto: 'Notícia de emergência pode derrubar a bolsa inteira... ou pode ser exagero da mídia.',
    opcoes: [
      { label: 'Vender tudo (proteger)', desc: '−4% fixo no setor', alta: -0.04, baixa: -0.04 },
      { label: 'Ignorar o pânico',       desc: '−9% ou +6%',       alta: 0.06, baixa: -0.09 },
    ],
  },
];

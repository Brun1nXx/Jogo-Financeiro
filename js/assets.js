/* ============================================================
   INVESTQUEST — catálogo de ativos, eventos e ciclos de mercado
   ============================================================ */

/* Setores usados pelos ciclos de mercado (renda fixa não cicla) */
const SETORES = {
  fundos:  { nome: 'Fundos Imobiliários', icone: '🏠' },
  acoes:   { nome: 'Ações',               icone: '📈' },
  cambio:  { nome: 'Câmbio',              icone: '💵' },
  cripto:  { nome: 'Cripto',              icone: '₿' },
  'renda-fixa': { nome: 'Renda Fixa',     icone: '🏦' },
};

/* Catálogo de ativos
   drift     = tendência de PREÇO mensal
   divYield  = renda em CAIXA mensal (juros/dividendos pagos no bolso)
   vol       = ruído mensal (volatilidade exibida ao jogador)
*/
const ATIVOS_BASE = [
  { id: 'selic',  nome: 'Tesouro Selic',     tipo: 'Renda fixa',     preco: 145.00, drift: 0.0025, divYield: 0.0050, vol: 0.002, risco: 'baixo', setor: 'renda-fixa', cor: '#2ea043' },
  { id: 'cdb',    nome: 'CDB 120% CDI',      tipo: 'Renda fixa',     preco: 100.00, drift: 0.0035, divYield: 0.0065, vol: 0.003, risco: 'baixo', setor: 'renda-fixa', cor: '#3fb950' },
  { id: 'fii',    nome: 'Fundo Imobiliário', tipo: 'Fundos',         preco: 95.00,  drift: 0.0090, divYield: 0.0060, vol: 0.022, risco: 'medio', setor: 'fundos',    cor: '#d29922' },
  { id: 'acoes',  nome: 'ETF de Ações',      tipo: 'Renda variável', preco: 110.00, drift: 0.0180, divYield: 0.0020, vol: 0.060, risco: 'alto',  setor: 'acoes',     cor: '#58a6ff' },
  { id: 'dolar',  nome: 'Dólar (USD)',       tipo: 'Câmbio',         preco: 5.20,   drift: 0.0040, divYield: 0,      vol: 0.032, risco: 'medio', setor: 'cambio',    cor: '#bc8cff' },
  { id: 'cripto', nome: 'Cripto',            tipo: 'Cripto',         preco: 250.00, drift: 0.0330, divYield: 0,      vol: 0.130, risco: 'alto',  setor: 'cripto',    cor: '#f0883e' },
];

/* Cópia mutável em uso durante o jogo (preços evoluem aqui) */
const ATIVOS = ATIVOS_BASE.map((a) => ({ ...a }));

/* Estado inicial dos ciclos por setor */
const CICLOS_INICIAL = {
  fundos: { modo: 'neutro', meses: 0 },
  acoes:  { modo: 'neutro', meses: 0 },
  cambio: { modo: 'neutro', meses: 0 },
  cripto: { modo: 'neutro', meses: 0 },
  'renda-fixa': { modo: 'neutro', meses: 0 },
};

const CICLO_FORCA = 0.012; // ±1,2% por mês enquanto o ciclo durar

/* Notícias automáticas (sem escolha) */
const EVENTOS = [
  { txt: '🏛️ Copom sinaliza corte da Selic: títulos públicos sobem.', afeta: 'selic',  forca: 0.018 },
  { txt: '📉 Copom eleva a Selic: ações recuam com juros altos.',      afeta: 'acoes',  forca: -0.040 },
  { txt: '🏦 Banco central corta juros: mercado comemora.',           afeta: 'acoes',  forca: 0.045 },
  { txt: '🌍 Crise geopolítica: investidores correm pro dólar.',       afeta: 'dolar',  forca: 0.035 },
  { txt: '🔥 Alta do Bitcoin atrai novos investidores.',              afeta: 'cripto', forca: 0.080 },
  { txt: '🪙 Correção no mercado cripto após alta demais.',           afeta: 'cripto', forca: -0.100 },
  { txt: '🏠 Setor imobiliário aquece: FIIs em alta.',                afeta: 'fii',    forca: 0.030 },
  { txt: '🏗️ Incerteza no mercado imobiliário: FIIs recuam.',          afeta: 'fii',    forca: -0.028 },
  { txt: '💼 Empresas reportam bons resultados: ações em alta.',      afeta: 'acoes',  forca: 0.040 },
  { txt: '😱 Pânico no mercado: ações em forte queda.',              afeta: 'acoes',  forca: -0.055 },
  { txt: '💵 Real se fortalece com capital estrangeiro.',             afeta: 'dolar',  forca: -0.028 },
  { txt: '🌾 Boa safra derruba expectativa de inflação.',             afeta: null,     forca: 0 },
];

/* Notícias com ESCOLHA — o jogador decide o rumo antes do mês rodar.
   opções com `alta`/`baixa` definem o choque aplicado ao ativo. */
const EVENTOS_ESCOLHA = [
  {
    ativo: 'acoes', titulo: '🏢 Balanço surpreende o mercado',
    texto: 'A maior empresa do país divulga resultados hoje. O mercado pode reagir forte — para cima ou para baixo.',
    opcoes: [
      { label: 'Apostar forte', desc: '+14% ou −9%', alta: 0.14, baixa: -0.09 },
      { label: 'Ficar de fora', desc: '+2,5% garantido', alta: 0.025, baixa: 0.025 },
    ],
  },
  {
    ativo: 'cripto', titulo: '₿ Rumor de adoção institucional',
    texto: 'Circular interna vazou: um fundo gigante pode estar comprando Bitcoin. Se for verdade, dispara. Se não, correção.',
    opcoes: [
      { label: 'Entrar com tudo', desc: '+18% ou −12%', alta: 0.18, baixa: -0.12 },
      { label: 'Esperar o fato',  desc: '+3% garantido', alta: 0.03, baixa: 0.03 },
    ],
  },
  {
    ativo: 'dolar', titulo: '🌎 Decisão do Fed hoje',
    texto: 'O Fed anuncia política monetária. Dólar pode disparar ou desabar dependendo do tom da declaração.',
    opcoes: [
      { label: 'Comprar dólares antes', desc: '+9% ou −6%', alta: 0.09, baixa: -0.06 },
      { label: 'Segurar moeda',          desc: '±0% (neutro)', alta: 0, baixa: 0 },
    ],
  },
  {
    ativo: 'fii', titulo: '🏢 Inquilino bombástico assina contrato',
    texto: 'Um fundo imobiliário está prestes a fechar contrato gigante. Pode valorizar muito — ou a negociação pode desmoronar.',
    opcoes: [
      { label: 'Comprar antes da notícia', desc: '+11% ou −7%', alta: 0.11, baixa: -0.07 },
      { label: 'Aguardar confirmação',     desc: '+2% garantido', alta: 0.02, baixa: 0.02 },
    ],
  },
  {
    ativo: 'acoes', titulo: '⚡ Falha em usina nuclear vizinha',
    texto: 'Notícia de emergência pode derrubar a bolsa inteira... ou pode ser exagero da mídia.',
    opcoes: [
      { label: 'Vender tudo (proteger)', desc: '−4% fixo no setor', alta: -0.04, baixa: -0.04 },
      { label: 'Ignorar o pânico',       desc: '−9% ou +6%',       alta: 0.06, baixa: -0.09 },
    ],
  },
];

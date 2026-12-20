/* ============================================================
   InvestQuest — teste de balanceamento
   Simula a engine do jogo (ciclos, eventos, escolhas,
   dividendos) e verifica se cada fase tem taxa de vitória
   dentro de uma faixa saudável — nem trivial, nem impossível.
   Uso: npm test
   ============================================================ */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const erros = [];
const log = [];

/* Carrega configuração e ativos reais do jogo */
const src = ['config.js', 'assets.js']
  .map((f) => fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'))
  .join('\n');

const sandbox = {};
new Function('exportsOut', src + `
  exportsOut.FASES = FASES;
  exportsOut.ATIVOS_BASE = ATIVOS_BASE;
  exportsOut.EVENTOS = EVENTOS;
  exportsOut.EVENTOS_ESCOLHA = EVENTOS_ESCOLHA;
  exportsOut.CICLOS_INICIAL = CICLOS_INICIAL;
  exportsOut.NPCS = NPCS;
`)(sandbox);

const { FASES, ATIVOS_BASE, EVENTOS, EVENTOS_ESCOLHA, CICLOS_INICIAL } = sandbox;

function randn() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const CICLO_FORCA = 0.012;

/* Engine espelhando js/market.js */
function simular(estrategia, fase) {
  const A = ATIVOS_BASE.map((a) => ({ ...a }));
  const ciclos = JSON.parse(JSON.stringify(CICLOS_INICIAL));
  const w = { cash: 10000, pos: {} };

  for (let m = 0; m < fase.meses; m++) {
    // ciclos
    Object.keys(ciclos).forEach((s) => {
      if (s === 'renda-fixa' || s === 'global') return;
      const c = ciclos[s];
      if (c.modo !== 'neutro') {
        c.meses--;
        if (c.meses <= 0) c.modo = 'neutro';
      } else if (Math.random() < 0.20) {
        c.modo = Math.random() < 0.55 ? 'alta' : 'baixa';
        c.meses = 2 + Math.floor(Math.random() * 3);
      }
    });

    // evento automático (30%)
    let ev = null;
    if (Math.random() < 0.30) {
      const cands = EVENTOS.filter((e) => e.forca !== 0);
      ev = cands[Math.floor(Math.random() * cands.length)];
    }
    // escolha (25%) — jogador arrisca (média entre opções)
    let choque = null;
    if (Math.random() < 0.25) {
      const e = EVENTOS_ESCOLHA[Math.floor(Math.random() * EVENTOS_ESCOLHA.length)];
      const op = Math.random() < 0.5 ? e.opcoes[0] : e.opcoes[1];
      const forca = Math.random() < 0.5 ? op.alta : op.baixa;
      choque = { setor: e.setor, forca };
    }

    A.forEach((a) => {
      const c = ciclos[a.setor];
      const ciclo = (c && c.modo !== 'neutro')
        ? (c.modo === 'alta' ? CICLO_FORCA : -CICLO_FORCA) : 0;
      let nova = a.preco * (1 + a.drift + ciclo + a.vol * randn());
      if (ev && ev.setor === a.setor) nova *= 1 + ev.forca;
      if (choque && choque.setor === a.setor) nova *= 1 + choque.forca;
      a.preco = Math.max(0.5, nova);
    });

    // dividendos em caixa
    A.forEach((a) => {
      const q = w.pos[a.id] || 0;
      if (q > 0 && a.divYield > 0) w.cash += q * a.preco * a.divYield;
    });

    // corretagem fase 2+ (0,1% nas compras)
    estrategia(A, w, fase);
  }

  return w.cash + A.reduce((s, a) => s + (w.pos[a.id] || 0) * a.preco, 0);
}

/* Estratégias de referência */
const ESTRATEGIAS = {
  'renda fixa': (A, w) => {
    const a = A[0];
    const q = Math.floor(w.cash / a.preco);
    if (q > 0) { w.cash -= q * a.preco; w.pos[a.id] = (w.pos[a.id] || 0) + q; }
  },
  'cripto 50%': (A, w) => {
    const c = A.find((x) => x.id === 'cripto');
    const q = Math.floor((w.cash * 0.5) / c.preco);
    if (q > 0) { w.cash -= q * c.preco; w.pos[c.id] = (w.pos[c.id] || 0) + q; }
    const a = A[0];
    const q2 = Math.floor(w.cash / a.preco);
    if (q2 > 0) { w.cash -= q2 * a.preco; w.pos[a.id] = (w.pos[a.id] || 0) + q2; }
  },
  'agressivo': (A, w) => {
    const alvo = [A.find((x) => x.id === 'tvrd'), A.find((x) => x.id === 'cripto')].filter(Boolean);
    alvo.forEach((a) => {
      const q = Math.floor((w.cash * 0.5) / a.preco);
      if (q > 0) { w.cash -= q * a.preco; w.pos[a.id] = (w.pos[a.id] || 0) + q; }
    });
  },
};

function taxaVitoria(estrategia, fase, n) {
  let wins = 0;
  for (let i = 0; i < n; i++) {
    if (simular(estrategia, fase) >= fase.meta) wins++;
  }
  return (wins / n) * 100;
}

/* ---------- Execução ---------- */
log.push('\n== Teste de balanceamento (2.000 sims/estratégia) ==');

const N = 2000;

FASES.forEach((f) => {
  const linha = [`Fase ${f.id} "${f.nome}" — meta ${f.meta} em ${f.meses} meses`];
  const taxas = {};
  Object.entries(ESTRATEGIAS).forEach(([nome, fn]) => {
    taxas[nome] = taxaVitoria(fn, f, N);
    linha.push(`  ${nome.padEnd(12)} ${taxas[nome].toFixed(1)}%`);
  });
  log.push(linha.join('\n'));

  // Guardas de balanceamento
  const segura = taxas['renda fixa'];
  const agressiva = Math.max(taxas['cripto 50%'], taxas['agressiva']);

  if (segura > 5) {
    erros.push(`F${f.id}: estratégia segura vence demais (${segura.toFixed(1)}%) — risco sem recompensa`);
  }
  if (agressiva < 2) {
    erros.push(`F${f.id}: até a estratégia agressiva é quase impossível (${agressiva.toFixed(1)}%)`);
  }
  if (agressiva > 75) {
    erros.push(`F${f.id}: estratégia agressiva vence demais (${agressiva.toFixed(1)}%) — sem desafio`);
  }
  if (agressiva <= segura) {
    erros.push(`F${f.id}: risco não está sendo recompensado (agressiva ${agressiva.toFixed(1)}% <= segura ${segura.toFixed(1)}%)`);
  }
});

console.log(log.join('\n'));
console.log(`\n=== RESULTADO: ${erros.length === 0 ? 'BALANCEAMENTO OK 🎉' : erros.length + ' PROBLEMA(S)'} ===`);
erros.forEach((e) => console.log(' - ' + e));
process.exit(erros.length ? 1 : 0);

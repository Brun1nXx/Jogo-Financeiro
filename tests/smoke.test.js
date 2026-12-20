/* ============================================================
   InvestQuest — teste de fumaça (smoke test)
   Roda a interface inteira dentro do jsdom:
   novo jogo → comprar → eventos/escolhas → fases → PWA
   Uso: npm test  (requer: npm install)
   ============================================================ */

const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const erros = [];
const log = [];

function ok(cond, msg) {
  if (cond) log.push('✅ ' + msg);
  else erros.push('❌ ' + msg);
}

/* ---------- Monta a página ---------- */
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const ordem = ['config.js', 'assets.js', 'state.js', 'market.js', 'ui.js', 'main.js'];
const js = ordem.map((f) => fs.readFileSync(path.join(ROOT, 'js', f), 'utf8')).join('\n;\n');

const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'http://localhost:8000/' });
const { window } = dom;

/* Canvas via Proxy (jsdom não tem canvas real) */
window.HTMLCanvasElement.prototype.getContext = () =>
  new Proxy({}, {
    get(t, p) {
      if (p === 'createLinearGradient') return () => ({ addColorStop() {} });
      if (p === 'measureText') return () => ({ width: 0 });
      if (typeof p === 'string') return () => undefined;
      return undefined;
    },
    set() { return true; },
  });

window.confirm = () => true;
window.onerror = (msg) => erros.push('onerror: ' + msg);

try {
  window.eval(js);
} catch (e) {
  erros.push('ERRO AO CARREGAR O JOGO: ' + e.message + '\n' + e.stack);
}

const $ = (s) => window.document.querySelector(s);
const $$ = (s) => Array.from(window.document.querySelectorAll(s));
const click = (el) => el.dispatchEvent(new window.Event('click', { bubbles: true }));

/* ---------- 1. Estrutura inicial ---------- */
log.push(`\n== INVESTQUEST: teste de fumaça ==`);
ok($('#netWorth').textContent.includes('10.000'), 'patrimônio inicial R$ 10.000');
ok($$('#assetsBody tr').length === 6, '6 ativos no mercado');
ok($$('#missions .mission').length === 3, '3 missões mensais');
ok($$('#cycles .cycle').length === 4, '4 indicadores de ciclo de mercado');
ok($$('#ranking .rank-row').length === 4, 'ranking com você + 3 NPCs');
ok($('#phaseBadge').textContent.includes('1/3'), 'badge da fase 1/3');
ok($('#btnInstall').hidden, 'botão instalar escondido até o browser pedir');

/* ---------- 2. PWA ---------- */
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
ok(manifest.name.includes('InvestQuest'), 'manifest com nome InvestQuest');
ok(manifest.display === 'standalone', 'manifest standalone (app instalável)');
ok(fs.existsSync(path.join(ROOT, 'icons', 'icon-512.png')), 'ícone 512px existe');
ok(fs.existsSync(path.join(ROOT, 'icons', 'icon-192.png')), 'ícone 192px existe');
ok(fs.existsSync(path.join(ROOT, 'sw.js')), 'service worker (offline) existe');
ok(html.includes('apple-touch-icon'), 'apple-touch-icon no HTML');

/* ---------- 3. Compra via modal ---------- */
click($$('#assetsBody button.buy')[0]); // Tesouro Selic
ok(!$('#modal').hidden, 'modal de compra abriu');
ok($('#modalFees').textContent.includes('sem taxas'), 'fase 1 sem taxas');
$('#modalQty').value = '10';
$('#modalQty').dispatchEvent(new window.Event('input', { bubbles: true }));
ok($('#modalTotal').textContent.includes('1.450'), 'total calculado: 10 × R$ 145');
click($('#modalConfirm'));
ok($('#modal').hidden, 'modal fechou após compra');
ok($('#cash').textContent.includes('8.550'), 'caixa debitado (R$ 8.550)');
ok($('#positions').textContent.includes('Tesouro Selic'), 'posição aparece na carteira');
ok($('#history').textContent.includes('Compra'), 'compra registrada no histórico');

/* ---------- 4. Missão de compra ---------- */
ok($('#missions').textContent.includes('✅'), 'missão "faça 1 compra" concluída');

/* ---------- 5. Avançar meses tratando modal de escolha ---------- */
function avancarTratandoEscolha() {
  click($('#btnAdvance'));
  if (!$('#escolha').hidden) {
    const ops = $$('#escolhaOps .escolha-op');
    if (ops.length === 0) { erros.push('modal de escolha sem botões'); return; }
    click(ops[0]); // escolhe a primeira opção
  }
}

for (let i = 0; i < 24; i++) avancarTratandoEscolha();

ok($('#btnAdvance').disabled, 'fim da fase: botão avançar desabilitado');
const aviso = $('#notice').textContent;
log.push('   aviso final: ' + aviso.slice(0, 90));
ok(aviso.includes('Fase vencida') || aviso.includes('Tempo esgotado'), 'aviso de fim de fase');
ok($$('#ranking .rank-row').length === 4, 'ranking segue intacto após 24 meses');
ok(Number(window.localStorage.getItem('investquest.v2') ? 1 : 0) === 1, 'progresso salvo');

/* ---------- 6. Modo infinito ---------- */
const btnInf = $('#btnInfinite');
ok(!btnInf.hidden, 'botão modo infinito aparece no fim');
click(btnInf);
ok(!$('#btnAdvance').disabled, 'modo infinito libera o avanço');
click($('#btnAdvance'));
avancarTratandoEscolha();
log.push('   mês no modo infinito: ' + $('#month').textContent);
ok($('#notice').textContent.includes('infinito'), 'aviso do modo infinito');

/* ---------- 7. Ciclos de mercado presentes ---------- */
const ciclos = $$('#cycles .cycle').map((c) => c.className);
ok(ciclos.some((c) => c.includes('cycle-up') || c.includes('cycle-down') || c.includes('cycle-flat')), 'ciclos renderizados');

/* ---------- 8. Vendas e cálculo de lucro ---------- */
click($$('#assetsBody button.sell')[0]);
if (!$('#modal').hidden) {
  $('#modalQty').value = '999'; // vende tudo
  $('#modalQty').dispatchEvent(new window.Event('input', { bubbles: true }));
  click($('#modalConfirm'));
  ok($('#modal').hidden, 'venda confirmada');
  ok($('#history').textContent.includes('Venda'), 'venda registrada');
} else {
  erros.push('modal de venda não abriu');
}

/* ---------- 9. Reset ---------- */
click($('#btnReset'));
ok($('#netWorth').textContent.includes('10.000'), 'reset restaura R$ 10.000');
ok(!$('#btnAdvance').disabled, 'reset reativa o botão avançar');
ok($('#phaseBadge').textContent.includes('1/3'), 'reset volta para a fase 1');

/* ---------- Resultado ---------- */
console.log(log.join('\n'));
console.log(`\n=== RESULTADO: ${erros.length === 0 ? 'TUDO OK 🎉' : erros.length + ' ERRO(S)'} ===`);
erros.forEach((e) => console.log(' - ' + e));
process.exit(erros.length ? 1 : 0);

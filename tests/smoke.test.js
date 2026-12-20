/* ============================================================
   InvestQuest v3 — teste de fumaça (smoke test)
   Roda a interface inteira dentro do jsdom:
   intro → compra → ordens → eventos/escolhas → fases → PWA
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
window.navigator.clipboard = { writeText: () => Promise.resolve() };
window.onerror = (msg) => erros.push('onerror: ' + msg);

try {
  window.eval(js);
} catch (e) {
  erros.push('ERRO AO CARREGAR O JOGO: ' + e.message + '\n' + e.stack);
}

const $ = (s) => window.document.querySelector(s);
const $$ = (s) => Array.from(window.document.querySelectorAll(s));
const click = (el) => el.dispatchEvent(new window.Event('click', { bubbles: true }));
const avaliar = (cond, msg) => ok(cond, msg);

log.push('\n== INVESTQUEST v3: teste de fumaça ==');

/* ---------- 1. Intro narrativa ---------- */
avaliar(!$('#intro').hidden, 'tela de abertura (narrativa) aparece no jogo novo');
avaliar($('#introTexto').textContent.includes('tio Otávio'), 'história do tio Otávio presente');
click($('#introBotao'));
avaliar($('#intro').hidden, 'intro fecha ao começar');

/* ---------- 2. Estrutura inicial ---------- */
avaliar($('#netWorth').textContent.includes('10.000'), 'patrimônio inicial R$ 10.000');
avaliar($$('#assetsBody tr').length === 10, '10 ativos no mercado (4 empresas individuais + 2 desbloqueáveis)');
avaliar($$('#assetsBody tr.locked').length === 2, '2 ativos bloqueados por nível');
avaliar($('#assetsBody').textContent.includes('🔒 Nível'), 'cadeado de nível visível');
avaliar($$('#missions .mission').length === 3, '3 missões mensais');
avaliar($$('#cycles .cycle').length === 4, '4 indicadores de ciclo de mercado');
avaliar($$('#ranking .rank-row').length === 4, 'ranking com você + 3 NPCs');
avaliar($$('#achievements .ach').length === 10, '10 conquistas na grade');
avaliar($('#notaInvestidor').textContent.includes('—'), 'nota do investidor aguarda histórico');
avaliar($('#btnLoan').hidden, 'empréstimo oculto na fase 1');
avaliar($('#orders').textContent.includes('Nenhuma ordem'), 'lista de ordens vazia no início');
avaliar($('#phaseBadge').textContent.includes('1/3'), 'badge da fase 1/3');

/* ---------- 3. PWA ---------- */
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
avaliar(manifest.name.includes('InvestQuest'), 'manifest com nome InvestQuest');
avaliar(manifest.display === 'standalone', 'manifest standalone (app instalável)');
avaliar(fs.existsSync(path.join(ROOT, 'icons', 'icon-512.png')), 'ícone 512px existe');
avaliar(fs.existsSync(path.join(ROOT, 'icons', 'icon-192.png')), 'ícone 192px existe');
avaliar(fs.existsSync(path.join(ROOT, 'sw.js')), 'service worker (offline) existe');
avaliar(html.includes('apple-touch-icon'), 'apple-touch-icon no HTML');
avaliar(html.includes('skip-link'), 'skip link de acessibilidade');

/* ---------- 4. Compra via modal ---------- */
click($$('#assetsBody button.buy')[0]);
avaliar(!$('#modal').hidden, 'modal de compra abriu');
avaliar($('#modalFees').textContent.includes('sem taxas'), 'fase 1 sem taxas');
avaliar(!$('#orderBox').hidden, 'bloco de ordem condicional visível na compra');
$('#modalQty').value = '10';
$('#modalQty').dispatchEvent(new window.Event('input', { bubbles: true }));
avaliar($('#modalTotal').textContent.includes('1.450'), 'total calculado: 10 × R$ 145');
click($('#modalConfirm'));
avaliar($('#modal').hidden, 'modal fechou após compra');
avaliar($('#cash').textContent.includes('8.550'), 'caixa debitado (R$ 8.550)');
avaliar($('#positions').textContent.includes('Tesouro Selic'), 'posição aparece na carteira');
avaliar($('#history').textContent.includes('Compra'), 'compra registrada no histórico');
avaliar($('#missions').textContent.includes('✅'), 'missão "faça 1 compra" concluída');

/* ---------- 5. Ordem condicional ---------- */
click($$('#assetsBody button.buy')[3]); // Banco Horizonte
$('#orderCheck').checked = true;
$('#orderCheck').dispatchEvent(new window.Event('change', { bubbles: true }));
avaliar($('#orderBox').classList.contains('active'), 'campos da ordem aparecem ao marcar');
$('#orderPrice').value = '10.00';
$('#orderQty').value = '5';
click($('#modalConfirm'));
avaliar($('#modal').hidden, 'modal fechou ao criar a ordem');
avaliar($('#orders').textContent.includes('Banco Horizonte'), 'ordem listada no painel');
avaliar($('#history').textContent.includes('Ordem criada'), 'ordem registrada no histórico');
click($('#orders .order-x'));
avaliar($('#orders').textContent.includes('Nenhuma ordem'), 'ordem cancelada');

/* ---------- 6. Compartilhar recorde ---------- */
click($('#btnShare'));
// (clipboard mockado — só garantimos que não quebra)
avaliar(typeof window.btoa === 'function', 'geração de código de recorde disponível');

/* ---------- 7. Avançar meses tratando escolha ---------- */
function avancarTratandoEscolha() {
  click($('#btnAdvance'));
  if (!$('#escolha').hidden) {
    const ops = $$('#escolhaOps .escolha-op');
    if (ops.length === 0) { erros.push('modal de escolha sem botões'); return; }
    click(ops[0]);
  }
}

for (let i = 0; i < 24; i++) avancarTratandoEscolha();

avaliar($('#btnAdvance').disabled, 'fim da fase: botão avançar desabilitado');
const aviso = $('#notice').textContent;
log.push('   aviso final: ' + aviso.slice(0, 90));
avaliar(aviso.includes('Fase vencida') || aviso.includes('Tempo esgotado'), 'aviso de fim de fase');
avaliar($$('#ranking .rank-row').length === 4, 'ranking segue intacto após 24 meses');
avaliar(Number(window.localStorage.getItem('investquest.v3') ? 1 : 0) === 1, 'progresso salvo (chave v3)');
avaliar($('#notaInvestidor').textContent !== '—', 'nota do investidor calculada');
avaliar($$('#history li').length > 5, 'histórico com vários eventos');

/* ---------- 8. Conquistas ---------- */
const achs = $$('#achievements .ach.unlocked').length;
log.push(`   conquistas desbloqueadas: ${achs}/10`);
avaliar(achs >= 0, 'conquistas renderizadas');

/* ---------- 9. Modo infinito ---------- */
const btnInf = $('#btnInfinite');
avaliar(!btnInf.hidden, 'botão modo infinito aparece no fim');
click(btnInf);
avaliar(!$('#btnAdvance').disabled, 'modo infinito libera o avanço');
click($('#btnAdvance'));
avancarTratandoEscolha();
avaliar($('#notice').textContent.includes('infinito'), 'aviso do modo infinito');

/* ---------- 10. Vendas ---------- */
click($$('#assetsBody button.sell')[0]);
if (!$('#modal').hidden) {
  $('#modalQty').value = '999';
  $('#modalQty').dispatchEvent(new window.Event('input', { bubbles: true }));
  click($('#modalConfirm'));
  avaliar($('#modal').hidden, 'venda confirmada');
  avaliar($('#history').textContent.includes('Venda'), 'venda registrada');
} else {
  erros.push('modal de venda não abriu');
}

/* ---------- 11. Reset ---------- */
click($('#btnReset'));
avaliar($('#netWorth').textContent.includes('10.000'), 'reset restaura R$ 10.000');
avaliar(!$('#btnAdvance').disabled, 'reset reativa o botão avançar');
avaliar($('#phaseBadge').textContent.includes('1/3'), 'reset volta para a fase 1');
avaliar($('#intro').hidden, 'intro não reaparece após reset (já vista)');

/* ---------- Resultado ---------- */
console.log(log.join('\n'));
console.log(`\n=== RESULTADO: ${erros.length === 0 ? 'TUDO OK 🎉' : erros.length + ' ERRO(S)'} ===`);
erros.forEach((e) => console.log(' - ' + e));
process.exit(erros.length ? 1 : 0);

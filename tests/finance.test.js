const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const source = ['config.js', 'assets.js', 'state.js', 'market.js']
  .map((file) => fs.readFileSync(path.join(root, 'js', file), 'utf8'))
  .join('\n');
const scope = {};
new Function('out', `${source}
  out.init = () => { state = novoEstado(); };
  out.state = () => state;
  out.patrimonio = patrimonio;
  out.maximoEmprestimo = maximoEmprestimo;
  out.processarDivida = processarDivida;
  out.assets = ATIVOS;
`)(scope);

global.localStorage = { setItem() {}, removeItem() {} };
global.fmtBRL = (value) => `R$ ${value.toFixed(2)}`;
global.Efeitos = { erro() {} };
global.salvar = () => {};
global.renderizar = () => {};

const failures = [];
function check(condition, message) {
  if (!condition) failures.push(message);
}

scope.init();
let game = scope.state();
game.cash = 1000;
game.divida = 400;
check(scope.patrimonio() === 600, 'net worth subtracts outstanding debt');
check(scope.maximoEmprestimo() === 100, 'new loan room accounts for current debt');

game.cash = 100;
game.divida = 1000;
scope.processarDivida();
check(game.cash === 75, 'monthly interest is charged once from available cash');
check(game.divida === 1000, 'paid interest does not also increase principal');

const selic = scope.assets.find((asset) => asset.id === 'selic');
selic.preco = 1;
game.cash = 20;
game.divida = 1000;
game.posicoes = { selic: 100 };
game.ciclos = {};
scope.processarDivida();
check(game.cash === 0, 'sale proceeds are actually used to pay interest');
check(game.posicoes.selic === 95, 'only enough assets are liquidated to cover interest');
check(game.divida === 1000, 'paying interest from sales preserves principal');

game.cash = 0;
game.posicoes = { selic: 10 };
scope.processarDivida();
check(game.divida === 0, 'margin call clears the loan');
check(game.cash === 0, 'margin call uses liquidation proceeds to settle debt');
check(game.posicoes.selic === 0, 'margin call liquidates the remaining assets');
check(scope.patrimonio() === 0, 'margin call leaves no unpaid debt or residual assets');

if (failures.length) {
  failures.forEach((failure) => console.error(`FAIL: ${failure}`));
  process.exitCode = 1;
} else {
  console.log('Finance accounting tests passed.');
}

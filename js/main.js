/* ============================================================
   INVESTQUEST v3 — inicialização, interface e PWA
   ============================================================ */

function bindUI() {
  $('#btnAdvance').addEventListener('click', tentarAvancar);

  $('#btnInfinite').addEventListener('click', () => {
    if (state.fim && !state.infinito) continuarModoInfinito();
  });

  $('#btnReset').addEventListener('click', () => {
    if (confirm('Reiniciar o jogo? Todo o progresso será perdido.')) resetar();
  });

  $('#btnShare').addEventListener('click', compartilharRecorde);

  /* Mercado: comprar/vender */
  $('#assetsBody').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    abrirModal(btn.dataset.id, btn.dataset.act);
  });

  /* Modal de negociação */
  $('#modalClose').addEventListener('click', fecharModal);
  $('#modalCancel').addEventListener('click', fecharModal);
  $('#modalConfirm').addEventListener('click', confirmarModal);
  $('#modalQty').addEventListener('input', atualizarTotalModal);
  $('#modalQty').addEventListener('keydown', (e) => { if (e.key === 'Enter') confirmarModal(); });
  $('#orderCheck').addEventListener('change', () => {
    $('#orderBox').classList.toggle('active', $('#orderCheck').checked);
  });

  $$('.qty-btn').forEach((b) => {
    b.addEventListener('click', () => {
      if (!modalAtual) return;
      const a = ATIVOS.find((x) => x.id === modalAtual.id);
      const max = modalAtual.modo === 'buy' ? podeComprar(a) : (state.posicoes[modalAtual.id] || 0);
      $('#modalQty').value = b.dataset.q === 'max' ? Math.max(1, max) : b.dataset.q;
      atualizarTotalModal();
    });
  });

  $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') fecharModal(); });

  /* Cancelar ordem */
  $('#orders').addEventListener('click', (e) => {
    const btn = e.target.closest('.order-x');
    if (!btn) return;
    cancelarOrdem(parseInt(btn.dataset.idx, 10));
  });

  /* Empréstimo */
  $('#btnLoan').addEventListener('click', abrirEmprestimo);
  $('#loanClose').addEventListener('click', () => { $('#loan').hidden = true; });
  $('#loan').addEventListener('click', (e) => { if (e.target.id === 'loan') $('#loan').hidden = true; });
  $('#loanConfirm').addEventListener('click', () => {
    const v = parseInt($('#loanValue').value, 10) || 0;
    if (!pegarEmprestimo(v)) {
      Efeitos.erro();
      $('#loanError').textContent = 'Valor inválido (acima do máximo permitido).';
    } else {
      $('#loan').hidden = true;
    }
  });
  $('#loanPagar').addEventListener('click', () => {
    if (!pagarEmprestimo(state.divida)) {
      Efeitos.erro();
      $('#loanError').textContent = 'Sem caixa para amortizar.';
    } else {
      $('#loan').hidden = true;
    }
  });

  /* Instalar */
  $('#installClose').addEventListener('click', () => { $('#installHelp').hidden = true; });
  $('#installOk').addEventListener('click', () => { $('#installHelp').hidden = true; });

  /* Intro */
  $('#introBotao').addEventListener('click', fecharIntro);

  /* Teclado */
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!$('#modal').hidden) fecharModal();
      else if (!$('#loan').hidden) $('#loan').hidden = true;
      else if (!$('#installHelp').hidden) $('#installHelp').hidden = true;
    }
  });

  window.addEventListener('resize', desenharGrafico);
}

/* ---------- PWA: instalação ---------- */
function bindPWA() {
  let promptInstalacao = null;
  const btn = $('#btnInstall');
  const ehIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    promptInstalacao = e;
    btn.hidden = false;
  });

  btn.addEventListener('click', () => {
    if (ehIOS) {
      // iOS não dispara beforeinstallprompt — mostra instruções
      $('#installTexto').textContent =
        'No iPhone/iPad: toque no botão Compartilhar (quadrado com seta para cima) ' +
        'e escolha "Adicionar à Tela de Início". O InvestQuest vira um app com ícone próprio!';
      $('#installHelp').hidden = false;
      return;
    }
    if (!promptInstalacao) return;
    promptInstalacao.prompt();
    promptInstalacao.userChoice.then((choice) => {
      if (choice.outcome === 'accepted') btn.hidden = true;
      promptInstalacao = null;
    });
  });

  window.addEventListener('appinstalled', () => { btn.hidden = true; });

  // Em iOS, sempre mostrar o botão (para exibir as instruções)
  if (ehIOS) btn.hidden = false;

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* sem SW */ });
  }
}

/* ---------- Inicialização ---------- */
function init() {
  const novo = !carregar();
  if (novo) {
    state = novoEstado();
    salvar();
  }
  bindUI();
  bindPWA();
  renderizar();

  // Tela de abertura (narrativa) — só em jogo novato
  if (!state.introVisto) mostrarIntro();
}

init();

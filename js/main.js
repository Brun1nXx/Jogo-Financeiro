/* ============================================================
   INVESTQUEST — inicialização, interface e PWA
   ============================================================ */

function bindUI() {
  $('#btnAdvance').addEventListener('click', tentarAvancar);

  $('#btnInfinite').addEventListener('click', () => {
    if (state.fim && !state.infinito) continuarModoInfinito();
  });

  $('#btnReset').addEventListener('click', () => {
    if (confirm('Reiniciar o jogo? Todo o progresso será perdido.')) resetar();
  });

  $('#assetsBody').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    abrirModal(btn.dataset.id, btn.dataset.act);
  });

  $('#modalClose').addEventListener('click', fecharModal);
  $('#modalCancel').addEventListener('click', fecharModal);
  $('#modalConfirm').addEventListener('click', confirmarModal);
  $('#modalQty').addEventListener('input', atualizarTotalModal);
  $('#modalQty').addEventListener('keydown', (e) => { if (e.key === 'Enter') confirmarModal(); });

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

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!$('#modal').hidden) fecharModal();
    }
  });

  window.addEventListener('resize', desenharGrafico);
}

/* ---------- PWA: instalação ---------- */
function bindPWA() {
  let promptInstalacao = null;
  const btn = $('#btnInstall');

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    promptInstalacao = e;
    btn.hidden = false;
  });

  btn.addEventListener('click', async () => {
    if (!promptInstalacao) return;
    promptInstalacao.prompt();
    const { outcome } = await promptInstalacao.userChoice;
    if (outcome === 'accepted') btn.hidden = true;
    promptInstalacao = null;
  });

  window.addEventListener('appinstalled', () => { btn.hidden = true; });

  // Service worker (offline)
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* sem SW, segue online */ });
  }
}

/* ---------- Inicialização ---------- */
function init() {
  if (!carregar()) {
    state = novoEstado();
    salvar();
  }
  bindUI();
  bindPWA();
  renderizar();
}

init();

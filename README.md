# 📈 InvestQuest — Jogo de Investimentos

**InvestQuest** é um simulador de investimentos em forma de jogo: você começa com **R$ 10.000** e precisa crescer seu patrimônio negociando **renda fixa, FIIs, ações, dólar e cripto** — enfrentando ciclos de mercado, notícias com escolhas e adversários no ranking.

## ▶ Como jogar

1. **Compre ativos** no mercado (botão *Comprar*).
2. **▶ Avançar 1 mês** — preços flutuam, ciclos de alta/queda surgem e notícias podem exigir sua decisão.
3. **Venda** para realizar lucro (ou cortar prejuízo) e cumpra as **missões mensais** para ganhar XP.
4. **Suba de nível**, vença as **3 fases** e dispute o **ranking** com Dona Ana, Zé Trader e Cripto Lari.

## 🎯 Fases (dificuldade progressiva)

| Fase | Meta | Prazo | Cobranças |
|---|---|---|---|
| 1. Primeiro Passo | R$ 20.000 | 24 meses | — |
| 2. Mercado à Vista | R$ 23.000 | 24 meses | Corretagem 0,1% |
| 3. Mestre da B3 | R$ 20.000 | 18 meses | Corretagem + IR 10% no lucro |

> Ao terminar qualquer fase você pode liberar o **modo infinito** e jogar sem limite de tempo atrás do seu recorde.

## 📱 Instalar no celular (PWA)

O InvestQuest é um **app instalável**:

- **Android/Chrome:** abra o jogo e toque em **📲 Instalar app** (ou menu → *Adicionar à tela inicial*).
- **iPhone/Safari:** *Compartilhar* → *Adicionar à Tela de Início*.
- Funciona **offline** (service worker) e abre em tela cheia, sem navegador.

Ícone próprio, nome **InvestQuest** e tema escuro financeiro.

## 🕹️ Mecânicas da v2

- **Ciclos de mercado** 🔥/❄️ por setor (alta ou queda por 2–4 meses) — timing de compra/venda
- **Notícias com escolha** ⚖️ — decida entre arriscar ou ficar de fora antes do preço rodar
- **Renda passiva** 💰 — renda fixa e FIIs pagam juros/dividendos em caixa todo mês
- **Missões mensais** 🎯 — diversificação, operações e lucro realizado dão XP
- **Ranking vs. NPCs** 🏆 — três estilos de investidor evoluem com o mesmo mercado
- **Indicadores de risco** — volatilidade de cada ativo e maior queda (drawdown) da partida
- **Recorde, XP/nível, sons e animações** 🎉

## 🧪 Testes

```bash
npm install
npm test        # 37 verificações: interface, fases, PWA, persistência
```

## 🚀 Rodando localmente

```bash
python3 -m http.server 8000   # ou: npm start
# abra http://localhost:8000
```

## 📁 Estrutura

```
index.html        — interface (modais de negociação e de escolha)
styles.css        — visual + responsividade mobile (tabela vira cards)
manifest.json     — PWA instalável (nome, ícone, cores)
sw.js             — service worker (funciona offline)
icons/            — ícone InvestQuest (192, 512, apple-touch, favicons)
js/config.js      — CONFIG, fases, NPCs, missões
js/assets.js      — ativos, ciclos, eventos e notícias com escolha
js/state.js       — estado, XP/nível, recorde, drawdown, persistência
js/market.js      — motor do mercado: ciclos, eventos, dividendos, corretagem/IR
js/ui.js          — renderização, gráfico, sons (Web Audio), animações
js/main.js        — bindings e PWA
tests/smoke.test.js
```

## 📋 Roadmap

- [x] **v1** — jogo simples: comprar/vender, avançar meses, XP, meta, gráfico
- [x] **v2** — 12 melhorias + PWA mobile instalável com nome e ícone
- [ ] **v3** — próximas sugestões do jogador

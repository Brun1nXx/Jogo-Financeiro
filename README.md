# 📈 InvestQuest — Jogo de Investimentos

**InvestQuest** é um simulador de investimentos em forma de jogo: você começa com **R$ 10.000** e precisa crescer seu patrimônio negociando **renda fixa, FIIs, empresas, dólar e cripto** — enfrentando ciclos de mercado, notícias com escolhas, ordens condicionais e adversários no ranking.

## 📥 Baixar como app (APK)

Um APK nativo é gerado automaticamente:

```bash
python3 android/build_apk.py
# → dist/InvestQuest-v3.0.apk  (~2 MB)
```

O APK mais recente da branch `main` é publicado automaticamente após cada atualização:
[**Baixar APK mais recente**](https://github.com/Brun1nXx/Jogo-Financeiro/releases/latest/download/InvestQuest-latest.apk).
O link é estável; é necessário ter acesso ao repositório para baixar. As versões publicadas
usam a mesma assinatura e um código de versão crescente, permitindo instalar por cima e
preservar os dados do app.

Antes do primeiro build automático, configure `APK_SIGNING_PRIVATE_KEY` e
`APK_SIGNING_CERTIFICATE` em **Settings → Secrets and variables → Actions** do repositório.
Gere o par com `openssl req -x509 -newkey rsa:2048 -nodes -days 7300 -keyout investquest-key.pem -out investquest-cert.pem -subj "/C=BR/O=InvestQuest/CN=InvestQuest"` e cadastre o conteúdo de cada arquivo no segredo correspondente. Guarde a chave privada em local seguro e nunca a versione: sem a mesma chave, o Android não aceita atualizações por cima.

Transferir o arquivo para o celular e abrir (ativar *"fontes desconhecidas"*). Também é instalável pelo navegador como **PWA** (ver abaixo).

> O build usa ferramentas do Android baixadas do GitHub (ECJ, aapt2, D8, android.jar) — sem Android SDK. Cache em `.apk-tools/`.

## ▶ Como jogar

1. **Compre ativos** no mercado (ou crie uma **ordem condicional**: "comprar se cair até R$ X").
2. **▶ Avançar 1 mês** — preços flutuam, ciclos 🔥/❄️ surgem e notícias ⚖️ podem exigir sua decisão.
3. **Venda** para realizar lucro e cumpra as **missões mensais** para ganhar XP.
4. **Suba de nível** (desbloqueia ativos!), vença as **3 fases**, desbloqueie **conquistas** e dispute o **ranking**.

## 🎯 Fases (dificuldade progressiva)

| Fase | Meta | Prazo | Cobranças |
|---|---|---|---|
| 1. Primeiro Passo | R$ 20.000 | 24 meses | — |
| 2. Mercado à Vista | R$ 23.000 | 24 meses | Corretagem 0,1% + empréstimo liberado |
| 3. Mestre da B3 | R$ 20.000 | 18 meses | Corretagem + IR 10% no lucro |

> Ao terminar qualquer fase você pode liberar o **modo infinito** e jogar sem limite de tempo atrás do seu recorde.

## 📱 Instalar no celular (PWA)

- **Android/Chrome:** abra o jogo e toque em **📲 Instalar app** (ou menu → *Adicionar à tela inicial*).
- **iPhone/Safari:** *Compartilhar* → *Adicionar à Tela de Início*.
- Funciona **offline** e abre em tela cheia.

## 🕹️ Mecânicas

- **Ciclos de mercado** 🔥/❄️ por setor — timing de compra/venda
- **Notícias com escolha** ⚖️ — decida entre arriscar ou ficar de fora
- **Ordens de compra condicionais** 📋 — compre automático na queda
- **Renda passiva** 💰 — renda fixa e FIIs pagam juros/dividendos em caixa
- **Empresas individuais** — Banco Horizonte, Petro Nacional, Tech Verde…
- **Desbloqueáveis por nível** 🔒 — Fundo Global (nível 3) e Altcoin (nível 6)
- **Empréstimo/alavancagem** 🏦 — juros de 2,5% ao mês, margin call se vacilar (fase 2+)
- **Indicador de oportunidade** — preço vs. média histórica de 12 meses
- **Nota do investidor** 📊 — índice de Sharpe da sua carteira (0–100)
- **Conquistas** 🏅 — 10 badges permanentes
- **Missões mensais** 🎯, **ranking vs. NPCs** 🏆, **recorde compartilhável** 📤
- **Modo história** — a herança do tio Otávio + dicas contextuais

## 🧪 Testes

```bash
npm install
npm test        # smoke (interface inteira) + balanceamento (2.000 sims/fase)
```

Balanceamento atual (P de vencer por estratégia): F1 segura 0% / agressiva ~35% · F2 0% / ~23% · F3 0% / ~15%.

## 🚀 Rodando localmente

```bash
python3 -m http.server 8000   # ou: npm start
# abra http://localhost:8000
```

## 📁 Estrutura

```
index.html          — interface (modais de negociação, escolha, empréstimo, intro)
styles.css          — visual + mobile (tabela vira cards) + acessibilidade
manifest.json / sw.js — PWA instalável + offline
icons/              — ícone InvestQuest
js/config.js        — CONFIG, fases, NPCs, missões, conquistas, dicas
js/assets.js        — ativos (10), ciclos, eventos e notícias com escolha
js/state.js         — estado, XP, recorde, Sharpe, compartilhar, persistência
js/market.js        — motor: ciclos, ordens, empréstimo, dividendos, corretagem/IR
js/ui.js            — renderização, gráfico, sons (Web Audio), animações
js/main.js          — bindings e PWA
android/            — projeto do APK (MainActivity, Manifest, build_apk.py)
tests/              — smoke + balance
dist/               — APK gerado (não versionado)
```

## 📋 Roadmap

- [x] **v1** — jogo simples: comprar/vender, avançar meses, XP, meta, gráfico
- [x] **v2** — 12 melhorias + PWA mobile instalável com nome e ícone
- [x] **v3** — 12 melhorias (ciclos, ordens, fases, NPCs, Sharpe…) + APK Android
- [ ] **v4** — próximas sugestões do jogador

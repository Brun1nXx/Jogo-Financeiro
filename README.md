# InvestQuest - Jogo de Investimentos

**InvestQuest** é um simulador de investimentos em forma de jogo. Comece com **R$ 10.000** e construa seu patrimônio negociando renda fixa, FIIs, ações, dólar e criptomoedas enquanto enfrenta ciclos de mercado, notícias, ordens condicionais e adversários no ranking.

## 📥 Baixar o aplicativo

### [Baixar APK mais recente](https://github.com/Brun1nXx/Jogo-Financeiro/releases/latest/download/InvestQuest-latest.apk)

O APK é atualizado automaticamente a partir da versão mais recente da branch `main`.

No Android, transfira o arquivo para o celular e abra-o. Se necessário, permita a instalação de aplicativos de fontes desconhecidas nas configurações do dispositivo.

## ▶ Como jogar

1. Compre ativos no mercado ou crie uma **ordem condicional**, como comprar se o preço chegar a determinado valor.
2. Avance um mês para acompanhar a variação dos preços, ciclos de mercado e novas notícias.
3. Tome decisões sobre cada notícia e venda ativos para realizar lucros.
4. Cumpra missões mensais, ganhe XP e suba de nível para desbloquear novos ativos.
5. Complete as fases, conquiste todos os badges e dispute o ranking contra NPCs.

## 🎯 Fases

| Fase | Meta | Prazo | Recursos adicionais |
|---|---:|---:|---|
| 1. Primeiro Passo | R$ 20.000 | 24 meses | — |
| 2. Mercado à Vista | R$ 23.000 | 24 meses | Corretagem de 0,1% e empréstimo |
| 3. Mestre da B3 | R$ 20.000 | 18 meses | Corretagem e IR de 10% sobre o lucro |

Ao concluir uma fase, você pode liberar o **modo infinito** e tentar superar seu próprio recorde.

## 🕹️ Mecânicas

- Ciclos de mercado por setor.
- Notícias com decisões e diferentes níveis de risco.
- Ordens de compra condicionais.
- Renda fixa e FIIs que pagam juros ou dividendos em caixa.
- Desbloqueio de ativos conforme o nível do jogador.
- Empréstimos com juros mensais e margin call.
- Indicador de oportunidade baseado no preço e na média histórica de 12 meses.
- Nota do investidor, baseada no índice de Sharpe da carteira.
- Conquistas, missões mensais e ranking contra NPCs.
- Modo história com a herança do tio Otávio e dicas contextuais.
- Resultado compartilhável para comparação de recordes.

## 📱 Instalação como PWA

O jogo também pode ser usado como aplicativo pelo navegador:

- **Android/Chrome:** abra o jogo, toque em **Instalar app** ou use o menu para adicionar à tela inicial.
- **iPhone/Safari:** toque em **Compartilhar** e selecione **Adicionar à Tela de Início**.
- A PWA funciona offline e abre em tela cheia.

---

## 🔧 Informações técnicas

### Executar localmente

```bash
npm install
npm start
```

O jogo também pode ser servido diretamente:

```bash
python3 -m http.server 8000
```

Depois, acesse `http://localhost:8000`.

### Testes

```bash
npm test
```

Os testes incluem smoke da interface e simulações de balanceamento das fases.

### Geração do APK

O projeto possui um gerador nativo que produz o APK sem instalar o Android SDK completo:

```bash
python3 android/build_apk.py
```

O arquivo gerado fica em `dist/InvestQuest-v3.0.apk`. A publicação da versão estável `InvestQuest-latest.apk` é feita automaticamente pela Actions após alterações na branch `main`.

O APK é universal: o app é Java/WebView e não inclui bibliotecas nativas específicas de CPU nem divide o pacote por ABI. A configuração requer Android 7.0 (API 24) ou superior; o código do jogo evita recursos de JavaScript posteriores ao WebView dessa versão mínima. O WebView do sistema ainda precisa estar habilitado e funcionando no aparelho. O APK não força orientação retrato e usa assinatura v1 para manter compatibilidade de instalação com versões antigas do Android. Nenhum APK consegue garantir funcionamento em todo aparelho ou sistema modificado.

Para publicar o APK, configure nos secrets do repositório (`Settings` → `Secrets and variables` → `Actions`) o par original de assinatura: `APK_SIGNING_PRIVATE_KEY` deve conter a chave privada PEM sem senha e `APK_SIGNING_CERTIFICATE` o certificado X.509 PEM correspondente. Cole o conteúdo completo dos arquivos, incluindo as linhas `BEGIN`/`END`, sem aspas nem codificação Base64. Não compartilhe esses arquivos nem os adicione ao repositório. Manter o mesmo par é necessário para que o Android aceite futuras atualizações sobre instalações existentes.

### Estrutura do projeto

```text
index.html / styles.css / manifest.json / sw.js  Interface e PWA
js/                                                 Motor, estado e interface do jogo
android/                                            Projeto nativo e gerador do APK
tests/                                              Testes de interface e balanceamento
icons/                                              Ícones do aplicativo
dist/                                               Arquivos APK gerados
```

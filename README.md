# 📈 Jogo Financeiro

Simulador de investimentos em forma de jogo: você começa com **R$ 10.000** e tem **24 meses** para **dobrar o patrimônio**.

## Como jogar

1. **Compre ativos** no mercado (clique em *Comprar*).
2. Clique em **▶ Avançar 1 mês** — os preços flutuam e notícias podem mover o mercado.
3. **Venda** quando quiser realizar lucro (ou cortar prejuízo).
4. Ganhe **XP** com lucros e meses jogados, suba de **nível** e tente bater a meta antes do tempo acabar.

## Ativos disponíveis

| Ativo | Risco | Perfil |
|---|---|---|
| Tesouro Selic | Baixo | Estável, rendimento baixo |
| CDB 120% CDI | Baixo | Um pouco acima da Selic |
| Fundo Imobiliário | Médio | Dividendos e oscilação moderada |
| ETF de Ações | Alto | Boa rentabilidade, muita oscilação |
| Dólar (USD) | Médio | Proteção cambial |
| Cripto | Alto | Maior potencial — e maior risco |

## Estratégias (balanceamento simulado com 4.000 partidas)

| Estratégia | Patrimônio médio em 24 meses | Chance de dobrar |
|---|---|---|
| 100% Tesouro Selic | R$ 11.964 | ~0% |
| DCA 50% em ações | R$ 15.454 | ~14% |
| Carteira diversificada | R$ 16.163 | ~16% |
| DCA 50% em cripto | R$ 20.045 | ~39% |

## Rodando localmente

Não há build nem dependências. Basta servir a pasta:

```bash
python3 -m http.server 8000
# abra http://localhost:8000
```

## Estrutura

```
index.html   — layout da interface
styles.css   — visual (tema escuro financeiro)
game.js      — toda a lógica, organizada em blocos numerados (1–15)
             para facilitar melhorias futuras:
             1. Configuração/balanceamento
             2. Catálogo de ativos
             3. Eventos de mercado
             4. Estado do jogo
             8. Lógica de mercado
             9. Compra e venda
             11-12. Renderização e gráfico
```

## Progresso

- [x] **v1** — versão simples: comprar/vender, avançar meses, eventos, XP/nível, meta, gráfico, salvamento automático.
- [ ] **v2+** — melhorias contínuas conforme sugestões.

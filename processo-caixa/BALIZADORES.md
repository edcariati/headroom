# Como a PCI da Caixa funciona (regras extraídas da planilha)

Fonte: PCI ATUALIZADA.xls (aba Proposta_Constr_Individual + abas ocultas Regras/Lista,
Curvas_padrão e Calculos_Cronograma). As macros VBA só cuidam da interface (mostrar/ocultar
alertas, limpar formulário, fotos, proteção). **A lógica de conferência está nas fórmulas.**

## 1. Distribuição de valores: incidência % por serviço
Incidência = custo do serviço / custo total de serviços x 100.
Alerta: acima do máximo = "Excede máximo - justifique"; abaixo do mínimo = "Abaixo do mínimo".

| # | Serviço | Mín % | Máx % |
|---|---|---|---|
| 1 | Barracão + ligações provisórias + projetos/aprovações | 1,13 | 3,97 |
| 2 | Infraestrutura | 3,07 | 7,43 |
| 3 | Supraestrutura | 12,17 | 17,67 |
| 4 | Paredes e painéis | 4,80 | 10,67 |
| 5 | Esquadrias | 4,16 | 13,27 |
| 6 | Vidros e plásticos | 0 | 2,45 |
| 7 | Coberturas | 0 | 12,94 |
| 8 | Impermeabilizações | 0 | 10,10 |
| 9 | Revestimentos internos | 6,81 | 9,32 |
| 10 | Forros | 0 | 2,18 |
| 11 | Revestimentos externos | 3,87 | 5,30 |
| 12 | Pinturas | 3,63 | 6,47 |
| 13 | Pisos | 8,41 | 11,51 |
| 14 | Acabamentos | 1,01 | 1,38 |
| 15 | Instalações elétricas e telefônicas | 3,75 | 4,85 |
| 16 | Instalações hidráulicas | 3,63 | 4,27 |
| 17 | Esgoto e águas pluviais | 3,65 | 4,30 |
| 18 | Louças e metais | 4,14 | 4,87 |
| 19 | Complementos (limpeza final, calafete) | 0,24 | 2,29 |
| 20 | Outros (descrever nos serviços adicionais) | 0 | 10 |

## 2. BDI
- Executor "Construtora": limite 18%.
- Executor "Profissional Autônomo": limite 6%.
- Sem tipo de executor informado, a planilha não valida o BDI.
- Acima do limite: precisa justificar.
- Custo total com BDI = custo de serviços + BDI.

## 3. Resumo de custos
- Custo total de produção = valor do terreno + custo de serviços (com BDI).
- Unitário/m²: valor do terreno / área do terreno; demais itens / área construída total.

## 4. Prazo de obra
- Máximo contratual: **24 meses**. Acima disso a proposta é inviável.
- A planilha calcula 3 prazos de referência pelas curvas: **lento** (prazo máximo), **normal** e **rápido** (prazo mínimo).
- Prazo maior que o máximo ou menor que o mínimo: "ATENÇÃO" e **justificativa obrigatória**.
- Obra pré-executada (Etapa 0): no máximo **70%**.

## 5. Cronograma físico-financeiro
- Para cada etapa (mês), o % acumulado proposto deve ficar entre a curva **lenta** (mínimo) e a **rápida** (máximo).
- Acima da rápida: "Supera o limite". Abaixo da lenta: "Abaixo do mínimo".
- Com obra pré-executada, o limite passa a ser o % por etapa, conforme o valor do imóvel:
  até R$ 264 mil = 23%; acima de R$ 264 mil até R$ 500 mil = 17%; acima de R$ 500 mil = 14%.
- A última etapa deve chegar a 100%.

### Curvas padrão (% acumulado por etapa), duas famílias na aba Curvas_padrão
Família A (prazos curtos):
- Lenta:  0,19,28,38,50,58,65,70,75,80,84,87,100
- Normal: 0,22,39,59,74,90,100
- Rápida: 8,33,59,84,100
Família B (prazos longos):
- Lenta:  0,14,20,28,35,44,51,57,62,66,71,75,80,82,85,89,94,100
- Normal: 0,15,27,39,52,63,74,82,92,100
- Rápida: 9,25,42,59,75,90,95,100

## 6. Listas de opções e dependências
- Sistemas construtivos: convencional, não convencional e inovador. Os não convencionais
  exigem DATec e documentação complementar (EPS, formas, esgoto, selo Casa Azul).
- Infraestrutura do local (água, esgoto, energia, lixo, telefone, iluminação, pavimentação, guias,
  gás, pluviais, transporte): "disponível", "satisfatória após futura implantação", e em alguns
  casos "dispensável" ou "não disponível" (exigem justificativa).
- Finalidade/linha de crédito: FGTS, SBPE, FGTS/SBPE, FAR, FDS, OGU etc.

## 7. Ainda não lido em detalhe
Abas PLS, Repactuação_Prazo, Alteração_Projeto_Especific e Selo Casa Azul (outros fluxos da Caixa).

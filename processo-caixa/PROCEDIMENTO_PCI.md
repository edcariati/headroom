# Procedimento: preencher a PCI da Caixa (1ª aba) para um cliente novo

Sem dados de cliente neste arquivo. Dados reais ficam fora do Git (ver `.gitignore`).

## 1. Antes de começar
- Confirmar que a PCI em uso é a versão vigente da Caixa (ver README, verificação mensal).
- Pedir ao cliente: desligar o 2 fatores da Caixa e acessos do Gov.br (nunca gravar senhas).
- Documentos soltos, até 10 MB cada (limite do conector do Drive), em subpasta do cliente.

## 2. Documentos e o que sai de cada um
| Documento | Campos |
|---|---|
| Ficha "Dados gerais" | nome, CPF, RG, contato, endereços, RRTs, lote/quadra, matrícula, inscrição |
| CNH ou RG | grafia oficial do nome, CPF, RG, nascimento |
| Matrícula (certidão) | matrícula, cartório, área e frente do terreno, proprietários |
| Ficha da prefeitura | inscrição cadastral, compromissário, CEP |
| Simulação da Caixa | valor do imóvel, financiamento, entrada, produto |
| Projeto arquitetônico | áreas, taxa de permeabilidade, cômodos, cobertura, esquadrias, RRTs, CAU |
| Carteira do CAU | nome, registro e CPF do RT |
| Orçamento | custo por serviço, executor, prazo |
| Mapa (Google Earth) | coordenadas e imagem da poligonal |

## 3. Regras de decisão adotadas
- Divergência entre documentos: registrar e perguntar ao Edson; nunca escolher sozinho.
- Área e frente do terreno: valem as da **matrícula** (a ficha da prefeitura é cadastro fiscal).
- Nome: igual ao documento oficial (CNH/RG), mesmo que diferente do informado em conversa.
- Área permeável: a do projeto (taxa de permeabilidade), não "terreno menos construção".
- Terreno ainda de terceiros (compromissário): "Terreno é próprio" = Não.
- Alvará ou projeto em aprovação: "Não apresentado" (a planilha só tem essas opções).
- Obra direta do proprietário, sem construtora: executor "Profissional Autônomo", BDI 0.
- Finalidade (linha de crédito): campo da PCI, replicado na PLS. Seguir orientação do Edson.
- Coordenadas: decimais convertidos para graus, minutos e segundos (`preencher_pci.py` faz isso).

## 4. Balizadores
Ver `BALIZADORES.md` (incidência mín/máx por serviço, BDI, prazo, curvas).
Se o orçamento real não existir, distribuir o custo total dentro das faixas, usando como base as
proporções de uma proposta já aprovada, **marcado como sugestão**, e validar com o Edson.
Curva do cronograma: depende do valor do imóvel (até R$ 264 mil, até R$ 500 mil, acima).
Prazo mínimo = mês em que a curva rápida chega a 100%; máximo contratual = 24 meses.

## 5. Preenchimento automático
```bash
python3 preencher_pci.py --modelo PCI.xls --dados dados_cliente.json --saida PCI_CLIENTE.xls --poligonal mapa.jpg
```
- `dados_exemplo.json` mostra todos os campos (valores fictícios).
- Requer LibreOffice e `python3-uno`. Mantém as macros do .xls original.
- O script limpa todos os campos ausentes e troca a imagem da poligonal (evita dado do cliente anterior).
- Imprime os alertas da própria planilha (incidências, prazo, cronograma).

## 6. Conferência final
1. Procurar resquícios do cliente anterior (nome, CPF, cidade) em todas as abas.
2. Conferir alertas: incidências, BDI, prazo e cronograma sem "Excede", "Abaixo" ou "Supera".
3. Abrir no **Excel com macros habilitadas** e revisar (o arquivo é gravado pelo LibreOffice, não pelo Excel).
4. Itens que dependem do Edson: assinaturas, data, alvará, orçamento real.

## 7. Pendências conhecidas
- CNO (Cadastro Nacional de Obras) e "SCPO": confirmar significado e o que é lançado fisicamente.
- Prazo de validade da matrícula aceito pela Caixa (confirmar).

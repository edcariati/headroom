# Processo: dossiê do cliente para entrada na Caixa

Objetivo: o Edson passa os dados do cliente e o assistente monta automaticamente
a planilha Excel (caixa, valores, documentos) e confere tudo contra os dados do
cliente, deixando o processo pronto para dar entrada na Caixa.

## Status
- [x] Estrutura do processo criada
- [x] Pasta do Drive "AUTOMACAO DOC CAIXA" criada; PCI-modelo lida (aba principal)
- [ ] Receber arquivos da nova cliente (soltos, até 10 MB cada) e preencher a PCI
- [ ] Lançar CMO e SCPO (órgãos do governo): Edson lança fisicamente; eu monto os dados e lembro (confirmar o que cada sigla significa)
- [ ] CRONOGRAMA: lembrar sempre. Conferir % acumulado contra a curva de referência da Caixa
- [ ] Definir os balizadores da planilha (incidência mín/máx por serviço, curva do cronograma, prazo, BDI) e registrar os apontamentos
- [ ] Definir campos do banco de dados (cliente, imóvel, valores, documentos)
- [ ] Definir modelo da planilha Excel e regras de conferência
- [ ] Automatizar: dados do cliente -> planilha + relatório de conferência

## Solicitações padrão ao cliente (checklist)

1. **Desativar a verificação em 2 fatores (código de 2 fatores) da conta Caixa**
   do cliente, pois será necessário acessar com o e-mail e a senha dela.
2. **Acesso ao Gov.br**: CPF e senha do Gov.br do cliente, para emitir/consultar
   documentações necessárias.

### Regras de segurança para credenciais
- **Nunca gravar senhas neste repositório** (nem em planilhas, commits ou chat).
  Aqui fica só o registro de que a solicitação foi feita/recebida (sim/não, data).
- Senhas devem ficar em gerenciador de senhas ou canal seguro, fora do Git.
- Depois de concluir o processo, pedir ao cliente para **trocar a senha** e
  **reativar o 2 fatores**.
- Registrar o consentimento do cliente para o uso dos acessos.

## Modelo de mensagem ao cliente
> Para darmos andamento ao seu processo na Caixa, preciso que você:
> 1. Desative temporariamente o código de verificação em 2 fatores da sua conta Caixa
>    e me informe o e-mail e a senha de acesso;
> 2. Me informe seu CPF e a senha do Gov.br para emissão de documentos.
> Ao final do processo, oriento você a trocar as senhas e reativar o 2 fatores.

## Balizadores da PCI (da planilha da Caixa)
- Incidência % mínima e máxima por serviço (19 itens): coluna "OK" ou alerta.
- BDI: referência de 6% (indicado na planilha).
- Cronograma: % acumulado proposto x curva de referência; alerta "Supera o limite".
- Prazo de obra: se menor que a referência, exige justificativa.
- Totais: terreno + serviços (+ BDI) = custo total de produção; valor por m².

## Atualização da planilha da Caixa (verificação mensal)
A PCI da Caixa pode mudar (faixas de incidência, BDI, curvas, prazos, listas, campos).
- Antes de preencher qualquer proposta, confirmar com o Edson se a PCI em uso é a versão vigente.
- Pelo menos 1x por mês: conferir se há versão nova e comparar com `BALIZADORES.md`.
- Lembrete mensal agendado: todo dia 1, 10h17 (horário de Brasília).
- Base atual: `PCI ATUALIZADA.xls`, MD5 `5440b470d0dd8e834b10528a4d1a78bb`.
  O arquivo não traz número de versão, então a comparação é pelo conteúdo (faixas, curvas e listas).
- Se mudar algo: atualizar `BALIZADORES.md`, o protocolo visual e registrar a data da mudança.

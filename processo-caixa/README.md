# Processo: dossiê do cliente para entrada na Caixa

Objetivo: o Edson passa os dados do cliente e o assistente monta automaticamente
a planilha Excel (caixa, valores, documentos) e confere tudo contra os dados do
cliente, deixando o processo pronto para dar entrada na Caixa.

## Status
- [x] Estrutura do processo criada
- [ ] Receber base-exemplo de um cliente já montado (Edson vai enviar)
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

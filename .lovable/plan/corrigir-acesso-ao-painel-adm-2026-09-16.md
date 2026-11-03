# Corrigir acesso ao painel ADM

## Objetivo
Garantir o fluxo existente `ADM → login Ruan/ruan1234 → dashboard`, sem alterar cadastro ou conteúdo da página principal.

## Alterações
- Substituir a validação administrativa atual por uma comparação simples, exata e sensível a maiúsculas/minúsculas, aplicando `trim` nos dois campos.
- Manter a sessão administrativa separada e só abrir `/admin` após sua gravação ser confirmada.
- Manter credenciais incorretas no modal com mensagem de erro e liberar novamente o botão.
- Preservar o dashboard, valores, contador, gráfico, cards e cinco abas existentes.

## Validação
- Testar manualmente no celular: abrir o botão ADM, entrar com `Ruan` / `ruan1234` e confirmar o dashboard.
- Confirmar permanência da sessão ao recarregar `/admin`, funcionamento das cinco abas e rejeição de credenciais inválidas.

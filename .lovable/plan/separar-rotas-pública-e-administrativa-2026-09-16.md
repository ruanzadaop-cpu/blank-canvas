# Separar rotas pública e administrativa

## Estrutura
- Manter `/` com o carregamento, cadastro e conteúdo público exatamente como estão.
- Fazer o botão ADM abrir `/admin`, uma página exclusiva de login administrativo sem carregamento público.
- Mover o painel existente para `/admin/dashboard`, protegido pela sessão administrativa.

## Fluxo e proteção
- Validar `Ruan` e `ruan1234` na página `/admin` e, após confirmar a sessão, abrir diretamente `/admin/dashboard`.
- Se `/admin/dashboard` for aberto sem sessão, redirecionar somente para `/admin`.
- Se uma sessão válida abrir `/admin`, encaminhar diretamente ao dashboard.
- Preservar a sessão durante recarregamentos e uso das cinco abas; sair do painel volta para `/admin`.

## Validação
- Testar o fluxo público completo até o botão ADM.
- Testar login incorreto e correto, URL final, ausência de loading/cadastro em rotas ADM e persistência após recarregar.
- Testar acesso direto sem sessão e as cinco opções do menu.

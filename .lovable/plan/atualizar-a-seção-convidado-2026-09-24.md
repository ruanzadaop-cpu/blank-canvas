# Atualizar a seção Convidado

## Implementação
- Manter todos os registros atuais e acrescentar os 60 novos nomes com valores demonstrativos variados, usando a mesma estrutura editável existente.
- Substituir a expansão embutida por um painel de detalhes elegante, aberto ao tocar em qualquer depositante, mostrando nome, depósito, bônus/retorno e status.
- Incluir uma confirmação exclusivamente visual e repetível: processamento curto, sucesso com check animado e retorno automático do botão ao estado inicial.
- Garantir que fechar e reabrir o painel sempre restaure o estado original, sem gravar confirmação no banco ou armazenamento local.

## Validação
- Conferir que os 100 depositantes aparecem sem alterar outras abas.
- Testar abertura, fechamento e múltiplas confirmações no celular e no computador.
- Confirmar que nenhum estado permanente, valor ou status é alterado.

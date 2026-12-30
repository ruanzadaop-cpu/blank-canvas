# Roadmap

- [x] Pausar temporariamente somente as atualizações automáticas de PAGOS, sem aviso visual, preservando leitura inicial, registros e gateway; reativar apenas com autorização expressa

- [x] Identificar atraso em PAGOS: leitura aguardava reconciliação e SigiloPay retornava HTTP 429
- [x] Tornar atualização da lista somente leitura, sem reprocessar registros, com sincronização frequente e recuperação de conexão
- [x] Validar atualização automática, eventos simultâneos e recuperação de conexão: 39 testes passaram e navegador com respostas isoladas; nenhuma escrita executada pelo trabalho
- [ ] Validar cobrança e confirmação reais de ponta a ponta — depende de teste com a gateway após cessar HTTP 429; webhooks atuais retornam 503 na verificação remota. Não reprocessar histórico

- [x] Aproximar cadastro da nova referência: símbolo, título metálico, bordas, campo e botão
- [x] Refinar gráfico ilustrativo, mensagem e fundo decorativo preto/dourado
- [x] Conferir novo visual e avanço do cadastro em celular e computador (320px, 440px, 1280px)

- [x] Refinar acabamento do cadastro sem mudar estrutura, cores ou controles
- [x] Adicionar gráfico ilustrativo animado e mensagem abaixo do formulário
- [x] Validar cadastro e avanço no celular e computador (320px, 440px e 1280px; sem cobranças)

- [x] Restaurar cobranças Pix reais e confirmação automática conforme nova autorização
- [x] Padronizar callback persistente e impedir requisições simultâneas duplicadas no servidor
- [x] Validar com respostas do provedor simuladas sem criar cobranças reais nos testes (10 testes e fluxo no celular/computador)

- [x] Investigar limite de webhooks: callback variava com host; padronizado conforme documentação oficial
- [ ] Confirmar que o callback fixo já está entre os 20 cadastros da SigiloPay — bloqueado: API documentada não lista webhooks; precisa do endereço existente informado pelo usuário. Credenciais verificadas por consulta GET com resposta 200; não criar ou apagar webhooks.
- [x] Corrigir fluxo PIX sem cobranças reais, duplicações ou exposição de erros internos
- [x] Validar botão e fluxo simulado, mantendo o visual atual (5 testes automatizados; celular e computador)

- [x] Adicionar botão ADM e login seguro em modal
- [x] Criar painel BTC mobile-first com contador e gráfico
- [x] Criar telas Extrato, Transferência, Convidado e Perfil
- [x] Validar acesso, navegação e responsividade
- [x] Adicionar 60 registros demonstrativos à seção Convidado
- [x] Criar painel de detalhes com confirmação repetível e não persistente
- [x] Validar a seção Convidado no celular e computador
- [x] Corrigir abertura do painel de detalhes em todos os convidados
- [x] Corrigir dados e confirmação demonstrativa no painel de detalhes

- [x] Adicionar configuração persistente de acesso ao cadastro, liberada por padrão e alterável somente pelo administrador
- [x] Criar tela responsiva de acesso trancado com cadeado dourado animado e link discreto para o login ADM
- [x] Bloquear o envio do cadastro no servidor e atualizar automaticamente a tela ao trancar ou destrancar
- [x] Adicionar estado e botão Trancar/Destrancar acesso ao painel administrativo
- [x] Validar regras, autenticação, animação e fluxo completo no celular e computador (17 testes; fluxo real com bloqueio, acesso anônimo recusado e retorno automático)

- [x] Reutilizar a tela inicial no estado trancado, mantendo logo e moeda animada e substituindo somente o formulário pela mensagem
- [x] Transformar a bandeira do Brasil em acesso administrativo com verificação no servidor e remover o texto “adm”
- [x] Validar bloqueio do cadastro, retorno automático do formulário e destino da bandeira nos estados autenticado e anônimo (17 testes; fluxo real móvel/desktop, mesma moeda preservada e acesso final liberado)

- [x] Fazer cadastro e painel ADM funcionarem com o banco de dados pausado e preparar Pix direto pela gateway fixa
- [x] Substituir Iron Pay pela SigiloPay como gateway fixa sem banco, conforme escolha do usuário

- [x] Adicionar LynxPayments (lynxpayments.com.br) ao Pix e ao painel ADM, só com a chave privada (34 testes; chave aceita em consulta sem cobrança)
- [x] Adicionar BSPay (api.bspay.co) ao Pix e ao painel ADM, com chave pública e privada
- [ ] Validar um Pix real pela BSPay — depende do usuário
- [ ] Cadastrar o aviso de pagamento no painel da LynxPayments e validar um Pix real — depende do usuário

- [x] Remover a AmploPay e corrigir a ativação da SigiloPay no painel ADM (demais cards mantidos, conforme resposta do usuário)

- [x] Registrar a confirmação da SigiloPay mesmo quando a consulta de conferência falha (aviso autenticado pelo token da cobrança)
- [x] Trocar a exclusão de pendentes por arquivamento, para que um pagamento posterior ainda apareça em PAGOS
- [x] Ler todos os pagos sem limite de 200 registros
- [ ] Publicar o site para a correção valer nos pagamentos reais — depende do usuário
- [ ] Recuperar pagamentos confirmados cujas cobranças foram apagadas — depende da decisão do usuário (a chave Pix do cliente foi apagada junto)

- [x] Adicionar Applyfy (app.applyfy.com.br) ao Pix e ao painel ADM, com chave pública e privada
- [ ] Validar um Pix real pela Applyfy — depende do usuário
- [x] Adicionar Masterfy (masterfypagamentos.com) ao Pix e ao painel ADM, com chave privada
- [ ] Validar um Pix real pela Masterfy — depende do usuário
- [x] Adicionar LXPay (lxpayoficial.online) ao Pix e ao painel ADM, com chave pública e privada
- [ ] Validar um Pix real pela LXPay — depende do usuário

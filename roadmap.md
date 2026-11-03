# Roadmap

- [ ] Restaurar cobranças Pix reais e confirmação automática conforme nova autorização
- [ ] Reutilizar callback persistente e impedir requisições simultâneas duplicadas
- [ ] Validar com respostas do provedor simuladas sem criar cobranças reais nos testes

- [x] Investigar limite de webhooks: callback variava com host; padronizado conforme documentação oficial
- [ ] Verificar/reutilizar cadastro existente na SigiloPay — bloqueado: nenhuma conexão de gerenciamento disponível, documentação de consulta retorna 403 e consulta somente leitura retorna 404; não criar ou apagar webhooks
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

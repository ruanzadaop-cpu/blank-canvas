<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Regras do projeto

- The signup chart is a decorative, browser-safe SVG in its own component, with no market quotes or financial results; scoped signup styles keep other screens unchanged.

- Payment authorization lives in `payment-safety.server.ts`; production uses real provider calls and tests mock transport rather than replace checkout with simulations.
- Checkout reservations use the service-role-only `pix_checkout_requests` table and `pix-idempotency.server.ts`; atomic unique inserts prevent concurrent duplicate charges across server instances, and uncertain attempts are never automatically reissued.
- Shared PIX enums and types live in `pix-types.ts`, keeping runtime constants out of server-function client stubs.
- Provider webhook parsing lives in `pix-webhook.server.ts` and accepts documented nested transaction payloads plus legacy flat payloads; the stored per-charge token authenticates the sender, the remote status wins when its query works, and an authenticated paid notification is recorded when that query is unavailable, so rate limits never leave a paid charge pending.
- Admin clean-up of pending charges archives rows (`review_status = ARQUIVADO`) instead of deleting them, because a later confirmation needs the row to reach PAGOS.
- Payment callbacks use one canonical integration URL, never request hosts or transaction IDs, because SigiloPay reuses registrations by callback URL; any account webhook setup occurs outside checkout.

- Arquivos `src/lib/*.functions.ts` só podem exportar funções criadas com `createServerFn`; helpers server-side (ex.: verificação de admin) ficam locais ou em módulos `.server.ts`. Exportar outra coisa quebra o stub de cliente e derruba as rotas que importam o arquivo (erro "Import denied in client environment").
- Configurações operacionais do site (ex.: bloqueio da opção de depósito de R$ 90, chave `option_90_blocked`) ficam na tabela `public.app_settings` (chave/valor), com leitura pública via política SELECT e escrita somente por server functions protegidas por `assertAdmin`.
- Active PIX gateway and per-gateway on/off live in `app_settings` (`gateway_*` keys) via `payment-gateway.server.ts`; checkout refuses charges when the selected gateway is disabled, and status polling routes by identifier prefix (`cashin-` Cashin Pay, `iron-` Iron Pay, `lynx-` LynxPayments, `bspay-` BSPay, `glade-` GladePay, `applyfy-` Applyfy, `masterfy-` Masterfy, `lxpay-` LXPay, otherwise SigiloPay; legacy `amplo-`/`paradise-`/`atenas-` are history only).
- When the database is unreachable, `loadGatewaySettings` falls back to `OFFLINE_GATEWAY` and checkout creates the Pix directly, with a signed `off.` charge id (`pix-offline.server.ts`) and per-instance duplicate guard, so Pix keeps working without Cloud; public settings default to unlocked and admin toggles are disabled.

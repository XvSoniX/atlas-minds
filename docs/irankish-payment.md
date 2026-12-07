# Iran Kish payment integration

## Service and persistence

`payment-service` owns new orders, prices, discounts, gateway attempts, and the append-only `assessment_payment_events` transaction log in its own `atlasminds_payment` database on the shared PostgreSQL server. The database is created by `payment-db-bootstrap` and migrated by Alembic when the service starts. A confirmed payment is mirrored as a paid entitlement in the Assessment database through an authenticated internal endpoint; assessment start consumes that entitlement once. A failed entitlement sync remains visible as `grant_synced=false` and is retried when the order is read. The legacy Assessment payment routes remain available for existing records, while the frontend uses `/api/v1/payments` for new payments.

After deploying the new service, configure the assessment price and any discounts in the new Payment database. Existing Assessment prices and discounts are not automatically copied. The Payment service needs `PAYMENT_DB_PASSWORD` and the same `ASSESSMENT_SYNC_TOKEN` as Assessment. Live gateway settings stay on the Payment service.

Route public `/api/v1/payments/` requests to the Payment service (port 8413 behind an external reverse proxy, or the bundled Nginx route). Keep that upstream port closed to the public. Register `IKC_CALLBACK_URL` as `https://<public-host>/api/v1/payments/callback/irankish` with the PSP.

This integration follows `IPG_TechnicalGuide.V9.pdf` supplied for the project. It implements ordinary `Purchase` transactions for assessment orders. Bill payment, split settlement, credit purchase, and reverse are separate facilities in the guide and are not part of assessment checkout. Reverse requires separate PSP activation and a business refund policy.

## Provider contract

- Base URL: `https://ikc.shaparak.ir`.
- Token: `POST /api/v3/tokenization/make`, JSON `authenticationEnvelope` and `request` with `transactionType=Purchase`, `terminalId`, `acceptorId`, amount in **IRR**, `revertUri`, a unique 20-character `requestId`, and Unix `requestTimestamp`.
- Envelope: terminal ID + 16-character hexadecimal pass phrase + amount padded to 12 digits + `00`, interpreted as hex bytes; AES-128-CBC with PKCS7; SHA-256 of ciphertext; RSA encryption of key plus digest. The guide does not explicitly name RSA padding. The adapter uses PKCS#1 v1.5, which must be validated with a live PSP token request before production activation.
- Browser: multipart form `POST` to `https://ikc.shaparak.ir/iuiv3/IPG/Index/` with `tokenIdentity`.
- Return: provider form `POST` to `/api/v1/payments/callback/irankish`. The callback fields alone never mark an order paid. The server checks token, `RequestId`, acceptor, amount, reference and trace, then calls `POST /api/v3/confirmation/purchase`. Only a successful confirmation with matching amount/reference/trace changes the order to `PAID`.
- Inquiry: `POST /api/v3/inquiry/single` with `findOption=2` (token) or `3` (request ID) for uncertain outcomes. The guide limits inquiry to seven days. Confirmation must occur within 20 minutes of payment or Iran Kish automatically reverses the transaction.

## Application API

The parent creates an assessment order with `POST /api/v1/payments` and starts Iran Kish using `POST /api/v1/payments/{paymentId}/irankish/start`. The response contains the official payment URL, `POST`, field name `tokenIdentity`, and token. The frontend submits a form to the provider. A pending order can be checked with `POST /api/v1/payments/{paymentId}/irankish/reconcile`. Attempt summaries remain available through `GET /{paymentId}/attempts`. The browser is redirected to the configured return URL after callback; the parent must read the authoritative order status from the API.

The token and request ID are persisted on the attempt. Provider codes and state changes are recorded as payment events. An expired token or uncertain request blocks issuing another token until inquiry resolves the prior attempt. A definitive failed payment keeps the existing order model's `FAILED` status; a new order can then be created. A 100% discount continues to create a paid order without contacting the provider. Amounts below the guide's 1000 IRR minimum are rejected before tokenization.

## Configuration and activation

Set `IKC_TERMINAL_ID`, `IKC_ACCEPTOR_ID`, `IKC_PASS_PHRASE`, `IKC_PUBLIC_KEY_PEM` (or `IKC_PUBLIC_KEY_PATH` in a standalone process), `IKC_CALLBACK_URL`, and `IKC_RETURN_URL` on the Payment service. Callback and return URLs must use HTTPS. The callback URL must reach the public Payment route. Keep the pass phrase server-side; never expose it to the frontend. The PEM environment value can use literal `\n` separators. Leave these settings empty to keep the live gateway disabled.

Before production use, obtain the merchant values and public key from Iran Kish, have the server's outbound IP allowlisted, register the callback URL, verify RSA padding and exact JSON field casing against the activated terminal, and run a low-value live transaction plus failure/cancel/duplicate-return/inquiry checks. No live PSP request has been made from this repository.

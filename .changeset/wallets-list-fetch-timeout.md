---
'@tonconnect/sdk': minor
---

Loading the wallets list now times out and falls back to the bundled wallets list. A wallets-list
request that got no answer stayed pending, and `getWallets()`, with it the wallet picker, waited
until the browser gave up on the request. After 5 seconds the request is now aborted and the
bundled fallback list is used, as on any other load failure. The new `walletsListFetchTimeoutMs`
option sets the timeout (`Infinity` disables it).

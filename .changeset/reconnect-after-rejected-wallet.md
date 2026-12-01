---
'@tonconnect/sdk': patch
---

Let a status error listener call `connect()` again when a wallet is rejected for a wrong network or
missing features. The connector disconnects such a wallet while its error listeners run, and a new
`connect()` from one of them closed that disconnect halfway: the wallet never received it, the
disconnect never finished, and an unhandled `TypeError` was raised. `@tonconnect/ui` does this when
it opens a wallet's connection screen after missing features. The rejected session is now torn down
on its own, and its stored record is removed only while no connection has replaced it, so the new
request is still resumed after a page reload. A bridge request made without a session now rejects
instead of never settling.

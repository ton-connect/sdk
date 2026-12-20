---
'@tonconnect/ui': patch
---

Restoring a wallet on page load no longer emits `connection-selected-wallet`. Picking that wallet
in a new connection attempt counts again, while switching from its QR code to its desktop app
counts only once. Closing the wallet list clears it from subsequent selection events. The
`wallet-preselected` and `wallet-selected` events are unchanged.

Desktop-only wallets now generate their connection link before opening it.

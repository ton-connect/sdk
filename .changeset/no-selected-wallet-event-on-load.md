---
'@tonconnect/ui': patch
---

The `connection-selected-wallet` event is no longer sent when the page loads. The wallet picked on
an earlier visit, restored from storage, was reported as a new selection on every load, with no
wallets list, trace or session, and a real pick of that same wallet that followed went unreported.
Only wallets picked in the page are reported now, each once. Closing the wallets modal also forgets
the list it showed, so a wallet picked afterwards without a list, from the single-wallet modal or as
the wallet the dApp runs in, reports `explicit_wallet` and no visible wallets instead of the closed
modal's list. The `wallet-preselected` and `wallet-selected` events are unchanged.

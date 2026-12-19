---
'@tonconnect/ui': minor
---

Add `walletsListConfiguration.excludeWallets`: hide registry wallets from the connect modal by `appName` or name (case-insensitive), e.g. `excludeWallets: ['telegram']` hides the Telegram Money entry. Exclusion wins over `includeWallets`, and an already-connected excluded wallet stays resolvable.

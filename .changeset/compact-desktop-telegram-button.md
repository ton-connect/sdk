---
'@tonconnect/ui': minor
---

With `uiPreferences.isCompact`, the desktop wallets screen now shows the "Connect Telegram" button
of the mobile screen under the QR code, above the "Other wallets" toggle, whenever Telegram supports
the request. Telegram then leaves the wallets row and the "View all wallets" preview, and the screen
reports it as visible, folded row or not. The button opens Telegram (Telegram Desktop, where it is
installed) right away, on the QR code's own request, rather than a second screen with another QR
code, so the QR code keeps working and the first wallet to answer is connected. When a wallet
declines, for example in Telegram, the screen starts a new request, so the QR code and the button
work again. The click is reported as a `wallet-selected` event from the `universal-modal` surface,
as on mobile, and as a `connection-initiated` event of kind `http-any-wallet`.

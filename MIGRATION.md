# TON Connect migration guide for dApps

Upgrade **SDK 3.x or 4.x to 5.x** in one step. If you use **UI or UI React 2.x or 3.x**, upgrade
that package to **6.x** to get SDK 5.x. Keep your manifest URL and existing `sendTransaction` calls
that use `messages`.

## 1. Update dependencies

Find your package in `package.json` and run the matching command. Installing UI React also installs
UI and the SDK.

| Direct dependency      | Upgrade command                                       |
| ---------------------- | ----------------------------------------------------- |
| `@tonconnect/ui-react` | `npm install --save-exact @tonconnect/ui-react@6.1.3` |
| `@tonconnect/ui`       | `npm install --save-exact @tonconnect/ui@6.2.2`       |
| `@tonconnect/sdk`      | `npm install --save-exact @tonconnect/sdk@5.1.2`      |

UI React requires React and React DOM 17 or later.

**Several direct dependencies?** Update them together, as in this example for UI React and the SDK.

```sh
npm install --save-exact @tonconnect/ui-react@6.1.3 @tonconnect/sdk@5.1.2
```

## 2. Check the build

Run `npm ls @tonconnect/sdk` and your usual type check and build.

If you see only **SDK 5.1.2** and the build passes, [skip to testing](#3-test-the-upgrade). Entries
marked `deduped` share one copy.

If you see an older SDK too, update the package that depends on it and check again.

<details>
<summary>SDK 3.x upgrade · TypeScript reports that tx.messages may be undefined</summary>

Since SDK 4, a request can contain either `messages` or `items`. If your helper only reads raw
messages, narrow its parameter type.

**Before**

```ts
import type { SendTransactionRequest } from '@tonconnect/sdk';

export function recipients(tx: SendTransactionRequest) {
    return tx.messages.map(message => message.address);
}
```

**After**

```ts
import type { SendTransactionRequestWithMessages } from '@tonconnect/sdk';

export function recipients(tx: SendTransactionRequestWithMessages) {
    return tx.messages.map(message => message.address);
}
```

If the helper accepts both formats, use `hasMessages(tx)` from `@tonconnect/sdk` to choose which
field to read.

</details>

### Optional UI changes

<details>
<summary>React · The connect button flashes on reload</summary>

Inside `TonConnectUIProvider`, wait for session restoration. Keep the button mounted so connected
users can open the account menu and disconnect.

**Before**

```tsx
import { TonConnectButton, useTonWallet } from '@tonconnect/ui-react';

export function WalletButton() {
    return useTonWallet() ? null : <TonConnectButton />;
}
```

**After**

```tsx
import { TonConnectButton, useIsConnectionRestored } from '@tonconnect/ui-react';

export function WalletButton() {
    const restored = useIsConnectionRestored();
    return restored ? <TonConnectButton /> : null;
}
```

</details>

<details>
<summary>UI · Your code still calls connectWallet()</summary>

The deprecated `connectWallet()` returns a wallet. `openModal()` resolves when the picker opens. Use
`onStatusChange` to track the address.

**Before**

```ts
import type { TonConnectUI } from '@tonconnect/ui';

export async function connect(ui: TonConnectUI) {
    const wallet = await ui.connectWallet();
    return wallet.account.address;
}
```

**After**

```ts
import type { TonConnectUI } from '@tonconnect/ui';

export function setup(ui: TonConnectUI, showAddress: (address: string | null) => void) {
    const update = () => showAddress(ui.account?.address ?? null);
    const unsubscribe = ui.onStatusChange(update);
    update();
    return { connect: () => ui.openModal(), cleanup: unsubscribe };
}
```

Call `setup` once on mount. Bind `connect` to your button and call `cleanup()` on unmount.

</details>

<details>
<summary>UI and React · The separate Gram Wallet button is missing</summary>

UI 6 lists Gram Wallet in the mobile wallet picker. Set `uiPreferences.withSecondaryButton` to
`true` to restore its separate button under Connect Telegram.

</details>

## 3. Test the upgrade

On each supported platform, connect a wallet to the **old build** on staging. Deploy the **new
build** to the same origin without clearing storage.

- [ ] **Browser** — Reload the page. The same account should appear without a connection prompt.
- [ ] **Telegram Mini App** — Close the app and reopen it from the bot. Check that the same account
      returns.
- [ ] **Reject a request** — Start a test transaction and reject it in the wallet. Return to the
      app. Check that the app neither reports success nor retries the payment.
- [ ] **Disconnect** — Disconnect and reload. The app should stay disconnected.
- [ ] **Reconnect** — Cancel the picker, reopen it and connect via QR code on desktop or a wallet
      link on mobile.

**Telegram wallet connected but requests never arrive?** An older session may point to the wrong
bridge. Disconnect and reconnect once, then repeat the rejection test.

Commit `package.json`, the lockfile and any code changes together.

Release notes for [SDK](./packages/sdk/CHANGELOG.md), [UI](./packages/ui/CHANGELOG.md) and
[UI React](./packages/ui-react/CHANGELOG.md).

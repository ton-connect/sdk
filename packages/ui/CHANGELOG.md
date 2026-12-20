# Changelog @tonconnect/ui

## 6.2.2

### Patch Changes

- 54a8d12: Restoring a wallet on page load no longer emits `connection-selected-wallet`. Picking
  that wallet in a new connection attempt counts again, while switching from its QR code to its
  desktop app counts only once. Closing the wallet list clears it from subsequent selection events.
  The `wallet-preselected` and `wallet-selected` events are unchanged.

    Desktop-only wallets now generate their connection link before opening it.

## 6.2.1

### Patch Changes

- Updated dependencies [7f9bcf6]
    - @tonconnect/sdk@5.1.2

## 6.2.0

### Minor Changes

- aec2c48: With `uiPreferences.isCompact`, the desktop wallets screen now shows the "Connect
  Telegram" button of the mobile screen under the QR code, above the "Other wallets" toggle,
  whenever Telegram supports the request. Telegram then leaves the wallets row and the "View all
  wallets" preview, and the screen reports it as visible, folded row or not. The button opens
  Telegram (Telegram Desktop, where it is installed) right away, on the QR code's own request,
  rather than a second screen with another QR code, so the QR code keeps working and the first
  wallet to answer is connected. When a wallet declines, for example in Telegram, the screen starts
  a new request, so the QR code and the button work again. The click is reported as a
  `wallet-selected` event from the `universal-modal` surface, as on mobile, and as a
  `connection-initiated` event of kind `http-any-wallet`.

### Patch Changes

- Updated dependencies [ec72a1a]
    - @tonconnect/sdk@5.1.1

## 6.1.0

### Minor Changes

- 2b240d2: `uiPreferences.isCompact` now folds the wallets row of the desktop wallets screen too: an
  "Other wallets" toggle under the QR code takes the place of the "Available wallets" heading and
  unfolds the row. While the row is folded, the screen reports no wallets as visible, as the mobile
  screen does for the row's tiles.

### Patch Changes

- 2b240d2: The modal's text keeps its own font on pages whose styles set a font for tags such as
  `h1` or `button`.

## 6.0.0

### Major Changes

- The redesigned connect modal is a new major version: dApps that do not set
  `uiPreferences.withSecondaryButton` no longer get a separate Gram Wallet button under "Connect
  Telegram", and the "What is a wallet" screen and the modal footer are gone.

### Minor Changes

- 00a2f9e: The new `uiPreferences.isCompact` option folds the wallets row of the mobile wallets
  modal away behind an "Or choose another app ›" toggle under the "Connect Telegram" button.
- 00a2f9e: The connect modal is redesigned: Google Sans, a frosted-glass sheet and the new palette,
  new buttons, QR code and status screens, crossfading screens with a sheet that follows their
  height, an "Other wallets" pill for `isCompact`, and the "What is a wallet" info screen removed.
- 00a2f9e: On the desktop wallet screen, a lone platform button under the QR code becomes a blue
  "Open {wallet} Desktop" or "Open {wallet} Browser Extension" button, styled like "Connect
  Telegram".
- 00a2f9e: The mobile wallets modal lists Gram Wallet in the wallets row by default; the new
  `uiPreferences.withSecondaryButton` option brings back its own button under "Connect Telegram".
- 00a2f9e: `WalletInfo` gains an optional `rank` field from the wallets registry, and the wallets
  modal places wallets by it in the mobile wallets row, the desktop "Available wallets" list, the
  "View all wallets" tile and the All Wallets screen, shuffling the wallets that share a rank each
  time it opens. The "View all wallets" tile now previews the supported wallets ahead of the others,
  as All Wallets lists them.

### Patch Changes

- b3f1565: A screen of the modal that is fading out after being replaced, and the modal itself while
  it closes, can no longer be focused, pressed from the keyboard or reached by screen readers. They
  kept their controls for the length of the fade, so a second Enter could press a wallet tile that
  had already been replaced.
- b3f1565: The shine over the Gram Wallet and Telegram icons in the wallets lists passes twice once
  the modal has settled, then stops, like the shine of the "Connect Telegram" button. It used to
  come back every 6 seconds for as long as the modal stayed open.
- b3f1565: When the user asks for reduced transparency or more contrast, the All Wallets screen now
  gets the solid surface the other screens get. It kept a slightly see-through background, without
  the blur, because a rule of its own outranked the solid one.
- 00a2f9e: Wallet tiles show a wallet's name without its bracketed note, so "Walt (ex. Wallet)"
  reads "Walt" with no "ex. Wallet" line under it.
- Updated dependencies [00a2f9e]
    - @tonconnect/sdk@5.1.0

## 5.0.4

### Patch Changes

- Updated dependencies [61690d9]
- Updated dependencies [61690d9]
- Updated dependencies [460abd4]
    - @tonconnect/sdk@5.0.2

## 5.0.3

### Patch Changes

- 74f28ab: The "About W5" button in the "wallet doesn't support this feature" modal opened a
  Tonkeeper help article that no longer exists. It now opens the Wallet V5 page of the TON
  documentation.
- Updated dependencies [7f94cae]
- Updated dependencies [348f69c]
- Updated dependencies [750e55d]
    - @tonconnect/sdk@5.0.1

## 5.0.2

### Patch Changes

- The Get a Wallet button on the wallets modal's info screen opens the Gram Wallet site in place of
  the ton.org wallets catalogue page, which no longer exists.

## 5.0.1

### Patch Changes

- Shows a 3D diamond in the universal QR code and above the Telegram button on mobile, draws the QR
  code with squircle shapes and adds a shine to the Connect Telegram button.

## 5.0.0

### Major Changes

- Aligns `@tonconnect/sdk`, `@tonconnect/ui` and `@tonconnect/ui-react` on one major version line.
  The code is the same as in sdk 4.1.0, ui 3.1.0 and ui-react 3.1.0.

### Patch Changes

- Updated dependencies
    - @tonconnect/sdk@5.0.0

## 3.1.0

### Minor Changes

- 591a478: The mobile wallets modal shows Telegram and Gram Wallet as their own buttons above the
  wallets row, and `WalletInfo` gains an optional `ui` field that carries registry presentation
  hints such as `isButtonTransparent`.
- 3fc3022: UI error classes report their class name in `error.name`, where it used to be `"Error"`,
  and keep it in minified bundles, and a wallet that rejects an injected request with a known error
  code now reaches the dApp as a typed SDK error such as `UserRejectsError` instead of
  `TonConnectUIError: Unhandled error`.
- b38ae3c: Analytics record how the user picks a wallet. `wallet-preselected`, `wallet-selected`,
  `connection-initiated` and `connection-link-generated` are sent at the moment of the action and
  carry the selection surface, the selection source and the kind of connection source, and
  `connection-completed` carries `is_restore`. The existing `connection-selected-wallet` event is
  unchanged.

    Telegram Mini App detection moves from `@tonconnect/ui` into `@tonconnect/sdk` and is exported
    (`isInTMA`, `isInTelegramBrowser`, `isTmaPlatform`, `getTmaPlatform`, `getTmaWebAppVersion`,
    `getTgUser`), so a dApp on the bare SDK reports `client_environment` too. `connect()` accepts
    `linkDisplayOnly` for a link built only to be shown, and `analytics.url` sets the analytics
    endpoint.

### Patch Changes

- c44e3cf: Stop sending `appname=undefined` in the Telegram deep link for a wallet whose
  `universal_url` has no app segment, such as `https://t.me/sendgrams`. The link now reads
  `tg://resolve?domain=sendgrams&startapp=...`.
- Updated dependencies [591a478]
- Updated dependencies [3fc3022]
- Updated dependencies [b38ae3c]
    - @tonconnect/sdk@4.1.0

## 3.0.2

### Patch Changes

- 3760b0c: Report the Telegram user for non-premium accounts. `getTgUser` required `is_premium` to
  be a boolean, but Telegram omits the field unless the user has Premium, so every other user was
  reported as absent.
- Updated dependencies [3760b0c]
    - @tonconnect/sdk@4.0.2

## 3.0.1

### Patch Changes

- Replace the Tonkeeper "Popular" badge in the wallet list with a "New" badge on Gram Wallet. The
  `walletItem.popular` translation key is replaced by `walletItem.new`.
- Updated dependencies
    - @tonconnect/sdk@4.0.1

## 3.0.0

### Major Changes

- d918578: TON Connect V3 — sign message, embedded requests, structure items.

### Minor Changes

- 73907ad: Add embedded requests

    An RPC request (`sendTransaction`, `signMessage`, or `signData`) can now be embedded directly
    into the connect URL via an `e` query parameter. On mobile this lets the wallet handle
    connection and action in a single tap, eliminating the round-trip for "connect and pay" flows.

    In the UI SDK, pass `enableEmbeddedRequest: true` in the request options to opt in. With the
    flag, the result is always wrapped in an `EmbeddedTResponse` envelope:
    - `{ hasResponse: true, response }` — the request was completed, either folded into connect by
      an embedded-request-capable wallet, or via the normal bridge flow when the wallet was already
      connected.
    - `{ hasResponse: false, connectResult: { dispatched } }` — the wallet connected but did not
      return a signed result. Two sub-cases:
        - `dispatched: false` — the request never reached the wallet;
        - `dispatched: true` — the request was delivered to the wallet inside the connect URL, but
          no response came back. **The wallet may have already processed it.** dApps MUST NOT retry
          silently in this case — surface an explicit retry button to the user and, where
          applicable, verify on-chain state (e.g. recipient's recent transaction history) before
          re-submitting to avoid duplicate transactions or signatures.

    Wallets declare support via the `EmbeddedRequest` feature in `DeviceInfo.features`.

- a9021e6: Add `signMessage` method

    Wallets can now be asked to sign an internal message without broadcasting it. The signed BoC is
    returned to the dApp, which can submit it through a relayer — enabling gasless (sponsored)
    transaction flows where the user does not need to hold TON for gas.

    The request payload has the same shape as `sendTransaction` (supports both raw `messages` and
    structured `items`). Wallets declare support via the `SignMessage` feature in
    `DeviceInfo.features`.

- 609418a: Add structured items to `sendTransaction` and `signMessage`

    A new `items` field is accepted as an alternative to `messages`. Instead of constructing raw BoC
    payloads, dApps describe transfers at a high level and the wallet handles BoC construction —
    resolving jetton wallet addresses, building transfer cells, and estimating gas.

    Three item types are supported: `ton`, `jetton`, and `nft`. A request must contain either
    `messages` or `items`, never both. Wallets declare supported item types via the `itemTypes`
    field in the `SendTransaction` / `SignMessage` feature entries.

### Patch Changes

- 97316b7: Fix border radius
- Updated dependencies [73907ad]
- Updated dependencies [d918578]
- Updated dependencies [a9021e6]
- Updated dependencies [609418a]
    - @tonconnect/sdk@4.0.0

## 3.0.0-beta.2

### Major Changes

- TON Connect V3 — sign message, embedded requests, structure items.

### Patch Changes

- Updated dependencies
    - @tonconnect/sdk@4.0.0-beta.2

## 2.5.0-alpha.1

### Minor Changes

- 73907ad: Add embedded requests

    An RPC request (`sendTransaction`, `signMessage`, or `signData`) can now be embedded directly
    into the connect URL via an `e` query parameter. On mobile this lets the wallet handle
    connection and action in a single tap, eliminating the round-trip for "connect and pay" flows.

    In the UI SDK, pass `enableEmbeddedRequest: true` in the request options to opt in. With the
    flag, the result is always wrapped in an `EmbeddedTResponse` envelope:
    - `{ hasResponse: true, response }` — the request was completed, either folded into connect by
      an embedded-request-capable wallet, or via the normal bridge flow when the wallet was already
      connected.
    - `{ hasResponse: false, connectResult: { dispatched } }` — the wallet connected but did not
      return a signed result. Two sub-cases:
        - `dispatched: false` — the request never reached the wallet;
        - `dispatched: true` — the request was delivered to the wallet inside the connect URL, but
          no response came back. **The wallet may have already processed it.** dApps MUST NOT retry
          silently in this case — surface an explicit retry button to the user and, where
          applicable, verify on-chain state (e.g. recipient's recent transaction history) before
          re-submitting to avoid duplicate transactions or signatures.

    Wallets declare support via the `EmbeddedRequest` feature in `DeviceInfo.features`.

### Patch Changes

- Updated dependencies [73907ad]
    - @tonconnect/sdk@3.5.0-alpha.1

## 2.5.0-alpha.0

### Minor Changes

- 73907ad: Add embedded requests

    An RPC request (`sendTransaction`, `signMessage`, or `signData`) can now be embedded directly
    into the connect URL via an `e` query parameter. On mobile this lets the wallet handle
    connection and action in a single tap, eliminating the round-trip for "connect and pay" flows.

    In the UI SDK, pass `onConnected` in the request options — the SDK opens the wallet modal,
    includes the embedded request in the connect URL, and resolves either from the connect event (if
    the wallet supports `EmbeddedRequest`) or by falling back to the standard bridge flow. The
    callback receives `context.dispatched` so the dApp can verify on-chain state before retrying, to
    avoid duplicate submissions on a network error.

    Wallets declare support via the `EmbeddedRequest` feature in `DeviceInfo.features`.

- a9021e6: Add `signMessage` method

    Wallets can now be asked to sign an internal message without broadcasting it. The signed BoC is
    returned to the dApp, which can submit it through a relayer — enabling gasless (sponsored)
    transaction flows where the user does not need to hold TON for gas.

    The request payload has the same shape as `sendTransaction` (supports both raw `messages` and
    structured `items`). Wallets declare support via the `SignMessage` feature in
    `DeviceInfo.features`.

- 609418a: Add structured items to `sendTransaction` and `signMessage`

    A new `items` field is accepted as an alternative to `messages`. Instead of constructing raw BoC
    payloads, dApps describe transfers at a high level and the wallet handles BoC construction —
    resolving jetton wallet addresses, building transfer cells, and estimating gas.

    Three item types are supported: `ton`, `jetton`, and `nft`. A request must contain either
    `messages` or `items`, never both. Wallets declare supported item types via the `itemTypes`
    field in the `SendTransaction` / `SignMessage` feature entries.

### Patch Changes

- 97316b7: Fix border radius
- Updated dependencies [73907ad]
- Updated dependencies [a9021e6]
- Updated dependencies [609418a]
    - @tonconnect/sdk@3.5.0-alpha.0

## 2.4.4

### Patch Changes

- fb9f6ca: Fixed `tapps/launchParams` sessionStorage fallback not working because the value is a raw
  URL query string, not JSON

## 2.4.3

### Patch Changes

- 39fa11d: fix(ui): add launch params fallback

## 2.4.2

### Patch Changes

- b9d0441: Remove unsupported in old browsers iterator helpers

## 2.4.1

### Patch Changes

- Updated dependencies [1a2b61f]
    - @tonconnect/sdk@3.4.1

## 2.4.0

### Minor Changes

- 3964cf3: feat: add analytics settings and performance metrics
    - Added analytics settings with telemetry mode configuration
    - Added RTT (Round Trip Time) measurement
    - Added TTFB (Time To First Byte) measurement
    - Added wallet list download duration tracking

    These metrics help monitor SDK performance and user experience.

- 2cbf8a8: feat: add comprehensive analytics tracking system
    - added tracking for all major TON Connect interactions including connection lifecycle
      (connection-started, connection-selected-wallet, connection-completed, connection-error),
      disconnection, transactions (transaction-sent, transaction-signed,
      transaction-signing-failed), sign data requests, bridge client events
      (bridge-client-connect-started, bridge-client-connect-established,
      bridge-client-connect-error, bridge-client-message-sent, bridge-client-message-received,
      bridge-client-message-decode-error), and JS Bridge events (js-bridge-call, js-bridge-response,
      js-bridge-error)

- 2cbf8a8: feat: add trace ID support for tracking user flows
    - added UUIDv7-based trace IDs to aggregate multiple events into a single user flow
    - trace IDs are automatically generated for all operations and added to links
    - trace IDs are propagated through the entire connection lifecycle and included in all analytics
      events
    - returned response objects now include `traceId` field for correlation with analytics data
    - `sendTransaction` method now accepts optional `traceId` parameter in options:

    ```typescript
    const result = await tonConnectUI.sendTransaction(
        {
            messages: [
                {
                    address: 'Ef9VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVbxn',
                    amount: '20000000'
                }
            ]
        },
        {
            traceId: '019a2a92-a884-7cfc-b1bc-caab18644b6f' // optional, auto-generated if not provided
        }
    );

    console.log(result.traceId); // returns trace ID for tracking
    ```

    - `signData` method now accepts optional `traceId` parameter in options:

    ```typescript
    const result = await tonConnectUI.signData(
        {
            type: 'text',
            text: 'Hello, TON!'
        },
        {
            traceId: '019a2a92-a884-7cfc-b1bc-caab18644b6f' // optional, auto-generated if not provided
        }
    );

    console.log(result.traceId); // returns trace ID for tracking
    ```

- 7493b12: feat: add WalletConnect integration support

    Use `initializeWalletConnect()` to enable WalletConnect in your app.

    **Usage:**

    ```typescript
    import { initializeWalletConnect } from '@tonconnect/sdk';
    import { UniversalConnector } from '@reown/appkit-universal-connector';

    initializeWalletConnect(UniversalConnector, {
        projectId: 'YOUR_PROJECT_ID',
        metadata: {
            name: 'My DApp',
            description: 'My awesome DApp',
            url: 'https://mydapp.com',
            icons: ['https://mydapp.com/icon.png']
        }
    });
    ```

    Get your project ID at https://dashboard.reown.com/

### Patch Changes

- 7490f7e: fix: adjust deeplink fallback behavior on Windows
- 3964cf3: fix: save init params in session storage to prevent invalid params after location change
  or reload

    Fixes issue where init params become invalid after page reload or location change by persisting
    them in session storage.

- afcdd9b: feat: add network selection support for wallet connections
    - Added `ChainId` type in `@tonconnect/protocol` to support arbitrary network identifiers
      (extends `CHAIN` enum with string)
    - Added `setConnectionNetwork()` method in SDK and UI to specify desired network before
      connecting
    - Added `network` field to `TonAddressItem` in connect requests to inform wallet about desired
      network
    - Added `WalletWrongNetworkError` that is thrown when wallet connects to a different network
      than expected
    - Network validation is performed on connect, `sendTransaction`, and `signData` operations
    - UI modals now display user-friendly error messages when network mismatch occurs

    **Usage:**

    ```typescript
    import { CHAIN } from '@tonconnect/ui';

    // Set desired network before connecting
    tonConnectUI.setConnectionNetwork(CHAIN.MAINNET); // or CHAIN.TESTNET, or any custom chainId string

    // Allow any network (default behavior)
    tonConnectUI.setConnectionNetwork(undefined);
    ```

- Updated dependencies [36dbff1]
- Updated dependencies [3964cf3]
- Updated dependencies [3964cf3]
- Updated dependencies [afcdd9b]
- Updated dependencies [3a4d37d]
- Updated dependencies [3d6f982]
- Updated dependencies [2cbf8a8]
- Updated dependencies [2cbf8a8]
- Updated dependencies [7493b12]
    - @tonconnect/sdk@3.4.0

## 2.4.0-beta.7

### Patch Changes

- Updated dependencies [36dbff1]
    - @tonconnect/sdk@3.4.0-beta.7

## 2.4.0-beta.6

### Minor Changes

- 3964cf3: feat: add analytics settings and performance metrics
    - Added analytics settings with telemetry mode configuration
    - Added RTT (Round Trip Time) measurement
    - Added TTFB (Time To First Byte) measurement
    - Added wallet list download duration tracking

    These metrics help monitor SDK performance and user experience.

### Patch Changes

- Updated dependencies [3964cf3]
    - @tonconnect/sdk@3.4.0-beta.6

## 2.4.0-beta.5

### Minor Changes

- 3964cf3: feat: add analytics settings and performance metrics
    - Added analytics settings with telemetry mode configuration
    - Added RTT (Round Trip Time) measurement
    - Added TTFB (Time To First Byte) measurement
    - Added wallet list download duration tracking

    These metrics help monitor SDK performance and user experience.

### Patch Changes

- 3964cf3: fix: save init params in session storage to prevent invalid params after location change
  or reload

    Fixes issue where init params become invalid after page reload or location change by persisting
    them in session storage.

- Updated dependencies [3964cf3]
- Updated dependencies [3964cf3]
    - @tonconnect/sdk@3.4.0-beta.5

## 2.4.0-beta.4

### Patch Changes

- 7490f7e: fix: adjust deeplink fallback behavior on Windows
- Updated dependencies [3a4d37d]
    - @tonconnect/sdk@3.4.0-beta.4

## 2.4.0-beta.3

### Patch Changes

- Updated dependencies [3d6f982]
    - @tonconnect/sdk@3.4.0-beta.3

## 2.4.0-beta.2

### Minor Changes

- 7493b12: feat: add WalletConnect integration support

    Use `initializeWalletConnect()` to enable WalletConnect in your app.

    **Usage:**

    ```typescript
    import { initializeWalletConnect } from '@tonconnect/sdk';
    import { UniversalConnector } from '@reown/appkit-universal-connector';

    initializeWalletConnect(UniversalConnector, {
        projectId: 'YOUR_PROJECT_ID',
        metadata: {
            name: 'My DApp',
            description: 'My awesome DApp',
            url: 'https://mydapp.com',
            icons: ['https://mydapp.com/icon.png']
        }
    });
    ```

    Get your project ID at https://dashboard.reown.com/

### Patch Changes

- Updated dependencies [7493b12]
    - @tonconnect/sdk@3.4.0-beta.2

## 2.4.0-beta.1

### Patch Changes

- afcdd9b: feat: add network selection support for wallet connections
    - Added `ChainId` type in `@tonconnect/protocol` to support arbitrary network identifiers
      (extends `CHAIN` enum with string)
    - Added `setConnectionNetwork()` method in SDK and UI to specify desired network before
      connecting
    - Added `network` field to `TonAddressItem` in connect requests to inform wallet about desired
      network
    - Added `WalletWrongNetworkError` that is thrown when wallet connects to a different network
      than expected
    - Network validation is performed on connect, `sendTransaction`, and `signData` operations
    - UI modals now display user-friendly error messages when network mismatch occurs

    **Usage:**

    ```typescript
    import { CHAIN } from '@tonconnect/ui';

    // Set desired network before connecting
    tonConnectUI.setConnectionNetwork(CHAIN.MAINNET); // or CHAIN.TESTNET, or any custom chainId string

    // Allow any network (default behavior)
    tonConnectUI.setConnectionNetwork(undefined);
    ```

- Updated dependencies [afcdd9b]
    - @tonconnect/sdk@3.4.0-beta.1

## 2.4.0-beta.0

### Minor Changes

- 2cbf8a8: feat: add comprehensive analytics tracking system
    - added tracking for all major TON Connect interactions including connection lifecycle
      (connection-started, connection-selected-wallet, connection-completed, connection-error),
      disconnection, transactions (transaction-sent, transaction-signed,
      transaction-signing-failed), sign data requests, bridge client events
      (bridge-client-connect-started, bridge-client-connect-established,
      bridge-client-connect-error, bridge-client-message-sent, bridge-client-message-received,
      bridge-client-message-decode-error), and JS Bridge events (js-bridge-call, js-bridge-response,
      js-bridge-error)

- 2cbf8a8: feat: add trace ID support for tracking user flows
    - added UUIDv7-based trace IDs to aggregate multiple events into a single user flow
    - trace IDs are automatically generated for all operations and added to links
    - trace IDs are propagated through the entire connection lifecycle and included in all analytics
      events
    - returned response objects now include `traceId` field for correlation with analytics data
    - `sendTransaction` method now accepts optional `traceId` parameter in options:

    ```typescript
    const result = await tonConnectUI.sendTransaction(
        {
            messages: [
                {
                    address: 'Ef9VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVbxn',
                    amount: '20000000'
                }
            ]
        },
        {
            traceId: '019a2a92-a884-7cfc-b1bc-caab18644b6f' // optional, auto-generated if not provided
        }
    );

    console.log(result.traceId); // returns trace ID for tracking
    ```

    - `signData` method now accepts optional `traceId` parameter in options:

    ```typescript
    const result = await tonConnectUI.signData(
        {
            type: 'text',
            text: 'Hello, TON!'
        },
        {
            traceId: '019a2a92-a884-7cfc-b1bc-caab18644b6f' // optional, auto-generated if not provided
        }
    );

    console.log(result.traceId); // returns trace ID for tracking
    ```

### Patch Changes

- Updated dependencies [2cbf8a8]
- Updated dependencies [2cbf8a8]
    - @tonconnect/sdk@3.4.0-beta.0

## 2.3.1

### Patch Changes

- f9735ee: chore: update fallback wallets list to match config.ton.org/wallets-v2.json
- 958e7b3: feat: add base64 normalization to support URL-safe base64 encoding
- 143ec17: feat: migrate wallet list URL to config.ton.org/wallets-v2.json
- Updated dependencies [f9735ee]
- Updated dependencies [958e7b3]
- Updated dependencies [143ec17]
    - @tonconnect/sdk@3.3.1

## 2.3.1-beta.0

### Patch Changes

- f9735ee: chore: update fallback wallets list to match config.ton.org/wallets-v2.json
- 958e7b3: feat: add base64 normalization to support URL-safe base64 encoding
- 143ec17: feat: migrate wallet list URL to config.ton.org/wallets-v2.json
- Updated dependencies [f9735ee]
- Updated dependencies [958e7b3]
- Updated dependencies [143ec17]
    - @tonconnect/sdk@3.3.1-beta.0

## 2.3.0

### Patch Changes

- c90140a: chore: update dependencies
- 4d80c1f: feat: add id support for links (per spec
  https://github.com/ton-blockchain/ton-connect/pull/90/files)
- 29f36e8: fix: links telegram format
- 4d80c1f: fix(ui): prevent enabling scroll if already enabled
- 4d80c1f: fix(sdk): do not cache injected wallets in wallets list manager
- 4d80c1f: fix(ui): reload wallets list when the modal opens
- 4d80c1f: BREAKING: strict request validation is now enforced

    **ton_proof**
    - `payload` size **≤ 128 bytes**
    - `domain` size **≤ 128 bytes**
    - (`payload` + `domain`) size **≤ 222 bytes**

    **sendTransaction (dApp → wallet)**
    - Request is validated against the
      [**Requests and Responses** specification](https://github.com/ton-blockchain/ton-connect/blob/main/requests-responses.md)
    - Invalid requests now fail.

    **signData (dApp → wallet)**
    - Request is validated against the
      [**Requests and Responses** specification](https://github.com/ton-blockchain/ton-connect/blob/main/requests-responses.md)
    - Invalid requests now fail.

    ### Migration
    - Keep `ton_proof` payload and `domain` within the limits above.
    - Ensure your **sendTransaction** object strictly follows the specification.
    - Ensure your **signData** request matches the specification.

    If your app previously sent oversized `ton_proof` data or non-conformant requests, update them
    to pass the new checks or they will be rejected.

- Updated dependencies [c90140a]
- Updated dependencies [4d80c1f]
- Updated dependencies [4d80c1f]
- Updated dependencies [4d80c1f]
- Updated dependencies [1e2f8f5]
- Updated dependencies [4d80c1f]
- Updated dependencies [4d80c1f]
    - @tonconnect/sdk@3.3.0

## 2.3.0-beta.4

### Patch Changes

- fix: links telegram format

## 2.3.0-beta.3

### Patch Changes

- feat: add id support for links (per spec
  https://github.com/ton-blockchain/ton-connect/pull/90/files)
- fix(ui): prevent enabling scroll if already enabled
- fix(sdk): do not cache injected wallets in wallets list manager
- fix(ui): reload wallets list when the modal opens
- BREAKING: strict request validation is now enforced

    **ton_proof**
    - `payload` size **≤ 128 bytes**
    - `domain` size **≤ 128 bytes**
    - (`payload` + `domain`) size **≤ 222 bytes**

    **sendTransaction (dApp → wallet)**
    - Request is validated against the
      [**Requests and Responses** specification](https://github.com/ton-blockchain/ton-connect/blob/main/requests-responses.md)
    - Invalid requests now fail.

    **signData (dApp → wallet)**
    - Request is validated against the
      [**Requests and Responses** specification](https://github.com/ton-blockchain/ton-connect/blob/main/requests-responses.md)
    - Invalid requests now fail.

    ### Migration
    - Keep `ton_proof` payload and `domain` within the limits above.
    - Ensure your **sendTransaction** object strictly follows the specification.
    - Ensure your **signData** request matches the specification.

    If your app previously sent oversized `ton_proof` data or non-conformant requests, update them
    to pass the new checks or they will be rejected.

- Updated dependencies
- Updated dependencies
- Updated dependencies
- Updated dependencies
- Updated dependencies
    - @tonconnect/sdk@3.3.0-beta.3

## 2.3.0-beta.2

### Patch Changes

- chore: update dependencies
- Updated dependencies
    - @tonconnect/sdk@3.3.0-beta.2

## 2.3.0-beta.1

### Patch Changes

- Updated dependencies
    - @tonconnect/sdk@3.3.0-beta.1

# [2.3.0-beta.0](https://github.com/ton-connect/sdk/compare/ui-2.2.0...ui-2.3.0-beta.0) (2025-07-25)

### Bug Fixes

- **ui:** add check for custom elements
  ([5ca10c0](https://github.com/ton-connect/sdk/commit/5ca10c0a0b792e977bd4fc40e99d6cb5d97dccce))
- **ui:** first click handler
  ([c973b8b](https://github.com/ton-connect/sdk/commit/c973b8b8ecfe917ee7d26d322718d1d8435e7e8a))
- **ui:** update button type
  ([b3d1cab](https://github.com/ton-connect/sdk/commit/b3d1caba7d29e9291a84aa6f6a33c90db87541b5))

### Features

- **ui:** add autoupdate for account button
  ([b9dae70](https://github.com/ton-connect/sdk/commit/b9dae70fa99aa1bf5d3706162560601a6a90cd3e))
- **ui:** Add callback for manual redirect onRequestSent
  ([f9a3dbd](https://github.com/ton-connect/sdk/commit/f9a3dbd5c07378ffc98ae6b78b02230b00287eee))

# [2.2.0](https://github.com/ton-connect/sdk/compare/ui-2.2.0-beta.0...ui-2.2.0) (2025-06-25)

### Bug Fixes

- **ui:** fix infinity loading button in sign data modal
  ([e23d841](https://github.com/ton-connect/sdk/commit/e23d841671e99933ffee24bd2f24ff977c3f361f))
- **ui:** infinity success modal button loading
  ([#378](https://github.com/ton-connect/sdk/issues/378))
  ([d32e351](https://github.com/ton-connect/sdk/commit/d32e3514641f101e69b864eff2d51bd6ba5eaee4))
- **ui:** success modal closing
  ([c5eaff3](https://github.com/ton-connect/sdk/commit/c5eaff39d5428884a69a43a9b3ac7afe16734da9))

# [2.2.0-beta.0](https://github.com/ton-connect/sdk/compare/ui-2.1.1-beta.0...ui-2.2.0-beta.0) (2025-05-08)

### Features

- **ui:** add walletsRequestedFeatures to `set uiOptions`
  ([efd3d79](https://github.com/ton-connect/sdk/commit/efd3d792024982da32e645e9ca02a2cd7552aee0))
- **ui:** implement SignData feature
  ([432ca85](https://github.com/ton-connect/sdk/commit/432ca85d0d970681c8a8dbee8e12a4dd5cbf1f82))
- **ui:** support preferred wallet features and show fallback for unsupported ones
  ([9f7a7c5](https://github.com/ton-connect/sdk/commit/9f7a7c5526365ce175a1b731cc4f9e218e0ecd14))
- **ui:** temporary disabled wallets selection when called feature is not available
  ([b5f6445](https://github.com/ton-connect/sdk/commit/b5f6445bfa67e24b2a27a698d211bd80624cddb2))

## [2.1.1-beta.0](https://github.com/ton-connect/sdk/compare/ui-2.1.0...ui-2.1.1-beta.0) (2025-03-27)

# [2.1.0](https://github.com/ton-connect/sdk/compare/ui-2.0.13-beta.0...ui-2.1.0) (2025-03-24)

### Features

- **ui:** refactor wallet required features from array to object structure
  ([cac7983](https://github.com/ton-connect/sdk/commit/cac79838a63d103c77d3ce50e3cc7d37756335ad))

## [2.0.13-beta.0](https://github.com/ton-connect/sdk/compare/ui-2.0.12...ui-2.0.13-beta.0) (2025-03-18)

### Features

- **ui:** add support for required features
  ([6d9d78a](https://github.com/ton-connect/sdk/commit/6d9d78abc8a7d590ea07152117ef21fbb06331c7))

## [2.0.12](https://github.com/ton-connect/sdk/compare/ui-2.0.12-alpha.1...ui-2.0.12) (2025-03-06)

## [2.0.12-alpha.1](https://github.com/ton-connect/sdk/compare/ui-2.0.12-alpha.0...ui-2.0.12-alpha.1) (2025-02-18)

## [2.0.12-alpha.0](https://github.com/ton-connect/sdk/compare/ui-2.0.11...ui-2.0.12-alpha.0) (2025-02-17)

## [2.0.11](https://github.com/ton-connect/sdk/compare/ui-2.0.10...ui-2.0.11) (2025-01-13)

## [2.0.10](https://github.com/ton-connect/sdk/compare/ui-2.0.10-beta.3...ui-2.0.10) (2025-01-13)

## [2.0.10-beta.3](https://github.com/ton-connect/sdk/compare/ui-2.0.10-beta.2...ui-2.0.10-beta.3) (2024-12-10)

### Bug Fixes

- **ui:** adjust mobile layout for wallet icons, text, and wallet button
  ([44e92dd](https://github.com/ton-connect/sdk/commit/44e92dd3d0dc8a0a5cd64d139703bbbba3d40c92))

## [2.0.10-beta.2](https://github.com/ton-connect/sdk/compare/ui-2.0.10-beta.1...ui-2.0.10-beta.2) (2024-12-10)

### Bug Fixes

- **ui:** rename "Wallet On Telegram" to "Wallet in Telegram"
  ([17eb9f4](https://github.com/ton-connect/sdk/commit/17eb9f454105bb78569a69c8e2a8c56fceeb7bd3))

### Features

- **ui:** revert custom wallets list order functionality
  ([e15dd3b](https://github.com/ton-connect/sdk/commit/e15dd3be2c7260d2b9d2bc97be919585bf5d1b52))
- **ui:** update mobile qr screens layout and wallet list view
  ([4c666d5](https://github.com/ton-connect/sdk/commit/4c666d5586b5258971ac7e95a9e29098deede2d8))

## [2.0.10-beta.1](https://github.com/ton-connect/sdk/compare/ui-2.0.10-beta.0...ui-2.0.10-beta.1) (2024-11-16)

### Features

- **ui:** add ability to customize wallets list order
  ([8890b02](https://github.com/ton-connect/sdk/commit/8890b026dcc11e915a97430aa6404450f21f6bbf))

## [2.0.10-beta.0](https://github.com/ton-connect/sdk/compare/ui-2.0.9...ui-2.0.10-beta.0) (2024-08-15)

### Bug Fixes

- **ui:** change 'import' to 'import type' for property from 'csstype'
  ([4ad31c4](https://github.com/ton-connect/sdk/commit/4ad31c484aa4cbb746ad7673d84253f5ef235022))
- **ui:** move `csstype` from devDependencies to dependencies
  ([baf0bc0](https://github.com/ton-connect/sdk/commit/baf0bc0115056492daca05667c9c60eed2567fb1))

## [2.0.9](https://github.com/ton-connect/sdk/compare/ui-2.0.9-beta.3...ui-2.0.9) (2024-08-14)

## [2.0.9-beta.3](https://github.com/ton-connect/sdk/compare/ui-2.0.9-beta.2...ui-2.0.9-beta.3) (2024-08-14)

### Bug Fixes

- **ui:** refine transitions on desktop
  ([275e5c1](https://github.com/ton-connect/sdk/commit/275e5c113ba1451517ebb2479c0f1875e64cd91f))

## [2.0.9-beta.2](https://github.com/ton-connect/sdk/compare/ui-2.0.9-beta.1...ui-2.0.9-beta.2) (2024-08-14)

### Bug Fixes

- **ui:** refine transitions on desktop and android platforms
  ([e444a21](https://github.com/ton-connect/sdk/commit/e444a219d7a7fce98cc4dbac84b5df9391f8a7e7))

## [2.0.9-beta.1](https://github.com/ton-connect/sdk/compare/ui-2.0.9-beta.0...ui-2.0.9-beta.1) (2024-08-14)

### Bug Fixes

- **ui:** enhance transitions for android and macos
  ([d528f9c](https://github.com/ton-connect/sdk/commit/d528f9ca919b43e4d942492aaaf53d507e7e9bc0))

### Features

- **ui:** enable direct telegram opening for all wallets in telegram
  ([3855145](https://github.com/ton-connect/sdk/commit/3855145c4b3e9a7dc7c40ccd8eff7379f89d9b29))

## [2.0.9-beta.0](https://github.com/ton-connect/sdk/compare/ui-2.0.8...ui-2.0.9-beta.0) (2024-08-09)

### Bug Fixes

- **ui:** improve transitions in telegram browser
  ([1c8eb4f](https://github.com/ton-connect/sdk/commit/1c8eb4f99dc42a43b82bdc1c452ce068c33254d1))

## [2.0.8](https://github.com/ton-connect/sdk/compare/ui-2.0.7...ui-2.0.8) (2024-08-09)

## [2.0.7](https://github.com/ton-connect/sdk/compare/ui-2.0.7-beta.2...ui-2.0.7) (2024-08-09)

## [2.0.7-beta.2](https://github.com/ton-connect/sdk/compare/ui-2.0.7-beta.1...ui-2.0.7-beta.2) (2024-07-31)

## [2.0.7-beta.1](https://github.com/ton-connect/sdk/compare/ui-2.0.7-beta.0...ui-2.0.7-beta.1) (2024-07-31)

## [2.0.7-beta.0](https://github.com/ton-connect/sdk/compare/ui-2.0.6...ui-2.0.7-beta.0) (2024-07-31)

### Features

- **ui:** adjust letter spacing for wallet's names and update text weight as per new design
  ([5b3a5cb](https://github.com/ton-connect/sdk/commit/5b3a5cbb8748c51f1c17c662b2ed162c143d1800))

## [2.0.6](https://github.com/ton-connect/sdk/compare/ui-2.0.5...ui-2.0.6) (2024-07-08)

### Bug Fixes

- **ui:** resolve environment issue in vite configs for solid-floating-ui
  ([7c6cefd](https://github.com/ton-connect/sdk/commit/7c6cefdbf414216fa4040b11e5ec2797caffbba3))

## [2.0.5](https://github.com/ton-connect/sdk/compare/ui-2.0.4...ui-2.0.5) (2024-06-08)

### Bug Fixes

- **ui:** prevent fetching universal link on mount for mobile connection
  ([b360857](https://github.com/ton-connect/sdk/commit/b3608570b6212e95a87de7d5a827c46f632e6774))

## [2.0.4](https://github.com/ton-connect/sdk/compare/ui-2.0.3...ui-2.0.4) (2024-06-07)

### Features

- **ui:** tma on macos remains open during transitions to other tma
  ([c9dd6d6](https://github.com/ton-connect/sdk/commit/c9dd6d6bb9910062840f21c87171bee92a8739fe))

## [2.0.3](https://github.com/ton-connect/sdk/compare/ui-2.0.3-beta.4...ui-2.0.3) (2024-05-28)

## [2.0.3-beta.4](https://github.com/ton-connect/sdk/compare/ui-2.0.3-beta.3...ui-2.0.3-beta.4) (2024-05-27)

### Bug Fixes

- **ui:** prevent auto-opening of last selected wallet on connection started
  ([841393d](https://github.com/ton-connect/sdk/commit/841393d0fa9ee66f1d06058f56bf89517010e811))

## [2.0.3-beta.3](https://github.com/ton-connect/sdk/compare/ui-2.0.3-beta.2...ui-2.0.3-beta.3) (2024-05-27)

### Bug Fixes

- **ui:** prevent the error of an already connected wallet
  ([b41996e](https://github.com/ton-connect/sdk/commit/b41996e3cf691fe64da9ead57478b0507c7df8d3))

### Features

- **ui:** enhanced event tracking and version management
  ([5f1bb46](https://github.com/ton-connect/sdk/commit/5f1bb46dbc72aa09c5fdefa33fae93ee7281256e))

## [2.0.3-beta.2](https://github.com/ton-connect/sdk/compare/ui-2.0.3-beta.1...ui-2.0.3-beta.2) (2024-05-20)

### Bug Fixes

- **ui:** improve error message for transaction was cancelled event
  ([91a4d43](https://github.com/ton-connect/sdk/commit/91a4d439b128fc0d7f7f64941983fd45d3812441))

## [2.0.3-beta.1](https://github.com/ton-connect/sdk/compare/ui-2.0.3-beta.0...ui-2.0.3-beta.1) (2024-05-20)

### Bug Fixes

- **ui:** resolve wallet already connected error
  ([a3429ee](https://github.com/ton-connect/sdk/commit/a3429ee3d5fc616505de0c392be6b2aa9465e6c3))

### Features

- **ui:** change modal close methods to include close reason
  ([e19139e](https://github.com/ton-connect/sdk/commit/e19139ef07edcc8d8b61bac870527b1c6d7e8962))
- **ui:** refine user action tracking
  ([e28605b](https://github.com/ton-connect/sdk/commit/e28605b9bbd826d046b4e209abc1f1bfe771e87c))

## [2.0.3-beta.0](https://github.com/ton-connect/sdk/compare/ui-2.0.2...ui-2.0.3-beta.0) (2024-05-09)

### Features

- **ui:** added user event tracking
  ([a9d3461](https://github.com/ton-connect/sdk/commit/a9d34610241273cc9b00c39c51f2835d8315477c))

## [2.0.2](https://github.com/ton-connect/sdk/compare/ui-2.0.2-beta.1...ui-2.0.2) (2024-04-22)

## [2.0.2-beta.1](https://github.com/ton-connect/sdk/compare/ui-2.0.2-beta.0...ui-2.0.2-beta.1) (2024-04-22)

## [2.0.2-beta.0](https://github.com/ton-connect/sdk/compare/ui-2.0.1...ui-2.0.2-beta.0) (2024-04-22)

### Bug Fixes

- **ui:** enhancing wallet redirection strategy
  ([3425aab](https://github.com/ton-connect/sdk/commit/3425aab8b92a9a04818b58907c6f7ae8e0365a47))
- **ui:** prevent redirect to safari for ios
  ([c086b82](https://github.com/ton-connect/sdk/commit/c086b82a7ec11f44bc653f4e92fa3269fb6d8afe))
- **ui:** prevent redundant confirm-transaction actions
  ([bf18f68](https://github.com/ton-connect/sdk/commit/bf18f68ad8fedc43237c2d8b5c178c3e533a6773))
- **ui:** refine conditions to show send transaction loading
  ([905803e](https://github.com/ton-connect/sdk/commit/905803e9553fd71a58cdd7d1e4e07280dd528d9f))

## [2.0.1](https://github.com/ton-connect/sdk/compare/ui-2.0.1-beta.8...ui-2.0.1) (2024-04-22)

## [2.0.1-beta.8](https://github.com/ton-connect/sdk/compare/ui-2.0.1-beta.7...ui-2.0.1-beta.8) (2024-04-20)

### Bug Fixes

- **ui:** set default account button restoring processs based on connector.account
  ([3c94e91](https://github.com/ton-connect/sdk/commit/3c94e916f80ea68b2beefaf6a90a4d547e2a5733))

## [2.0.1-beta.7](https://github.com/ton-connect/sdk/compare/ui-2.0.1-beta.6...ui-2.0.1-beta.7) (2024-04-20)

## [2.0.1-beta.6](https://github.com/ton-connect/sdk/compare/ui-2.0.1-beta.5...ui-2.0.1-beta.6) (2024-04-18)

### Bug Fixes

- **ui:** show connection restoring process
  ([3297c6d](https://github.com/ton-connect/sdk/commit/3297c6d92be0f6f1a1151a618895ea73fb0bd102))

## [2.0.1-beta.5](https://github.com/ton-connect/sdk/compare/ui-2.0.1-beta.4...ui-2.0.1-beta.5) (2024-04-12)

### Bug Fixes

- **ui:** improve abort handling in connection and send methods
  ([57ff105](https://github.com/ton-connect/sdk/commit/57ff1050d35c0a5b7ce6aa78b185f4390e37a318))

### Features

- **ui:** implement transaction loader and remove restoring process
  ([d00eda1](https://github.com/ton-connect/sdk/commit/d00eda18d2533d86532a87d8907066ae334c0fab))

## [2.0.1-beta.4](https://github.com/ton-connect/sdk/compare/ui-2.0.1-beta.3...ui-2.0.1-beta.4) (2024-03-25)

### Features

- **ui:** enhance return strategies for ipad
  ([a7ab8e4](https://github.com/ton-connect/sdk/commit/a7ab8e406b907c3f52b8de77e918a1a7369e084b))

## [2.0.1-beta.3](https://github.com/ton-connect/sdk/compare/ui-2.0.1-beta.2...ui-2.0.1-beta.3) (2024-03-08)

### Features

- improve transition between browser and wallets in ios and android
  ([99c4399](https://github.com/ton-connect/sdk/commit/99c43996fc6372106880ea081c2350819dde64b9))

## [2.0.1-beta.2](https://github.com/ton-connect/sdk/compare/ui-2.0.1-beta.1...ui-2.0.1-beta.2) (2024-03-08)

### Features

- **ui:** improve transition between some browsers
  ([c083470](https://github.com/ton-connect/sdk/commit/c083470500bdc993afea7d172592ac4bbc0266bb))
- **ui:** improve transition flow between dapp and all wallets across devices
  ([4e9d6f0](https://github.com/ton-connect/sdk/commit/4e9d6f0200c2d24293416d33d835db7d13bdcb45))

## [2.0.1-beta.1](https://github.com/ton-connect/sdk/compare/ui-2.0.1-beta.0...ui-2.0.1-beta.1) (2024-02-29)

### Bug Fixes

- adjust modals for mobile and tablet display
  ([063ad8e](https://github.com/ton-connect/sdk/commit/063ad8e9b30c205b7705fe448e9a2b76c453f7a2))

### Features

- redirect mobile browsers back to the wallet after action
  ([ccebd56](https://github.com/ton-connect/sdk/commit/ccebd56715274763bcfefae88899749940426981))

## [2.0.1-beta.0](https://github.com/ton-connect/sdk/compare/ui-2.0.0...ui-2.0.1-beta.0) (2024-01-08)

### Features

- **ui:** add experimental modal for single wallet
  ([6c1bf57](https://github.com/ton-connect/sdk/commit/6c1bf5757295ae8094023dddd7731d5cd51cc0b2))

# [2.0.0](https://github.com/ton-connect/sdk/compare/ui-2.0.0-beta.10...ui-2.0.0) (2023-12-26)

# [2.0.0-beta.10](https://github.com/ton-connect/sdk/compare/ui-2.0.0-beta.9...ui-2.0.0-beta.10) (2023-12-19)

### Bug Fixes

- **ui:** added deeplink redirection for desktop wallets (triggers only in desktop selected wallet
  modal). If `wallet.deepLink` exists, the UI will try to use it and `wallet.universalLink` as a
  fallback instead. Otherwise previous flow is used
  ([d123c59](https://github.com/ton-connect/sdk/commit/d123c59c867bbf7a1526507816b6635fe212e166))
- **ui:** adjust window access for ssr compatibility and refactor code
  ([ae10e14](https://github.com/ton-connect/sdk/commit/ae10e1439a62b310ab008f9f0d97afbfce18ff1f)),
  closes [#125](https://github.com/ton-connect/sdk/issues/125)
- **ui:** prevent throwing an error on successful tma transition
  ([e9f643d](https://github.com/ton-connect/sdk/commit/e9f643d0fb72df5ceccd7e9147730eb2d5864f4b))
- **ui:** replace opening tma deeplink via iframe with window.open, and ignore fallback in safari
  ([ea622ce](https://github.com/ton-connect/sdk/commit/ea622ce881cd428abe67bf6dbb60afcccf3876ba))
- **ui:** safari desktop deeplink flow improved
  ([7c10b17](https://github.com/ton-connect/sdk/commit/7c10b171f7b8e210d1efce61282c11876fd283b1))

# [2.0.0-beta.9](https://github.com/ton-connect/sdk/compare/ui-2.0.0-beta.8...ui-2.0.0-beta.9) (2023-12-15)

### Bug Fixes

- **ui:** correct data retrieval in tma
  ([d462342](https://github.com/ton-connect/sdk/commit/d4623427cb5119979a766e6ed0cdbf576c993ff5))

### Features

- **ui:** enhance transition strategies in tma
  ([5c4670d](https://github.com/ton-connect/sdk/commit/5c4670d542a634ea1e87c6e06b4b56cc6614c1c4))

# [2.0.0-beta.8](https://github.com/ton-connect/sdk/compare/ui-2.0.0-beta.7...ui-2.0.0-beta.8) (2023-12-02)

# [2.0.0-beta.7](https://github.com/ton-connect/sdk/compare/ui-2.0.0-beta.6...ui-2.0.0-beta.7) (2023-12-01)

### Bug Fixes

- **ui:** delay image loading to next tick for fix page load in safari
  ([f610906](https://github.com/ton-connect/sdk/commit/f61090617439e80f29b688647f752cd760b84f66))
- **ui:** ensure 'ret=back' for TMA-to-TMA transitions
  ([063b89d](https://github.com/ton-connect/sdk/commit/063b89d030614cef9e980c4d9b1e77663bda8147))
- **ui:** ensure transaction request completion before redirect
  ([96e9986](https://github.com/ton-connect/sdk/commit/96e9986207e7526c150fa63e785feab1843f1593))
- **ui:** resolve clipboard copy issue in safari
  ([abbc957](https://github.com/ton-connect/sdk/commit/abbc95738a3d37b597f99f278e2645590be5f685))
- **ui:** temporary viewport width check for weba platform
  ([304f9ac](https://github.com/ton-connect/sdk/commit/304f9ac0d79c3019c6d92b313146fbec3c6e0220))

### Features

- **ui:** enhance twa-twa transition spec with transaction support
  ([0f4c961](https://github.com/ton-connect/sdk/commit/0f4c961a932c29147d2352fb4b70c0e3beb9f1ae))
- **ui:** enhance user flow between dApp in browser and tma
  ([41192b7](https://github.com/ton-connect/sdk/commit/41192b74bf80f5e139d9e375f91b36f324a9de04))
- **ui:** implement twa-twa transition spec
  ([fdde05d](https://github.com/ton-connect/sdk/commit/fdde05dddbb4b416081837b0e8f7a44bed68f4e3))
- **ui:** implement window expansion for tma on connect and send transaction
  ([47383e3](https://github.com/ton-connect/sdk/commit/47383e374dea1b066f01d42a8f5a51c3fd505af9))
- **ui:** migrate Telegram links to direct links
  ([22f3f75](https://github.com/ton-connect/sdk/commit/22f3f75a971be6e4fa5a0a02c70bb8e68d076c6a))
- **ui:** TMA adapt twaReturnUrl or 'back' based on platform
  ([8221e75](https://github.com/ton-connect/sdk/commit/8221e75d2358138bd4cfc8524b71f539a8425a8a))

# [2.0.0-beta.6](https://github.com/ton-connect/sdk/compare/ui-2.0.0-beta.5...ui-2.0.0-beta.6) (2023-11-06)

# [2.0.0-beta.5](https://github.com/ton-connect/sdk/compare/ui-2.0.0-beta.4...ui-2.0.0-beta.5) (2023-11-02)

### Bug Fixes

- **ui:** add CommonJS support and update build process
  ([18ad83a](https://github.com/ton-connect/sdk/commit/18ad83a14c998fac608deb6e161896a0f5936cc5))
- **ui:** add fallback for browsers without Web Animations API
  ([5c2d885](https://github.com/ton-connect/sdk/commit/5c2d8857ba7eceef9de111eb84f3744302ab2827))
- **ui:** correct detection of mobile devices for modal widget
  ([a34ce5b](https://github.com/ton-connect/sdk/commit/a34ce5b33077bf77739a96006335fe7b605dd96f))
- **ui:** mock localStorage in Safari private mode
  ([239a20f](https://github.com/ton-connect/sdk/commit/239a20f86712252bbc5d9e83236be8f9653c9ae1)),
  closes [#93](https://github.com/ton-connect/sdk/issues/93)
- **ui:** regenerate universal link to prevent using outdated links
  ([e5a6acc](https://github.com/ton-connect/sdk/commit/e5a6acc9986061802cc22cc3966609d1af6baf3e))
- **ui:** resolve android back handler issue
  ([a2ce2e3](https://github.com/ton-connect/sdk/commit/a2ce2e3fe6d864e2ebb34ee4144f22c9d648466b))
- **ui:** update isMobile state on opening wallet modal
  ([60aa2c9](https://github.com/ton-connect/sdk/commit/60aa2c9d53129ce64caa55d0396e4d53b1fcb4ed))

### Features

- **ui:** preload images after page load to improve UX and Web Vitals metrics
  ([f39266e](https://github.com/ton-connect/sdk/commit/f39266e519105566470d3134b1bb3024c42de0ac))

# [2.0.0-beta.4](https://github.com/ton-connect/sdk/compare/ui-2.0.0-beta.3...ui-2.0.0-beta.4) (2023-10-25)

# [2.0.0-beta.3](https://github.com/ton-connect/sdk/compare/ui-2.0.0-beta.2...ui-2.0.0-beta.3) (2023-10-20)

### Bug Fixes

- **ui:** implement back button handler for modal popup on Android devices
  ([ff83611](https://github.com/ton-connect/sdk/commit/ff8361138dac5efb1086ab5791e0700e67190491)),
  closes [#70](https://github.com/ton-connect/sdk/issues/70)
- **ui:** prevent reappearing of success tooltip on re-render
  ([17bbc9a](https://github.com/ton-connect/sdk/commit/17bbc9a66eb01aad10dcc9bd91ba25696c652ba8))
- **ui:** resolve illegal constructor error in safari
  ([512678f](https://github.com/ton-connect/sdk/commit/512678ff25ae877a7a2f608e8d8c06fda5dcbd21)),
  closes [#87](https://github.com/ton-connect/sdk/issues/87)
- **ui:** resolve premature promise resolution and unhandled popup closing scenarios
  ([5e7b825](https://github.com/ton-connect/sdk/commit/5e7b825b809856f6bd3dff969464beeb9d372a08)),
  closes [#67](https://github.com/ton-connect/sdk/issues/67)
  [#68](https://github.com/ton-connect/sdk/issues/68)

### Features

- **ui:** introduce modal, fix promise handling, and refactor internal classes
  ([ac803aa](https://github.com/ton-connect/sdk/commit/ac803aa7bec56f6358071a906879d814eb485c8d))
- **ui:** refactor wallet modal interfaces and expose them publicly
  ([5618a0a](https://github.com/ton-connect/sdk/commit/5618a0ae945b2aad50cb994d4cad8371f029bf65))

### BREAKING CHANGES

- **ui:** The method tonConnectUI.connectWallet() is now deprecated and will be removed in
  subsequent versions. Use tonConnectUI.openModal() instead.

# [2.0.0-beta.2](https://github.com/ton-connect/sdk/compare/ui-2.0.0-beta.1...ui-2.0.0-beta.2) (2023-09-15)

### Bug Fixes

- **ui:** next js compatibility
  ([2f3c644](https://github.com/ton-connect/sdk/commit/2f3c6446941d68aad6c2f544fea7caebd824e8ca))

# [2.0.0-beta.1](https://github.com/ton-connect/sdk/compare/ui-2.0.0-beta.0...ui-2.0.0-beta.1) (2023-09-12)

### Bug Fixes

- **ui:** uniqueness filtration added for universal connection bridges list
  ([87e53b0](https://github.com/ton-connect/sdk/commit/87e53b076a5f86146bed8dd6f06c6c205a2f09b9))

# [2.0.0-beta.0](https://github.com/ton-connect/sdk/compare/ui-1.0.0-beta.7...ui-2.0.0-beta.0) (2023-09-08)

### Bug Fixes

- dark theme fixes
  ([7aab019](https://github.com/ton-connect/sdk/commit/7aab019ca72e1300caa6c88457452b0cf79cca4b))
- desktop wallet connection modal updates
  ([04bf064](https://github.com/ton-connect/sdk/commit/04bf064f6c74fde28e30bff499e3f00971ea3c6c))
- info modal layout created
  ([a5bf026](https://github.com/ton-connect/sdk/commit/a5bf0263a43d153e373e34df891df1d26f3ca44c))
- mobile layout improved
  ([765f63c](https://github.com/ton-connect/sdk/commit/765f63cb52f7b26dd80c6e14fa0de6f2519e07ae))
- **ui:** [@wallet](https://github.com/wallet) updates
  ([cad46a7](https://github.com/ton-connect/sdk/commit/cad46a77227bf668392e1639829efec554de545b))
- **ui:** border-radius updated
  ([4223842](https://github.com/ton-connect/sdk/commit/4223842442e23e034ff9f0f8f8c1f174e81fd4aa))
- **ui:** button icon padding fixes
  ([c7c23e8](https://github.com/ton-connect/sdk/commit/c7c23e8f8e280caf2627e30ca6abaf0ed1fe8b26))
- **ui:** data attributes added, wallet-items labels added
  ([06a0d17](https://github.com/ton-connect/sdk/commit/06a0d170781f35d242e43b3a8fae13e8171b6400))
- **ui:** i18n updated
  ([a5cd091](https://github.com/ton-connect/sdk/commit/a5cd091c9899bc7ec4aa08d27a15f3f60d35bb47))
- **ui:** Installed wallets order fixed
  ([eb9ad28](https://github.com/ton-connect/sdk/commit/eb9ad28347166104969d7e0b42a4bb4ec5be5a1a))
- **ui:** mobile qr added
  ([9983e98](https://github.com/ton-connect/sdk/commit/9983e98ecc28e072c951194dd31a1444717cb36e))
- **ui:** mobile scroll container improvements
  ([68a79df](https://github.com/ton-connect/sdk/commit/68a79df648b3c4afc89cf5b72a29116072b8ac7c))
- **ui:** open link replaced with open link blank everywhere
  ([75d394d](https://github.com/ton-connect/sdk/commit/75d394d096727c970b05ad710b74b68b05c56f44))
- **ui:** return strategy added for telegram wallets
  ([97cc8ef](https://github.com/ton-connect/sdk/commit/97cc8ef1b47ab05f48168b3abfbb6a37f6bc77fc))
- **ui:** telegram links `ret` param handling
  ([0be57ca](https://github.com/ton-connect/sdk/commit/0be57caa275c075a3fa5b76ea3c9d51fc9ee790b))
- **ui:** tonConnectUI wallet info property was maiden optional
  ([0f7f46a](https://github.com/ton-connect/sdk/commit/0f7f46a105234f7f815185b83e103b54ac865c92))
- **ui:** twa "Open Wallet" button fixes
  ([8f8a797](https://github.com/ton-connect/sdk/commit/8f8a797eee3e02116aec11242ad67a4c82ddbc66))
- **ui:** twa redirect updated
  ([da7ed34](https://github.com/ton-connect/sdk/commit/da7ed340b696402792c1ff8311843b33f5e4c463))
- **ui:** ui fixes: safari all wallets list & wallet page loader padding
  ([6b1c574](https://github.com/ton-connect/sdk/commit/6b1c57428bef141b2f5bdc72f715cb374257f4df))
- **ui:** ui improvements
  ([b4e87cc](https://github.com/ton-connect/sdk/commit/b4e87cc15ff41ae48c3567c0ff4b17638d6f7b61))
- **ui:** ui improvements
  ([c0660f9](https://github.com/ton-connect/sdk/commit/c0660f932fe9d4e27d90d43405c8252f4f529a4b))
- **ui:** ui updates
  ([b810692](https://github.com/ton-connect/sdk/commit/b810692328887690305d582adf428f3282de4483))

### Features

- new ui for main screen implemented
  ([fca8c70](https://github.com/ton-connect/sdk/commit/fca8c70a94ceb6664e378f1d4f7e7eb9ab244c64))
- new ui for wallet connection page implemented
  ([c713f6e](https://github.com/ton-connect/sdk/commit/c713f6ef918ec60f91e9acccd558e752819dd6e4))
- new ui wallets list implemented
  ([0b748f4](https://github.com/ton-connect/sdk/commit/0b748f480cd1f18b7df891e7970e353221ad29f4))

### BREAKING CHANGES

- **ui:** `tonConnectUI.wallet` now is `Wallet | (Wallet & WalletInfoWithOpenMethod) | null` instead
  of `(Wallet & WalletInfoWithOpenMethod) | null`

# [1.0.0-beta.7](https://github.com/ton-connect/sdk/compare/ui-1.0.0-beta.6...ui-1.0.0-beta.7) (2023-08-18)

### Bug Fixes

- **ui:** wallet name replaced with `app_name` when
  ([21f7d8b](https://github.com/ton-connect/sdk/commit/21f7d8b81f0bb69b145d8020880b37f963374849))

# [1.0.0-beta.6](https://github.com/ton-connect/sdk/compare/ui-1.0.0-beta.5...ui-1.0.0-beta.6) (2023-08-11)

### Bug Fixes

- **ui:** ios universal links issue fixed
  ([aad243e](https://github.com/ton-connect/sdk/commit/aad243e02e475c88620db002e85d5f67a77117c3))

# [1.0.0-beta.5](https://github.com/ton-connect/sdk/compare/ui-1.0.0-beta.4...ui-1.0.0-beta.5) (2023-05-03)

### Bug Fixes

- **ui:** Connect wallet button container width set to 'fit-content'
  ([09df142](https://github.com/ton-connect/sdk/commit/09df142add0f704de6f2bd94823c4976ec8fc163))

# [1.0.0-beta.4](https://github.com/ton-connect/sdk/compare/ui-1.0.0-beta.3...ui-1.0.0-beta.4) (2023-04-25)

### Bug Fixes

- **ui:** mobile QR modal added for non-mobile user agents (TWA)
  ([cc2183e](https://github.com/ton-connect/sdk/commit/cc2183e66a0fb9a02f34b6f353f52c9b86aae794))

# [1.0.0-beta.3](https://github.com/ton-connect/sdk/compare/ui-1.0.0-beta.2...ui-1.0.0-beta.3) (2023-04-06)

### Bug Fixes

- **ui:** "Open Wallet" button with deeplink click fallback added -- button opens the second tab in
  the modal
  ([1e93b7c](https://github.com/ton-connect/sdk/commit/1e93b7cf3fd3158b6dd7f172820fc42331fa79ff))
- **ui:** solid deps moved to the devDependencies. Deps libs removed from bundle
  ([cad2a47](https://github.com/ton-connect/sdk/commit/cad2a47ff7ca2fc669b8e366f4595fe19ffe0c23))

# [1.0.0-beta.2](https://github.com/ton-connect/sdk/compare/ui-1.0.0-beta.1...ui-1.0.0-beta.2) (2023-03-22)

# [1.0.0-beta.1](https://github.com/ton-connect/sdk/compare/ui-1.0.0-beta.0...ui-1.0.0-beta.1) (2023-03-22)

### Bug Fixes

- **ui:** `Notification` types fixes
  ([410e361](https://github.com/ton-connect/sdk/commit/410e36148e1aeaf911f23f47f7995d0f409237b1))

# [1.0.0-beta.0](https://github.com/ton-connect/sdk/compare/ui-0.0.17...ui-1.0.0-beta.0) (2023-03-22)

### Bug Fixes

- typo in ui-preferences
  ([72d062a](https://github.com/ton-connect/sdk/commit/72d062a5271b0678446e940bf19e98d70bb07027))
- **ui:** account button width fix
  ([3a76ac3](https://github.com/ton-connect/sdk/commit/3a76ac3d94d8fa7f6336db76026259b2f801e559))
- **ui:** buttons scale value updated. Connect button and dropdown menu elements size set
  ([6806d34](https://github.com/ton-connect/sdk/commit/6806d3453513b785e5ffb02797cd0a4d722bda57))
- **ui:** change wallets-list order feature removed
  ([ca0e50a](https://github.com/ton-connect/sdk/commit/ca0e50a73eb991893f11bea0b28f2985fba177e2))
- **ui:** confirm tx notification & modal translations improved. Mobile layout modal improved
  ([6cbd6f2](https://github.com/ton-connect/sdk/commit/6cbd6f23ba1c79a3a6a07a9db932a4abe644752f))
- **ui:** connect request arguments passing functionality refactored
  ([8957404](https://github.com/ton-connect/sdk/commit/895740478e36889ddf6836856064510a98541ce6))
- **ui:** data-attributes fixes. Preferred wallet placed on start of the wallets list
  ([83b9188](https://github.com/ton-connect/sdk/commit/83b9188989fe6f75fb9daa7f38304e9a60ba73a2))
- **ui:** different links every time when copy to clipboard is pressed bug fixed
  ([d3be964](https://github.com/ton-connect/sdk/commit/d3be964886b493713a669c0688fceb93b724ff0f))
- **ui:** global font-family corrected. Letter-spacing usages removed. Icons replaced with
  icon+container
  ([9650742](https://github.com/ton-connect/sdk/commit/96507424fd10e6f84a5ec9b2fd5dc3e1b488961b))
- **ui:** i18n fixes
  ([a6ebb6a](https://github.com/ton-connect/sdk/commit/a6ebb6afd59564a9f642e81253efc94f4adfc3ce))
- **ui:** id replaced with data-tc-<element-selector>
  ([b946005](https://github.com/ton-connect/sdk/commit/b94600505175c0f8fa7a22063da5ed45b2be0075))
- **ui:** image loading placeholder added. Select wallet list elements sizes fixes
  ([38458e7](https://github.com/ton-connect/sdk/commit/38458e793380d249081a6b47f9a9581f4a182ae1))
- **ui:** loader fill fix
  ([33bd260](https://github.com/ton-connect/sdk/commit/33bd260f282513252fa04f39cecb4abd265ad9e6))
- **ui:** media query not (hover: none) fix
  ([1675d0d](https://github.com/ton-connect/sdk/commit/1675d0d0d3779f2d117f82115b9ee0f1b0dc02fd))
- **ui:** mobile blurHandler when deeplink selected removed
  ([43a96ef](https://github.com/ton-connect/sdk/commit/43a96efb70b4d61b5d2874c00b3313e5bfab0b76))
- **ui:** mobile buttons animation fixes. Tab bar elements cursor fixed. Body scroll disabling when
  modal opened improved
  ([62c3f5e](https://github.com/ton-connect/sdk/commit/62c3f5e26b8b348e4345d681be8986303500b8a8))
- **ui:** mobile modal size fix
  ([d325fc8](https://github.com/ton-connect/sdk/commit/d325fc8c83c648e069d338fa50e3c709fc0374d5))
- **ui:** mobile safari styles fixes
  ([bbf4159](https://github.com/ton-connect/sdk/commit/bbf415981d1472e2fb719f48fae83222bf9c3381))
- **ui:** new UI fixes: QR code, buttons-links, body scroll disable when modal is opened, styles
  encapsulation
  ([817c9b9](https://github.com/ton-connect/sdk/commit/817c9b94bcd0d19613032bf897cada29805146fc))
- **ui:** qr code image size made eq constant. img tags replaced with the Image component
  ([dac5975](https://github.com/ton-connect/sdk/commit/dac5975b25f101cc03206050b1e18c1a824902e9))
- **ui:** qr code style fixes. Copy button animation improved
  ([5aa222f](https://github.com/ton-connect/sdk/commit/5aa222f12d8691bf8012165d9e8c3e2b941fa7bb))
- **ui:** set universal links to be opened in a new window for mobile devices
  ([0aae575](https://github.com/ton-connect/sdk/commit/0aae575beba603f45ae9821afda76b78fb7a74c9))
- **ui:** ssr compatibility fixes
  ([9810a40](https://github.com/ton-connect/sdk/commit/9810a40d6650e318d5495f51cb01e39d9fd7d480))
- **ui:** text cursor set to default. QR code size fix. Buttons border-radius fix
  ([401ab81](https://github.com/ton-connect/sdk/commit/401ab813843a0fd2791e7b359ef15a163fb76bc3))
- **ui:** ton icon position fix. Images drag disabled. Actions notification and modals layout
  improved
  ([86f6e87](https://github.com/ton-connect/sdk/commit/86f6e87532e43a6fc145de4303b577fbc1b409ff))
- **ui:** tonConnectUI.connector access modifier set to public
  ([50c771e](https://github.com/ton-connect/sdk/commit/50c771e543b17864ccf7aa66b17444f3bd3b5b42))
- **ui:** translation key changed. H1 style in the wallet's QR modal improved
  ([8911108](https://github.com/ton-connect/sdk/commit/89111081a006973f52505dfc84044f748543a6df))
- **ui:** ui fixes: info buttons, translations
  ([953b069](https://github.com/ton-connect/sdk/commit/953b069adde50a47f748de4e7da852b8a4bb9016))
- **ui:** UMD build minification enabled
  ([c39b4e3](https://github.com/ton-connect/sdk/commit/c39b4e357cc84d0a62bd1a87d2877b439d0ab56c))
- **ui:** wallets list configuration redesigned
  ([4dcc685](https://github.com/ton-connect/sdk/commit/4dcc68524a763f24f75f807f3572f5a321d0c5f9))
- **ui:** wallets list source customization removed. Images preloading added
  ([dca142d](https://github.com/ton-connect/sdk/commit/dca142d77606e620b6f08315d7dbe2d847d44921))

## [0.0.17](https://github.com/ton-connect/sdk/compare/ui-0.0.16...ui-0.0.17) (2023-01-30)

### Bug Fixes

- **ui:** "action canceled" icon redesigned so that it does not confuse users
  ([17cf7d8](https://github.com/ton-connect/sdk/commit/17cf7d8e585f53df4458778aeffa524615b11988))
- **ui:** last event notification is duplicated on wallet reconnect bug fixed
  ([ee82650](https://github.com/ton-connect/sdk/commit/ee82650e455c83d3986f1c0671959e2fade6583f))

## [0.0.16](https://github.com/ton-connect/sdk/compare/ui-0.0.15...ui-0.0.16) (2023-01-26)

### Bug Fixes

- **ui:** return strategy added
  ([d195743](https://github.com/ton-connect/sdk/commit/d195743e56649203082ed4cb3bb750298bc48954))

## [0.0.15](https://github.com/ton-connect/sdk/compare/ui-0.0.14...ui-0.0.15) (2023-01-23)

### Bug Fixes

- **ui:** ssr compatibility added
  ([58e78c2](https://github.com/ton-connect/sdk/commit/58e78c2c5720afce8ca1d83f30c6983ee62e8627))

## [0.0.14](https://github.com/ton-connect/sdk/compare/ui-0.0.13...ui-0.0.14) (2023-01-18)

### Bug Fixes

- **ui:** ton proof was being applied in embedded wallet browser
  ([06b44cf](https://github.com/ton-connect/sdk/commit/06b44cfc021649f85261c2e8a10c73b8f337f994))

## [0.0.13](https://github.com/ton-connect/sdk/compare/ui-0.0.12...ui-0.0.13) (2023-01-18)

### Bug Fixes

- **ui:** `tonConnectUI.connectionRestored` promise added. Connect button loader added while
  restoring connection
  ([ceae466](https://github.com/ton-connect/sdk/commit/ceae4660780753ba7773ef4fe1b52ab21a6bd4f0))
- **ui:** text subhead color removed. Constant white color applied to icons
  ([bbba7c4](https://github.com/ton-connect/sdk/commit/bbba7c4be85ce9a7f83eb1eb5cfb531863064b1e))
- **ui:** universal link desktop redirecting fix. Property 'openMethod' = 'qrcode' |
  'universal-link' is now available in the ConnectedWallet interface
  ([3ed66ec](https://github.com/ton-connect/sdk/commit/3ed66ec0e5ce43527d560002fee3b86ed71ca2f3))

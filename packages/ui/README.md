# TON Connect UI

TonConnect UI is a UI kit for TonConnect SDK. Use it to connect your app to TON wallets via TonConnect protocol.

If you use React for your dapp, take a look at [TonConnect UI React kit](https://github.com/ton-connect/sdk/tree/main/packages/ui-react).

If you want to use TonConnect on the server side, you should use the [TonConnect SDK](https://github.com/ton-connect/sdk/tree/main/packages/sdk).

You can find more details and the protocol specification in the [docs](https://docs.ton.org/develop/dapps/ton-connect/overview).

---

[Latest API documentation](https://docs.ton.org/applications/ton-connect/api-reference/ui)

# Getting started

## Installation with cdn
Add the script to your HTML file:
```html
<script src="https://unpkg.com/@tonconnect/ui@latest/dist/tonconnect-ui.min.js"></script>
```

ℹ️ If you don't want auto-update the library, pass concrete version instead of `latest`, e.g.
```html
<script src="https://unpkg.com/@tonconnect/ui@5.0.0/dist/tonconnect-ui.min.js"></script>
```

You can find `TonConnectUI` in global variable `TON_CONNECT_UI`, e.g.
```html
<script>
    const tonConnectUI = new TON_CONNECT_UI.TonConnectUI({
        manifestUrl: 'https://<YOUR_APP_URL>/tonconnect-manifest.json',
        buttonRootId: '<YOUR_CONNECT_BUTTON_ANCHOR_ID>'
    });
</script>
```


## Installation with npm
`npm i @tonconnect/ui`

> `@tonconnect/ui` depends on an exact `@tonconnect/sdk` version, and `@tonconnect/ui-react` on an exact `@tonconnect/ui` version. If your app also depends on `@tonconnect/sdk` directly, keep it at the version your `@tonconnect/ui` pins, so that `npm ls @tonconnect/sdk` shows a single copy. With two copies installed, `instanceof` checks with error classes from one copy fail for errors thrown by the other.

# Usage

## Create TonConnectUI instance
```ts
import { TonConnectUI } from '@tonconnect/ui'

const tonConnectUI = new TonConnectUI({
    manifestUrl: 'https://<YOUR_APP_URL>/tonconnect-manifest.json',
    buttonRootId: '<YOUR_CONNECT_BUTTON_ANCHOR_ID>'
});
```

You can also specify required wallet features to filter wallets that will be shown in the connect wallet modal:

```ts
import { TonConnectUI } from '@tonconnect/ui'

const tonConnectUI = new TonConnectUI({
    manifestUrl: 'https://<YOUR_APP_URL>/tonconnect-manifest.json',
    buttonRootId: '<YOUR_CONNECT_BUTTON_ANCHOR_ID>',
    walletsRequiredFeatures: {
        sendTransaction: {
            minMessages: 2, // Wallet must support at least 2 messages
            extraCurrencyRequired: true // Wallet must support extra currency
        }
    }
});
```

This will filter out wallets that don't support sending multiple messages or don't support extra currencies.

You can also specify preferred wallet features to prioritize wallets that support them in the connect wallet modal. These wallets will be shown first in the list, but others will still be available:

```ts
import { TonConnectUI } from '@tonconnect/ui'

const tonConnectUI = new TonConnectUI({
    manifestUrl: 'https://<YOUR_APP_URL>/tonconnect-manifest.json',
    buttonRootId: '<YOUR_CONNECT_BUTTON_ANCHOR_ID>',
    walletsPreferredFeatures: {
        sendTransaction: {
            minMessages: 2,
            extraCurrencyRequired: true
        }
    }
});
```

This will highlight wallets that support sending multiple messages and extra currencies, but won’t hide those that don’t. Use this to gently recommend more feature-rich wallets without excluding others.

### Analytics

You can configure analytics collection when creating TonConnectUI:

```ts
const tonConnectUI = new TonConnectUI({
    manifestUrl: 'https://<YOUR_APP_URL>/tonconnect-manifest.json',
    analytics: { mode: 'off' } // or 'telemetry' (default), 'full'
});
```

**Analytics modes:**

| Mode                    | Description                                                |
|-------------------------|------------------------------------------------------------|
| **off**                 | Analytics turned off. No events are collected or sent.     |
| **telemetry** (default) | Analytics used for technical research and issue debugging. |
| **full**                | Full analytics events.                                     |

`analytics.url` sets the endpoint events are sent to (default `https://analytics.ton.org/events`), e.g. `analytics: { mode: 'full', url: 'http://localhost:8080/events' }` to inspect them with a local collector.

See all available options:

[TonConnectUiOptionsWithManifest](https://docs.ton.org/applications/ton-connect/api-reference/ui)

[TonConnectUiOptionsWithConnector](https://docs.ton.org/applications/ton-connect/api-reference/ui)

## Change options if needed 
```ts
tonConnectUI.uiOptions = {
    language: 'ru',
    uiPreferences: {
        theme: THEME.DARK
    }
};
```

UI element will be rerendered after assignation. You should pass only options that you want to change.
Passed options will be merged with current UI options. Note, that you have to pass object to `tonConnectUI.uiOptions` to keep reactivity.

DON'T do this:
```ts
/* WRONG, WILL NOT WORK */ tonConnectUI.uiOptions.language = 'ru'; 
```

[See all available options](https://docs.ton.org/applications/ton-connect/api-reference/ui)

## Fetch wallets list
```ts
const walletsList = await tonConnectUI.getWallets();

/* walletsList is 
{
    name: string;
    imageUrl: string;
    tondns?: string;
    aboutUrl: string;
    universalLink?: string;
    deepLink?: string;
    bridgeUrl?: string;
    jsBridgeKey?: string;
    injected?: boolean; // true if this wallet is injected to the webpage
    embedded?: boolean; // true if the dapp is opened inside this wallet's browser
    ui?: Record<string, unknown>; // presentation hints from the wallets registry
    rank?: number; // 1-based place the wallets registry prefers for this wallet in wallet pickers
}[] 
 */
```

or

```ts
const walletsList = await TonConnectUI.getWallets();
```

## Open connect modal
"TonConnect UI connect button" (which is added at `buttonRootId`) automatically handles clicks and calls connect.
But you are still able to open "connect modal" programmatically, e.g. after click on your custom connect button.

```ts
await tonConnectUI.openModal();
```

This method opens the modal window and returns a promise that resolves after the modal window is opened.

If there is an error while modal opening, `TonConnectUIError` or `TonConnectError` will be thrown depends on situation.

## Close connect modal

```ts
tonConnectUI.closeModal();
```

This method closes the modal window.

## Get current modal state

This getter returns the current state of the modal window. The state will be an object with `status` and `closeReason` properties. The `status` can be either 'opened' or 'closed'. If the modal is closed, you can check the `closeReason` to find out the reason of closing.

```ts
const currentModalState = tonConnectUI.modalState;
```

## Subscribe to the modal window state changes
To subscribe to the changes of the modal window state, you can use the `onModalStateChange` method. It returns a function which has to be called to unsubscribe.

```js
const unsubscribeModal = tonConnectUI.onModalStateChange(
    (state: WalletsModalState) => {
        // update state/reactive variables to show updates in the ui
        // state.status will be 'opened' or 'closed'
        // if state.status is 'closed', you can check state.closeReason to find out the reason
    }
);
```

Call `unsubscribeModal()` later to save resources when you don't need to listen for updates anymore.

## Wallets Modal Control

The `tonConnectUI` provides methods for managing the modal window, such as `openModal()`, `closeModal()` and other, which are designed for ease of use and cover most use cases.

```typescript
const { modal } = tonConnectUI;

// Open and close the modal
await modal.open();
modal.close();

// Get the current modal state
const currentState = modal.state;

// Subscribe and unsubscribe to modal state changes
const unsubscribe = modal.onStateChange(state => { /* ... */ });
unsubscribe();
```

While `tonConnectUI` internally delegates these calls to the `modal`, it is recommended to use the `tonConnectUI` methods for a more straightforward and consistent experience. The `modal` is exposed in case you need direct access to the modal window's state and behavior, but this should generally be avoided unless necessary.

## Open specific wallet

> The methods described in this section are marked as experimental and are subject to change in future releases.

To open a modal window for a specific wallet, use the `openSingleWalletModal()` method. This method accepts the wallet `app_name` as a parameter (please refer to the [wallets-list.json](https://config.ton.org/wallets-v2.json)) and opens the corresponding wallet modal. It returns a promise that resolves after the modal window is successfully opened.

```typescript
await tonConnectUI.openSingleWalletModal('wallet_identifier');
````

To close the currently open specific wallet modal, use the `closeSingleWalletModal()` method:

```typescript
tonConnectUI.closeSingleWalletModal();
```

To subscribe to the state changes of the specific wallet modal, use the `onSingleWalletModalStateChange((state) => {})` method. It accepts a callback function that will be called with the current modal state.

```typescript
const unsubscribe = tonConnectUI.onSingleWalletModalStateChange((state) => {
    console.log('Modal state changed:', state);
});

// Call `unsubscribe` when you want to stop listening to the state changes
unsubscribe();
````

To get the current state of the specific wallet modal window, use the `singleWalletModalState` property:

```typescript
const currentState = tonConnectUI.singleWalletModalState;
console.log('Current modal state:', currentState);
```

## Get current connected Wallet and WalletInfo
You can use special getters to read current connection state. Note that this getter only represents current value, so they are not reactive. 
To react and handle wallet changes use `onStatusChange` method.

```ts
const currentWallet = tonConnectUI.wallet;
const currentWalletInfo = tonConnectUI.walletInfo;
const currentAccount = tonConnectUI.account;
const currentIsConnectedStatus = tonConnectUI.connected;
```

## Subscribe to the connection status changes

To subscribe to the changes of the connection status, you can use the `onStatusChange` method. It returns a function which has to be called to unsubscribe.

```ts
const unsubscribe = tonConnectUI.onStatusChange(
    walletAndwalletInfo => {
        // update state/reactive variables to show updates in the ui
    } 
);
```

Call `unsubscribe()` later to save resources when you don't need to listen for updates anymore.

## Disconnect wallet
Call to disconnect the wallet.

```ts
await tonConnectUI.disconnect();
```

## Send transaction
Wallet must be connected when you call `sendTransaction`. Otherwise, an error will be thrown.

```ts
const transaction = {
    validUntil: Math.floor(Date.now() / 1000) + 60, // 60 sec
    messages: [
        {
            address: "EQBBJBB3HagsujBqVfqeDUPJ0kXjgTPLWPFFffuNXNiJL0aA",
            amount: "20000000",
         // stateInit: "base64bocblahblahblah==" // just for instance. Replace with your transaction initState or remove
        },
        {
            address: "EQDmnxDMhId6v1Ofg_h5KR5coWlFG6e86Ro3pc7Tq4CA0-Jn",
            amount: "60000000",
         // payload: "base64bocblahblahblah==" // just for instance. Replace with your transaction payload or remove
        }
    ]
};

// you can also include extra currencies in your transaction
const transactionWithExtraCurrency = {
    validUntil: Math.floor(Date.now() / 1000) + 60,
    messages: [
        {
            address: "EQBBJBB3HagsujBqVfqeDUPJ0kXjgTPLWPFFffuNXNiJL0aA",
            // Specify the extra currency
            extraCurrency: {
                100: "10000000"
            }
        }
    ]
};

try {
    const result = await tonConnectUI.sendTransaction(transaction);

    // you can use signed boc to find the transaction 
    const someTxData = await myAppExplorerService.getTransaction(result.boc);
    alert('Transaction was sent successfully', someTxData);
} catch (e) {
    console.error(e);
}
```

### Error handling

Wallet errors are thrown as typed SDK errors, which `@tonconnect/ui` re-exports, e.g. `UserRejectsError` when the user declines the request. This also applies to an injected wallet that rejects the request with a known error code instead of answering with an error response. `TonConnectUIError` is thrown for UI-side failures, such as no connected wallet or a closed modal. All of them extend `TonConnectError`, and `error.name` is the class name.

```ts
import { UserRejectsError } from '@tonconnect/ui';

try {
    await tonConnectUI.sendTransaction(transaction);
} catch (e) {
    if (e instanceof UserRejectsError) {
        // the user declined the transaction in the wallet
    }
}
```

See [Error handling](https://github.com/ton-connect/sdk/tree/main/packages/sdk#error-handling) in the SDK README for the wallet error codes and `walletError`.

### Trace ID for analytics

You can pass a custom trace ID to track the transaction through your analytics:

```ts
const result = await tonConnectUI.sendTransaction(transaction, {
    traceId: '019a2a92-a884-7cfc-b1bc-caab18644b6f' // optional, UUIDv7 auto-generated if not provided
});

console.log(result.traceId); // use this ID to correlate with analytics events
```

`sendTransaction` will automatically render informational modals and notifications. You can change its behavior:

```ts
const result = await tonConnectUI.sendTransaction(defaultTx, {
    modals: ['before', 'success', 'error'],
    notifications: ['before', 'success', 'error']
});
```

Default configuration is: 
```ts
const defaultBehavior = {
    modals: ['before'],
    notifications: ['before', 'success', 'error']
}
```

You can also modify this behavior for all actions calls using `uiOptions` setter:
```ts
tonConnectUI.uiOptions = {
        actionsConfiguration: {
            modals: ['before', 'success', 'error'],
            notifications: ['before', 'success', 'error']
        }
    };
```

### Structured items

Instead of raw `messages`, you can describe **what** to do — transfer TON, a jetton, or an NFT — and let the wallet build the message body (BoC) for you. Pass `items` instead of `messages`; the two are mutually exclusive in a single request.

```ts
import { comment } from '@ton/ton';

await tonConnectUI.sendTransaction({
    validUntil: Math.floor(Date.now() / 1000) + 600,
    network: '-239', // CHAIN.MAINNET; '-3' for testnet
    items: [
        // Native TON transfer
        {
            type: 'ton',
            address: 'EQD4oN...wz7A',
            amount: '5000000',
            payload: comment('Hello, world!') // optional, base64 BoC
        },
        // Jetton (TEP-74) transfer — the wallet resolves the user's jetton wallet
        // and builds the transfer body
        {
            type: 'jetton',
            master: 'EQCxE6...Id_sDs',  // jetton master address
            amount: '1000000',          // amount in jetton elementary units
            destination: 'EQD4oN...wz7A'
        },
        // NFT (TEP-62) transfer
        {
            type: 'nft',
            nftAddress: 'EQAcoW...qD8qM3T',
            newOwner: 'EQD4oN...wz7A'
        }
    ]
});
```

Structured items work only with wallets that advertise the matching `SendTransaction.itemTypes`. Restrict the wallet picker with `walletsRequiredFeatures` so only supporting wallets are shown:

```ts
const tonConnectUI = new TonConnectUI({
    manifestUrl: 'https://<YOUR_APP_URL>/tonconnect-manifest.json',
    walletsRequiredFeatures: {
        sendTransaction: { itemTypes: ['ton', 'jetton', 'nft'] }
    }
});
```

`items` are also accepted by [`signMessage`](#sign-and-relay-a-message-gasless). See [`StructuredItem`](https://docs.ton.org/applications/ton-connect/api-reference/sdk) for the full field reference.

## Sign data

Sign arbitrary data with the user's wallet. The wallet will display the data to the user for confirmation before signing. Wallet must be connected when you call `signData`, otherwise an error will be thrown.

### Data Types

You can sign three types of data. Choose the right format based on your use case:

- **Text** - Use for human-readable text that users should see and understand
- **Cell** - Use for TON Blockchain data that should be used in smart contracts (wallet may show unknown content warning)  
- **Binary** - For other arbitrary data (least preferred due to security warnings)

#### Text Format

Use when you need to sign human-readable text. The wallet displays the text to the user.

**Parameters:**
- `type` (string, required): Must be `"text"`
- `text` (string, required): UTF-8 text to sign
- `network` (string, optional): `"-239"` for mainnet, `"-3"` for testnet
- `from` (string, optional): Signer address in raw format `"0:<hex>"`

```ts
const textData = {
    type: "text",
    text: "Confirm new 2fa number:\n+1 234 567 8901",
    network: "-239", // MAINNET = '-239', TESTNET = '-3'
    from: "0:348bcf827469c5fc38541c77fdd91d4e347eac200f6f2d9fd62dc08885f0415f"
};

try {
    const result = await tonConnectUI.signData(textData);
    console.log('Signed:', result);
} catch (e) {
    console.error('Error:', e);
}
```

You can also pass a trace ID to correlate with analytics:

```ts
const result = await tonConnectUI.signData(textData, {
    traceId: '019a2a92-a884-7cfc-b1bc-caab18644b6f' // optional, UUIDv7 auto-generated if not provided
});

console.log(result.traceId); // use this ID to correlate with analytics events
```

#### Binary Format

Use for arbitrary binary data. The wallet shows a warning about unknown content.

**Parameters:**
- `type` (string, required): Must be `"binary"`
- `bytes` (string, required): Base64 encoded binary data (not url-safe)
- `network` (string, optional): `"-239"` for mainnet, `"-3"` for testnet
- `from` (string, optional): Signer address in raw format `"0:<hex>"`

```ts
const binaryData = {
    type: "binary",
    bytes: "1Z/SGh+3HFMKlVHSkN91DpcCzT4C5jzHT3sA/24C5A==",
    network: "-239", // MAINNET = '-239', TESTNET = '-3'
    from: "0:348bcf827469c5fc38541c77fdd91d4e347eac200f6f2d9fd62dc08885f0415f"
};

try {
    const result = await tonConnectUI.signData(binaryData);
    console.log('Signed:', result);
} catch (e) {
    console.error('Error:', e);
}
```

#### Cell Format

Use for TON Blockchain data with TL-B schema. The wallet can parse and display the content if the schema is valid.

**Parameters:**
- `type` (string, required): Must be `"cell"`
- `schema` (string, required): TL-B schema of the cell payload
- `cell` (string, required): Base64 encoded BoC (not url-safe) with single-root cell
- `network` (string, optional): `"-239"` for mainnet, `"-3"` for testnet
- `from` (string, optional): Signer address in raw format `"0:<hex>"`

```ts
const cellData = {
    type: "cell",
    schema: "transfer#0f8a7ea5 query_id:uint64 amount:(VarUInteger 16) destination:MsgAddress response_destination:MsgAddress custom_payload:(Maybe ^Cell) forward_ton_amount:(VarUInteger 16) forward_payload:(Either Cell ^Cell) = InternalMsgBody;",
    cell: "te6ccgEBAQEAVwAAqg+KfqVUbeTvKqB4h0AcnDgIAZucsOi6TLrfP6FcuPKEeTI6oB3fF/NBjyqtdov/KtutACCLqvfmyV9kH+Pyo5lcsrJzJDzjBJK6fd+ZnbFQe4+XggI=",
    network: "-239", // MAINNET = '-239', TESTNET = '-3'
    from: "0:348bcf827469c5fc38541c77fdd91d4e347eac200f6f2d9fd62dc08885f0415f"
};

try {
    const result = await tonConnectUI.signData(cellData);
    console.log('Signed:', result);
} catch (e) {
    console.error('Error:', e);
}
```

### Response

All signData calls return the same response structure:

```ts
interface SignDataResult {
    signature: string; // Base64 encoded signature
    address: string;   // Wallet address in raw format
    timestamp: number; // UNIX timestamp in seconds (UTC)
    domain: string;    // App domain name 
    payload: object;   // Original payload from the request
}
```

### Signature Verification

After receiving the signed data, you need to verify the signature to ensure it's authentic and was signed by the claimed wallet address.

**For backend verification:** See [TypeScript verification example](https://github.com/ton-connect/demo-dapp-with-react-ui/blob/master/src/server/services/sign-data-service.ts#L32-L109) showing how to verify signatures on your server.

**For smart contract verification:** See [FunC verification example](https://github.com/p0lunin/sign-data-contract-verify-example/blob/master/contracts/sign_data_example.fc) showing how to verify signatures in TON smart contracts.

**For complete technical details:** See the [Sign Data specification](https://github.com/ton-blockchain/ton-connect/blob/main/requests-responses.md#sign-data) for full signature verification requirements.

## Sign and relay a message (gasless)

`signMessage` asks the wallet to sign an internal message **without broadcasting it**. You get back a signed BoC that your dApp (or a relayer) submits to the network — typically to pay gas in a jetton instead of TON. Currently supported by Wallet V5 and other wallets that advertise the `SignMessage` feature.

The request payload has the same shape as `sendTransaction` — both raw `messages` and structured [`items`](#structured-items) are accepted. Wallet must be connected when you call `signMessage`, otherwise an error will be thrown.

```ts
const result = await tonConnectUI.signMessage({
    validUntil: Math.floor(Date.now() / 1000) + 300,
    network: '-239', // mainnet; '-3' for testnet
    messages: [
        {
            address: 'Ef8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAU',
            amount: '5000000',   // nanoTON
            payload: bodyBoc,    // optional, base64
            stateInit: initBoc   // optional, base64
        }
    ]
});

const signedBoc = result.internalBoc; // base64 signed internal message
const traceId = result.traceId;       // request correlation ID for logs/analytics
```

The response shape:

```ts
type SignMessageResult = {
    internalBoc: string; // base64 signed internal message BoC
    traceId?: string;    // correlates the request across UI events and the bridge
};
```

Wrap `internalBoc` in an external message and submit it through a relayer (for example the [TonAPI gasless API](https://docs.tonconsole.com/tonapi/rest-api/gasless)). To restrict the picker to wallets that support `signMessage`, set `walletsRequiredFeatures: { signMessage: { minMessages: 1 } }`.

| | `sendTransaction` | `signMessage` |
| ------------------ | -------------------------------- | ------------------------------------------- |
| Wallet broadcasts  | Yes                              | No                                          |
| Wallet deducts gas | Yes                              | No                                          |
| Result             | BoC of the broadcast transaction | `{ internalBoc }` — signed internal message |
| Use case           | Standard transfer                | Gasless / sponsored / custom relayer        |

See the [`signMessage` how-to](https://docs.ton.org/applications/ton-connect/how-to/sign-message-gasless) for the full gasless jetton-transfer recipe.

## Connect and act in one tap (embedded requests)

An *embedded request* packs an action — `sendTransaction`, `signMessage` or `signData` — into the wallet's connect URL, so a compatible wallet shows the connect approval and the action on one screen and returns the signed result together with the connect response. This removes the second round-trip on mobile.

```ts
const r = await tonConnectUI.sendTransaction(tx, { enableEmbeddedRequest: true });

if (r.hasResponse) {
    // The wallet signed — `r.response` is the regular SendTransactionResponse.
    const someTxData = await myAppExplorerService.getTransaction(r.response.boc);
} else {
    // The request was folded into the connect URL, but no signed result came back.
    // The wallet MAY have already processed it — do NOT retry silently.
    // Render a Retry button and, ideally, verify on-chain before re-submitting.
}
```

The envelope type:

```ts
type EmbeddedTResponse<TResponse> =
    | { hasResponse: true;  response: TResponse }
    | { hasResponse: false; connectResult: { dispatched: boolean } };
```

The same flag works on `signData` and `signMessage`. When the wallet is already connected, the SDK runs the normal bridge flow and still wraps the result in `{ hasResponse: true, response }`, so your code keeps one branch.

### When the SDK embeds vs falls back

The SDK folds the request into the connect URL only when all of the following hold:

1. The wallet is not yet connected.
2. `enableEmbeddedRequest: true` is set on the call.
3. The user picks a wallet whose `DeviceInfo.features` lists `EmbeddedRequest`.
4. The encoded URL fits within the SDK's URL length budget.

If any condition fails the SDK opens the wallet without the embedded request and returns `{ hasResponse: false, connectResult: { dispatched: false } }`. To hide wallets that don't support the feature, require it on the picker:

```ts
const tonConnectUI = new TonConnectUI({
    manifestUrl: 'https://<YOUR_APP_URL>/tonconnect-manifest.json',
    walletsRequiredFeatures: { embeddedRequest: {} }
});
```

### Retry rules

> **Do not retry inside the same async flow.** When `dispatched: true`, the wallet may already have processed the request — verify on-chain or in your backend before re-prompting.

Treat `hasResponse: false` as a UI state, not an exception: store `dispatched` somewhere the UI can read it, render an explicit **Retry** button, and let the user click it. The retry calls the same method with the flag still set — the wallet is connected by then, so the SDK takes the bridge path and returns `{ hasResponse: true, response }`.

See the [embedded request how-to](https://docs.ton.org/applications/ton-connect/how-to/embedded-request) for the full behavior matrix and retry patterns.

## Universal links redirecting issues (IOS)
Some operating systems, and especially iOS, have restrictions related to universal link usage. 
For instance, if you try to open a universal link on an iOS device via `window.open`, you can face the following problem:
the mobile browser won't redirect the user to the wallet app and will open the fallback tab instead. 
That's because universal links can only be opened synchronously after a user's action in the browser (button click/...). 
This means that you either can't perform any asynchronous requests after the user clicks an action button in your dapp, either you can't redirect the user to the connected wallet on some devices.

So, by default, if the user's operating system is iOS, they won't be automatically redirected to the wallet after the dapp calls `tonConnectUI.sendTransaction`. 
You can change this behavior using the skipRedirectToWallet option:

```ts
const result = await tonConnectUI.sendTransaction(defaultTx, {
    modals: ['before', 'success', 'error'],
    notifications: ['before', 'success', 'error'],
    skipRedirectToWallet: 'ios' //'ios' (default), or 'never', or 'always'
});
```

<details>
<summary>You can set it globally with `uiOptions` setter, and it will be applied for all actions (send transaction/...).</summary>

```ts
tonConnectUI.uiOptions = {
        actionsConfiguration: {
            skipRedirectToWallet: 'ios'
        }
    };
```

</details>

<details>
<summary>You should use the option `'never'` if there are no any async calls in the action button's click handler before `tonConnectUI.sendTransaction` call</summary>

```ts
// use skipRedirectToWallet: 'never' for better UX
const onClick = async ()  => {
    const txBody = packTxBodySynchrone();
    tonConnectUI.sendTransaction(txBody, { skipRedirectToWallet: 'never' });

    const myApiResponse = await notifyBackend();
    //...
}
```

```ts
// DON'T use skipRedirectToWallet: 'never', you should use skipRedirectToWallet: 'ios' 
const onClick = async ()  => {
    const myApiResponse = await notifyBackend();
    
    const txBody = packTxBodySynchrone();
    tonConnectUI.sendTransaction(txBody, { skipRedirectToWallet: 'ios' });
    //...
}
```
</details>

## Add the return strategy

Return strategy (optional) specifies return strategy for the deeplink when user signs/declines the request.

'back' (default) means return to the app which initialized deeplink jump (e.g. browser, native app, ...),
'none' means no jumps after user action;
a URL: wallet will open this URL after completing the user's action. Note, that you shouldn't pass your app's URL if it is a webpage. This option should be used for native apps to work around possible OS-specific issues with 'back' option.

You can set it globally with `uiOptions` setter, and it will be applied for connect request and all subsequent actions (send transaction/...).

```ts
tonConnectUI.uiOptions = {
        actionsConfiguration: {
            returnStrategy: 'none'
        }
    };
```

Or you can set it directly when you send a transaction (will be applied only for this transaction request)
```ts
const result = await tonConnectUI.sendTransaction(defaultTx, {
    returnStrategy: '<protocol>://<your_return_url>' // Note, that you shouldn't pass your app's URL if it is a webpage.
     // This option should be used for native apps to work around possible OS-specific issues with 'back' option.
});
```

## Use inside TMA (Telegram Mini Apps)
TonConnect UI will work in TMA in the same way as in a regular website!
Basically, no changes are required from the dApp's developers. The only thing you have to set is a dynamic return strategy.

Currently, it is impossible for TMA-wallets to redirect back to previous opened TMA-dApp like native wallet-apps do.
It means, that you need to specify the return strategy as a link to your TMA that will be only applied if the dApp is opened in TMA mode.

```ts
tonConnectUI.uiOptions = {
    actionsConfiguration: {
        twaReturnUrl: 'https://t.me/durov'
    }
};
```

In other words, TonConnect UI will automatically handle the return strategy based on the environment. **The following pseudo-code demonstrates the internal logic of TonConnect UI**:

> Please note that you **don't need to add this code to your dApp**. It's just an example of how TonConnect UI processes the return strategy internally.

```ts
let finalReturnStrategy;

// Determine if the provided link opens Telegram (using protocols tg:// or domain t.me).
if (isLinkToTelegram('https://example.com')) {
    // In the Telegram Mini Apps environment,
    if (isInTMA()) {
        // preference is given to 'twaReturnUrl',
        finalReturnStrategy = actionsConfiguration.twaReturnUrl;

        // but if it's not set, fallback to 'returnStrategy'.
        if (!finalReturnStrategy) {
            finalReturnStrategy = actionsConfiguration.returnStrategy;
        }
    }
    // If not in a TMA environment,
    else {
        // the return strategy is set to 'none'.
        finalReturnStrategy = 'none';
    }
}
// When the link does not open Telegram,
else {
    // use the predefined 'returnStrategy'.
    finalReturnStrategy = actionsConfiguration.returnStrategy;
}

// Now, 'finalReturnStrategy' contains the correct strategy based on the link's destination and the dApp's environment.
```

## Detect end of the connection restoring process
Before restoring previous connected wallet TonConnect has to set up SSE connection with bridge, so you have to wait a little while connection restoring.
If you need to update your UI depending on if connection is restoring, you can use `tonConnectUI.connectionRestored` promise.

Promise that resolves after end of th connection restoring process (promise will fire after `onStatusChange`, so you can get actual information about wallet and session after when promise resolved).
Resolved value `true`/`false` indicates if the session was restored successfully.


```ts
tonConnectUI.connectionRestored.then(restored => {
    if (restored) {
        console.log(
            'Connection restored. Wallet:',
            JSON.stringify({
                ...tonConnectUI.wallet,
                ...tonConnectUI.walletInfo
            })
        );
    } else {
        console.log('Connection was not restored.');
    }
});
```

## UI customisation
TonConnect UI provides an interface that should be familiar and recognizable to the user when using various apps. 
However, the app developer can make changes to this interface to keep it consistent with the app interface.

### Customise UI using tonconnectUI.uiOptions
All such updates are reactive -- change `tonconnectUI.uiOptions` and changes will be applied immediately.  

[See all available options](https://docs.ton.org/applications/ton-connect/api-reference/ui)

#### Change border radius
There are three border-radius modes: `'m'`, `'s'` and `'none'`. Default is `'m'`. You can change it via tonconnectUI.uiOptions, or set on tonConnectUI creating:

```ts
/* Pass to the constructor */
const tonConnectUI = new TonConnectUI({
    manifestUrl: 'https://<YOUR_APP_URL>/tonconnect-manifest.json',
    uiPreferences: {
        borderRadius: 's'
    }
});


/* Or update dynamically */
tonConnectUI.uiOptions = {
        uiPreferences: {
            borderRadius: 's'
        }
    };
```

Note, that `uiOptions` is a setter which will merge new options with previous ones. So you doesn't need to merge it explicitly. Just pass changed options.
```ts
/* DON'T DO THIS. SEE DESCRIPTION ABOVE */
tonConnectUI.uiOptions = {
        ...previousUIOptions,
        uiPreferences: {
            borderRadius: 's'
        }
    };

/* Just pass changed property */
tonConnectUI.uiOptions = {
    uiPreferences: {
        borderRadius: 's'
    }
};
```

#### Change theme
You can set fixed theme: `'THEME.LIGHT'` or `'THEME.DARK'`, or use system theme. Default theme is system.

```ts
import { THEME } from '@tonconnect/ui';

tonConnectUI.uiOptions = {
        uiPreferences: {
            theme: THEME.DARK
        }
    };
```

You also can set `'SYSTEM'` theme:
```ts
tonConnectUI.uiOptions = {
        uiPreferences: {
            theme: 'SYSTEM'
        }
    };
```

You can set theme in the constructor if needed:
```ts
import { THEME } from '@tonconnect/ui';

const tonConnectUI = new TonConnectUI({
    manifestUrl: 'https://<YOUR_APP_URL>/tonconnect-manifest.json',
    uiPreferences: {
        theme: THEME.DARK
    }
});
```

#### Change colors scheme
You can redefine all colors scheme for each theme or change some colors. Just pass colors that you want to change.

```ts
tonConnectUI.uiOptions = {
        uiPreferences: {
            colorsSet: {
                [THEME.DARK]: {
                    connectButton: {
                        background: '#29CC6A'
                    }
                }
            }
        }
    };
```

You can change colors for both themes at the same time:

```ts
tonConnectUI.uiOptions = {
        uiPreferences: {
            colorsSet: {
                [THEME.DARK]: {
                    connectButton: {
                        background: '#29CC6A'
                    }
                },
                [THEME.LIGHT]: {
                    text: {
                        primary: '#FF0000'
                    }
                }
            }
        }
    };

```

You can set colors scheme in the constructor if needed:
```ts
import { THEME } from '@tonconnect/ui';

const tonConnectUI = new TonConnectUI({
    manifestUrl: 'https://<YOUR_APP_URL>/tonconnect-manifest.json',
    uiPreferences: {
        colorsSet: {
            [THEME.DARK]: {
                connectButton: {
                    background: '#29CC6A'
                }
            }
        }
    }
});
```

[See all available options](https://docs.ton.org/applications/ton-connect/api-reference/ui)

#### Show Gram Wallet as a separate button
On the mobile wallets screen, Gram Wallet is listed in the wallets row like any other wallet. Set `withSecondaryButton` to show it as its own button under "Connect Telegram" instead. Default is `false`.

```ts
tonConnectUI.uiOptions = {
        uiPreferences: {
            withSecondaryButton: true
        }
    };
```

#### Fold the wallets row away
Set `isCompact` to fold the wallets row of the wallets screen away behind an "Other wallets" button, which shows the icons of the first wallets of the row and unfolds it in place of the row heading. On mobile the row folds under the "Connect Telegram" button (and the Gram Wallet button, with `withSecondaryButton`), in place of the "Or choose another app:" heading; when neither button is shown, or no wallet is left for the row, the row is always shown. On desktop it folds under the QR code, in place of the "Available wallets" heading, and Telegram, when it supports the request, leaves the row for a "Connect Telegram" button above the toggle, as on mobile. That button opens Telegram (Telegram Desktop, where it is installed) right away, on the QR code's request, so no second QR screen follows and the QR code keeps working. The row starts folded each time the modal opens. Default is `false`.

```ts
tonConnectUI.uiOptions = {
        uiPreferences: {
            isCompact: true
        }
    };
```

#### Combine options
It is possible to change all required options at the same time:

```ts
tonConnectUI.uiOptions = {
        uiPreferences: {
            theme: THEME.DARK,
            borderRadius: 's',
            colorsSet: {
                [THEME.DARK]: {
                    connectButton: {
                        background: '#29CC6A'
                    }
                },
                [THEME.LIGHT]: {
                    text: {
                        primary: '#FF0000'
                    }
                }
            }
        }
    };
```


### Direct css customisation
It is not recommended to customise TonConnect UI elements via css as it may confuse the user when looking for known and familiar UI elements such as connect button/modals.
However, it is possible if needed. You can add css styles to the specified selectors of the UI element. See list of selectors in the table below:

UI components:

| Element                              | Selector                                            | Element description                                                                                                   |
|--------------------------------------|-----------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------|
| Connect wallet modal container       | `[data-tc-wallets-modal-container="true"]`          | Container of the modal window that opens when you click on the "connect wallet" button.                               |
| Mobile universal modal page content  | `[data-tc-wallets-modal-universal-mobile="true"]`   | Content of the general mobile modal page with horizontal list.                                                        |
| Desktop universal modal page content | `[data-tc-wallets-modal-universal-desktop="true"]`  | Content of the universal desktop modal page with QR.                                                                  |
| Mobile selected wallet's modal page  | `[data-tc-wallets-modal-connection-mobile="true"]`  | Content of the selected wallet's modal page on mobile.                                                                |
| Desktop selected wallet's modal page | `[data-tc-wallets-modal-connection-desktop="true"]` | Content of the selected wallet's modal page on desktop.                                                               |
| Wallets list modal page              | `[data-tc-wallets-modal-list="true"]`               | Content of the modal page with all available wallets list (desktop and mobile).                                       |
| Action modal container               | `[data-tc-actions-modal-container="true"]`          | Container of the modal window that opens when you call `sendTransaction` or other action.                             |
| Confirm transaction modal content    | `[data-tc-confirm-modal="true"]`                    | Content of the modal window asking for confirmation of the action in the wallet.                                      |
| "Transaction sent" modal content     | `[data-tc-transaction-sent-modal="true"]`           | Content of the modal window informing that the transaction was successfully sent.                                     |
| "Transaction canceled" modal content | `[data-tc-transaction-canceled-modal="true"]`       | Content of the modal window informing that the transaction was not sent.                                              |
| Confirm sign data modal              | `[data-tc-sign-data-confirm-modal="true"]`          | Content of the modal window asking for confirmation of the signing data in the wallet.                                |
| "Sign data canceled" moda l          | `[data-tc-notification-sign-data-cancelled="true"]` | Content of the modal window informing that the signing data was not confirmed.                                        |
| "Sign data error" modal              | `[data-tc-notification-sign-data-error="true"]`     | Content of the modal window informing that the signing data was not confirmed due to an error.                        |
| "Connect Wallet" button              | `[data-tc-connect-button="true"]`                   | "Connect Wallet" button element.                                                                                      |
| Wallet menu loading button           | `[data-tc-connect-button-loading="true"]`           | Button element which appears instead of "Connect Wallet" and dropdown menu buttons while restoring connection process |
| Wallet menu dropdown button          | `[data-tc-dropdown-button="true"]`                  | Wallet menu button -- host of the dropdown wallet menu (copy address/disconnect).                                     |
| Wallet menu dropdown container       | `[data-tc-dropdown-container="true"]`               | Container of the dropdown that opens when you click on the "wallet menu" button with ton address.                     |
| Wallet menu dropdown content         | `[data-tc-dropdown="true"]`                         | Content of the dropdown that opens when you click on the "wallet menu" button with ton address.                       |
| Notifications container              | `[data-tc-list-notifications="true"]`               | Container of the actions notifications.                                                                               |
| Notification confirm                 | `[data-tc-notification-confirm="true"]`             | Confirmation notification element.                                                                                    |
| Notification tx sent                 | `[data-tc-notification-tx-sent="true"]`             | Transaction sent notification element.                                                                                |
| Notification cancelled tx            | `[data-tc-notification-tx-cancelled="true"]`        | Cancelled transaction notification element.                                                                           |

---

Basic UI elements:

| Element                        | Selector                        |
|--------------------------------|---------------------------------|
| Button                         | `[data-tc-button="true"]`       |
| Icon-button                    | `[data-tc-icon-button="true"]`  |
| Modal window                   | `[data-tc-modal="true"]`        |
| Notification                   | `[data-tc-notification="true"]` |
| Tab bar                        | `[data-tc-tab-bar="true"]`      |
| H1                             | `[data-tc-h1="true"]`           |
| H2                             | `[data-tc-h2="true"]`           |
| H3                             | `[data-tc-h3="true"]`           |
| Text                           | `[data-tc-text="true"]`         |
| Wallet-item                    | `[data-tc-wallet-item="true"]`  |


## Customize the list of displayed wallets
You can customize the list of displayed wallets: change order, exclude wallets or add custom wallets.


### Extend wallets list
Pass custom wallets array to extend the wallets list. Passed wallets will be added to the end of the original wallets list.  
A custom wallet can take a `rank`, the 1-based place it asks for in the modal's wallet lists, like the wallets of the registry: `rank: 1` lists it first after the "Recent" and installed wallets, and wallets sharing a rank are shuffled each time the modal opens.

You can define custom wallet with `jsBridgeKey` (wallet = browser extension or there is a wallet dapp browser) or with `bridgeUrl` and `universalLink` pair (for http-connection compatible wallets), or pass all of these properties. 
```ts
import { UIWallet } from '@tonconnect/ui';

const customWallet: UIWallet = {
    name: '<CUSTOM_WALLET_NAME>',
    imageUrl: '<CUSTOM_WALLET_IMAGE_URL>',
    aboutUrl: '<CUSTOM_WALLET_ABOUT_URL>',
    jsBridgeKey: '<CUSTOM_WALLET_JS_BRIDGE_KEY>',
    bridgeUrl: '<CUSTOM_WALLET_HTTP_BRIDGE_URL>',
    universalLink: '<CUSTOM_WALLET_UNIVERSAL_LINK>'
};

tonConnectUI.uiOptions = {
    walletsListConfiguration: {
        includeWallets: [customWallet]
    }
}
```

### Exclude wallets
Pass `excludeWallets` with wallet `appName`s (or names, case-insensitive) to hide registry wallets from the picker. For example, hide the Telegram Money entry for accounts where Money is unavailable:
```ts
tonConnectUI.uiOptions = {
    walletsListConfiguration: {
        excludeWallets: ['telegram']
    }
}
```
Exclusion wins over an `includeWallets` entry of the same name, and does not disconnect or hide a wallet the user is already connected with.

## Add connect request parameters (ton_proof)
Use `tonConnectUI.setConnectRequestParameters` function to pass your connect request parameters.

This function takes one parameter:

Set state to 'loading' while you are waiting for the response from your backend. If user opens connect wallet modal at this moment, he will see a loader.
```ts
tonConnectUI.setConnectRequestParameters({
    state: 'loading'
});
```

or

Set state to 'ready' and define `tonProof` value. Passed parameter will be applied to the connect request (QR and universal link).
```ts
tonConnectUI.setConnectRequestParameters({
    state: 'ready',
    value: {
        tonProof: '<your-proof-payload>'
    }
});
```

or 

Remove loader if it was enabled via `state: 'loading'` (e.g. you received an error instead of a response from your backend). Connect request will be created without any additional parameters.
```ts
tonConnectUI.setConnectRequestParameters(null);
```


You can call `tonConnectUI.setConnectRequestParameters` multiple times if your tonProof payload has bounded lifetime (e.g. you can refresh connect request parameters every 10 minutes). 


```ts
// enable ui loader
tonConnectUI.setConnectRequestParameters({ state: 'loading' });

// fetch you tonProofPayload from the backend
const tonProofPayload: string | null = await fetchTonProofPayloadFromBackend();

if (!tonProofPayload) {
    // remove loader, connect request will be without any additional parameters
    tonConnectUI.setConnectRequestParameters(null);
} else {
    // add tonProof to the connect request
    tonConnectUI.setConnectRequestParameters({
        state: "ready",
        value: { tonProof: tonProofPayload }
    });
}

```


You can find `ton_proof` result in the `wallet` object when wallet will be connected:
```ts
tonConnectUI.onStatusChange(wallet => {
        if (wallet && wallet.connectItems?.tonProof && 'proof' in wallet.connectItems.tonProof) {
            checkProofInYourBackend(wallet.connectItems.tonProof.proof);
        }
    });
```

## Network selection

You can specify the desired network before connecting to a wallet using the `setConnectionNetwork()` method. If the wallet connects to a different network, the connection will be aborted with a `WalletWrongNetworkError`.

```ts
import { CHAIN } from '@tonconnect/ui';

// Set desired network before connecting
tonConnectUI.setConnectionNetwork(CHAIN.MAINNET); // or CHAIN.TESTNET, or any custom chainId string

// Allow any network (default behavior)
tonConnectUI.setConnectionNetwork(undefined);
```

**Important:** 
- Network must be set before calling `connectWallet()` or opening the wallet selection modal. Attempting to change network while connected will throw an error.
- Network validation is also performed for `sendTransaction` and `signData` operations if a network was specified.

# Tracking

## Track events

Tracker for TonConnect user actions, such as transaction signing, connection, etc.

List of events:
* `wallet-modal-opened`: when `tonConnectUI.openModal()` is called, which the connect button uses. Inside a wallet's embedded browser no modal is shown and the wallet connects directly, but the event is still sent.
* `selected-wallet`: when a user picks a wallet in the modal or opens its connect link.
* `wallet-preselected`: when a user picks a wallet on desktop, where a screen with connection options follows.
* `wallet-selected`: when a wallet becomes the one being connected with.
* `connection-started`: when a user starts connecting a wallet.
* `connection-initiated`: when a user opens a connect link that was built only for display, such as the link behind a QR code.
* `connection-completed`: when a user successfully connected a wallet.
* `connection-error`: when a user cancels a connection or there is an error during the connection process.
* `connection-restoring-started`: when the dApp starts restoring a connection.
* `connection-restoring-completed`: when the dApp successfully restores a connection.
* `connection-restoring-error`: when the dApp fails to restore a connection.
* `disconnection`: when a user starts disconnecting a wallet.
* `transaction-sent-for-signature`: when a user sends a transaction for signature.
* `transaction-signed`: when a user successfully signs a transaction.
* `transaction-signing-failed`: when a user cancels transaction signing or there is an error during the signing process.
* `sign-data-request-initiated`: when a user sends data for signing.
* `sign-data-request-completed` when a user successfully signs data.
* `sign-data-request-failed`: when a user cancels data signing or there is an error during the signing process.

If you want to track user actions, you can subscribe to the window events with prefix `ton-connect-ui-`:

```typescript
window.addEventListener('ton-connect-ui-transaction-sent-for-signature', (event) => {
    console.log('Transaction init', event.detail);
});
```

The underlying SDK connector dispatches its own events with the `ton-connect-` prefix, e.g. `ton-connect-connection-link-generated`. See the [SDK events list](https://github.com/ton-connect/sdk/tree/main/packages/sdk#track-events).

## Use custom event dispatcher

You can use your custom event dispatcher to track user actions. To do this, you need to pass the `eventDispatcher` to the TonConnect constructor:

```typescript
import { TonConnectUI, EventDispatcher, SdkActionEvent, UserActionEvent } from '@tonconnect/ui';

class CustomEventDispatcher implements EventDispatcher<UserActionEvent | SdkActionEvent> {
    public async dispatchEvent(
      eventName: string,
      eventDetails: UserActionEvent | SdkActionEvent
    ): Promise<void> {
        console.log(`Event: ${eventName}, details:`, eventDetails);
    }
}

const eventDispatcher = new CustomEventDispatcher();

const connector = new TonConnectUI({ eventDispatcher });
```

# Troubleshooting

## Android Back Handler

If you encounter any issues with the Android back handler, such as modals not closing properly when the back button is pressed, or conflicts with `history.pushState()` if you are manually handling browser history in your application, you can disable the back handler by setting `enableAndroidBackHandler` to `false`:

```ts
const tonConnectUI = new TonConnectUI({
    // ...
    enableAndroidBackHandler: false
});
```

This will disable the custom back button behavior on Android, and you can then handle the back button press manually in your application.

While we do not foresee any problems arising with the Android back handler, but if you find yourself needing to disable it due to an issue, please describe the problem in on [GitHub Issues](https://github.com/ton-connect/sdk/issues), so we can assist you further.

## Animations not working

If you are experiencing issues with animations not working in your environment, it might be due to a lack of support for the Web Animations API. To resolve this issue, you can use the `web-animations-js` polyfill.

### Using npm

To install the polyfill, run the following command:

```shell
npm install web-animations-js
```

Then, import the polyfill in your project:

```typescript
import 'web-animations-js';
```

### Using CDN

Alternatively, you can include the polyfill via CDN by adding the following script tag to your HTML:

```html
<script src="https://www.unpkg.com/web-animations-js@latest/web-animations.min.js"></script>
```

Both methods will provide a fallback implementation of the Web Animations API and should resolve the animation issues you are facing.

## Warning about 'encoding' module in Next.js

If you are using Next.js and see a warning similar to the following:

```
 ⚠ ./node_modules/node-fetch/lib/index.js
Module not found: Can't resolve 'encoding' in '.../node_modules/node-fetch/lib'

Import trace for requested module:
./node_modules/node-fetch/lib/index.js
./node_modules/@tonconnect/isomorphic-fetch/index.mjs
./node_modules/@tonconnect/sdk/lib/esm/index.mjs
./node_modules/@tonconnect/ui/lib/esm/index.mjs
```

Please note that this is just a warning and should not affect the functionality of your application. If you wish to suppress the warning, you have two options:

1. (Recommended) Wait for us to remove the dependency on `@tonconnect/isomorphic-fetch` in future releases. This dependency will be removed when we drop support for Node.js versions below 18.

2. (Optional) Install the `encoding` package, to resolve the warning:
```shell
npm install encoding
```

## How to find a sent transaction on the blockchain

See the detailed guide: [Transaction-by-external-message](../../guidelines/transaction-by-external-message.md)

This guide explains how to find the corresponding transaction on the TON blockchain by the BOC of an external-in message.

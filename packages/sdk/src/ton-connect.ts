import {
    AppRequest,
    ChainId,
    CONNECT_ITEM_ERROR_CODES,
    ConnectEventSuccess,
    ConnectItem,
    ConnectRequest,
    SEND_TRANSACTION_ERROR_CODES,
    SendTransactionRpcResponseSuccess,
    SIGN_DATA_ERROR_CODES,
    SignDataPayload,
    SignDataRpcResponseSuccess,
    SignMessageRpcResponseSuccess,
    TonAddressItemReply,
    TonProofItemReply,
    StructuredItemType,
    WalletResponse,
    RpcMethod
} from '@tonconnect/protocol';
import { DappMetadataError } from 'src/errors/dapp/dapp-metadata.error';
import { ManifestContentErrorError } from 'src/errors/protocol/events/connect/manifest-content-error.error';
import { ManifestNotFoundError } from 'src/errors/protocol/events/connect/manifest-not-found.error';
import { TonConnectError } from 'src/errors/ton-connect.error';
import {
    WalletAlreadyConnectedError,
    WalletNotConnectedError,
    WalletMissingRequiredFeaturesError,
    WalletTransportError
} from 'src/errors/wallet';
import {
    Account,
    describeWalletConnectionSource,
    EmbeddedRequest,
    RequiredFeatures,
    Wallet,
    WalletConnectionSource,
    WalletConnectionSourceHTTP,
    WalletConnectionSourceJS,
    WalletConnectionSourceWalletConnect,
    WalletInfo
} from 'src/models';
import {
    SendTransactionRequest,
    SendTransactionRequestWithMessages,
    SendTransactionRequestWithItems,
    SendTransactionResponse,
    SignDataResponse,
    SignMessageRequest,
    SignMessageResponse,
    hasItems
} from 'src/models/methods';
import { ConnectAdditionalRequest } from 'src/models/methods/connect/connect-additional-request';
import { AnalyticsSettings, TonConnectOptions } from 'src/models/ton-connect-options';
import {
    isWalletConnectionSourceJS,
    isWalletConnectionSourceWalletConnect
} from 'src/models/wallet/wallet-connection-source';
import { connectErrorsParser } from 'src/parsers/connect-errors-parser';
import { sendTransactionParser } from 'src/parsers/send-transaction-parser';
import { signDataParser } from 'src/parsers/sign-data-parser';
import { signMessageParser } from 'src/parsers/sign-message-parser';
import { BridgeProvider } from 'src/provider/bridge/bridge-provider';
import { InjectedProvider } from 'src/provider/injected/injected-provider';
import { Provider } from 'src/provider/provider';
import { BridgeConnectionStorage } from 'src/storage/bridge-connection-storage';
import { DefaultStorage } from 'src/storage/default-storage';
import { ITonConnect } from 'src/ton-connect.interface';
import { WalletWrongNetworkError } from 'src/errors/wallet/wallet-wrong-network.error';
import { getDocument, getOriginWithPath, getWebPageManifest } from 'src/utils/web-api';
import { WalletsListManager } from 'src/wallets-list-manager';
import { OptionalTraceable, Traceable, WithoutId } from 'src/utils/types';
import {
    checkSendTransactionSupport,
    checkRequiredWalletFeatures,
    checkSignDataSupport,
    checkSignMessageSupport
} from 'src/utils/feature-support';
import { callForSuccess } from 'src/utils/call-for-success';
import { logDebug, logError } from 'src/utils/log';
import { createAbortController } from 'src/utils/create-abort-controller';
import { TonConnectTracker } from 'src/tracker/ton-connect-tracker';
import { tonConnectSdkVersion } from 'src/constants/version';
import {
    validateSendTransactionRequest,
    validateSignDataPayload,
    validateConnectAdditionalRequest,
    validateTonProofItemReply,
    validateSignMessageRequest,
    validateEmbeddedRequest
} from './validation/schemas';
import { isQaModeEnabled } from './utils/qa-mode';
import { normalizeBase64 } from './utils/base64';
import { normalizeStructuredItem } from './utils/normalize-structured-item';
import { AnalyticsManager } from 'src/analytics/analytics-manager';
import { BrowserEventDispatcher } from 'src/tracker/browser-event-dispatcher';
import { EventDispatcher } from 'src/tracker/event-dispatcher';
import { SdkActionEvent } from 'src/tracker/types';
import { bindEventsTo } from 'src/analytics/sdk-actions-adapter';
import { BridgePartialSession, BridgeSession } from 'src/provider/bridge/models/bridge-session';
import { IEnvironment } from 'src/environment/models/environment.interface';
import { DefaultEnvironment } from 'src/environment/default-environment';
import { UUIDv7 } from 'src/utils/uuid';
import { TraceableWalletEvent, TraceableWalletResponse } from 'src/models/wallet/traceable-events';
import { WalletConnectProvider } from 'src/provider/wallet-connect/wallet-connect-provider';
import { wireRequestParser } from 'src/parsers/wire-request-parser';
import { Consumable, ConsumableLike } from 'src/utils/consumable';

/**
 * Headless TON Connect connector — implements the {@link ITonConnect} contract.
 * Wraps the protocol handshake and the HTTP / JS bridge / WalletConnect transports.
 *
 * @example
 * ```ts
 * import TonConnect from '@tonconnect/sdk';
 *
 * const connector = new TonConnect({
 *     manifestUrl: 'https://example.com/tonconnect-manifest.json',
 * });
 * ```
 */
export class TonConnect implements ITonConnect {
    private desiredChainId: string | undefined;
    private static readonly walletsList = new WalletsListManager();

    /**
     * `true` when a wallet identified by `walletJSKey` exposes a JS bridge on
     * the current page. The fastest way to detect a browser extension before
     * deciding which connect source to build.
     *
     * @param walletJSKey — value of the wallet's `jsBridgeKey` in the wallets list.
     */
    public static isWalletInjected = (walletJSKey: string): boolean =>
        InjectedProvider.isWalletInjected(walletJSKey);

    /**
     * `true` when the dApp is running inside the named wallet's in-app
     * browser. Use it to pick the JS-bridge transport automatically and skip
     * the QR-code modal.
     *
     * @param walletJSKey — value of the wallet's `jsBridgeKey` in the wallets list.
     */
    public static isInsideWalletBrowser = (walletJSKey: string): boolean =>
        InjectedProvider.isInsideWalletBrowser(walletJSKey);

    /**
     * Fetch the wallets-list registry without instantiating a connector.
     * Equivalent to {@link ITonConnect.getWallets} but usable before
     * constructing a `TonConnect`.
     */
    public static getWallets(): Promise<WalletInfo[]> {
        return this.walletsList.getWallets();
    }

    /**
     * Emits user action event to the EventDispatcher. By default, it uses `window.dispatchEvent` for browser environment.
     * @private
     */
    private readonly tracker: TonConnectTracker;

    private readonly walletsList: WalletsListManager;

    private analytics?: AnalyticsManager;

    private readonly environment: IEnvironment;

    private readonly dappSettings: Pick<Required<TonConnectOptions>, 'manifestUrl' | 'storage'>;

    private readonly bridgeConnectionStorage: BridgeConnectionStorage;

    private _wallet: Wallet | null = null;

    private provider: Provider | null = null;

    private statusChangeSubscriptions: ((walletInfo: Wallet | null) => void)[] = [];

    private statusChangeErrorSubscriptions: ((err: TonConnectError) => void)[] = [];

    private readonly walletsRequiredFeatures: RequiredFeatures | undefined;

    private abortController?: AbortController;

    private pendingEmbeddedRequestMethod?: EmbeddedRequest['method'];

    /**
     * Shows if the wallet is connected right now.
     */
    public get connected(): boolean {
        return this._wallet !== null;
    }

    /**
     * Current connected account or null if no account is connected.
     */
    public get account(): Account | null {
        return this._wallet?.account || null;
    }

    /**
     * Current connected wallet or null if no account is connected.
     */
    public get wallet(): Wallet | null {
        return this._wallet;
    }

    private set wallet(value: Wallet | null) {
        this._wallet = value;
        this.statusChangeSubscriptions.forEach(callback => callback(this._wallet));
    }

    /**
     * Create a new connector. See {@link TonConnectOptions} for every option;
     * the most common shape is `{ manifestUrl }` in the browser, and
     * `{ manifestUrl, storage }` in Node.js / non-browser hosts.
     *
     * @throws `DappMetadataError` when `manifestUrl` is omitted and
     *         `window.location.origin` is not available.
     */
    constructor(options?: TonConnectOptions) {
        const manifestUrl = options?.manifestUrl || getWebPageManifest();
        this.dappSettings = {
            manifestUrl,
            storage: options?.storage || new DefaultStorage()
        };

        this.walletsRequiredFeatures = options?.walletsRequiredFeatures;

        this.environment = options?.environment ?? new DefaultEnvironment();

        this.walletsList = new WalletsListManager({
            walletsListSource: options?.walletsListSource,
            cacheTTLMs: options?.walletsListCacheTTLMs,
            onDownloadDurationMeasured: (duration: number | undefined) => {
                this.analytics?.setWalletListDownloadDuration(duration);
            }
        });

        const eventDispatcher = options?.eventDispatcher ?? new BrowserEventDispatcher();
        this.tracker = new TonConnectTracker({
            eventDispatcher,
            tonConnectSdkVersion: tonConnectSdkVersion
        });

        this.environment = options?.environment ?? new DefaultEnvironment();

        this.initAnalytics(manifestUrl, eventDispatcher, options);

        if (!this.dappSettings.manifestUrl) {
            throw new DappMetadataError(
                'Dapp tonconnect-manifest.json must be specified if window.location.origin is undefined. See more https://github.com/ton-connect/docs/blob/main/requests-responses.md#app-manifest'
            );
        }

        this.bridgeConnectionStorage = new BridgeConnectionStorage(
            this.dappSettings.storage,
            this.walletsList
        );

        if (!options?.disableAutoPauseConnection) {
            this.addWindowFocusAndBlurSubscriptions();
        }
    }

    /**
     * Returns available wallets list.
     */
    public getWallets(): Promise<WalletInfo[]> {
        return this.walletsList.getWallets();
    }

    /**
     * Allows to subscribe to connection status changes and handle connection errors.
     * @param callback will be called after connections status changes with actual wallet or null.
     * @param errorsHandler (optional) will be called with some instance of TonConnectError when connect error is received.
     * @returns unsubscribe callback.
     */
    public onStatusChange(
        callback: (wallet: Wallet | null) => void,
        errorsHandler?: (err: TonConnectError) => void
    ): () => void {
        this.statusChangeSubscriptions.push(callback);
        if (errorsHandler) {
            this.statusChangeErrorSubscriptions.push(errorsHandler);
        }

        return () => {
            this.statusChangeSubscriptions = this.statusChangeSubscriptions.filter(
                item => item !== callback
            );
            if (errorsHandler) {
                this.statusChangeErrorSubscriptions = this.statusChangeErrorSubscriptions.filter(
                    item => item !== errorsHandler
                );
            }
        };
    }

    /**
     * Generates universal link for an external wallet and subscribes to the wallet's bridge, or sends connect request to the injected wallet.
     * @param wallet wallet's bridge url and universal link for an external wallet or jsBridge key for the injected wallet.
     * @param request (optional) additional request to pass to the wallet while connect (currently only ton_proof is available).
     * @param options (optional) openingDeadlineMS for the connection opening deadline and signal for the connection abort.
     * @returns universal link if external wallet was passed or void for the injected wallet.
     */

    public connect<
        T extends WalletConnectionSource | Pick<WalletConnectionSourceHTTP, 'bridgeUrl'>[]
    >(
        wallet: T,
        options?: OptionalTraceable<{
            request?: ConnectAdditionalRequest;
            openingDeadlineMS?: number;
            signal?: AbortSignal;
            embeddedRequest?: ConsumableLike<EmbeddedRequest>;
            /**
             * Set when this call exists only to render a link or QR code, not because a user
             * chose to connect. Such calls report `connection-link-generated` instead of
             * `connection-initiated`, so counting initiations does not count screens.
             */
            linkDisplayOnly?: boolean;
        }>
    ): T extends WalletConnectionSourceJS
        ? void
        : T extends WalletConnectionSourceWalletConnect
          ? void
          : string;
    /** @deprecated use connect(wallet, options) instead */
    public connect<
        T extends WalletConnectionSource | Pick<WalletConnectionSourceHTTP, 'bridgeUrl'>[]
    >(
        wallet: T,
        request?: ConnectAdditionalRequest,
        options?: OptionalTraceable<{
            openingDeadlineMS?: number;
            signal?: AbortSignal;
            embeddedRequest?: ConsumableLike<EmbeddedRequest>;
            /**
             * Set when this call exists only to render a link or QR code, not because a user
             * chose to connect. Such calls report `connection-link-generated` instead of
             * `connection-initiated`, so counting initiations does not count screens.
             */
            linkDisplayOnly?: boolean;
        }>
    ): T extends WalletConnectionSourceJS
        ? void
        : T extends WalletConnectionSourceWalletConnect
          ? void
          : string;
    // eslint-disable-next-line complexity
    public connect(
        wallet: WalletConnectionSource | Pick<WalletConnectionSourceHTTP, 'bridgeUrl'>[],
        requestOrOptions?:
            | ConnectAdditionalRequest
            | OptionalTraceable<{
                  request?: ConnectAdditionalRequest;
                  openingDeadlineMS?: number;
                  signal?: AbortSignal;
                  embeddedRequest?: ConsumableLike<EmbeddedRequest>;
                  /**
                   * Set when this call exists only to render a link or QR code, not because a user
                   * chose to connect. Such calls report `connection-link-generated` instead of
                   * `connection-initiated`, so counting initiations does not count screens.
                   */
                  linkDisplayOnly?: boolean;
              }>,
        additionalOptions?: OptionalTraceable<{
            openingDeadlineMS?: number;
            signal?: AbortSignal;
            embeddedRequest?: ConsumableLike<EmbeddedRequest>;
            /**
             * Set when this call exists only to render a link or QR code, not because a user
             * chose to connect. Such calls report `connection-link-generated` instead of
             * `connection-initiated`, so counting initiations does not count screens.
             */
            linkDisplayOnly?: boolean;
        }>
    ): void | string {
        // TODO: remove deprecated method
        const options: OptionalTraceable<{
            request?: ConnectAdditionalRequest;
            openingDeadlineMS?: number;
            signal?: AbortSignal;
            embeddedRequest?: ConsumableLike<EmbeddedRequest>;
            /**
             * Set when this call exists only to render a link or QR code, not because a user
             * chose to connect. Such calls report `connection-link-generated` instead of
             * `connection-initiated`, so counting initiations does not count screens.
             */
            linkDisplayOnly?: boolean;
        }> = {
            ...additionalOptions
        };

        if (typeof requestOrOptions === 'object' && requestOrOptions !== null) {
            if ('tonProof' in requestOrOptions) {
                options.request = requestOrOptions;
            } else {
                // Copied whole, so an option added to the type cannot be dropped here.
                Object.assign(options, requestOrOptions);
            }
        }

        const embeddedRequest = new Consumable(options.embeddedRequest);

        if (options.request) {
            const validationError = validateConnectAdditionalRequest(options.request);
            if (validationError) {
                if (isQaModeEnabled()) {
                    console.error('ConnectAdditionalRequest validation failed: ' + validationError);
                } else {
                    throw new TonConnectError(
                        'ConnectAdditionalRequest validation failed: ' + validationError
                    );
                }
            }
        }
        if (embeddedRequest.peek()) {
            const validationError = validateEmbeddedRequest(embeddedRequest.peek());
            if (validationError) {
                if (isQaModeEnabled()) {
                    console.error('EmbeddedRequest validation failed: ' + validationError);
                } else {
                    throw new TonConnectError(
                        'EmbeddedRequest validation failed: ' + validationError
                    );
                }
            }
        }

        if (this.connected) {
            throw new WalletAlreadyConnectedError();
        }

        const abortController = createAbortController(options?.signal);
        this.abortController?.abort();
        this.abortController = abortController;

        if (abortController.signal.aborted) {
            throw new TonConnectError('Connection was aborted');
        }

        this.provider?.closeConnection();
        this.provider = this.createProvider(wallet);

        abortController.signal.addEventListener('abort', () => {
            this.provider?.closeConnection();
            this.provider = null;
        });

        const traceId = options?.traceId ?? UUIDv7();
        this.tracker.trackConnectionStarted(traceId);
        // Wrapped, not passed by reference: `isInsideWalletBrowser` is a plain static that reads
        // `this.window`, so an unbound call throws — and the tracker swallows it.
        const connectionSource = describeWalletConnectionSource(wallet, key =>
            InjectedProvider.isInsideWalletBrowser(key)
        );

        // A call made only to render a link or QR opens a real session but reflects no choice, so
        // it is reported separately rather than inflating initiations.
        if (options?.linkDisplayOnly) {
            this.tracker.trackConnectionLinkGenerated(connectionSource, traceId);
        } else {
            this.tracker.trackConnectionInitiated(connectionSource, traceId);
        }

        const peeked = embeddedRequest.peek();
        const wireConsumable = peeked
            ? new Consumable(wireRequestParser.convertToWireEmbeddedRequest(peeked))
            : undefined;

        const url = this.provider.connect(this.createConnectRequest(options?.request), {
            openingDeadlineMS: options?.openingDeadlineMS,
            signal: abortController.signal,
            traceId,
            embeddedRequest: wireConsumable
        });

        // consume the original only if the provider consumed the wire version
        if (wireConsumable?.consumed) {
            this.pendingEmbeddedRequestMethod = embeddedRequest.consume()?.method;
        }

        return url;
    }

    /**
     * Try to restore existing session and reconnect to the corresponding wallet. Call it immediately when your app is loaded.
     */
    public async restoreConnection(
        options?: OptionalTraceable<{
            openingDeadlineMS?: number;
            signal?: AbortSignal;
        }>
    ): Promise<void> {
        const traceId = options?.traceId ?? UUIDv7();
        this.tracker.trackConnectionRestoringStarted(traceId);

        const abortController = createAbortController(options?.signal);
        this.abortController?.abort();
        this.abortController = abortController;

        if (abortController.signal.aborted) {
            this.tracker.trackConnectionRestoringError('Connection restoring was aborted', traceId);
            return;
        }

        // TODO: potentially race condition here
        const [bridgeConnectionType, embeddedWallet] = await Promise.all([
            this.bridgeConnectionStorage.storedConnectionType(),
            this.walletsList.getEmbeddedWallet()
        ]);

        if (abortController.signal.aborted) {
            this.tracker.trackConnectionRestoringError('Connection restoring was aborted', traceId);
            return;
        }

        let provider: Provider | null = null;
        try {
            switch (bridgeConnectionType) {
                case 'http':
                    provider = await BridgeProvider.fromStorage(
                        this.bridgeConnectionStorage,
                        this.analytics
                    );
                    break;
                case 'injected': {
                    // The wallet extension may inject its JS bridge after the dapp code has
                    // already started (e.g. MV3 service worker cold start), so wait for the
                    // bridge to appear instead of failing immediately and wiping the stored
                    // session on the very first attempt.
                    const { jsBridgeKey } =
                        await this.bridgeConnectionStorage.getInjectedConnection();
                    await InjectedProvider.waitForWalletInjection(jsBridgeKey, {
                        signal: abortController.signal
                    });
                    if (abortController.signal.aborted) {
                        this.tracker.trackConnectionRestoringError(
                            'Connection restoring was aborted',
                            traceId
                        );
                        return;
                    }
                    provider = await InjectedProvider.fromStorage(
                        this.bridgeConnectionStorage,
                        this.analytics
                    );
                    break;
                }
                case 'wallet-connect':
                    provider = await WalletConnectProvider.fromStorage(
                        this.bridgeConnectionStorage
                    );
                    break;
                default:
                    if (embeddedWallet) {
                        provider = this.createProvider(embeddedWallet);
                    } else {
                        return;
                    }
            }
        } catch (err) {
            logDebug('Provider is not restored', err);
            this.tracker.trackConnectionRestoringError('Provider is not restored', traceId);
            await this.bridgeConnectionStorage.removeConnection();
            provider?.closeConnection();
            provider = null;
            return;
        }

        if (abortController.signal.aborted) {
            provider?.closeConnection();
            this.tracker.trackConnectionRestoringError('Connection restoring was aborted', traceId);
            return;
        }

        if (!provider) {
            logError('Provider is not restored');
            this.tracker.trackConnectionRestoringError('Provider is not restored', traceId);
            return;
        }

        this.provider?.closeConnection();
        this.provider = provider;
        provider.listen(this.walletEventsListener.bind(this));

        const onAbortRestore = (): void => {
            this.tracker.trackConnectionRestoringError('Connection restoring was aborted', traceId);
            provider?.closeConnection();
            provider = null;
        };
        abortController.signal.addEventListener('abort', onAbortRestore);

        const restoreConnectionTask = callForSuccess(
            async _options => {
                await provider?.restoreConnection({
                    openingDeadlineMS: options?.openingDeadlineMS,
                    signal: _options.signal,
                    traceId
                });

                abortController.signal.removeEventListener('abort', onAbortRestore);
                if (this.connected) {
                    const sessionInfo = this.getSessionInfo();
                    this.tracker.trackConnectionRestoringCompleted(
                        this.wallet,
                        sessionInfo,
                        traceId
                    );
                } else {
                    this.tracker.trackConnectionRestoringError(
                        'Connection restoring failed',
                        traceId
                    );
                }
            },
            {
                attempts: Number.MAX_SAFE_INTEGER,
                delayMs: 2_000,
                signal: options?.signal
            }
        );
        const restoreConnectionTimeout = new Promise<void>(
            resolve => setTimeout(() => resolve(), 12_000) // connection deadline
        );
        return Promise.race([restoreConnectionTask, restoreConnectionTimeout]);
    }

    /**
     * Asks connected wallet to sign and send the transaction.
     * @param transaction transaction to send.
     * @param options (optional) onRequestSent will be called after the request was sent to the wallet and signal for the transaction abort.
     * @returns signed transaction boc that allows you to find the transaction in the blockchain.
     * If user rejects transaction, method will throw the corresponding error.
     */
    public sendTransaction(
        transaction: SendTransactionRequest,
        options?: OptionalTraceable<{
            onRequestSent?: () => void;
            signal?: AbortSignal;
        }>
    ): Promise<Traceable<SendTransactionResponse>>;
    /** @deprecated use sendTransaction(transaction, options) instead */
    public sendTransaction(
        transaction: SendTransactionRequest,
        onRequestSent?: () => void
    ): Promise<Traceable<SendTransactionResponse>>;
    public async sendTransaction(
        transaction: SendTransactionRequest,
        optionsOrOnRequestSent?:
            | OptionalTraceable<{
                  onRequestSent?: () => void;
                  signal?: AbortSignal;
              }>
            | (() => void)
    ): Promise<Traceable<SendTransactionResponse>> {
        // TODO: remove deprecated method
        const options: OptionalTraceable<{
            onRequestSent?: () => void;
            signal?: AbortSignal;
        }> = {};
        if (typeof optionsOrOnRequestSent === 'function') {
            options.onRequestSent = optionsOrOnRequestSent;
        } else {
            options.onRequestSent = optionsOrOnRequestSent?.onRequestSent;
            options.signal = optionsOrOnRequestSent?.signal;
            options.traceId = optionsOrOnRequestSent?.traceId;
        }

        // Validate transaction
        const validationError = validateSendTransactionRequest(transaction);
        if (validationError) {
            if (isQaModeEnabled()) {
                console.error('SendTransactionRequest validation failed: ' + validationError);
            } else {
                throw new TonConnectError(
                    'SendTransactionRequest validation failed: ' + validationError
                );
            }
        }

        const abortController = createAbortController(options?.signal);
        if (abortController.signal.aborted) {
            throw new TonConnectError('Transaction sending was aborted');
        }

        this.checkConnection();

        const { requiredMessagesNumber, requireExtraCurrencies, requiredItemTypes } =
            this.extractRequiredFeatures(transaction);

        checkSendTransactionSupport(this.wallet!.device.features, {
            requiredMessagesNumber,
            requireExtraCurrencies,
            requiredItemTypes
        });

        const sessionInfo = this.getSessionInfo();
        const traceId = options?.traceId ?? UUIDv7();
        this.tracker.trackTransactionSentForSignature(
            this.wallet,
            transaction,
            sessionInfo,
            traceId
        );

        const from = transaction.from || this.account!.address;
        const network = transaction.network || this.account!.chain;

        if (this.wallet?.account.chain && network !== this.wallet.account.chain) {
            if (!isQaModeEnabled()) {
                throw new WalletWrongNetworkError('Wallet connected to a wrong network', {
                    cause: {
                        expectedChainId: this.wallet?.account.chain,
                        actualChainId: network
                    }
                });
            }
            console.error('Wallet connected to a wrong network', {
                expectedChainId: this.wallet?.account.chain,
                actualChainId: network
            });
        }

        const rpcPayload = hasItems(transaction)
            ? this.buildItemsRpcPayload(transaction, from, network)
            : this.buildMessagesRpcPayload(transaction, from, network);

        const response = await this.sendRequestTrackingTransport(
            sendTransactionParser.convertToRpcRequest(rpcPayload),
            {
                onRequestSent: options.onRequestSent,
                signal: abortController.signal,
                traceId
            },
            message =>
                this.tracker.trackTransactionSigningFailed(
                    this.wallet,
                    transaction,
                    message,
                    SEND_TRANSACTION_ERROR_CODES.UNKNOWN_ERROR,
                    sessionInfo,
                    traceId
                )
        );

        if (sendTransactionParser.isError(response)) {
            this.tracker.trackTransactionSigningFailed(
                this.wallet,
                transaction,
                response.error.message,
                response.error.code,
                sessionInfo,
                traceId
            );
            return sendTransactionParser.parseAndThrowError(response);
        }

        const result = sendTransactionParser.convertFromRpcResponse(
            response as SendTransactionRpcResponseSuccess
        );
        this.tracker.trackTransactionSigned(this.wallet, transaction, result, sessionInfo, traceId);
        return { ...result, traceId: response.traceId };
    }

    /**
     * Sends a request to the wallet and reports a failure that produced no
     * wallet response through `trackFailure` before rethrowing it. Wallet error
     * responses are tracked by the caller, and a failure of the dApp's own
     * `onRequestSent` is not a signing failure, so both pass through here.
     */
    private async sendRequestTrackingTransport<T extends RpcMethod>(
        request: WithoutId<AppRequest<T>>,
        options: OptionalTraceable<{ onRequestSent?: () => void; signal?: AbortSignal }>,
        trackFailure: (message: string) => void
    ): Promise<TraceableWalletResponse<T>> {
        // Decided by where the error was thrown, not by its class: a dApp may rethrow
        // an SDK error from its own callback.
        let dappCallbackFailed = false;
        const onRequestSent =
            options.onRequestSent &&
            ((): void => {
                try {
                    options.onRequestSent!();
                } catch (e) {
                    dappCallbackFailed = true;
                    throw e;
                }
            });

        try {
            return await this.provider!.sendRequest(request, { ...options, onRequestSent });
        } catch (e) {
            if (e instanceof WalletTransportError && !dappCallbackFailed) {
                trackFailure(e.message);
            }
            throw e;
        }
    }

    private extractRequiredFeatures(
        transaction: SendTransactionRequestWithMessages | SendTransactionRequestWithItems
    ) {
        const useItems = hasItems(transaction);
        const requiredMessagesNumber = useItems
            ? transaction.items.length
            : transaction.messages.length;
        const requireExtraCurrencies = useItems
            ? transaction.items
                  ?.filter(i => i.type === 'ton')
                  .some(m => m.extraCurrency && Object.keys(m.extraCurrency).length > 0)
            : transaction.messages.some(
                  m => m.extraCurrency && Object.keys(m.extraCurrency).length > 0
              );
        const requiredItemTypes: StructuredItemType[] | undefined = useItems
            ? [...new Set(transaction.items.map(item => item.type))]
            : undefined;

        return { requiredMessagesNumber, requireExtraCurrencies, requiredItemTypes };
    }

    public async signData(
        data: SignDataPayload,
        options?: OptionalTraceable<{
            onRequestSent?: () => void;
            signal?: AbortSignal;
        }>
    ): Promise<Traceable<SignDataResponse>> {
        const abortController = createAbortController(options?.signal);
        if (abortController.signal.aborted) {
            throw new TonConnectError('data sending was aborted');
        }

        // Validate sign data
        const validationError = validateSignDataPayload(data);
        if (validationError) {
            if (isQaModeEnabled()) {
                console.error('SignDataPayload validation failed: ' + validationError);
            } else {
                throw new TonConnectError('SignDataPayload validation failed: ' + validationError);
            }
        }

        this.checkConnection();
        checkSignDataSupport(this.wallet!.device.features, { requiredTypes: [data.type] });

        const sessionInfo = this.getSessionInfo();
        const traceId = options?.traceId ?? UUIDv7();
        this.tracker.trackDataSentForSignature(this.wallet, data, sessionInfo, traceId);

        const from = data.from || this.account!.address;
        const network = data.network || this.account!.chain;

        if (this.wallet?.account.chain && network !== this.wallet.account.chain) {
            if (!isQaModeEnabled()) {
                throw new WalletWrongNetworkError('Wallet connected to a wrong network', {
                    cause: {
                        expectedChainId: this.wallet?.account.chain,
                        actualChainId: network
                    }
                });
            }
            console.error('Wallet connected to a wrong network', {
                expectedChainId: this.wallet?.account.chain,
                actualChainId: network
            });
        }

        const response = await this.sendRequestTrackingTransport(
            signDataParser.convertToRpcRequest({
                ...data,
                ...(data.type === 'cell' ? { cell: normalizeBase64(data.cell) } : {}),
                from,
                network
            }),
            { onRequestSent: options?.onRequestSent, signal: abortController.signal, traceId },
            message =>
                this.tracker.trackDataSigningFailed(
                    this.wallet,
                    data,
                    message,
                    SIGN_DATA_ERROR_CODES.UNKNOWN_ERROR,
                    sessionInfo,
                    traceId
                )
        );

        if (signDataParser.isError(response)) {
            this.tracker.trackDataSigningFailed(
                this.wallet,
                data,
                response.error.message,
                response.error.code,
                sessionInfo,
                traceId
            );
            return signDataParser.parseAndThrowError(response);
        }

        const result = signDataParser.convertFromRpcResponse(
            response as SignDataRpcResponseSuccess
        );

        this.tracker.trackDataSigned(this.wallet, data, result, sessionInfo, traceId);

        return { ...result, traceId };
    }

    public async signMessage(
        message: SignMessageRequest,
        options?: OptionalTraceable<{
            onRequestSent?: () => void;
            signal?: AbortSignal;
        }>
    ): Promise<Traceable<SignMessageResponse>> {
        const abortController = createAbortController(options?.signal);
        if (abortController.signal.aborted) {
            throw new TonConnectError('Message signing was aborted');
        }

        const validationError = validateSignMessageRequest(message);
        if (validationError) {
            if (isQaModeEnabled()) {
                console.error('SignMessageRequest validation failed: ' + validationError);
            } else {
                throw new TonConnectError(
                    'SignMessageRequest validation failed: ' + validationError
                );
            }
        }

        this.checkConnection();

        const { requiredMessagesNumber, requireExtraCurrencies, requiredItemTypes } =
            this.extractRequiredFeatures(message);

        checkSignMessageSupport(this.wallet!.device.features, {
            requiredMessagesNumber,
            requireExtraCurrencies,
            requiredItemTypes
        });

        const traceId = options?.traceId ?? UUIDv7();

        const from = message.from || this.account!.address;
        const network = message.network || this.account!.chain;

        if (this.wallet?.account.chain && network !== this.wallet.account.chain) {
            if (!isQaModeEnabled()) {
                throw new WalletWrongNetworkError('Wallet connected to a wrong network', {
                    cause: {
                        expectedChainId: this.wallet?.account.chain,
                        actualChainId: network
                    }
                });
            }
            console.error('Wallet connected to a wrong network', {
                expectedChainId: this.wallet?.account.chain,
                actualChainId: network
            });
        }

        const rpcPayload = hasItems(message)
            ? this.buildItemsRpcPayload(message, from, network)
            : this.buildMessagesRpcPayload(message, from, network);

        const response = await this.provider!.sendRequest(
            signMessageParser.convertToRpcRequest(rpcPayload),
            {
                onRequestSent: options?.onRequestSent,
                signal: abortController.signal,
                traceId
            }
        );

        if (signMessageParser.isError(response)) {
            return signMessageParser.parseAndThrowError(response);
        }

        const result = signMessageParser.convertFromRpcResponse(
            response as SignMessageRpcResponseSuccess
        );

        return { ...result, traceId: response.traceId };
    }

    /**
     * Set desired network for the connection. Can only be set before connecting.
     * If wallet connects with a different chain, the SDK will throw an error and abort connection.
     * @param network desired network id (e.g., '-239', '-3', or custom). Pass undefined to allow any network.
     */
    public setConnectionNetwork(network?: ChainId): void {
        if (this.connected) {
            throw new TonConnectError('Cannot change network while wallet is connected');
        }
        this.desiredChainId = network;
    }

    /**
     * Disconnect from the connected wallet and drop current session.
     */
    public async disconnect(options?: OptionalTraceable<{ signal?: AbortSignal }>): Promise<void> {
        if (!this.connected) {
            throw new WalletNotConnectedError();
        }

        const abortController = createAbortController(options?.signal);
        const prevAbortController = this.abortController;
        this.abortController = abortController;

        if (abortController.signal.aborted) {
            throw new TonConnectError('Disconnect was aborted');
        }

        const traceId = options?.traceId ?? UUIDv7();

        this.onWalletDisconnected('dapp', { traceId });
        await this.provider?.disconnect({
            signal: abortController.signal,
            traceId
        });
        prevAbortController?.abort();
    }

    /**
     * Gets the current session ID if available.
     * @returns session ID string or null if not available.
     */
    public async getSessionId(): Promise<string | null> {
        if (!this.provider) {
            return null;
        }

        try {
            const connection = await this.bridgeConnectionStorage.getConnection();
            if (!connection || connection.type !== 'http') {
                return null;
            }

            if ('sessionCrypto' in connection) {
                // Pending connection
                return connection.sessionCrypto.sessionId;
            } else {
                // Established connection
                return connection.session.sessionCrypto.sessionId;
            }
        } catch {
            return null;
        }
    }

    private getSessionInfo(): { clientId: string | null; walletId: string | null } | null {
        if (this.provider?.type !== 'http') {
            return null;
        }

        if (!('session' in this.provider)) {
            return null;
        }

        try {
            const session = this.provider.session as BridgeSession | BridgePartialSession | null;
            if (!session) {
                return null;
            }
            const clientId = session.sessionCrypto.sessionId;
            let walletId = null;
            if ('walletPublicKey' in session) {
                walletId = session.walletPublicKey;
            }
            return { clientId, walletId };
        } catch {
            return null;
        }
    }

    private buildMessagesRpcPayload(
        transaction: SendTransactionRequestWithMessages,
        from: string,
        network: ChainId
    ) {
        return {
            from,
            network,
            valid_until: transaction.validUntil,
            messages: transaction.messages.map(({ extraCurrency, payload, stateInit, ...msg }) => ({
                ...msg,
                payload: normalizeBase64(payload),
                stateInit: normalizeBase64(stateInit),
                extra_currency: extraCurrency
            }))
        };
    }

    private buildItemsRpcPayload(
        transaction: SendTransactionRequestWithItems,
        from: string,
        network: ChainId
    ) {
        return {
            from,
            network,
            valid_until: transaction.validUntil,
            items: transaction.items.map(item => normalizeStructuredItem(item))
        };
    }

    /**
     * Pause bridge HTTP connection. Might be helpful, if you want to pause connections while browser tab is unfocused,
     * or if you use SDK with NodeJS and want to save server resources.
     */
    public pauseConnection(): void {
        if (this.provider?.type !== 'http') {
            return;
        }

        this.provider.pause();
    }

    /**
     * Unpause bridge HTTP connection if it is paused.
     */
    public unPauseConnection(): Promise<void> {
        if (this.provider?.type !== 'http') {
            return Promise.resolve();
        }

        return this.provider.unPause();
    }

    private addWindowFocusAndBlurSubscriptions(): void {
        const document = getDocument();
        if (!document) {
            return;
        }

        try {
            document.addEventListener('visibilitychange', () => {
                if (document.hidden) {
                    this.pauseConnection();
                } else {
                    this.unPauseConnection().catch(() => {});
                }
            });
        } catch (e) {
            logError('Cannot subscribe to the document.visibilitychange: ', e);
        }
    }

    private initAnalytics(
        manifestUrl: string,
        eventDispatcher: EventDispatcher<SdkActionEvent>,
        options?: TonConnectOptions
    ): void {
        const analyticsSettings: AnalyticsSettings | undefined = options?.analytics;
        const mode = analyticsSettings?.mode ?? 'telemetry';

        if (mode === 'off') {
            return;
        }

        const analytics = new AnalyticsManager({
            environment: this.environment,
            analyticsUrl: analyticsSettings?.url,
            mode
        });
        this.analytics = analytics;

        const telegramUser = this.environment.getTelegramUser();

        const sharedAnalyticsData: Parameters<typeof analytics.scoped>[0] = {
            browser: this.environment.getBrowser(),
            platform: this.environment.getPlatform(),
            manifest_json_url: manifestUrl,
            origin_url: getOriginWithPath,
            locale: this.environment.getLocale()
        };

        if (telegramUser) {
            sharedAnalyticsData.tg_id = telegramUser.id;
            sharedAnalyticsData.tma_is_premium = telegramUser.isPremium;
        }

        bindEventsTo(eventDispatcher, analytics.scoped(sharedAnalyticsData));
    }

    private createProvider(
        wallet: WalletConnectionSource | Pick<WalletConnectionSourceHTTP, 'bridgeUrl'>[]
    ): Provider {
        let provider: Provider;

        if (!Array.isArray(wallet) && isWalletConnectionSourceJS(wallet)) {
            provider = new InjectedProvider(
                this.bridgeConnectionStorage,
                wallet.jsBridgeKey,
                this.analytics
            );
        } else if (!Array.isArray(wallet) && isWalletConnectionSourceWalletConnect(wallet)) {
            provider = new WalletConnectProvider(this.bridgeConnectionStorage);
        } else {
            provider = new BridgeProvider(this.bridgeConnectionStorage, wallet, this.analytics);
        }

        provider.listen(this.walletEventsListener.bind(this));
        return provider;
    }

    private walletEventsListener(e: TraceableWalletEvent): void {
        switch (e.event) {
            case 'connect':
                this.onWalletConnected(e.payload, {
                    traceId: e.traceId,
                    response: e.response,
                    restored: e.restored
                });
                break;
            case 'connect_error':
                this.tracker.trackConnectionError(
                    e.payload.message,
                    e.payload.code,
                    this.getSessionInfo(),
                    e.traceId
                );
                const walletError = connectErrorsParser.parseError(e.payload);
                this.onWalletConnectError(walletError);
                break;
            case 'disconnect':
                this.onWalletDisconnected('wallet', { traceId: e.traceId });
        }
    }

    private onWalletConnected(
        connectEvent: ConnectEventSuccess['payload'],
        options: Traceable<{ response?: WalletResponse<RpcMethod>; restored?: boolean }>
    ): void {
        const method = this.pendingEmbeddedRequestMethod;
        this.pendingEmbeddedRequestMethod = undefined;

        const tonAccountItem: TonAddressItemReply | undefined = connectEvent.items.find(
            item => item.name === 'ton_addr'
        ) as TonAddressItemReply | undefined;

        const tonProofItem: TonProofItemReply | undefined = connectEvent.items.find(
            item => item.name === 'ton_proof'
        ) as TonProofItemReply | undefined;

        if (!tonAccountItem) {
            throw new TonConnectError('ton_addr connection item was not found');
        }

        const hasRequiredFeatures = checkRequiredWalletFeatures(
            connectEvent.device.features,
            this.walletsRequiredFeatures
        );

        if (!hasRequiredFeatures) {
            this.dropRejectedProvider();
            this.onWalletConnectError(
                new WalletMissingRequiredFeaturesError(
                    'Wallet does not support required features',
                    { cause: { connectEvent } }
                )
            );
            return;
        }

        const wallet: Wallet = {
            device: connectEvent.device,
            provider: this.provider!.type,
            account: {
                address: tonAccountItem.address,
                chain: tonAccountItem.network,
                walletStateInit: tonAccountItem.walletStateInit,
                publicKey: tonAccountItem.publicKey
            }
        };

        if (this.desiredChainId && wallet.account.chain !== this.desiredChainId) {
            const expectedChainId = this.desiredChainId;
            const actualChainId = wallet.account.chain;
            this.dropRejectedProvider();
            this.onWalletConnectError(
                new WalletWrongNetworkError('Wallet connected to a wrong network', {
                    cause: { expectedChainId, actualChainId }
                })
            );
            return;
        }

        if (tonProofItem) {
            const validationError = validateTonProofItemReply(tonProofItem as unknown);
            let tonProof: TonProofItemReply | undefined = undefined;
            if (validationError) {
                if (isQaModeEnabled()) {
                    console.error('TonProofItem validation failed: ' + validationError);
                }
                tonProof = {
                    name: 'ton_proof',
                    error: {
                        code: CONNECT_ITEM_ERROR_CODES.UNKNOWN_ERROR,
                        message: validationError
                    }
                };
            } else {
                try {
                    if ('proof' in tonProofItem) {
                        tonProof = {
                            name: 'ton_proof',
                            proof: {
                                timestamp: tonProofItem.proof.timestamp,
                                domain: {
                                    lengthBytes: tonProofItem.proof.domain.lengthBytes,
                                    value: tonProofItem.proof.domain.value
                                },
                                payload: tonProofItem.proof.payload,
                                signature: tonProofItem.proof.signature
                            }
                        };
                    } else if ('error' in tonProofItem) {
                        tonProof = {
                            name: 'ton_proof',
                            error: {
                                code: tonProofItem.error.code,
                                message: tonProofItem.error.message
                            }
                        };
                    } else {
                        throw new TonConnectError('Invalid data format');
                    }
                } catch (e) {
                    tonProof = {
                        name: 'ton_proof',
                        error: {
                            code: CONNECT_ITEM_ERROR_CODES.UNKNOWN_ERROR,
                            message: 'Invalid data format'
                        }
                    };
                }
            }

            wallet.connectItems = { tonProof };
        }

        if (options.response && method) {
            wallet.embeddedResponse = wireRequestParser.convertFromRpcResponse(
                method,
                options.response
            );
        }

        this.wallet = wallet;

        const sessionInfo = this.getSessionInfo();
        this.tracker.trackConnectionCompleted(
            wallet,
            sessionInfo,
            options?.traceId,
            options?.restored
        );
    }

    /**
     * Disconnects the wallet that has just been rejected on connect. The provider is detached
     * first: the error listeners run while the disconnect is still being sent, and one of them may
     * call `connect()` again, which would otherwise close this provider halfway through.
     */
    private dropRejectedProvider(): void {
        const provider = this.provider;
        this.provider = null;
        provider?.disconnect().catch(e => logDebug(e));
    }

    private onWalletConnectError(error: TonConnectError): void {
        this.statusChangeErrorSubscriptions.forEach(errorsHandler => errorsHandler(error));
        logDebug(error);

        if (error instanceof ManifestNotFoundError || error instanceof ManifestContentErrorError) {
            logError(error);
            throw error;
        }
    }

    private onWalletDisconnected(scope: 'wallet' | 'dapp', options: Traceable): void {
        const sessionInfo = this.getSessionInfo();
        this.tracker.trackDisconnection(this.wallet, scope, sessionInfo, options?.traceId);
        this.wallet = null;
    }

    private checkConnection(): void | never {
        if (!this.connected) {
            throw new WalletNotConnectedError();
        }
    }

    private createConnectRequest(request?: ConnectAdditionalRequest): ConnectRequest {
        const items: ConnectItem[] = [
            {
                name: 'ton_addr',
                ...(this.desiredChainId ? { network: this.desiredChainId } : {})
            }
        ];

        if (request?.tonProof) {
            items.push({
                name: 'ton_proof',
                payload: request.tonProof
            });
        }

        return {
            manifestUrl: this.dappSettings.manifestUrl,
            items
        };
    }
}

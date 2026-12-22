import {
    AppRequest,
    Base64,
    ConnectEventSuccess,
    ConnectRequest,
    WireEmbeddedRequest,
    hexToByteArray,
    RpcMethod,
    SessionCrypto,
    TonAddressItemReply,
    WalletMessage,
    WalletResponse
} from '@tonconnect/protocol';
import { TonConnectError } from 'src/errors/ton-connect.error';
import { WalletConnectionSourceHTTP } from 'src/models/wallet/wallet-connection-source';
import { WalletInfoRemote } from 'src/models/wallet/wallet-info';
import { BridgeGateway } from 'src/provider/bridge/bridge-gateway';
import {
    BridgeConnectionHttp,
    isPendingConnectionHttp
} from 'src/provider/bridge/models/bridge-connection';
import { BridgeIncomingMessage } from 'src/provider/bridge/models/bridge-incomming-message';
import { BridgePartialSession, BridgeSession } from 'src/provider/bridge/models/bridge-session';
import { HTTPProvider } from 'src/provider/provider';
import { BridgeConnectionStorage } from 'src/storage/bridge-connection-storage';
import { Optional, OptionalTraceable, WithoutId } from 'src/utils/types';
import { logDebug, logError, logWarning } from 'src/utils/log';
import { callForSuccess } from 'src/utils/call-for-success';
import { createAbortController } from 'src/utils/create-abort-controller';
import { AnalyticsManager } from 'src/analytics/analytics-manager';
import { MAX_UNIVERSAL_LINK_LENGTH } from 'src/constants/max-universal-link-length';
import { Analytics } from 'src/analytics/analytics';
import { BridgeClientEvent } from 'src/analytics/types';
import { TraceableWalletEvent, TraceableWalletResponse } from 'src/models/wallet/traceable-events';
import { UUIDv7 } from 'src/utils/uuid';
import { waitForSome } from 'src/utils/promise';
import { generateUniversalLink } from 'src/provider/bridge/universal-link';
import { Consumable } from 'src/utils/consumable';

export class BridgeProvider implements HTTPProvider {
    public static async fromStorage(
        storage: BridgeConnectionStorage,
        analyticsManager?: AnalyticsManager
    ): Promise<BridgeProvider> {
        const connection = await storage.getHttpConnection();

        if (isPendingConnectionHttp(connection)) {
            return new BridgeProvider(storage, connection.connectionSource, analyticsManager);
        }
        const provider = new BridgeProvider(
            storage,
            { bridgeUrl: connection.session.bridgeUrl },
            analyticsManager
        );
        provider.walletAppName = connection.walletAppName;
        return provider;
    }

    public readonly type = 'http';

    private readonly standardUniversalLink = 'tc://';

    private readonly pendingRequests = new Map<
        string,
        (response: TraceableWalletResponse<RpcMethod>) => void
    >();

    private session: BridgeSession | BridgePartialSession | null = null;

    private walletAppName: string | undefined;

    private remoteWallets: WalletInfoRemote[] = [];

    private gateway: BridgeGateway | null = null;

    private pendingGateways: BridgeGateway[] = [];

    private listeners: Array<(e: TraceableWalletEvent) => void> = [];

    private readonly defaultOpeningDeadlineMS = 12000;

    private readonly defaultRetryTimeoutMS = 2000;

    // NOTE: this is duplicated as `MAX_LINK_LENGTH` in
    // packages/ui/src/app/utils/web-api.ts. The duplication is a consequence
    // of an architectural shortcoming — universal-link generation lives here
    // in the SDK (which enforces this cap), while the UI layer independently
    // re-checks the produced link before opening it. Until the length policy
    // is centralised, both constants must be kept in sync.
    private readonly maxUrlLength = MAX_UNIVERSAL_LINK_LENGTH;

    private readonly optionalOpenGateways = 3;

    private abortController?: AbortController;

    private readonly analytics?: Analytics<BridgeClientEvent>;

    constructor(
        private readonly connectionStorage: BridgeConnectionStorage,
        private readonly walletConnectionSource:
            | Optional<WalletConnectionSourceHTTP, 'universalLink'>
            | Pick<WalletConnectionSourceHTTP, 'bridgeUrl'>[],
        private readonly analyticsManager?: AnalyticsManager
    ) {
        this.analytics = this.analyticsManager?.scoped();
        // Started with the provider so that a connect event never waits for the wallets list.
        void this.connectionStorage.getRemoteWallets().then(wallets => {
            this.remoteWallets = wallets;
        });
    }

    /**
     * Names the wallets-list entry that answered on `bridgeUrl`: the one the wallet reports itself
     * as, else the one the user picked, else the only entry on that bridge.
     */
    private identifyConnectedWallet(bridgeUrl: string, deviceAppName: string): string | undefined {
        const walletsOnBridge = this.remoteWallets.filter(wallet => wallet.bridgeUrl === bridgeUrl);
        const source = this.walletConnectionSource;
        const pickedWallet = Array.isArray(source)
            ? undefined
            : walletsOnBridge.find(wallet => wallet.universalLink === source.universalLink);

        return (
            walletsOnBridge.find(wallet => wallet.appName === deviceAppName) ??
            pickedWallet ??
            (walletsOnBridge.length === 1 ? walletsOnBridge[0] : undefined)
        )?.appName;
    }

    public connect(
        message: ConnectRequest,
        options?: OptionalTraceable<{
            openingDeadlineMS?: number;
            signal?: AbortSignal;
            embeddedRequest?: Consumable<WireEmbeddedRequest>;
        }>
    ): string {
        const traceId = options?.traceId ?? UUIDv7();
        const abortController = createAbortController(options?.signal);
        this.abortController?.abort();
        this.abortController = abortController;

        this.closeGateways();

        const sessionCrypto = new SessionCrypto();

        this.session = {
            sessionCrypto,
            bridgeUrl:
                'bridgeUrl' in this.walletConnectionSource
                    ? this.walletConnectionSource.bridgeUrl
                    : ''
        };

        this.connectionStorage
            .storeConnection({
                type: 'http',
                connectionSource: this.walletConnectionSource,
                sessionCrypto
            })
            .then(async () => {
                if (abortController.signal.aborted) {
                    return;
                }

                await callForSuccess(
                    _options =>
                        this.openGateways(sessionCrypto, {
                            openingDeadlineMS:
                                options?.openingDeadlineMS ?? this.defaultOpeningDeadlineMS,
                            signal: _options?.signal,
                            traceId
                        }),
                    {
                        attempts: Number.MAX_SAFE_INTEGER,
                        delayMs: this.defaultRetryTimeoutMS,
                        signal: abortController.signal
                    }
                );
            });

        const universalLink =
            'universalLink' in this.walletConnectionSource &&
            this.walletConnectionSource.universalLink
                ? this.walletConnectionSource.universalLink
                : this.standardUniversalLink;

        const embeddedRequest = options?.embeddedRequest?.peek();

        const link = generateUniversalLink(universalLink, message, {
            traceId,
            sessionId: this.session!.sessionCrypto.sessionId,
            embeddedRequest
        });

        if (link.length <= this.maxUrlLength) {
            options?.embeddedRequest?.consume();
            return link;
        }

        // The universal link with the embedded request exceeds the length cap,
        // so it is dropped and a connect-only link is returned instead. Warn
        // when this happens to a request that actually carried an embedded
        // payload — otherwise the dApp only sees `dispatched: false` with no
        // indication that the link size was the reason (see issue #584).
        if (embeddedRequest) {
            logWarning(
                `Embedded request dropped: universal link is ${String(
                    link.length
                )} chars, exceeding the ${String(
                    this.maxUrlLength
                )} char limit. Falling back to a connect-only link; the embedded request will not be dispatched.`
            );
        }

        return generateUniversalLink(universalLink, message, {
            traceId,
            sessionId: this.session!.sessionCrypto.sessionId
        });
    }

    public async restoreConnection(
        options?: OptionalTraceable<{
            openingDeadlineMS?: number;
            signal?: AbortSignal;
        }>
    ): Promise<void> {
        const traceId = options?.traceId ?? UUIDv7();

        const abortController = createAbortController(options?.signal);
        this.abortController?.abort();
        this.abortController = abortController;

        if (abortController.signal.aborted) {
            return;
        }

        this.closeGateways();
        const storedConnection = await this.connectionStorage.getHttpConnection();
        if (!storedConnection) {
            return;
        }

        if (abortController.signal.aborted) {
            return;
        }

        const openingDeadlineMS = options?.openingDeadlineMS ?? this.defaultOpeningDeadlineMS;

        if (isPendingConnectionHttp(storedConnection)) {
            this.session = {
                sessionCrypto: storedConnection.sessionCrypto,
                bridgeUrl:
                    'bridgeUrl' in this.walletConnectionSource
                        ? this.walletConnectionSource.bridgeUrl
                        : ''
            };

            return await this.openGateways(storedConnection.sessionCrypto, {
                openingDeadlineMS: openingDeadlineMS,
                signal: abortController?.signal,
                traceId: options?.traceId
            });
        }

        if (Array.isArray(this.walletConnectionSource)) {
            throw new TonConnectError(
                'Internal error. Connection source is array while WalletConnectionSourceHTTP was expected.'
            );
        }

        this.session = storedConnection.session;

        if (this.gateway) {
            logDebug('Gateway is already opened, closing previous gateway');
            await this.gateway.close();
        }

        this.gateway = new BridgeGateway(
            this.connectionStorage.storage,
            this.walletConnectionSource.bridgeUrl,
            storedConnection.session.sessionCrypto.sessionId,
            this.gatewayListener.bind(this),
            this.gatewayErrorsListener.bind(this),
            this.analyticsManager
        );

        if (abortController.signal.aborted) {
            return;
        }

        // notify listeners about stored connection
        this.listeners.forEach(listener =>
            listener({ ...storedConnection.connectEvent, traceId, restored: true })
        );

        // wait for the connection to be opened
        try {
            await callForSuccess(
                options =>
                    this.gateway!.registerSession({
                        openingDeadlineMS: openingDeadlineMS,
                        signal: options.signal,
                        traceId
                    }),
                {
                    attempts: Number.MAX_SAFE_INTEGER,
                    delayMs: this.defaultRetryTimeoutMS,
                    signal: abortController.signal
                }
            );
        } catch (e) {
            await this.disconnect({ signal: abortController.signal, traceId });
            return;
        }
    }

    public sendRequest<T extends RpcMethod>(
        request: WithoutId<AppRequest<T>>,
        options?: OptionalTraceable<{
            attempts?: number;
            onRequestSent?: () => void;
            signal?: AbortSignal;
        }>
    ): Promise<WithoutId<WalletResponse<T>>>;
    /** @deprecated use sendRequest(transaction, options) instead */
    public sendRequest<T extends RpcMethod>(
        request: WithoutId<AppRequest<T>>,
        onRequestSent?: () => void
    ): Promise<WithoutId<WalletResponse<T>>>;
    public sendRequest<T extends RpcMethod>(
        request: WithoutId<AppRequest<T>>,
        optionsOrOnRequestSent?:
            | (() => void)
            | OptionalTraceable<{
                  attempts?: number;
                  onRequestSent?: () => void;
                  signal?: AbortSignal;
              }>
    ): Promise<TraceableWalletResponse<T>> {
        // TODO: remove deprecated method
        const options: OptionalTraceable<{
            onRequestSent?: () => void;
            signal?: AbortSignal;
            attempts?: number;
        }> = {};
        if (typeof optionsOrOnRequestSent === 'function') {
            options.onRequestSent = optionsOrOnRequestSent;
        } else {
            options.onRequestSent = optionsOrOnRequestSent?.onRequestSent;
            options.signal = optionsOrOnRequestSent?.signal;
            options.attempts = optionsOrOnRequestSent?.attempts;
            options.traceId = optionsOrOnRequestSent?.traceId;
        }
        options.traceId ??= UUIDv7();

        // Read once: the connection may be closed while the request id is being read, and the
        // request still belongs to the session it was made in.
        const session = this.session;
        const gateway = this.gateway;

        return new Promise(async (resolve, reject) => {
            try {
                if (!gateway || !session || !('walletPublicKey' in session)) {
                    throw new TonConnectError('Trying to send bridge request without session');
                }

                const id = (await this.connectionStorage.getNextRpcRequestId()).toString();
                await this.connectionStorage.increaseNextRpcRequestId();

                logDebug('Send http-bridge request:', { ...request, id });

                const encodedRequest = session.sessionCrypto.encrypt(
                    JSON.stringify({ ...request, id }),
                    hexToByteArray(session.walletPublicKey)
                );

                this.analytics?.emitBridgeClientMessageSent({
                    bridge_url: gateway.bridgeUrl,
                    client_id: session.sessionCrypto.sessionId,
                    wallet_id: session.walletPublicKey,
                    message_id: id,
                    request_type: request.method,
                    trace_id: options.traceId
                });
                await gateway.send(encodedRequest, session.walletPublicKey, request.method, {
                    attempts: options?.attempts,
                    signal: options?.signal,
                    traceId: options.traceId
                });
                options?.onRequestSent?.();
                this.pendingRequests.set(id.toString(), resolve);
            } catch (e) {
                reject(e);
            }
        });
    }

    public closeConnection(): void {
        this.closeGateways();
        this.listeners = [];
        this.session = null;
        this.gateway = null;
    }

    public async disconnect(options?: OptionalTraceable<{ signal?: AbortSignal }>): Promise<void> {
        const traceId = options?.traceId ?? UUIDv7();
        const sessionId = this.session?.sessionCrypto.sessionId;
        return new Promise(async resolve => {
            let called = false;
            let timeoutId: ReturnType<typeof setTimeout> | null = null;
            const onRequestSent = (): void => {
                if (!called) {
                    called = true;
                    this.removeBridgeAndSession(sessionId).then(resolve);
                }
            };

            try {
                this.closeGateways();

                const abortController = createAbortController(options?.signal);
                timeoutId = setTimeout(() => {
                    abortController.abort();
                }, this.defaultOpeningDeadlineMS);

                await this.sendRequest(
                    { method: 'disconnect', params: [] },
                    {
                        onRequestSent: onRequestSent,
                        signal: abortController.signal,
                        attempts: 1,
                        traceId
                    }
                );
            } catch (e) {
                logDebug('Disconnect error:', e);

                if (!called) {
                    this.removeBridgeAndSession(sessionId).then(resolve);
                }
            } finally {
                if (timeoutId) {
                    clearTimeout(timeoutId);
                }

                onRequestSent();
            }
        });
    }

    public listen(callback: (e: TraceableWalletEvent) => void): () => void {
        this.listeners.push(callback);
        return () => (this.listeners = this.listeners.filter(listener => listener !== callback));
    }

    public pause(): void {
        this.gateway?.pause();
        this.pendingGateways.forEach(bridge => bridge.pause());
    }

    public async unPause(): Promise<void> {
        const promises = this.pendingGateways.map(bridge => bridge.unPause());
        if (this.gateway) {
            promises.push(this.gateway.unPause());
        }
        await Promise.all(promises);
    }

    private async pendingGatewaysListener(
        gateway: BridgeGateway,
        bridgeUrl: string,
        bridgeIncomingMessage: BridgeIncomingMessage
    ): Promise<void> {
        if (!this.pendingGateways.includes(gateway)) {
            await gateway.close();
            return;
        }

        this.closeGateways({ except: gateway });

        if (this.gateway) {
            logDebug('Gateway is already opened, closing previous gateway');
            await this.gateway.close();
        }

        this.session!.bridgeUrl = bridgeUrl;
        this.gateway = gateway;
        this.gateway.setErrorsListener(this.gatewayErrorsListener.bind(this));
        this.gateway.setListener(this.gatewayListener.bind(this));
        return this.gatewayListener(bridgeIncomingMessage);
    }

    private async gatewayListener(bridgeIncomingMessage: BridgeIncomingMessage): Promise<void> {
        const traceId = bridgeIncomingMessage.traceId ?? UUIDv7();
        let walletMessage: WalletMessage;
        try {
            walletMessage = JSON.parse(
                this.session!.sessionCrypto.decrypt(
                    Base64.decode(bridgeIncomingMessage.message).toUint8Array(),
                    hexToByteArray(bridgeIncomingMessage.from)
                )
            );
        } catch (err) {
            this.analytics?.emitBridgeClientMessageDecodeError({
                bridge_url: this.session!.bridgeUrl,
                client_id: this.session!.sessionCrypto.sessionId,
                wallet_id: bridgeIncomingMessage.from,
                error_message: String(err),
                trace_id: bridgeIncomingMessage?.traceId
            });
            throw err;
        }

        logDebug('Wallet message received:', walletMessage);
        const requestType = 'event' in walletMessage ? walletMessage.event : '';
        this.analytics?.emitBridgeClientMessageReceived({
            bridge_url: this.session!.bridgeUrl,
            client_id: this.session!.sessionCrypto.sessionId,
            wallet_id: bridgeIncomingMessage.from,
            message_id: String(walletMessage.id),
            request_type: requestType,
            trace_id: bridgeIncomingMessage?.traceId
        });

        if (!('event' in walletMessage)) {
            const id = walletMessage.id.toString();
            const resolve = this.pendingRequests.get(id);
            if (!resolve) {
                logDebug(`Response id ${id} doesn't match any request's id`);
                return;
            }

            resolve({ ...walletMessage, traceId });
            this.pendingRequests.delete(id);
            return;
        }

        if (walletMessage.id !== undefined) {
            const lastId = await this.connectionStorage.getLastWalletEventId();

            if (lastId !== undefined && walletMessage.id <= lastId) {
                logError(
                    `Received event id (=${walletMessage.id}) must be greater than stored last wallet event id (=${lastId}) `
                );
                return;
            }

            if (walletMessage.event !== 'connect') {
                await this.connectionStorage.storeLastWalletEventId(walletMessage.id);
            }
        }

        // `this.listeners` might be modified in the event handler
        const listeners = this.listeners;

        if (walletMessage.event === 'connect') {
            await this.updateSession(walletMessage, bridgeIncomingMessage.from);
        }

        if (walletMessage.event === 'disconnect') {
            logDebug(`Removing bridge and session: received disconnect event`);
            await this.removeBridgeAndSession();
        }

        listeners.forEach(listener => listener({ ...walletMessage, traceId }));
    }

    private async gatewayErrorsListener(e: Event): Promise<void> {
        throw new TonConnectError(`Bridge error ${JSON.stringify(e)}`);
    }

    private async updateSession(
        connectEvent: ConnectEventSuccess,
        walletPublicKey: string
    ): Promise<void> {
        this.session = {
            ...this.session!,
            walletPublicKey
        };

        const tonAddrItem: TonAddressItemReply = connectEvent.payload.items.find(
            item => item.name === 'ton_addr'
        ) as TonAddressItemReply;

        const connectEventToSave: BridgeConnectionHttp['connectEvent'] = {
            ...connectEvent,
            payload: {
                ...connectEvent.payload,
                items: [tonAddrItem]
            }
        };

        await this.connectionStorage.storeConnection({
            type: 'http',
            session: this.session,
            lastWalletEventId: connectEvent.id,
            connectEvent: connectEventToSave,
            nextRpcRequestId: 0,
            walletAppName:
                this.identifyConnectedWallet(
                    this.session.bridgeUrl,
                    connectEvent.payload.device.appName
                ) ?? this.walletAppName
        });
    }

    /**
     * Closes the connection and removes its stored record. Only the record of `sessionId` is
     * removed, so a connection that has replaced this one in the storage stays there.
     */
    private async removeBridgeAndSession(
        sessionId = this.session?.sessionCrypto.sessionId
    ): Promise<void> {
        this.closeConnection();
        // Without a session nothing in the storage is ours: the record there belongs to a newer connection.
        if (sessionId) {
            await this.connectionStorage.removeHttpConnection(sessionId);
        }
    }

    private async openGateways(
        sessionCrypto: SessionCrypto,
        options?: OptionalTraceable<{
            openingDeadlineMS?: number;
            signal?: AbortSignal;
        }>
    ): Promise<void> {
        const traceId = options?.traceId ?? UUIDv7();
        if (Array.isArray(this.walletConnectionSource)) {
            // close all gateways before opening new ones
            this.pendingGateways.map(bridge => bridge.close().catch());

            // open new gateways
            this.pendingGateways = this.walletConnectionSource.map(source => {
                const gateway = new BridgeGateway(
                    this.connectionStorage.storage,
                    source.bridgeUrl,
                    sessionCrypto.sessionId,
                    () => {},
                    () => {},
                    this.analyticsManager
                );

                gateway.setListener(message =>
                    this.pendingGatewaysListener(gateway, source.bridgeUrl, message)
                );

                return gateway;
            });

            // Wait until all gateways but the optional ones have opened or reported an error
            const gatewaysToWaitFor = Math.max(
                this.pendingGateways.length - this.optionalOpenGateways,
                1
            );

            await waitForSome(
                this.pendingGateways.map(bridge => {
                    // The retries below never settle for a bridge that cannot be reached, so
                    // such a bridge is waited for only until its first connection error.
                    const failedToConnect = new Promise<void>(resolve =>
                        bridge.setConnectFailureListener(resolve)
                    );
                    const opened = callForSuccess(
                        (_options): Promise<void> => {
                            // A gateway out of the pending list is either closed already or the
                            // one the wallet answered through, so it is left as it is.
                            if (!this.pendingGateways.some(item => item === bridge)) {
                                return Promise.resolve();
                            }

                            return bridge.registerSession({
                                openingDeadlineMS:
                                    options?.openingDeadlineMS ?? this.defaultOpeningDeadlineMS,
                                signal: _options.signal,
                                traceId
                            });
                        },
                        {
                            attempts: Number.MAX_SAFE_INTEGER,
                            delayMs: this.defaultRetryTimeoutMS,
                            signal: options?.signal
                        }
                    );

                    return Promise.race([opened, failedToConnect]);
                }),
                gatewaysToWaitFor
            );

            return;
        } else {
            if (this.gateway) {
                logDebug(`Gateway is already opened, closing previous gateway`);
                await this.gateway.close();
            }

            this.gateway = new BridgeGateway(
                this.connectionStorage.storage,
                this.walletConnectionSource.bridgeUrl,
                sessionCrypto.sessionId,
                this.gatewayListener.bind(this),
                this.gatewayErrorsListener.bind(this),
                this.analyticsManager
            );
            return await this.gateway.registerSession({
                openingDeadlineMS: options?.openingDeadlineMS,
                signal: options?.signal,
                traceId
            });
        }
    }

    private closeGateways(options?: { except: BridgeGateway }): void {
        this.gateway?.close();
        this.pendingGateways
            .filter(item => item !== options?.except)
            .forEach(bridge => bridge.close());
        this.pendingGateways = [];
    }
}

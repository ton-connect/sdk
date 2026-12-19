import {
    getWalletsModalIsOpened,
    lastOpenedLink,
    lastSelectedWalletInfo,
    resetLastVisibleWalletsInfo,
    setLastSelectedWalletInfo,
    walletsModalState
} from 'src/app/state/modals-state';
import { createEffect, on } from 'solid-js';
import {
    EmbeddedRequest,
    ConnectAdditionalRequest,
    isConnectUrl,
    isWalletInfoCurrentlyEmbedded,
    ITonConnect,
    OptionalTraceable,
    Traceable,
    UUIDv7,
    WalletInfoCurrentlyEmbedded,
    Consumable
} from '@tonconnect/sdk';
import { appState } from 'src/app/state/app.state';
import { widgetController } from 'src/app/widget-controller';
import { WalletsModal, WalletsModalCloseReason, WalletsModalState } from 'src/models/wallets-modal';
import { isInTMA, sendExpand } from 'src/app/utils/tma-api';
import { TonConnectUITracker } from 'src/tracker/ton-connect-ui-tracker';
import { logError } from 'src/app/utils/log';

interface WalletsModalManagerCreateOptions {
    /**
     * TonConnect instance.
     */
    connector: ITonConnect;

    /**
     * Set connect request parameters callback.
     */
    setConnectRequestParametersCallback: (
        callback: (parameters?: ConnectAdditionalRequest) => void
    ) => void;

    /**
     * Emits user action event to the EventDispatcher. By default, it uses `window.dispatchEvent` for browser environment.
     */
    tracker: TonConnectUITracker;
}

/**
 * Manages the modal window state.
 */
export class WalletsModalManager implements WalletsModal {
    /**
     * TonConnect instance.
     * @internal
     */
    private readonly connector: ITonConnect;

    /**
     * Callback to call when the connection parameters are received.
     * @internal
     */
    private readonly setConnectRequestParametersCallback: (
        callback: (parameters?: ConnectAdditionalRequest) => void
    ) => void;

    /**
     * List of subscribers to the modal window state changes.
     * @internal
     */
    private consumers: Array<(state: WalletsModalState) => void> = [];

    /**
     * Emits user action event to the EventDispatcher. By default, it uses `window.dispatchEvent` for browser environment.
     * @internal
     */
    private readonly tracker: TonConnectUITracker;

    /**
     * Current modal window state.
     */
    public state: WalletsModalState = walletsModalState();

    constructor(options: WalletsModalManagerCreateOptions) {
        this.connector = options.connector;
        this.tracker = options.tracker;
        this.setConnectRequestParametersCallback = options.setConnectRequestParametersCallback;

        createEffect(() => {
            const state = walletsModalState();
            this.state = state;
            this.consumers.forEach(consumer => consumer(state));
        });

        // A closed modal shows no list. A wallet picked after it closes, named by the dApp or the
        // one the page runs in, would otherwise be credited to the list the modal showed last.
        createEffect(
            on(
                getWalletsModalIsOpened,
                isOpened => {
                    if (!isOpened) {
                        resetLastVisibleWalletsInfo();
                    }
                },
                { defer: true }
            )
        );

        // Deferred: when the page loads, the signal holds the wallet restored from storage, which
        // nobody picked in this page. Reported, it was a selection on every load, with no list,
        // trace or session of its own, and it hid a real pick of the same wallet that followed.
        createEffect(
            on(
                lastSelectedWalletInfo,
                async (selectedWallet, previousWallet) => {
                    try {
                        const { wallets, walletsMenu } = widgetController.getLastVisibleWallets();
                        if (selectedWallet && 'appName' in selectedWallet) {
                            if (
                                previousWallet &&
                                'appName' in previousWallet &&
                                previousWallet.appName === selectedWallet.appName
                            ) {
                                return;
                            }

                            const clientId = await this.connector.getSessionId();
                            this.tracker.trackSelectedWallet(
                                wallets.map(wallet => wallet.name),
                                selectedWallet,
                                walletsMenu,
                                '',
                                undefined,
                                clientId,
                                this.state.traceId
                            );
                        }
                    } catch (error) {
                        logError(error);
                    }
                },
                { defer: true }
            )
        );

        createEffect(
            on(lastOpenedLink, async openedLink => {
                try {
                    const { wallets, walletsMenu } = widgetController.getLastVisibleWallets();
                    if (isConnectUrl(openedLink.link)) {
                        const selectedWallet = lastSelectedWalletInfo();
                        const clientId = await this.connector.getSessionId();
                        this.tracker.trackSelectedWallet(
                            wallets.map(wallet => wallet.name),
                            selectedWallet && 'appName' in selectedWallet ? selectedWallet : null,
                            walletsMenu,
                            openedLink.link,
                            openedLink.type,
                            clientId,
                            this.state.traceId
                        );
                    }
                } catch (error) {
                    logError(error);
                }
            })
        );
    }

    /**
     * Opens the modal window.
     */
    public async open(
        options?: OptionalTraceable<{ embeddedRequest?: Consumable<EmbeddedRequest> }>
    ): Promise<void> {
        const traceId = options?.traceId ?? UUIDv7();

        this.tracker.trackConnectionStarted(traceId);
        const walletsList = await this.connector.getWallets();
        const embeddedWallet = walletsList.find(isWalletInfoCurrentlyEmbedded);

        if (embeddedWallet) {
            return this.connectEmbeddedWallet(embeddedWallet, { traceId });
        } else {
            return this.openWalletsModal({ traceId, embeddedRequest: options?.embeddedRequest });
        }
    }

    /**
     * Closes the modal window.
     * @default 'action-cancelled'
     */
    public close(reason: WalletsModalCloseReason = 'action-cancelled'): void {
        if (reason === 'action-cancelled') {
            this.tracker.trackConnectionError('Connection was cancelled');
        }
        widgetController.closeWalletsModal(reason);
    }

    /**
     * Subscribe to the modal window state changes, returns unsubscribe function.
     */
    public onStateChange(onChange: (state: WalletsModalState) => void): () => void {
        this.consumers.push(onChange);

        return () => {
            this.consumers = this.consumers.filter(consumer => consumer !== onChange);
        };
    }

    /**
     * Initiates a connection with an embedded wallet.
     * @param embeddedWallet - Information about the embedded wallet to connect to.
     * @internal
     */
    private connectEmbeddedWallet(
        embeddedWallet: WalletInfoCurrentlyEmbedded,
        options: Traceable
    ): void {
        const connect = (parameters?: ConnectAdditionalRequest): void => {
            this.tracker.trackWalletSelected(
                embeddedWallet.appName,
                'embedded',
                'auto-embedded',
                options.traceId
            );
            setLastSelectedWalletInfo(embeddedWallet);
            this.connector.connect({ jsBridgeKey: embeddedWallet.jsBridgeKey }, parameters, {
                traceId: options.traceId
            });
        };

        const additionalRequest = appState.connectRequestParameters;
        if (additionalRequest?.state === 'loading') {
            this.setConnectRequestParametersCallback(connect);
        } else {
            connect(additionalRequest?.value);
        }
    }

    /**
     * Opens the modal window to connect to an external wallet, and waits when modal window is opened.
     * @internal
     */
    private async openWalletsModal(
        options: Traceable & { embeddedRequest?: Consumable<EmbeddedRequest> }
    ): Promise<void> {
        if (isInTMA()) {
            sendExpand();
        }

        widgetController.openWalletsModal({
            traceId: options.traceId,
            embeddedRequest: options.embeddedRequest
        });

        return new Promise<void>(resolve => {
            const unsubscribe = this.onStateChange(state => {
                const { status } = state;
                if (status === 'opened') {
                    unsubscribe();
                    resolve();
                }
            });
        });
    }
}

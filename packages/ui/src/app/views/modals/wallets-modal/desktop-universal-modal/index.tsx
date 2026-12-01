import {
    Component,
    createEffect,
    createMemo,
    createSignal,
    createUniqueId,
    For,
    onCleanup,
    Show
} from 'solid-js';
import { Transition } from 'solid-transition-group';
import {
    DesktopUniversalModalStyled,
    H2AvailableWalletsStyled,
    H2Styled,
    OtherWalletsToggleStyled,
    QRCodeStyled,
    TelegramButtonStyled,
    WalletsContainerStyled,
    WalletsRowStyled
} from './style';
import {
    ConnectAdditionalRequest,
    WalletInfoRemote,
    WalletMissingRequiredFeaturesError,
    WalletWrongNetworkError
} from '@tonconnect/sdk';
import { appState } from 'src/app/state/app.state';
import { setLastSelectedWalletInfo, setLastVisibleWalletsInfo } from 'src/app/state/modals-state';
import { FourWalletsItem, H1, TelegramIcon, WalletLabeledItem } from 'src/app/components';
import { foldWalletsRow, unfoldWalletsRow } from 'src/app/components/wallets-row-toggle';
import { Translation } from 'src/app/components/typography/Translation';
import { QrDiamond } from '../qr-diamond';
import { UIWalletInfo } from 'src/app/models/ui-wallet-info';

import {
    addReturnStrategy,
    carryUniversalLinkToTelegram,
    redirectToTelegram
} from 'src/app/utils/url-strategy-helpers';
import { bridgesIsEqual, getUniqueBridges } from 'src/app/utils/bridge';
import { WalletsModalState } from 'src/models';
import { orderWalletsByRank } from 'src/app/utils/wallets';
import { TELEGRAM_WALLET_APP_NAME } from 'src/app/env/WALLET_APP_NAMES';

interface DesktopUniversalModalProps {
    additionalRequest: ConnectAdditionalRequest;

    walletsList: UIWalletInfo[];

    walletModalState: WalletsModalState;

    onSelect: (walletInfo: UIWalletInfo) => void;

    onSelectAllWallets: () => void;

    /**
     * Whether the folded wallets row is open. The modal keeps it, so the row stays open while the
     * user visits another screen of the modal and comes back; without it, this screen keeps it.
     */
    rowUnfolded?: boolean;

    onRowUnfoldedChange?: (unfolded: boolean) => void;
}

export const DesktopUniversalModal: Component<DesktopUniversalModalProps> = props => {
    const [popupOpened, setPopupOpened] = createSignal(false);
    const connector = appState.connector;

    const walletsBridges = createMemo(() => getUniqueBridges(props.walletsList), null, {
        equals: bridgesIsEqual
    });

    setLastSelectedWalletInfo({ openMethod: 'qrcode' });

    /**
     * The first wallet to answer the request takes it, and the connector stops listening on the
     * other bridges even when the answer is an error, such as a decline in Telegram. So an error
     * the wallet answers with starts a new request, and the QR code and the Telegram button work
     * again.
     *
     * A wallet that connected on the wrong network, or without the required features, is not one:
     * the connector reports it while it is still disconnecting that wallet's session, which a new
     * request would close from under it. Those keep the request, as they do for a scanned wallet.
     *
     * The error only bumps a signal: the connector still calls a listener removed while it
     * dispatches the error, as when the modal leaves this screen for the wallet's own, and once
     * the screen is gone nothing reads the signal.
     */
    const [requestRound, setRequestRound] = createSignal(0);
    const [telegramOpened, setTelegramOpened] = createSignal(false);
    onCleanup(
        connector.onStatusChange(
            () => {},
            error => {
                if (
                    error instanceof WalletWrongNetworkError ||
                    error instanceof WalletMissingRequiredFeaturesError
                ) {
                    return;
                }
                setTelegramOpened(false);
                setRequestRound(round => round + 1);
            }
        )
    );

    // Built as the modal renders, to show a QR — nobody has chosen to connect yet.
    const request = createMemo(() => {
        requestRound();
        return connector.connect(walletsBridges(), props.additionalRequest, {
            traceId: props.walletModalState.traceId,
            linkDisplayOnly: true
        });
    });

    /**
     * With `isCompact`, Telegram gets its own button under the QR code, as on the phone, as long as
     * it can take the request, and leaves the row and the View all tile to the other wallets.
     */
    const telegramWallet = createMemo(
        () =>
            (appState.isCompact &&
                props.walletsList.find(
                    wallet =>
                        wallet.appName === TELEGRAM_WALLET_APP_NAME &&
                        wallet.isSupportRequiredFeatures
                )) ||
            null,
        null
    );

    /**
     * Opens Telegram, Telegram Desktop where it is installed, on the QR code's request rather than
     * a new one, so the QR code keeps working: the request waits on the bridges of the whole list,
     * Telegram's among them, and the first wallet to answer it is connected.
     */
    const onOpenTelegram = (wallet: UIWalletInfo): void => {
        const traceId = props.walletModalState.traceId;

        // No screen of Telegram's follows, so the click is the selection, as on the phone.
        if (traceId) {
            appState.tracker.trackWalletSelected(
                wallet.appName,
                'universal-modal',
                'manual',
                traceId
            );
        }
        // The QR code reported its link as display-only, and opening it is the initiation.
        appState.tracker.trackConnectionInitiated({ kind: 'http-any-wallet' }, traceId);
        // Without the wallet: whichever answers is named then, and the QR code may still bring
        // another one.
        setLastSelectedWalletInfo({ openMethod: 'universal-link' });

        // A click after the first opens the web page, as when the app did not open.
        const forceRedirect = telegramOpened();
        setTelegramOpened(true);

        redirectToTelegram(
            carryUniversalLinkToTelegram(request()!, (wallet as WalletInfoRemote).universalLink),
            {
                returnStrategy: appState.returnStrategy,
                twaReturnUrl: appState.twaReturnUrl,
                forceRedirect
            }
        );
    };

    /** The wallets the row and its View all tile draw from: all but the one with its own button. */
    const rowWalletsList = (): UIWalletInfo[] =>
        props.walletsList.filter(wallet => wallet !== telegramWallet());

    const supportedWallets = createMemo(
        () =>
            orderWalletsByRank(rowWalletsList().filter(wallet => wallet.isSupportRequiredFeatures)),
        null
    );

    const visibleWallets = createMemo(() => supportedWallets().slice(0, 3), null);

    /**
     * The tile previews the wallets that follow the visible ones on All Wallets, which lists the
     * supported wallets first and the others after them, each by rank.
     */
    const fourWalletsItem = createMemo(
        () =>
            [
                ...supportedWallets(),
                ...orderWalletsByRank(
                    rowWalletsList().filter(wallet => !wallet.isSupportRequiredFeatures)
                )
            ]
                .filter(wallet => !visibleWallets().find(w => w.appName === wallet.appName))
                .slice(0, 4),
        null
    );

    /**
     * `isCompact` folds the row away under an "Other wallets" toggle, which the QR code above it
     * leaves the screen enough to offer without, as long as the row has a wallet to unfold. The row
     * starts folded whenever the modal is opened.
     */
    const isRowFoldable = (): boolean => appState.isCompact && rowWalletsList().length > 0;
    const [ownRowUnfolded, setOwnRowUnfolded] = createSignal(false);
    const isRowUnfolded = (): boolean => props.rowUnfolded ?? ownRowUnfolded();
    const setIsRowUnfolded = (unfolded: boolean): void => {
        if (props.onRowUnfoldedChange) {
            props.onRowUnfoldedChange(unfolded);
        } else {
            setOwnRowUnfolded(unfolded);
        }
    };
    const isRowShown = (): boolean => !isRowFoldable() || isRowUnfolded();
    const rowId = createUniqueId();
    const toggleId = createUniqueId();

    // Telegram's button is always seen, the row tiles only once the row is unfolded.
    createEffect(() =>
        setLastVisibleWalletsInfo({
            walletsMenu: 'main_screen',
            wallets: [telegramWallet(), ...(isRowShown() ? visibleWallets() : [])].filter(
                (wallet): wallet is UIWalletInfo => !!wallet
            )
        })
    );

    /** The toggle previews the row's first tiles: the visible wallets, then those of View all. */
    const toggleIcons = (): string[] =>
        [...visibleWallets(), ...fourWalletsItem()].slice(0, 3).map(wallet => wallet.imageUrl);

    return (
        <DesktopUniversalModalStyled
            onClick={() => setPopupOpened(false)}
            data-tc-wallets-modal-universal-desktop="true"
        >
            <H1 translationKey="walletModal.desktopUniversalModal.connectYourWallet">
                Connect your wallet
            </H1>
            <QRCodeStyled
                sourceUrl={addReturnStrategy(request()!, 'none')}
                disableCopy={popupOpened()}
                logo={<QrDiamond />}
            />
            <H2Styled translationKey="walletModal.desktopUniversalModal.scan">
                Scan with your mobile wallet
            </H2Styled>
            <Show when={telegramWallet()}>
                <TelegramButtonStyled
                    shiny
                    icon={<TelegramIcon />}
                    onClick={() => onOpenTelegram(telegramWallet()!)}
                >
                    <Translation translationKey="common.connectTelegram">
                        Connect Telegram
                    </Translation>
                </TelegramButtonStyled>
            </Show>
            <Show
                when={isRowFoldable()}
                fallback={
                    <H2AvailableWalletsStyled translationKey="walletModal.desktopUniversalModal.availableWallets">
                        Available wallets
                    </H2AvailableWalletsStyled>
                }
            >
                <OtherWalletsToggleStyled
                    id={toggleId}
                    rowId={rowId}
                    open={isRowUnfolded()}
                    walletIcons={toggleIcons()}
                    translationKey="walletModal.desktopUniversalModal.otherWallets"
                    onClick={() => setIsRowUnfolded(!isRowUnfolded())}
                />
            </Show>
            <Transition onEnter={unfoldWalletsRow} onExit={foldWalletsRow}>
                <Show when={isRowShown()}>
                    <WalletsRowStyled
                        id={rowId}
                        role={isRowFoldable() ? 'group' : undefined}
                        aria-labelledby={isRowFoldable() ? toggleId : undefined}
                        foldable={isRowFoldable()}
                    >
                        <WalletsContainerStyled>
                            <For each={visibleWallets()}>
                                {wallet => (
                                    <li>
                                        <WalletLabeledItem
                                            wallet={wallet}
                                            onClick={() => props.onSelect(wallet)}
                                        />
                                    </li>
                                )}
                            </For>
                            <FourWalletsItem
                                images={fourWalletsItem().map(i => i.imageUrl)}
                                onClick={() => props.onSelectAllWallets()}
                            />
                        </WalletsContainerStyled>
                    </WalletsRowStyled>
                </Show>
            </Transition>
        </DesktopUniversalModalStyled>
    );
};

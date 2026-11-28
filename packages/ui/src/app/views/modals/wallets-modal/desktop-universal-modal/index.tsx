import {
    Component,
    createEffect,
    createMemo,
    createSignal,
    createUniqueId,
    For,
    Show
} from 'solid-js';
import { Transition } from 'solid-transition-group';
import {
    DesktopUniversalModalStyled,
    H2AvailableWalletsStyled,
    H2Styled,
    OtherWalletsToggleStyled,
    QRCodeStyled,
    WalletsContainerStyled,
    WalletsRowStyled
} from './style';
import { ConnectAdditionalRequest } from '@tonconnect/sdk';
import { appState } from 'src/app/state/app.state';
import { setLastSelectedWalletInfo, setLastVisibleWalletsInfo } from 'src/app/state/modals-state';
import { FourWalletsItem, H1, WalletLabeledItem } from 'src/app/components';
import { foldWalletsRow, unfoldWalletsRow } from 'src/app/components/wallets-row-toggle';
import { QrDiamond } from '../qr-diamond';
import { UIWalletInfo } from 'src/app/models/ui-wallet-info';

import { addReturnStrategy } from 'src/app/utils/url-strategy-helpers';
import { bridgesIsEqual, getUniqueBridges } from 'src/app/utils/bridge';
import { WalletsModalState } from 'src/models';
import { orderWalletsByRank } from 'src/app/utils/wallets';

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
    // Built as the modal renders, to show a QR — nobody has chosen to connect yet.
    const request = createMemo(() =>
        connector.connect(walletsBridges(), props.additionalRequest, {
            traceId: props.walletModalState.traceId,
            linkDisplayOnly: true
        })
    );

    const supportedWallets = createMemo(
        () =>
            orderWalletsByRank(
                props.walletsList.filter(wallet => wallet.isSupportRequiredFeatures)
            ),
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
                    props.walletsList.filter(wallet => !wallet.isSupportRequiredFeatures)
                )
            ]
                .filter(wallet => !visibleWallets().find(w => w.appName === wallet.appName))
                .slice(0, 4),
        null
    );

    /**
     * `isCompact` folds the row away under an "Other wallets" toggle, which the QR code above it
     * leaves the screen enough to offer without. The row starts folded whenever the modal is opened.
     */
    const isRowFoldable = (): boolean => appState.isCompact && props.walletsList.length > 0;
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

    // The row tiles are only seen once the row is unfolded.
    createEffect(() =>
        setLastVisibleWalletsInfo({
            walletsMenu: 'main_screen',
            wallets: isRowShown() ? visibleWallets() : []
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

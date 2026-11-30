import { Component, createSignal, For, Show } from 'solid-js';
import {
    DesktopSelectWalletModalStyled,
    FirstWalletsUl,
    WalletsUl,
    H1Styled,
    StyledIconButton,
    WalletLabeledItemStyled,
    WalletsNotSupportedNotifier,
    ErrorBoxStyled,
    WalletsNotSupportedNotifierText
} from './style';
import { isMobile } from 'src/app/hooks/isMobile';
import { orderWalletsByRank, supportsWalletSheet } from 'src/app/utils/wallets';
import { ScrollContainer } from 'src/app/components/scroll-container';
import { ExclamationIcon } from 'src/app/components/icons/exclamation-icon';
import { Transition } from 'solid-transition-group';
import { animate } from 'src/app/utils/animate';
import { ErrorIcon, Text } from 'src/app/components';
import { UIWalletInfo } from 'src/app/models/ui-wallet-info';
import { setLastVisibleWalletsInfo } from 'src/app/state/modals-state';
import { appState } from 'src/app/state/app.state';
import { isInTMA } from 'src/app/utils/tma-api';
import { isWalletConnectInitialized } from '@tonconnect/sdk';
import { WALLET_CONNECT_APP_NAME, WALLET_CONNECT_WALLET_NAME } from 'src/app/env/WALLET_CONNECT';
import { IMG } from 'src/app/env/IMG';
import { TELEGRAM_WALLET_APP_NAME } from 'src/app/env/WALLET_APP_NAMES';
import { EASE_STANDARD } from 'src/app/styles/motion';

function hasTelegram(wallets: UIWalletInfo[]): boolean {
    return wallets.some(wallet => wallet.appName === TELEGRAM_WALLET_APP_NAME);
}

export interface DesktopSelectWalletModalProps {
    walletsList: UIWalletInfo[];

    featureCheckMode?: 'strict' | 'soft' | 'hide';

    onBack: () => void;

    onSelect: (walletInfo: UIWalletInfo) => void;

    /**
     * Analytics trace for the open modal. Needed here because the WalletConnect entry connects
     * directly rather than going through `onSelect`, so it is the one pick this screen has to
     * report itself.
     */
    traceId?: string;
}

export const AllWalletsListModal: Component<DesktopSelectWalletModalProps> = props => {
    const maxHeight = (): number | undefined => (isMobile() ? undefined : 510);

    const connector = appState.connector;
    const additionalRequest = appState.connectRequestParameters;

    const connectWalletConnect = (): void => {
        // Reported as a selection on both platforms, unlike a wallet tile: WalletConnect hands
        // off to its own picker immediately, so our connection screen — the thing that makes a
        // desktop pick only a preselection — never renders.
        if (props.traceId) {
            appState.tracker.trackWalletSelected(
                WALLET_CONNECT_APP_NAME,
                'all-wallets-list',
                'manual',
                props.traceId
            );
        }

        connector.connect(
            { type: 'wallet-connect' },
            additionalRequest?.state === 'ready' ? additionalRequest.value : undefined,
            { traceId: props.traceId }
        );
    };

    const [errorSupportOpened, setErrorSupportOpened] = createSignal<UIWalletInfo | null>(null);
    let timeoutId: null | ReturnType<typeof setTimeout> = null;
    const onErrorClick = (wallet: UIWalletInfo): void => {
        setErrorSupportOpened(wallet);

        if (timeoutId != null) {
            clearTimeout(timeoutId);
        }

        timeoutId = setTimeout(() => setErrorSupportOpened(null), 1500);
    };

    const handleSelectWallet = (wallet: UIWalletInfo): void => {
        if (!wallet.isSupportRequiredFeatures && props.featureCheckMode === 'strict') {
            onErrorClick(wallet);
            return;
        }
        props.onSelect(wallet);
    };

    const walletsList = (): UIWalletInfo[] =>
        isMobile() ? props.walletsList.filter(supportsWalletSheet) : props.walletsList;

    const supportedWallets = (): UIWalletInfo[] =>
        orderWalletsByRank(walletsList().filter(wallet => wallet.isSupportRequiredFeatures));
    setLastVisibleWalletsInfo({
        walletsMenu: 'other_wallets',
        wallets: supportedWallets()
    });

    const unsupportedWallets = (): UIWalletInfo[] =>
        orderWalletsByRank(walletsList().filter(wallet => !wallet.isSupportRequiredFeatures));

    return (
        <DesktopSelectWalletModalStyled data-tc-wallets-modal-list="true">
            <StyledIconButton icon="arrow" onClick={() => props.onBack()} />
            <H1Styled translationKey="walletModal.wallets">Wallets</H1Styled>
            <ScrollContainer maxHeight={maxHeight()}>
                <FirstWalletsUl>
                    <For each={supportedWallets()}>
                        {wallet => (
                            <li>
                                <WalletLabeledItemStyled
                                    wallet={wallet}
                                    besideTelegram={hasTelegram(supportedWallets())}
                                    onClick={() => props.onSelect(wallet)}
                                />
                            </li>
                        )}
                    </For>
                    <Show when={!isInTMA() && isWalletConnectInitialized()}>
                        <WalletLabeledItemStyled
                            wallet={{
                                type: 'wallet-connect',
                                name: WALLET_CONNECT_WALLET_NAME,
                                appName: WALLET_CONNECT_APP_NAME,
                                imageUrl: IMG.WALLET_CONNECT
                            }}
                            onClick={connectWalletConnect}
                        />
                    </Show>
                </FirstWalletsUl>
                <Show when={unsupportedWallets().length > 0 && props.featureCheckMode !== 'hide'}>
                    <WalletsNotSupportedNotifier>
                        <WalletsNotSupportedNotifierText translationKey="walletModal.allWallets.walletsBelowNotSupported">
                            The wallets below don’t support all features of the connected service.
                            You can use your recovery phrase in one of the supported wallets above.
                        </WalletsNotSupportedNotifierText>
                        <ExclamationIcon size="28" />
                    </WalletsNotSupportedNotifier>
                    <WalletsUl>
                        <For each={unsupportedWallets()}>
                            {wallet => (
                                <li>
                                    <WalletLabeledItemStyled
                                        wallet={wallet}
                                        besideTelegram={hasTelegram(unsupportedWallets())}
                                        onClick={() => handleSelectWallet(wallet)}
                                        withOpacity={props.featureCheckMode === 'strict'}
                                    />
                                </li>
                            )}
                        </For>
                    </WalletsUl>
                    <Transition
                        onBeforeEnter={el => {
                            animate(
                                el,
                                [
                                    { opacity: 0, transform: 'translate(-50%, 44px)' },
                                    { opacity: 1, transform: 'translate(-50%, 0)' }
                                ],
                                {
                                    duration: 220,
                                    easing: EASE_STANDARD
                                }
                            );
                        }}
                        onExit={(el, done) => {
                            animate(
                                el,
                                [
                                    { opacity: 1, transform: 'translate(-50%, 0)' },
                                    { opacity: 0, transform: 'translate(-50%, 44px)' }
                                ],
                                {
                                    duration: 220,
                                    easing: EASE_STANDARD
                                }
                            ).finished.then(() => {
                                done();
                            });
                        }}
                    >
                        <Show when={errorSupportOpened()}>
                            <ErrorBoxStyled>
                                <ErrorIcon size="xs" />
                                <Text
                                    translationKey="walletModal.allWallets.walletNotSupportService"
                                    translationValues={{ name: errorSupportOpened()!.name }}
                                >
                                    {errorSupportOpened()!.name} doesn’t support connected service
                                </Text>
                            </ErrorBoxStyled>
                        </Show>
                    </Transition>
                </Show>
            </ScrollContainer>
        </DesktopSelectWalletModalStyled>
    );
};

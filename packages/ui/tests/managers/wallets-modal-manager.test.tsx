// @vitest-environment jsdom
import { afterEach, describe, expect, it, Mock, vi } from 'vitest';

/**
 * The wallet picked on an earlier visit, which the page finds in storage when it loads. It is put
 * there before any module loads, as a browser has it before the page's script runs.
 */
const { STORED_WALLET } = vi.hoisted(() => {
    const STORED_WALLET = {
        appName: 'tonkeeper',
        name: 'Tonkeeper',
        imageUrl: '',
        aboutUrl: '',
        platforms: ['ios', 'android', 'chrome'],
        universalLink: 'https://tonkeeper.example/ton-connect',
        bridgeUrl: 'https://tonkeeper.example/bridge',
        openMethod: 'universal-link'
    };
    localStorage.setItem('ton-connect-ui_last-selected-wallet-info', JSON.stringify(STORED_WALLET));
    return { STORED_WALLET };
});

import { createRoot } from 'solid-js';
import { ITonConnect, WalletInfoCurrentlyEmbedded } from '@tonconnect/sdk';
import {
    lastSelectedWalletInfo,
    setLastOpenedLink,
    setLastSelectedWalletInfo,
    setLastVisibleWalletsInfo
} from 'src/app/state/modals-state';
import { widgetController } from 'src/app/widget-controller';
import { WalletsModalManager } from 'src/managers/wallets-modal-manager';
import { TonConnectUITracker } from 'src/tracker/ton-connect-ui-tracker';
import { UIWalletInfo } from 'src/app/models/ui-wallet-info';
import { WalletInfoWithOpenMethod } from 'src/models/connected-wallet';
import { DesktopConnectionModal } from 'src/app/views/modals/wallets-modal/desktop-connection-modal';
import { SingleWalletModal } from 'src/app/views/modals/wallets-modal/single-wallet-modal';
import {
    clickButton,
    mountModal,
    OPENED,
    remoteWallet
} from '../app/views/modals/wallets-modal/harness';

const CONNECT_LINK =
    'https://tonkeeper.example/ton-connect?v=2&id=abc&r=' +
    encodeURIComponent(
        JSON.stringify({
            manifestUrl: 'https://app.example/manifest.json',
            items: [{ name: 'ton_addr' }]
        })
    );

/**
 * The v1 `connection-selected-wallet` event is sent by a watcher on the last selected wallet,
 * which the manager sets up. The signal is loaded from storage when the page loads, so the
 * watcher must report only the wallets picked on this page, each once, and credit each pick to
 * the list the user picked it from.
 */
type Harness = {
    manager: WalletsModalManager;
    /** v1 `connection-selected-wallet`. */
    trackSelectedWallet: Mock;
    /** v2 `wallet-selected`. */
    trackWalletSelected: Mock;
    /** v2 `wallet-preselected`. */
    trackWalletPreselected: Mock;
};

let disposers: (() => void)[] = [];
afterEach(() => {
    disposers.forEach(dispose => dispose());
    disposers = [];
    vi.restoreAllMocks();
});

function createManager(walletsList: unknown[] = []): Harness {
    const trackSelectedWallet = vi.fn();
    const trackWalletSelected = vi.fn();
    const trackWalletPreselected = vi.fn();
    const tracker = {
        trackSelectedWallet,
        trackWalletSelected,
        trackWalletPreselected,
        trackConnectionStarted: vi.fn(),
        trackConnectionError: vi.fn()
    } as unknown as TonConnectUITracker;
    const connector = {
        getSessionId: vi.fn(async () => 'session-1'),
        getWallets: vi.fn(async () => walletsList),
        connect: vi.fn()
    } as unknown as ITonConnect;

    let manager!: WalletsModalManager;
    createRoot(dispose => {
        disposers.push(dispose);
        manager = new WalletsModalManager({
            connector,
            tracker,
            setConnectRequestParametersCallback: () => {}
        });
    });

    return { manager, trackSelectedWallet, trackWalletSelected, trackWalletPreselected };
}

/** The watcher awaits the session id, and the modal opens and closes on a timer. */
const settle = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 0));

/** A page that has no wallet in storage, and no list on screen. */
function clearSelection(): void {
    setLastSelectedWalletInfo(null);
    setLastVisibleWalletsInfo({ walletsMenu: 'explicit_wallet', wallets: [] });
}

function uiWallet(appName: string): UIWalletInfo {
    return { ...remoteWallet(appName, ['ios', 'android']), isSupportRequiredFeatures: true };
}

describe('managers/wallets-modal-manager: v1 selected-wallet event', () => {
    it('reports nothing for the wallet restored from storage on load', async () => {
        expect(lastSelectedWalletInfo()).toEqual(STORED_WALLET);

        const h = createManager();
        await settle();

        expect(h.trackSelectedWallet).not.toHaveBeenCalled();
        setLastOpenedLink({ link: 'https://app.example/help' });
        await settle();
        expect(h.trackSelectedWallet).not.toHaveBeenCalled();
    });

    it('reports a real pick of the restored wallet once, as a pick with no list shown', async () => {
        const h = createManager();
        await settle();

        const picked = {
            ...STORED_WALLET,
            openMethod: 'custom-deeplink'
        } as WalletInfoWithOpenMethod;
        setLastSelectedWalletInfo(picked);
        // The fallback to the universal link changes how the same wallet is opened, not which
        setLastSelectedWalletInfo({ ...picked, openMethod: 'universal-link' });
        await settle();

        expect(h.trackSelectedWallet).toHaveBeenCalledTimes(1);
        expect(h.trackSelectedWallet.mock.calls[0]).toEqual([
            [],
            picked,
            'explicit_wallet',
            '',
            undefined,
            'session-1',
            undefined
        ]);
        expect(h.trackSelectedWallet.mock.calls[0]![1]).toBe(picked);
    });

    it('keeps a universal connect link even though no wallet was named', async () => {
        clearSelection();
        const h = createManager();
        setLastSelectedWalletInfo({ openMethod: 'universal-link' });
        setLastOpenedLink({ link: CONNECT_LINK, type: 'tg_link' });
        await settle();
        expect(h.trackSelectedWallet.mock.calls).toEqual([
            [[], null, 'explicit_wallet', CONNECT_LINK, 'tg_link', 'session-1', undefined]
        ]);
    });

    it('reports each picked wallet once, credited to the list on screen', async () => {
        clearSelection();
        const h = createManager();
        // As All Wallets does when it is shown
        setLastVisibleWalletsInfo({
            walletsMenu: 'other_wallets',
            wallets: [uiWallet('mytonwallet'), uiWallet('tonhub')]
        });

        // The universal screen's QR, which names no wallet
        setLastSelectedWalletInfo({ openMethod: 'qrcode' });
        const picked = { ...uiWallet('tonhub'), openMethod: 'qrcode' } as WalletInfoWithOpenMethod;
        setLastSelectedWalletInfo(picked);
        setLastSelectedWalletInfo({ ...picked, openMethod: 'universal-link' });
        await settle();

        expect(h.trackSelectedWallet.mock.calls).toEqual([
            [
                ['mytonwallet', 'tonhub'],
                picked,
                'other_wallets',
                '',
                undefined,
                'session-1',
                undefined
            ]
        ]);
    });

    it('forgets the list once the modal closes, so a later embedded pick reports none', async () => {
        const embeddedWallet = {
            ...remoteWallet('tonkeeper', ['ios', 'android'], {
                jsBridgeKey: 'tonkeeper',
                injected: true
            }),
            embedded: true
        } as unknown as WalletInfoCurrentlyEmbedded;
        clearSelection();
        const h = createManager([embeddedWallet]);

        // The universal screen of an opened modal, which the user closes without a pick
        widgetController.openWalletsModal({ traceId: 'trace-1' });
        await settle();
        setLastVisibleWalletsInfo({ walletsMenu: 'main_screen', wallets: [uiWallet('tonhub')] });
        h.manager.close();
        await settle();

        // The dApp then runs inside the wallet's own browser, which needs no list
        await h.manager.open({ traceId: 'trace-2' });
        await settle();

        await h.manager.open({ traceId: 'trace-3' });
        await settle();

        expect(h.trackSelectedWallet.mock.calls).toEqual([
            [[], embeddedWallet, 'explicit_wallet', '', undefined, 'session-1', 'trace-2'],
            [[], embeddedWallet, 'explicit_wallet', '', undefined, 'session-1', 'trace-3']
        ]);
        // v2 is sent by the pick itself, as before
        expect(h.trackWalletSelected.mock.calls).toEqual([
            ['tonkeeper', 'embedded', 'auto-embedded', 'trace-2'],
            ['tonkeeper', 'embedded', 'auto-embedded', 'trace-3']
        ]);
        expect(h.trackWalletPreselected).not.toHaveBeenCalled();
    });

    it('reports a dApp-directed pick through the connection modal once, and v2 as before', async () => {
        clearSelection();
        const h = createManager();

        const open = vi.spyOn(window, 'open').mockReturnValue(null);
        const wallet = remoteWallet('tonkeeper-pro', ['macos', 'windows', 'linux']);
        const view = mountModal(
            () => (
                <DesktopConnectionModal
                    wallet={wallet}
                    walletsModalState={OPENED}
                    selectionSource="auto-dapp-directed"
                    onBackClick={() => {}}
                    backDisabled={true}
                />
            ),
            CONNECT_LINK
        );
        disposers.push(view.dispose);
        await settle();

        expect(view.connect).toHaveBeenCalledTimes(1);
        expect(open).toHaveBeenCalledTimes(1);
        const [href] = open.mock.calls[0]!;
        expect(href).toContain(CONNECT_LINK);
        expect(h.trackSelectedWallet.mock.calls).toEqual([
            [
                [],
                { ...wallet, openMethod: 'universal-link' },
                'explicit_wallet',
                href,
                undefined,
                'session-1',
                undefined
            ]
        ]);
        expect(view.trackWalletSelected.mock.calls).toEqual([
            ['tonkeeper-pro', 'connection-modal', 'auto-dapp-directed', 'trace-1', 'desktop']
        ]);
    });

    it('counts switching from QR to Desktop as one wallet choice', async () => {
        clearSelection();
        const h = createManager();
        const open = vi.spyOn(window, 'open').mockReturnValue(null);
        const wallet = remoteWallet('tonkeeper', ['ios', 'android', 'macos', 'windows', 'linux']);
        const view = mountModal(
            () => (
                <DesktopConnectionModal
                    wallet={wallet}
                    walletsModalState={OPENED}
                    selectionSource="manual"
                    onBackClick={() => {}}
                />
            ),
            CONNECT_LINK
        );
        disposers.push(view.dispose);
        await settle();
        expect(h.trackSelectedWallet).toHaveBeenCalledTimes(1);
        clickButton(view.root, 'Desktop');
        await settle();
        expect(open).toHaveBeenCalledTimes(1);
        expect(view.trackWalletSelected).toHaveBeenCalledTimes(1);
        expect(h.trackSelectedWallet).toHaveBeenCalledTimes(1);
    });

    it('counts the same QR wallet again on a new single-wallet trace', async () => {
        clearSelection();
        const h = createManager();
        const wallet = remoteWallet('tonkeeper', ['ios', 'android']);
        const view = mountModal(() => <SingleWalletModal />, CONNECT_LINK);
        disposers.push(view.dispose);
        for (const traceId of ['first', 'second']) {
            widgetController.openSingleWalletModal(wallet, { traceId });
            await settle();
            widgetController.closeSingleWalletModal('action-cancelled');
            await settle();
        }
        expect(view.connect.mock.calls.map(call => call[2].traceId)).toEqual(['first', 'second']);
        expect(h.trackSelectedWallet.mock.calls.map(call => call[6])).toEqual(['first', 'second']);
    });

    it('reports the preselection a universal-screen pick shows a QR for, and no v2 selection', async () => {
        clearSelection();
        const h = createManager();
        setLastVisibleWalletsInfo({
            walletsMenu: 'main_screen',
            wallets: [uiWallet('tonkeeper'), uiWallet('tonhub')]
        });

        const wallet = remoteWallet('tonkeeper', ['ios', 'android', 'chrome'], {
            jsBridgeKey: 'tonkeeper',
            injected: true
        });
        const view = mountModal(() => (
            <DesktopConnectionModal
                wallet={wallet}
                walletsModalState={OPENED}
                selectionSource="manual"
                onBackClick={() => {}}
            />
        ));
        disposers.push(view.dispose);
        await settle();

        expect(h.trackSelectedWallet.mock.calls).toEqual([
            [
                ['tonkeeper', 'tonhub'],
                { ...wallet, openMethod: 'qrcode' },
                'main_screen',
                '',
                undefined,
                'session-1',
                undefined
            ]
        ]);
        expect(view.trackWalletSelected).not.toHaveBeenCalled();
    });
});

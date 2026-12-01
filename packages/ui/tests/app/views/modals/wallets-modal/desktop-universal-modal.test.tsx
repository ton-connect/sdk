// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { DesktopUniversalModal } from 'src/app/views/modals/wallets-modal/desktop-universal-modal';
import {
    lastSelectedWalletInfo,
    lastVisibleWalletsInfo,
    setWalletsModalState
} from 'src/app/state/modals-state';
import { redirectToTelegram } from 'src/app/utils/url-strategy-helpers';
import { appState, setAppState } from 'src/app/state/app.state';
import { createSignal, Show } from 'solid-js';
import {
    ConnectEventSuccess,
    TonConnectError,
    UserRejectsError,
    WalletMissingRequiredFeaturesError,
    WalletWrongNetworkError
} from '@tonconnect/sdk';
import { WalletsModal } from 'src/app/views/modals/wallets-modal/wallets-modal';
import { TonConnectUiContext } from 'src/app/state/ton-connect-ui.context';
import { updateIsMobile } from 'src/app/hooks/isMobile';
import { TonConnectUI } from 'src/ton-connect-ui';
import { UIWalletInfo } from 'src/app/models/ui-wallet-info';
import { clickButton, mountModal, OPENED, remoteWallet, shareOneStyleSheet } from './harness';

vi.mock('src/app/utils/url-strategy-helpers', async importOriginal => ({
    ...(await importOriginal<object>()),
    redirectToTelegram: vi.fn()
}));

shareOneStyleSheet();

let dispose: (() => void) | undefined;
afterEach(() => {
    dispose?.();
    setAppState({ isCompact: false });
    vi.clearAllMocks();
});

function supported(appName: string): UIWalletInfo {
    return {
        ...remoteWallet(appName, ['ios', 'android']),
        imageUrl: `https://${appName}.example/icon.png`,
        isSupportRequiredFeatures: true
    };
}

function mountList(walletsList: UIWalletInfo[]): HTMLElement {
    const h = mountModal(() => (
        <DesktopUniversalModal
            walletsList={walletsList}
            additionalRequest={{}}
            walletModalState={OPENED}
            onSelect={() => {}}
            onSelectAllWallets={() => {}}
        />
    ));
    dispose = h.dispose;
    return h.root;
}

function toggle(root: HTMLElement): HTMLButtonElement | null {
    return root.querySelector<HTMLButtonElement>('[data-tc-wallets-row-toggle="true"]');
}

function heading(root: HTMLElement): string | undefined {
    return Array.from(root.querySelectorAll('[data-tc-h2="true"]'))
        .map(h2 => h2.textContent ?? '')
        .find(text => text === 'Available wallets');
}

/** Whether the row is folded away: its tiles are then not in the document at all. */
function isRowHidden(root: HTMLElement): boolean {
    return !root.querySelector('[data-tc-wallet-item="true"]');
}

describe('views/desktop-universal-modal: compact row', () => {
    const [tonkeeper, mytonwallet, tonhub, okx, bitget] = [
        'tonkeeper',
        'mytonwallet',
        'tonhub',
        'okx',
        'bitget'
    ].map(supported);

    it('shows the heading and the row unless the option is set', () => {
        const root = mountList([tonkeeper!, mytonwallet!]);

        expect(toggle(root)).toBeNull();
        expect(heading(root)).toBe('Available wallets');
        expect(isRowHidden(root)).toBe(false);
        expect(lastVisibleWalletsInfo()).toEqual({
            walletsMenu: 'main_screen',
            wallets: [tonkeeper, mytonwallet]
        });
    });

    it('folds the row under the QR code behind a toggle that replaces the heading', () => {
        setAppState({ isCompact: true });
        const root = mountList([tonkeeper!, mytonwallet!]);
        const button = toggle(root)!;

        expect(button.type).toBe('button');
        expect(button.textContent).toBe('Other wallets');
        expect(button.getAttribute('aria-expanded')).toBe('false');
        expect(button.hasAttribute('aria-controls')).toBe(false);
        expect(heading(root)).toBeUndefined();
        expect(isRowHidden(root)).toBe(true);
        // The QR code stays: it is what the folded screen offers
        expect(root.querySelector('[data-tc-qr-copy]')).not.toBeNull();
        expect(lastVisibleWalletsInfo()).toEqual({ walletsMenu: 'main_screen', wallets: [] });

        button.click();

        const row = document.getElementById(button.getAttribute('aria-controls')!)!;
        expect(row.getAttribute('role')).toBe('group');
        expect(row.getAttribute('aria-labelledby')).toBe(button.id);
        // The three visible wallets and the View all tile
        expect(row.querySelectorAll('[data-tc-wallet-item="true"]')).toHaveLength(3);
    });

    it('unfolds the row on click, and folds it back on the next one', async () => {
        setAppState({ isCompact: true });
        const root = mountList([tonkeeper!, mytonwallet!]);

        toggle(root)!.click();

        expect(toggle(root)!.getAttribute('aria-expanded')).toBe('true');
        expect(isRowHidden(root)).toBe(false);
        expect(lastVisibleWalletsInfo().wallets).toEqual([tonkeeper, mytonwallet]);

        toggle(root)!.click();
        // The row leaves once its fold animation has finished
        await Promise.resolve();

        expect(toggle(root)!.getAttribute('aria-expanded')).toBe('false');
        expect(isRowHidden(root)).toBe(true);
        expect(lastVisibleWalletsInfo().wallets).toEqual([]);
    });

    // The toggle previews what it unfolds: an icon per tile, up to three, hidden from readers
    it('stacks the icons of the first wallets of the row on the toggle until they unfold', () => {
        setAppState({ isCompact: true });
        const root = mountList([tonkeeper!, mytonwallet!, tonhub!, okx!, bitget!]);
        const stack = toggle(root)!.querySelector('[aria-hidden="true"]')!;

        expect(stack.children).toHaveLength(3);
        expect(getComputedStyle(stack).opacity).toBe('1');

        toggle(root)!.click();

        expect(getComputedStyle(stack).opacity).toBe('0');
    });

    it('previews the wallets behind View all when no wallet supports the request', () => {
        setAppState({ isCompact: true });
        const unsupported = [tonkeeper!, mytonwallet!].map(wallet => ({
            ...wallet,
            isSupportRequiredFeatures: false
        }));
        const root = mountList(unsupported);

        expect(toggle(root)!.querySelector('[aria-hidden="true"]')!.children).toHaveLength(2);
    });

    it('offers no toggle when there is no wallet to show', () => {
        setAppState({ isCompact: true });
        const root = mountList([]);

        expect(toggle(root)).toBeNull();
        expect(heading(root)).toBe('Available wallets');
    });

    it('follows the option while the screen is open', async () => {
        const root = mountList([tonkeeper!, mytonwallet!]);

        setAppState({ isCompact: true });
        // The row leaves once its fold animation has finished
        await Promise.resolve();

        expect(toggle(root)).not.toBeNull();
        expect(isRowHidden(root)).toBe(true);

        setAppState({ isCompact: false });

        expect(toggle(root)).toBeNull();
        expect(heading(root)).toBe('Available wallets');
    });
});

describe('views/desktop-universal-modal: Telegram button', () => {
    const [telegram, tonkeeper, mytonwallet] = ['telegram', 'tonkeeper', 'mytonwallet'].map(
        supported
    );

    /** Labels of the full-width buttons, leaving out the tiles, which are buttons too. */
    function buttonLabels(root: HTMLElement): string[] {
        return Array.from(root.querySelectorAll('button[data-tc-button="true"]')).map(
            button => button.textContent ?? ''
        );
    }

    /** Names on the row tiles, the View all tile last. */
    function rowTileNames(root: HTMLElement): string[] {
        return Array.from(root.querySelectorAll('[data-tc-wallet-item="true"]')).map(
            tile => tile.textContent ?? ''
        );
    }

    it('keeps Telegram in the row, with no button of its own, unless the option is set', () => {
        const root = mountList([telegram!, tonkeeper!, mytonwallet!]);

        expect(buttonLabels(root)).toEqual([]);
        expect(rowTileNames(root).slice(0, -1)).toEqual(['telegram', 'tonkeeper', 'mytonwallet']);
    });

    it('gives Telegram its own button above the toggle, out of the row, with isCompact', () => {
        setAppState({ isCompact: true });
        const root = mountList([tonkeeper!, telegram!, mytonwallet!]);
        const button = root.querySelector<HTMLButtonElement>('button[data-tc-button="true"]')!;

        expect(buttonLabels(root)).toEqual(['Connect Telegram']);
        // Before the toggle, in reading order as on screen
        expect(
            button.compareDocumentPosition(toggle(root)!) & Node.DOCUMENT_POSITION_FOLLOWING
        ).toBeTruthy();
        // The button is seen while the row is folded; the row tiles are not
        expect(lastVisibleWalletsInfo()).toEqual({
            walletsMenu: 'main_screen',
            wallets: [telegram]
        });

        toggle(root)!.click();

        expect(rowTileNames(root).slice(0, -1)).toEqual(['tonkeeper', 'mytonwallet']);
        expect(lastVisibleWalletsInfo().wallets).toEqual([telegram, tonkeeper, mytonwallet]);
    });

    it("opens Telegram on the QR code's request, and reports the click as the selection", () => {
        setAppState({ isCompact: true });
        const telegramInTelegram = {
            ...telegram!,
            universalLink: 'https://t.me/wallet?attach=wallet'
        };
        const onSelect = vi.fn();
        const h = mountModal(
            () => (
                <DesktopUniversalModal
                    walletsList={[telegramInTelegram, tonkeeper!]}
                    additionalRequest={{}}
                    walletModalState={OPENED}
                    onSelect={onSelect}
                    onSelectAllWallets={() => {}}
                />
            ),
            // The QR code's link, for the bridges of the whole list
            'tc://?v=2&id=abc&trace_id=trace-1&r=%7B%7D'
        );
        dispose = h.dispose;
        h.connect.mockClear();

        clickButton(h.root, 'Connect Telegram');

        // No second screen, and no second connection: the QR code's session is the one opened
        expect(onSelect).not.toHaveBeenCalled();
        expect(h.connect).not.toHaveBeenCalled();
        expect(vi.mocked(redirectToTelegram).mock.calls).toEqual([
            [
                'https://t.me/wallet/start?startapp=tonconnect-v__2-id__abc-trace--5Fid__trace--2D1-r__--7B--7D',
                expect.objectContaining({ forceRedirect: false })
            ]
        ]);
        // Selected from this screen, as the phone's button reports it
        expect(h.trackWalletSelected.mock.calls).toEqual([
            ['telegram', 'universal-modal', 'manual', 'trace-1']
        ]);
        expect(h.trackConnectionInitiated.mock.calls).toEqual([
            [{ kind: 'http-any-wallet' }, 'trace-1']
        ]);
        // Whichever wallet answers is named on connection: the QR code may still bring another
        expect(lastSelectedWalletInfo()).toEqual({ openMethod: 'universal-link' });

        clickButton(h.root, 'Connect Telegram');

        // The web page, should the app not have opened
        expect(vi.mocked(redirectToTelegram).mock.calls[1]![1]).toEqual(
            expect.objectContaining({ forceRedirect: true })
        );
    });

    it('starts a new request when a wallet declines, so the QR code and the button work again', () => {
        setAppState({ isCompact: true });
        const telegramInTelegram = {
            ...telegram!,
            universalLink: 'https://t.me/wallet?attach=wallet'
        };
        const h = mountModal(
            () => (
                <DesktopUniversalModal
                    walletsList={[telegramInTelegram, tonkeeper!]}
                    additionalRequest={{}}
                    walletModalState={OPENED}
                    onSelect={() => {}}
                    onSelectAllWallets={() => {}}
                />
            ),
            'tc://?v=2&id=first&trace_id=trace-1&r=%7B%7D'
        );
        dispose = h.dispose;
        clickButton(h.root, 'Connect Telegram');
        h.connect.mockClear();
        h.connect.mockReturnValue('tc://?v=2&id=second&trace_id=trace-1&r=%7B%7D');

        // The decline came on Telegram's bridge, and the connector closed the others
        h.failConnection(new UserRejectsError());

        // A new request on the bridges of the whole list, for the QR code to show
        expect(h.connect.mock.calls).toEqual([
            [
                [{ bridgeUrl: telegram!.bridgeUrl }, { bridgeUrl: tonkeeper!.bridgeUrl }],
                {},
                { traceId: 'trace-1', linkDisplayOnly: true }
            ]
        ]);

        clickButton(h.root, 'Connect Telegram');

        // Telegram gets the new request, in the app again rather than on the web page
        expect(vi.mocked(redirectToTelegram).mock.calls[1]).toEqual([
            'https://t.me/wallet/start?startapp=tonconnect-v__2-id__second-trace--5Fid__trace--2D1-r__--7B--7D',
            expect.objectContaining({ forceRedirect: false })
        ]);
    });

    it.each<[string, TonConnectError]>([
        [
            'the wrong network',
            new WalletWrongNetworkError('Wallet connected to a wrong network', {
                cause: { expectedChainId: '-3', actualChainId: '-239' }
            })
        ],
        [
            'missing features',
            new WalletMissingRequiredFeaturesError('Wallet does not support required features', {
                cause: { connectEvent: {} as ConnectEventSuccess['payload'] }
            })
        ]
    ])(
        'keeps the request for a wallet connected with %s, which the connector is still disconnecting',
        (_, error) => {
            setAppState({ isCompact: true });
            const h = mountModal(() => (
                <DesktopUniversalModal
                    walletsList={[telegram!, tonkeeper!]}
                    additionalRequest={{}}
                    walletModalState={OPENED}
                    onSelect={() => {}}
                    onSelectAllWallets={() => {}}
                />
            ));
            dispose = h.dispose;
            h.connect.mockClear();

            h.failConnection(error);

            // A new request would close the session the connector is disconnecting
            expect(h.connect).not.toHaveBeenCalled();
        }
    );

    it('starts no request once the modal has left the screen over the error', () => {
        setAppState({ isCompact: true });
        const [shown, setShown] = createSignal(true);
        const h = mountModal(() => {
            // Subscribed before the screen, as the modal is, and leaving it on the error
            appState.connector.onStatusChange(
                () => {},
                () => setShown(false)
            );
            return (
                <Show when={shown()}>
                    <DesktopUniversalModal
                        walletsList={[telegram!, tonkeeper!]}
                        additionalRequest={{}}
                        walletModalState={OPENED}
                        onSelect={() => {}}
                        onSelectAllWallets={() => {}}
                    />
                </Show>
            );
        });
        dispose = h.dispose;
        h.connect.mockClear();

        h.failConnection(new UserRejectsError());

        expect(h.root.querySelector('[data-tc-wallets-modal-universal-desktop="true"]')).toBeNull();
        // The next screen's request is left alone
        expect(h.connect).not.toHaveBeenCalled();
    });

    it('offers no button when Telegram cannot take the request, and leaves it to View all', () => {
        setAppState({ isCompact: true });
        const unsupportedTelegram = { ...telegram!, isSupportRequiredFeatures: false };
        const root = mountList([unsupportedTelegram, tonkeeper!]);

        expect(buttonLabels(root)).toEqual([]);
        expect(lastVisibleWalletsInfo().wallets).toEqual([]);
        // Tonkeeper's tile, then View all previewing Telegram
        expect(toggle(root)!.querySelector('[aria-hidden="true"]')!.children).toHaveLength(2);
    });

    it('offers no toggle when Telegram, with its own button, is the only wallet', () => {
        setAppState({ isCompact: true });
        const root = mountList([telegram!]);

        expect(buttonLabels(root)).toEqual(['Connect Telegram']);
        expect(toggle(root)).toBeNull();
    });

    it('follows the option while the screen is open', async () => {
        const root = mountList([telegram!, tonkeeper!]);

        setAppState({ isCompact: true });
        // The row leaves once its fold animation has finished
        await Promise.resolve();

        expect(buttonLabels(root)).toEqual(['Connect Telegram']);
        expect(isRowHidden(root)).toBe(true);

        setAppState({ isCompact: false });

        expect(buttonLabels(root)).toEqual([]);
        expect(rowTileNames(root).slice(0, -1)).toEqual(['telegram', 'tonkeeper']);
    });
});

describe('views/desktop-universal-modal: compact row inside the modal', () => {
    const wallets = ['a', 'b', 'c', 'd', 'e'].map(supported);

    async function settle(): Promise<void> {
        await new Promise(resolve => setTimeout(resolve, 0));
    }

    async function setOpened(opened: boolean): Promise<void> {
        setWalletsModalState(
            opened ? OPENED : { status: 'closed', closeReason: 'action-cancelled' }
        );
        await settle();
    }

    function modalToggle(root: HTMLElement): HTMLButtonElement {
        return root.querySelector<HTMLButtonElement>('[data-tc-wallets-row-toggle="true"]')!;
    }

    afterEach(async () => {
        await setOpened(false);
    });

    it('keeps the row unfolded on the way back from All Wallets, until the modal closes', async () => {
        updateIsMobile();
        setAppState({ isCompact: true });
        const tonConnectUI = {
            getWallets: async () => wallets,
            closeModal: () => {}
        } as unknown as TonConnectUI;
        const h = mountModal(() => (
            <TonConnectUiContext.Provider value={tonConnectUI}>
                <WalletsModal />
            </TonConnectUiContext.Provider>
        ));
        dispose = h.dispose;

        await setOpened(true);
        expect(
            h.root.querySelector('[data-tc-wallets-modal-universal-desktop="true"]')
        ).not.toBeNull();
        modalToggle(h.root).click();
        // The View all tile, last in the row
        Array.from(
            h.root.querySelectorAll<HTMLElement>(
                '[data-tc-wallets-modal-universal-desktop="true"] [data-tc-wallet-item="true"]'
            )
        )
            .at(-1)!
            .click();
        h.root
            .querySelector<HTMLElement>(
                '[data-tc-wallets-modal-list="true"] [data-tc-icon-button="true"]'
            )!
            .click();

        expect(modalToggle(h.root).getAttribute('aria-expanded')).toBe('true');

        await setOpened(false);
        await setOpened(true);

        expect(modalToggle(h.root).getAttribute('aria-expanded')).toBe('false');
    });
});

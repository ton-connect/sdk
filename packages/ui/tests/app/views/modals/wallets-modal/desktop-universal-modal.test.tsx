// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { DesktopUniversalModal } from 'src/app/views/modals/wallets-modal/desktop-universal-modal';
import { lastVisibleWalletsInfo, setWalletsModalState } from 'src/app/state/modals-state';
import { setAppState } from 'src/app/state/app.state';
import { WalletsModal } from 'src/app/views/modals/wallets-modal/wallets-modal';
import { TonConnectUiContext } from 'src/app/state/ton-connect-ui.context';
import { updateIsMobile } from 'src/app/hooks/isMobile';
import { TonConnectUI } from 'src/ton-connect-ui';
import { UIWalletInfo } from 'src/app/models/ui-wallet-info';
import { mountModal, OPENED, remoteWallet, shareOneStyleSheet } from './harness';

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

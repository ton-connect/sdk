// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConnectEventSuccess, WalletMissingRequiredFeaturesError } from '@tonconnect/sdk';
import { TonConnectUiContext } from 'src/app/state/ton-connect-ui.context';
import { setWalletsModalState } from 'src/app/state/modals-state';
import { WalletsModal } from 'src/app/views/modals/wallets-modal/wallets-modal';
import { TonConnectUI } from 'src/ton-connect-ui';
import { clickButton, mountModal, OPENED, remoteWallet, shareOneStyleSheet } from './harness';

shareOneStyleSheet();

let dispose: (() => void) | undefined;

function closeModal(): void {
    setWalletsModalState({ status: 'closed', closeReason: 'action-cancelled' });
}

afterEach(() => {
    closeModal();
    dispose?.();
    dispose = undefined;
});

describe('views/wallets-modal: reopening after a connection error', () => {
    it('does not show the previous wallet error when a different wallet is selected', async () => {
        const first = remoteWallet('first', ['ios', 'android']);
        const second = remoteWallet('second', ['ios', 'android']);
        const tonConnectUI = {
            getWallets: async () => [first, second],
            closeModal
        } as unknown as TonConnectUI;
        const h = mountModal(() => (
            <TonConnectUiContext.Provider value={tonConnectUI}>
                <WalletsModal />
            </TonConnectUiContext.Provider>
        ));
        dispose = h.dispose;

        setWalletsModalState(OPENED);
        await vi.waitFor(() => expect(h.root.textContent).toContain(first.name));
        h.failConnection(
            new WalletMissingRequiredFeaturesError('Wallet does not support required features', {
                cause: {
                    connectEvent: {
                        device: { appName: first.appName }
                    } as ConnectEventSuccess['payload']
                }
            })
        );
        expect(h.root.textContent).toContain('Please update first,');

        closeModal();
        setWalletsModalState(OPENED);
        await vi.waitFor(() =>
            expect(h.root.querySelector('[data-tc-wallet-item="true"]')).not.toBeNull()
        );
        clickButton(h.root, second.name);

        expect(h.root.textContent).not.toContain('Please update second,');
        expect(h.root.textContent).toMatch(/Scan the\s+QR code/);
    });
});

import { describe, expect, it } from 'vitest';

import { TonConnect } from 'src/ton-connect';

function connector(options: { walletsListFetchTimeoutMs?: number } = {}): TonConnect {
    return new TonConnect({
        manifestUrl: 'https://example.com/tonconnect-manifest.json',
        storage: {
            setItem: async () => {},
            getItem: async () => null,
            removeItem: async () => {}
        },
        analytics: { mode: 'off' },
        disableAutoPauseConnection: true,
        ...options
    });
}

describe('TonConnect wallets list options', () => {
    it('passes walletsListFetchTimeoutMs to the wallets list manager', () => {
        const tonConnect = connector({ walletsListFetchTimeoutMs: 1234 });

        expect(tonConnect['walletsList']['fetchTimeoutMs']).toBe(1234);
    });

    it('uses the default wallets list timeout when the option is omitted', () => {
        const tonConnect = connector();

        expect(tonConnect['walletsList']['fetchTimeoutMs']).toBe(5000);
    });
});

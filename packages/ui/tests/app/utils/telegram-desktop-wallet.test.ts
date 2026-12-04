// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const wallet = 'https://wallet.example/connect';
const deepLink = 'wallet-tc://';
const proof = { name: 'ton_proof', payload: 'proof + & = / 😀' };

describe('native wallet selection inside Telegram desktop Mini Apps', () => {
    beforeEach(() => {
        vi.resetModules();
        sessionStorage.clear();
    });

    afterEach(() => {
        delete window.TelegramWebviewProxy;
        window.location.hash = '';
        vi.restoreAllMocks();
    });

    it.each(['macos', 'tdesktop'])('opens the HTTPS pairing link through %s', async platform => {
        window.location.hash = '#tgWebAppPlatform=' + platform + '&tgWebAppVersion=9.5';
        const postEvent = vi.fn();
        window.TelegramWebviewProxy = { postEvent };
        const open = vi.spyOn(window, 'open').mockReturnValue(null);
        const { redirectToWallet } = await import('src/app/utils/url-strategy-helpers');
        const request = JSON.stringify({ items: [proof] });
        const pairing = new URL(wallet);
        pairing.search = new URLSearchParams({ id: 'test-session', v: '2', r: request }).toString();
        const method = vi.fn();

        redirectToWallet(
            pairing.href,
            deepLink,
            { returnStrategy: 'back', forceRedirect: false },
            method
        );

        expect(postEvent).toHaveBeenCalledTimes(1);
        const [type, data] = postEvent.mock.calls[0]!;
        expect(type).toBe('web_app_open_link');
        const received = new URL(JSON.parse(data).url);
        expect(received.origin + received.pathname).toBe(wallet);
        expect(received.searchParams.get('id')).toBe('test-session');
        expect(received.searchParams.get('r')).toBe(request);
        expect(received.searchParams.get('ret')).toBe('tg://resolve');
        expect(method).toHaveBeenCalledWith('universal-link');
        expect(open).not.toHaveBeenCalled();
    });

    it.each([
        ['macos', '', 'macos', true],
        ['macos', '', 'windows', false],
        ['tdesktop', 'Macintosh; Intel Mac OS X 10_15_7', 'macos', true],
        ['tdesktop', 'Windows NT 10.0; Win64; x64', 'macos', false],
        ['tdesktop', 'X11; Linux x86_64', 'linux', true],
        ['ios', '', 'macos', false],
        ['android', '', 'macos', false]
    ] as const)(
        'lists %s host wallets for %s (%s)',
        async (platform, hostUA, supportedOS, visible) => {
            window.location.hash = '#tgWebAppPlatform=' + platform + '&tgWebAppVersion=9.5';
            vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
                'Mozilla/5.0 (' + hostUA + ') AppleWebKit/605.1.15'
            );
            const { supportsWalletSheet } = await import('src/app/utils/wallets');
            const info = {
                appName: 'desktop-wallet',
                name: 'Desktop Wallet',
                imageUrl: '',
                aboutUrl: '',
                bridgeUrl: '',
                universalLink: wallet
            };
            expect(supportsWalletSheet({ ...info, platforms: [supportedOS] })).toBe(visible);
            expect(supportsWalletSheet({ ...info, platforms: ['android'] })).toBe(true);
        }
    );

    it('uses the existing browser fallback when the native bridge is unavailable', async () => {
        window.location.hash = '#tgWebAppPlatform=macos&tgWebAppVersion=9.5';
        const open = vi.spyOn(window, 'open').mockReturnValue(null);
        const { redirectToWallet } = await import('src/app/utils/url-strategy-helpers');
        redirectToWallet(
            wallet,
            deepLink,
            { returnStrategy: 'none', forceRedirect: true },
            vi.fn()
        );
        expect(open).toHaveBeenCalledWith(wallet + '?ret=none', '_blank', 'noopener noreferrer');
    });
});

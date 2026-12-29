import { describe, expect, Mock } from 'vitest';
import { fetchMocker } from 'tests/setup';
import { WalletsListManager } from 'src/wallets-list-manager';
import { defaultWalletsList, walletsListWithWrongWallet, wrongWalletsList } from './mock-data';
import { FALLBACK_WALLETS_LIST } from 'src/resources/fallback-wallets-list';
import { FetchWalletsError } from 'src/errors';
import { logError } from 'src/utils/log';
import { WalletInfoDTO } from 'src/models/wallet/wallet-info';

vi.mock('../../src/utils/log', () => {
    return {
        logError: vi.fn()
    };
});

describe('Wallets list manager tests', () => {
    let walletsListManager: WalletsListManager;

    let consoleErrorMock: Mock;

    const mockFetch = (walletsListSource: object) =>
        fetchMocker.mockIf(walletsListManager['walletsListSource'], () => ({
            body: JSON.stringify(walletsListSource)
        }));

    beforeEach(() => {
        consoleErrorMock = vi.fn();

        walletsListManager = new WalletsListManager();
    });

    afterEach(() => {
        vi.clearAllMocks();
        vi.resetAllMocks();
    });

    it('Should parse correct config', async () => {
        mockFetch(defaultWalletsList.source);

        const walletsList = await walletsListManager.getWallets();

        expect(logError).toBeCalledTimes(0);
        expect(walletsList).toEqual(defaultWalletsList.parsed);
    });

    it('Should remove wallet with wrong config', async () => {
        mockFetch(walletsListWithWrongWallet.source);

        const walletsList = await walletsListManager.getWallets();

        expect(walletsList).toEqual(walletsListWithWrongWallet.parsed);
        expect(logError).toBeCalledTimes(1);
        expect(logError).toBeCalledWith(
            'Wallet(s) Tonhub, TonFlow, DeWallet config format is wrong. They were removed from the wallets list.'
        );
    });

    it('Should use fallback wallets list if fetched wallets list format is incorrect', async () => {
        mockFetch(wrongWalletsList.source);

        const walletsList = await walletsListManager.getWallets();

        expect(logError).toBeCalledTimes(1);
        expect(logError).toBeCalledWith(
            new FetchWalletsError('Wrong wallets list format, wallets list must be an array.')
        );
        expect(walletsList).toEqual(
            walletsListManager['walletConfigDTOListToWalletConfigList'](FALLBACK_WALLETS_LIST)
        );
    });

    it("Should use fallback wallets list when can't load the wallets list", async () => {
        fetchMocker.mockIf(walletsListManager['walletsListSource'], () => ({
            code: 400,
            body: ''
        }));

        const walletsList = await walletsListManager.getWallets();

        expect(logError).toBeCalledTimes(1);

        const firstCallArg = (logError as Mock).mock.calls[0]?.[0];
        expect(String(firstCallArg)).toContain('Unexpected end of JSON input');
        expect(walletsList).toEqual(
            walletsListManager['walletConfigDTOListToWalletConfigList'](FALLBACK_WALLETS_LIST)
        );
    });

    describe('fetch timeout', () => {
        afterEach(() => {
            vi.useRealTimers();
        });

        it('Should wait 5000ms for the wallets list by default', () => {
            expect(walletsListManager['fetchTimeoutMs']).toBe(5000);
        });

        it('Should abort the request and use the fallback wallets list when loading times out', async () => {
            vi.useFakeTimers();

            const fetchTimeoutMs = 3000;
            const manager = new WalletsListManager({ fetchTimeoutMs });
            let requestAborted = false;
            let settled = false;

            fetchMocker.mockIf(
                manager['walletsListSource'],
                request =>
                    new Promise((_resolve, reject) => {
                        request.signal.addEventListener('abort', () => {
                            requestAborted = true;
                            reject(request.signal.reason);
                        });
                    })
            );

            const walletsListPromise = manager.getWallets();
            walletsListPromise.then(() => (settled = true));

            await vi.advanceTimersByTimeAsync(fetchTimeoutMs - 1);
            expect(requestAborted).toBe(false);
            expect(settled).toBe(false);

            await vi.advanceTimersByTimeAsync(1);
            const walletsList = await walletsListPromise;

            expect(requestAborted).toBe(true);
            expect(logError).toBeCalledTimes(1);

            const error = (logError as Mock).mock.calls[0]?.[0];
            expect(error).toBeInstanceOf(FetchWalletsError);
            expect(String(error)).toContain(
                `Wallets list loading timed out after ${fetchTimeoutMs}ms`
            );
            expect(walletsList).toEqual(
                manager['walletConfigDTOListToWalletConfigList'](FALLBACK_WALLETS_LIST)
            );
        });

        it('Should not abort a request that finished before the timeout', async () => {
            vi.useFakeTimers();

            const manager = new WalletsListManager({ fetchTimeoutMs: 5000 });
            let requestAborted = false;

            fetchMocker.mockIf(manager['walletsListSource'], request => {
                request.signal.addEventListener('abort', () => (requestAborted = true));
                return { body: JSON.stringify(defaultWalletsList.source) };
            });

            const walletsList = await manager.getWallets();
            await vi.advanceTimersByTimeAsync(10_000);

            expect(requestAborted).toBe(false);
            expect(logError).toBeCalledTimes(0);
            expect(walletsList).toEqual(defaultWalletsList.parsed);
        });

        it('Should wait without a timeout when the timeout is disabled', async () => {
            vi.useFakeTimers();

            const manager = new WalletsListManager({ fetchTimeoutMs: Infinity });
            let requestAborted = false;
            let respond: (() => void) | undefined;
            let settled = false;

            fetchMocker.mockIf(
                manager['walletsListSource'],
                request =>
                    new Promise(resolve => {
                        request.signal.addEventListener('abort', () => {
                            requestAborted = true;
                        });
                        respond = () =>
                            resolve({ body: JSON.stringify(defaultWalletsList.source) });
                    })
            );

            const walletsListPromise = manager.getWallets();
            walletsListPromise.then(() => (settled = true));

            await vi.advanceTimersByTimeAsync(60_000);
            expect(requestAborted).toBe(false);
            expect(settled).toBe(false);

            respond!();
            const walletsList = await walletsListPromise;

            expect(logError).toBeCalledTimes(0);
            expect(walletsList).toEqual(defaultWalletsList.parsed);
        });
    });

    it('Should keep the ui hint only when it is a boolean', () => {
        const parseUi = (isButtonTransparent: unknown) =>
            walletsListManager['walletConfigDTOListToWalletConfigList']([
                { ...FALLBACK_WALLETS_LIST[0]!, ui: { isButtonTransparent } } as WalletInfoDTO
            ])[0]!.ui;

        expect(parseUi(true)).toEqual({ isButtonTransparent: true });
        expect(parseUi(false)).toEqual({ isButtonTransparent: false });
        expect(parseUi('false')).toEqual({ isButtonTransparent: false });
        expect(parseUi(1)).toEqual({ isButtonTransparent: false });
    });

    describe('rank', () => {
        const parseWallet = (rank: unknown) =>
            walletsListManager['walletConfigDTOListToWalletConfigList']([
                { ...FALLBACK_WALLETS_LIST[0]!, rank } as WalletInfoDTO
            ])[0]!;

        it.each([1, 3, 12])('Should keep rank %s', rank => {
            expect(parseWallet(rank).rank).toBe(rank);
        });

        it.each([undefined, null, 0, -1, 1.5, NaN, Infinity, '3', true, {}])(
            'Should drop rank %s',
            rank => {
                expect(parseWallet(rank)).not.toHaveProperty('rank');
            }
        );

        it('Should keep a wallet whose rank is wrong in the wallets list', async () => {
            const [tonkeeper, ...rest] = defaultWalletsList.source;
            mockFetch([{ ...tonkeeper, rank: 'first' }, ...rest]);

            const walletsList = await walletsListManager.getWallets();

            expect(logError).toBeCalledTimes(0);
            expect(walletsList).toEqual(defaultWalletsList.parsed);
            expect(walletsList[0]).not.toHaveProperty('rank');
        });

        it('Should pass a valid rank through the wallets list', async () => {
            const [tonkeeper, ...rest] = defaultWalletsList.source;
            mockFetch([...rest, { ...tonkeeper, rank: 2 }]);

            const walletsList = await walletsListManager.getWallets();

            expect(walletsList.map(wallet => [wallet.appName, wallet.rank])).toEqual([
                ...rest.map(wallet => [wallet.app_name, undefined]),
                ['tonkeeper', 2]
            ]);
        });
    });

    it('Should parse custom wallets list', async () => {
        const walletsListSourceString = process.env.VITE_WALLETS_LIST;

        if (!walletsListSourceString) {
            return;
        }

        const walletsListSource: unknown = JSON.parse(walletsListSourceString);

        if (!Array.isArray(walletsListSource)) {
            throw new Error('Wallets list must be an array.');
        }

        fetchMocker.mockIf(walletsListManager['walletsListSource'], () => ({
            body: walletsListSourceString
        }));

        const walletsList = await walletsListManager.getWallets();

        expect(walletsList.length).toEqual(walletsListSource.length);
        expect(consoleErrorMock.mock.calls.length).toEqual(0);
    });
});

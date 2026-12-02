import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { FakeEventSource } = vi.hoisted(() => {
    class FakeEventSource {
        static readonly CONNECTING = 0;
        static readonly OPEN = 1;
        static readonly CLOSED = 2;
        static instances: FakeEventSource[] = [];

        readyState = FakeEventSource.CONNECTING;
        onopen: ((e: unknown) => void) | null = null;
        onmessage: ((e: unknown) => void) | null = null;
        onerror: ((e: unknown) => unknown) | null = null;

        constructor(public readonly url: string) {
            FakeEventSource.instances.push(this);
        }

        get clientId(): string | null {
            return new URL(this.url).searchParams.get('client_id');
        }

        close(): void {
            this.readyState = FakeEventSource.CLOSED;
        }

        open(): void {
            this.readyState = FakeEventSource.OPEN;
            this.onopen?.({ type: 'open' });
        }

        emit(data: string, lastEventId: string): void {
            if (this.readyState !== FakeEventSource.OPEN) {
                throw new Error(`The stream to ${this.url} is not open`);
            }
            this.onmessage?.({ data, lastEventId });
        }
    }

    // Installed before the gateway imports @tonconnect/isomorphic-eventsource, which only
    // polyfills a missing global.
    vi.stubGlobal('EventSource', FakeEventSource);
    return { FakeEventSource };
});

import { Base64, ConnectEventSuccess, hexToByteArray, SessionCrypto } from '@tonconnect/protocol';
import { fetchMocker } from 'tests/setup';
import {
    TonConnectError,
    WalletMissingRequiredFeaturesError,
    WalletWrongNetworkError
} from 'src/errors';
import { Wallet } from 'src/models';
import { RequiredFeatures } from 'src/models/wallet/require-feature';
import { BridgeProvider } from 'src/provider/bridge/bridge-provider';
import { BridgeConnectionStorage } from 'src/storage/bridge-connection-storage';
import { IStorage } from 'src/storage/models/storage.interface';
import { TonConnect } from 'src/ton-connect';
import { WalletsListManager } from 'src/wallets-list-manager';

const WALLETS_LIST_SOURCE = 'https://wallets.test/wallets-v2.json';
const bridges = [
    { bridgeUrl: 'https://bridge-1.test/bridge' },
    { bridgeUrl: 'https://bridge-2.test/bridge' }
];

class MemoryStorage implements IStorage {
    private readonly items = new Map<string, string>();

    async setItem(key: string, value: string): Promise<void> {
        this.items.set(key, value);
    }

    async getItem(key: string): Promise<string | null> {
        return this.items.get(key) ?? null;
    }

    async removeItem(key: string): Promise<void> {
        this.items.delete(key);
    }
}

type Answer = { network: string; maxMessages: number };

function connectEvent(id: number, answer: Answer): ConnectEventSuccess {
    return {
        event: 'connect',
        id,
        payload: {
            items: [
                {
                    name: 'ton_addr',
                    address: '0:' + '0'.repeat(64),
                    network: answer.network as never,
                    walletStateInit: '',
                    publicKey: '0'.repeat(64)
                }
            ],
            device: {
                platform: 'android',
                appName: 'wallet',
                appVersion: '1.0.0',
                maxProtocolVersion: 2,
                features: [{ name: 'SendTransaction', maxMessages: answer.maxMessages }]
            }
        }
    };
}

const sessionIdOf = (link: string): string => new URL(link).searchParams.get('id')!;

const walletMessage = (walletCrypto: SessionCrypto, sessionId: string, payload: object): string =>
    JSON.stringify({
        from: walletCrypto.sessionId,
        message: Base64.encode(
            walletCrypto.encrypt(JSON.stringify(payload), hexToByteArray(sessionId))
        )
    });

const flush = (): Promise<void> => new Promise(resolve => setImmediate(resolve));

async function openStreamOf(sessionId: string, bridgeUrl: string) {
    let stream: InstanceType<typeof FakeEventSource> | undefined;
    await vi.waitFor(() => {
        stream = FakeEventSource.instances.find(
            i => i.clientId === sessionId && i.url.startsWith(bridgeUrl)
        );
        expect(stream).toBeDefined();
    });
    stream!.open();
    await flush();
    return stream!;
}

let bridgeMessages: { url: URL; body: string }[];

const disconnectRequests = () =>
    bridgeMessages.filter(m => m.url.searchParams.get('topic') === 'disconnect');

beforeEach(() => {
    vi.spyOn(console, 'debug').mockImplementation(() => {});
    FakeEventSource.instances = [];
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    bridgeMessages = [];
    fetchMocker.mockResponse(async request => {
        const url = new URL(request.url);
        if (request.url === WALLETS_LIST_SOURCE) {
            return { body: '[]' };
        }
        if (url.pathname.endsWith('/message')) {
            bridgeMessages.push({ url, body: await request.text() });
            return { body: '' };
        }
        return { status: 404, body: '' };
    });
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    fetchMocker.resetMocks();
});

type Scenario = {
    name: string;
    error: new (...args: never[]) => TonConnectError;
    configure: (connector: TonConnect) => void;
    walletsRequiredFeatures?: RequiredFeatures;
    rejected: Answer;
    accepted: Answer;
};

const scenarios: Scenario[] = [
    {
        name: 'on a wrong network',
        error: WalletWrongNetworkError,
        configure: connector => connector.setConnectionNetwork('-3'),
        rejected: { network: '-239', maxMessages: 4 },
        accepted: { network: '-3', maxMessages: 4 }
    },
    {
        name: 'without the required features',
        error: WalletMissingRequiredFeaturesError,
        configure: () => {},
        walletsRequiredFeatures: { sendTransaction: { minMessages: 10 } },
        rejected: { network: '-239', maxMessages: 4 },
        accepted: { network: '-239', maxMessages: 255 }
    }
];

afterAll(() => {
    vi.unstubAllGlobals();
});

/**
 * A dApp, `@tonconnect/ui` among them, may answer a rejected wallet by asking for a new connection
 * from its status error listener. That listener runs while the connector is still tearing the
 * rejected session down, so the new request must not cut that teardown short.
 */
describe.each(scenarios)('TonConnect rejecting a bridge wallet $name', scenario => {
    let connector: TonConnect;
    let walletCrypto: SessionCrypto;
    let rejectedSessionId: string;
    let rebuiltSessionId: string;
    let rebuiltAbort: AbortController;
    let errors: TonConnectError[];
    let statuses: (Wallet | null)[];
    let disconnectsSettled: boolean[];
    let unhandled: unknown[];
    const recordUnhandled = (reason: unknown): void => void unhandled.push(reason);

    const answer = (sessionId: string, id: number, payload: Answer) =>
        walletMessage(walletCrypto, sessionId, connectEvent(id, payload));

    const disconnectSettles = () => vi.waitFor(() => expect(disconnectsSettled).toEqual([true]));

    beforeEach(async () => {
        disconnectsSettled = [];
        const disconnect = BridgeProvider.prototype.disconnect;
        vi.spyOn(BridgeProvider.prototype, 'disconnect').mockImplementation(function (
            this: BridgeProvider,
            options
        ) {
            const pending = disconnect.call(this, options);
            const index = disconnectsSettled.push(false) - 1;
            const settle = (): void => void (disconnectsSettled[index] = true);
            pending.then(settle, settle);
            return pending;
        });

        unhandled = [];
        process.on('unhandledRejection', recordUnhandled);

        connector = new TonConnect({
            manifestUrl: 'https://example.com/tonconnect-manifest.json',
            storage: new MemoryStorage(),
            walletsListSource: WALLETS_LIST_SOURCE,
            walletsRequiredFeatures: scenario.walletsRequiredFeatures,
            analytics: { mode: 'off' },
            disableAutoPauseConnection: true
        });
        scenario.configure(connector);

        walletCrypto = new SessionCrypto();
        rebuiltAbort = new AbortController();
        errors = [];
        statuses = [];
        let rebuiltLink: string | undefined;
        connector.onStatusChange(
            wallet => statuses.push(wallet),
            error => {
                errors.push(error);
                rebuiltLink = connector.connect(bridges, { signal: rebuiltAbort.signal });
            }
        );

        rejectedSessionId = sessionIdOf(connector.connect(bridges));
        const stream = await openStreamOf(rejectedSessionId, bridges[0]!.bridgeUrl);
        stream.emit(answer(rejectedSessionId, 1, scenario.rejected), '1');

        await vi.waitFor(() => expect(errors).toHaveLength(1));
        rebuiltSessionId = sessionIdOf(rebuiltLink!);
    });

    afterEach(() => {
        rebuiltAbort.abort();
        process.off('unhandledRejection', recordUnhandled);
    });

    it('reports the rejection to the listener', () => {
        expect(errors[0]).toBeInstanceOf(scenario.error);
        expect(rebuiltSessionId).not.toBe(rejectedSessionId);
    });

    it('settles the disconnect of the rejected session', async () => {
        await disconnectSettles();
    });

    it('tears the rejected session down without an unhandled rejection', async () => {
        // Waits for the teardown to end either way, so that a failure shows what went wrong.
        await vi.waitFor(() => expect(disconnectsSettled[0] || unhandled.length > 0).toBe(true));
        await flush();

        expect(unhandled).toEqual([]);
    });

    it('sends the wallet the disconnect of the rejected session', async () => {
        await vi.waitFor(() => expect(disconnectRequests()).toHaveLength(1));

        const [request] = disconnectRequests();
        expect(request!.url.searchParams.get('client_id')).toBe(rejectedSessionId);
        expect(request!.url.searchParams.get('to')).toBe(walletCrypto.sessionId);
        const sent = JSON.parse(
            walletCrypto.decrypt(
                Base64.decode(request!.body).toUint8Array(),
                hexToByteArray(rejectedSessionId)
            )
        );
        expect(sent).toMatchObject({ method: 'disconnect', params: [] });
    });

    it('keeps the stored record of the rebuilt request', async () => {
        await disconnectSettles();

        expect(await connector.getSessionId()).toBe(rebuiltSessionId);
    });

    it('connects the wallet that answers the rebuilt request', async () => {
        await disconnectSettles();
        const stream = await openStreamOf(rebuiltSessionId, bridges[1]!.bridgeUrl);
        stream.emit(answer(rebuiltSessionId, 2, scenario.accepted), '2');

        await vi.waitFor(() => expect(connector.connected).toBe(true));
        expect(statuses).toHaveLength(1);
        expect(errors).toHaveLength(1);
        expect(await connector.getSessionId()).toBe(rebuiltSessionId);
    });
});

describe('BridgeProvider closed while it sends a request', () => {
    let connectionStorage: BridgeConnectionStorage;
    let provider: BridgeProvider;

    beforeEach(() => {
        connectionStorage = new BridgeConnectionStorage(
            new MemoryStorage(),
            new WalletsListManager({ walletsListSource: WALLETS_LIST_SOURCE })
        );
        provider = new BridgeProvider(connectionStorage, bridges);
    });

    afterEach(() => {
        provider.closeConnection();
    });

    it('rejects a request made without a session', async () => {
        await expect(
            provider.sendRequest({ method: 'sendTransaction', params: ['{}'] })
        ).rejects.toBeInstanceOf(TonConnectError);
    });

    it('still sends and settles a disconnect started before the close', async () => {
        const walletCrypto = new SessionCrypto();
        const events: string[] = [];
        provider.listen(e => events.push(e.event));
        const sessionId = sessionIdOf(
            provider.connect({
                manifestUrl: 'https://example.com/tonconnect-manifest.json',
                items: [{ name: 'ton_addr' }]
            })
        );
        const stream = await openStreamOf(sessionId, bridges[0]!.bridgeUrl);
        stream.emit(
            walletMessage(
                walletCrypto,
                sessionId,
                connectEvent(1, { network: '-239', maxMessages: 4 })
            ),
            '1'
        );
        await vi.waitFor(() => expect(events).toEqual(['connect']));

        let settled = false;
        void provider.disconnect().then(() => (settled = true));
        provider.closeConnection();

        await vi.waitFor(() => expect(settled).toBe(true));
        expect(disconnectRequests().map(r => r.url.searchParams.get('client_id'))).toEqual([
            sessionId
        ]);
        expect(await connectionStorage.getConnection()).toBeNull();
    });

    it('keeps the stored request of another connection when disconnecting without a session', async () => {
        const newer = new SessionCrypto();
        await connectionStorage.storeConnection({
            type: 'http',
            connectionSource: bridges,
            sessionCrypto: newer
        });

        await provider.disconnect();

        const stored = await connectionStorage.getConnection();
        expect(
            stored?.type === 'http' && 'sessionCrypto' in stored && stored.sessionCrypto.sessionId
        ).toBe(newer.sessionId);
    });
});

describe('BridgeConnectionStorage removing the record of a closed session', () => {
    class SlowReadStorage extends MemoryStorage {
        release: (() => void) | null = null;

        override async getItem(key: string): Promise<string | null> {
            const value = await super.getItem(key);
            if (this.release === null) {
                await new Promise<void>(resolve => (this.release = resolve));
            }
            return value;
        }
    }

    it('keeps a record stored while it checks whose record is there', async () => {
        const storage = new SlowReadStorage();
        const connectionStorage = new BridgeConnectionStorage(
            storage,
            new WalletsListManager({ walletsListSource: WALLETS_LIST_SOURCE })
        );
        const closed = new SessionCrypto();
        const newer = new SessionCrypto();
        storage.release = () => {};
        await connectionStorage.storeConnection({
            type: 'http',
            connectionSource: bridges,
            sessionCrypto: closed
        });
        storage.release = null;

        const removal = connectionStorage.removeHttpConnection(closed.sessionId);
        const store = connectionStorage.storeConnection({
            type: 'http',
            connectionSource: bridges,
            sessionCrypto: newer
        });
        await vi.waitFor(() => expect(storage.release).not.toBeNull());
        await flush();
        storage.release!();
        await Promise.all([removal, store]);

        const stored = JSON.parse(
            (await storage.getItem('ton-connect-storage_bridge-connection'))!
        );
        expect(stored.sessionCrypto.publicKey).toBe(newer.sessionId);
    });

    it('does not write a closed session back over a record stored while it was read', async () => {
        const storage = new SlowReadStorage();
        const connectionStorage = new BridgeConnectionStorage(
            storage,
            new WalletsListManager({ walletsListSource: WALLETS_LIST_SOURCE })
        );
        const closed = new SessionCrypto();
        const newer = new SessionCrypto();
        storage.release = () => {};
        await connectionStorage.storeConnection({
            type: 'http',
            connectEvent: connectEvent(1, { network: '-239', maxMessages: 4 }),
            session: {
                sessionCrypto: closed,
                walletPublicKey: new SessionCrypto().sessionId,
                bridgeUrl: bridges[0]!.bridgeUrl
            },
            lastWalletEventId: 1,
            nextRpcRequestId: 0
        });
        storage.release = null;

        const increase = connectionStorage.increaseNextRpcRequestId();
        await vi.waitFor(() => expect(storage.release).not.toBeNull());
        await connectionStorage.storeConnection({
            type: 'http',
            connectionSource: bridges,
            sessionCrypto: newer
        });
        storage.release!();
        await increase;

        const stored = JSON.parse(
            (await storage.getItem('ton-connect-storage_bridge-connection'))!
        );
        expect(stored.sessionCrypto?.publicKey).toBe(newer.sessionId);
    });
});

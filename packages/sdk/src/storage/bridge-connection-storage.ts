import { SessionCrypto } from '@tonconnect/protocol';
import { TonConnectError } from 'src/errors';
import { BridgeSessionRaw } from 'src/provider/bridge/models/bridge-session-raw';
import {
    BridgeConnection,
    BridgeConnectionHttp,
    BridgeConnectionHttpRaw,
    BridgeConnectionInjected,
    BridgeConnectionRaw,
    BridgeConnectionWalletConnect,
    BridgePendingConnectionHttp,
    BridgePendingConnectionHttpRaw,
    isExpiredPendingConnectionHttpRaw,
    isPendingConnectionHttp,
    isPendingConnectionHttpRaw
} from 'src/provider/bridge/models/bridge-connection';
import { isWalletInfoRemote, WalletInfoRemote } from 'src/models/wallet/wallet-info';
import { IStorage } from 'src/storage/models/storage.interface';
import { logDebug } from 'src/utils/log';
import { WalletsListManager } from 'src/wallets-list-manager';

export class BridgeConnectionStorage {
    private readonly storeKey = 'ton-connect-storage_bridge-connection';

    private writes: Promise<unknown> = Promise.resolve();

    constructor(
        public readonly storage: IStorage,
        private readonly walletsListManager: WalletsListManager
    ) {}

    public async storeConnection(connection: BridgeConnection): Promise<void> {
        return this.exclusive(() => this.writeConnection(connection));
    }

    private async writeConnection(connection: BridgeConnection): Promise<void> {
        if (connection.type === 'injected' || connection.type === 'wallet-connect') {
            return this.storage.setItem(this.storeKey, JSON.stringify(connection));
        }

        if (!isPendingConnectionHttp(connection)) {
            const rawSession: BridgeSessionRaw = {
                sessionKeyPair: connection.session.sessionCrypto.stringifyKeypair(),
                walletPublicKey: connection.session.walletPublicKey,
                bridgeUrl: connection.session.bridgeUrl
            };

            const rawConnection: BridgeConnectionHttpRaw = {
                type: 'http',
                connectEvent: connection.connectEvent,
                session: rawSession,
                lastWalletEventId: connection.lastWalletEventId,
                nextRpcRequestId: connection.nextRpcRequestId,
                walletAppName: connection.walletAppName
            };
            return this.storage.setItem(this.storeKey, JSON.stringify(rawConnection));
        }

        const rawConnection: BridgePendingConnectionHttpRaw = {
            type: 'http',
            connectionSource: connection.connectionSource,
            sessionCrypto: connection.sessionCrypto.stringifyKeypair(),
            createdAt: Date.now()
        };

        return this.storage.setItem(this.storeKey, JSON.stringify(rawConnection));
    }

    public async removeConnection(): Promise<void> {
        return this.exclusive(() => this.storage.removeItem(this.storeKey));
    }

    /**
     * Removes the stored connection only while it is the HTTP connection of `sessionId`, pending
     * or established, so that a session being torn down leaves alone a connection started since.
     */
    public async removeHttpConnection(sessionId: string): Promise<void> {
        return this.exclusive(async () => {
            const stored = await this.storage.getItem(this.storeKey);
            if (stored && this.storedHttpSessionId(stored) === sessionId) {
                await this.storage.removeItem(this.storeKey);
            }
        });
    }

    // Writes back a record read earlier only while it is still the stored one.
    private async replaceHttpConnection(connection: BridgeConnectionHttp): Promise<void> {
        return this.exclusive(async () => {
            const stored = await this.storage.getItem(this.storeKey);
            const sessionId = connection.session.sessionCrypto.sessionId;
            if (stored && this.storedHttpSessionId(stored) === sessionId) {
                await this.writeConnection(connection);
            }
        });
    }

    private storedHttpSessionId(stored: string): string | null {
        try {
            const connection: BridgeConnectionRaw = JSON.parse(stored);
            if (connection.type !== 'http') {
                return null;
            }
            return isPendingConnectionHttpRaw(connection)
                ? connection.sessionCrypto.publicKey
                : connection.session.sessionKeyPair.publicKey;
        } catch {
            return null;
        }
    }

    // Queues writes, so none lands between the ownership check and removal in removeHttpConnection.
    private exclusive<T>(operation: () => Promise<T>): Promise<T> {
        const result = this.writes.then(operation);
        this.writes = result.catch(() => undefined);
        return result;
    }

    public async getConnection(): Promise<BridgeConnection | null> {
        try {
            const stored = await this.storage.getItem(this.storeKey);
            if (!stored) {
                return null;
            }

            const connection: BridgeConnectionRaw = JSON.parse(stored);

            if (connection.type === 'injected' || connection.type === 'wallet-connect') {
                return connection;
            }

            if (!isPendingConnectionHttpRaw(connection)) {
                const sessionCrypto = new SessionCrypto(connection.session.sessionKeyPair);
                return await this.actualizeBridgeConnection({
                    type: 'http',
                    connectEvent: connection.connectEvent,
                    lastWalletEventId: connection.lastWalletEventId,
                    nextRpcRequestId: connection.nextRpcRequestId,
                    walletAppName: connection.walletAppName,
                    session: {
                        sessionCrypto,
                        bridgeUrl: connection.session.bridgeUrl,
                        walletPublicKey: connection.session.walletPublicKey
                    }
                });
            }

            if (isExpiredPendingConnectionHttpRaw(connection)) {
                await this.removeHttpConnection(connection.sessionCrypto.publicKey);
                return null;
            }

            return {
                type: 'http',
                sessionCrypto: new SessionCrypto(connection.sessionCrypto),
                connectionSource: connection.connectionSource
            };
        } catch (err) {
            logDebug('Error retrieving connection', err);
            return null;
        }
    }

    public async getHttpConnection(): Promise<BridgeConnectionHttp | BridgePendingConnectionHttp> {
        const connection = await this.getConnection();
        if (!connection) {
            throw new TonConnectError(
                'Trying to read HTTP connection source while nothing is stored'
            );
        }

        if (connection.type !== 'http') {
            throw new TonConnectError(
                `Trying to read HTTP connection source while ${connection.type} connection is stored`
            );
        }

        return connection;
    }

    public async getHttpPendingConnection(): Promise<BridgePendingConnectionHttp> {
        const connection = await this.getConnection();
        if (!connection) {
            throw new TonConnectError(
                'Trying to read HTTP connection source while nothing is stored'
            );
        }

        if (connection.type !== 'http') {
            throw new TonConnectError(
                `Trying to read HTTP connection source while ${connection.type} connection is stored`
            );
        }

        if (!isPendingConnectionHttp(connection)) {
            throw new TonConnectError(
                'Trying to read HTTP-pending connection while http connection is stored'
            );
        }

        return connection;
    }

    public async getInjectedConnection(): Promise<BridgeConnectionInjected> {
        const connection = await this.getConnection();

        if (!connection) {
            throw new TonConnectError(
                'Trying to read Injected bridge connection source while nothing is stored'
            );
        }

        if (connection?.type !== 'injected') {
            throw new TonConnectError(
                `Trying to read Injected bridge connection source while ${connection.type} connection is stored`
            );
        }

        return connection;
    }

    public async getWalletConnectConnection(): Promise<BridgeConnectionWalletConnect> {
        const connection = await this.getConnection();
        if (!connection) {
            throw new TonConnectError(
                'Trying to read wallet connect bridge connection source while nothing is stored'
            );
        }

        if (connection?.type !== 'wallet-connect') {
            throw new TonConnectError(
                `Trying to read wallet connect bridge connection source while ${connection.type} connection is stored`
            );
        }

        return connection;
    }

    public async storedConnectionType(): Promise<BridgeConnection['type'] | null> {
        const stored = await this.storage.getItem(this.storeKey);
        if (!stored) {
            return null;
        }
        const connection: BridgeConnection = JSON.parse(stored);
        return connection.type;
    }

    public async storeLastWalletEventId(id: number): Promise<void> {
        const connection = await this.getConnection();
        if (connection && connection.type === 'http' && !isPendingConnectionHttp(connection)) {
            connection.lastWalletEventId = id;
            return this.replaceHttpConnection(connection);
        }
    }

    public async getLastWalletEventId(): Promise<number | undefined> {
        const connection = await this.getConnection();
        if (connection && 'lastWalletEventId' in connection) {
            return connection.lastWalletEventId;
        }

        return undefined;
    }

    public async increaseNextRpcRequestId(): Promise<void> {
        const connection = await this.getConnection();
        if (connection && 'nextRpcRequestId' in connection) {
            const lastId = connection.nextRpcRequestId || 0;
            connection.nextRpcRequestId = lastId + 1;
            return connection.type === 'http'
                ? this.replaceHttpConnection(connection)
                : this.storeConnection(connection);
        }
    }

    public async getNextRpcRequestId(): Promise<number> {
        const connection = await this.getConnection();
        if (connection && 'nextRpcRequestId' in connection) {
            return connection.nextRpcRequestId || 0;
        }

        return 0;
    }

    public async getRemoteWallets(): Promise<WalletInfoRemote[]> {
        try {
            const wallets = await this.walletsListManager.getWallets();
            return wallets.filter(isWalletInfoRemote);
        } catch (error) {
            logDebug('Failed to load the wallets list', error);
            return [];
        }
    }

    /**
     * Moves a restored session to the current bridge of the wallet it was connected through.
     * Sessions without that wallet in the list only know the self-reported `device.appName`,
     * which can name a different list entry (Telegram's wallet reports "gramwallet"), so they move
     * only once the wallets list stops advertising their bridge, i.e. the wallet has migrated.
     */
    private async actualizeBridgeConnection(
        connection: BridgeConnectionHttp
    ): Promise<BridgeConnectionHttp> {
        try {
            const remoteWallets = (await this.walletsListManager.getWallets()).filter(
                isWalletInfoRemote
            );
            const connectedWallet = remoteWallets.find(
                wallet => wallet.appName === connection.walletAppName
            );

            if (
                !connectedWallet &&
                remoteWallets.some(wallet => wallet.bridgeUrl === connection.session.bridgeUrl)
            ) {
                return connection;
            }

            const wallet =
                connectedWallet ??
                (await this.walletsListManager.getRemoteWallet(
                    connection.connectEvent.payload.device.appName
                ));

            if (wallet.bridgeUrl === connection.session.bridgeUrl) {
                return connection;
            }

            const actualizedConnection = {
                ...connection,
                session: {
                    ...connection.session,
                    bridgeUrl: wallet.bridgeUrl
                }
            } satisfies BridgeConnectionHttp;

            await this.replaceHttpConnection(actualizedConnection);

            return actualizedConnection;
        } catch (error) {
            logDebug('Failed to actualize bridge connection', error);
            return connection;
        }
    }
}

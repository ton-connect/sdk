import { FetchWalletsError } from 'src/errors/wallets-manager/fetch-wallets.error';
import {
    WalletInfoRemote,
    WalletInfoInjectable,
    WalletInfo,
    WalletInfoDTO,
    isWalletInfoCurrentlyEmbedded,
    WalletInfoCurrentlyEmbedded,
    WalletInfoCurrentlyInjected,
    isWalletInfoRemote,
    WalletInfoBase
} from 'src/models/wallet/wallet-info';
import { InjectedProvider } from 'src/provider/injected/injected-provider';
import { logError } from 'src/utils/log';
import { FALLBACK_WALLETS_LIST } from 'src/resources/fallback-wallets-list';
import { isQaModeEnabled } from './utils/qa-mode';
import { TonConnectError } from 'src/errors';

/**
 * How long the wallets list may load before the request is aborted and the
 * bundled fallback list is used, in milliseconds.
 */
const DEFAULT_FETCH_TIMEOUT_MS = 5000;

/**
 * Fetches and caches the wallets-list registry (`wallets-v2.json`) and merges
 * it with any JS-injectable wallets the SDK detects on the page.
 *
 * @see [Wallets list (spec)](https://github.com/ton-blockchain/ton-connect/blob/main/spec/wallets-list.md)
 */
export class WalletsListManager {
    private walletsListDTOCache: Promise<WalletInfoDTO[]> | null = null;

    private walletsListDTOCacheCreationTimestamp: number | null = null;

    private readonly cacheTTLMs: number | undefined;

    private readonly walletsListSource: string;

    private readonly fetchTimeoutMs: number;

    private readonly onDownloadDurationMeasured?: (duration: number | undefined) => void;

    constructor(options?: {
        walletsListSource?: string;
        cacheTTLMs?: number;
        fetchTimeoutMs?: number;
        onDownloadDurationMeasured?: (duration: number | undefined) => void;
    }) {
        if (isQaModeEnabled()) {
            this.walletsListSource =
                'https://raw.githubusercontent.com/ton-connect/wallets-list-staging/refs/heads/main/wallets-v2.json';
        } else {
            this.walletsListSource =
                options?.walletsListSource ?? 'https://config.ton.org/wallets-v2.json';
        }

        this.cacheTTLMs = options?.cacheTTLMs;
        this.fetchTimeoutMs = options?.fetchTimeoutMs ?? DEFAULT_FETCH_TIMEOUT_MS;
        this.onDownloadDurationMeasured = options?.onDownloadDurationMeasured;
    }

    public async getWallets(): Promise<WalletInfo[]> {
        const [walletsListDTO, currentlyInjectedWallets] = await Promise.all([
            this.fetchWalletsListDTO(),
            this.getCurrentlyInjectedWallets()
        ]);

        return this.mergeWalletsLists(
            this.walletConfigDTOListToWalletConfigList(walletsListDTO),
            currentlyInjectedWallets
        );
    }

    public async getEmbeddedWallet(): Promise<WalletInfoCurrentlyEmbedded | null> {
        const walletsList = await this.getWallets();
        const embeddedWallets = walletsList.filter(isWalletInfoCurrentlyEmbedded);
        return embeddedWallets.length === 1 ? embeddedWallets[0]! : null;
    }

    private async fetchWalletsListDTO(): Promise<WalletInfoDTO[]> {
        if (
            this.cacheTTLMs &&
            this.walletsListDTOCacheCreationTimestamp &&
            Date.now() > this.walletsListDTOCacheCreationTimestamp + this.cacheTTLMs
        ) {
            this.walletsListDTOCache = null;
        }

        if (!this.walletsListDTOCache) {
            this.walletsListDTOCache = this.fetchWalletsListFromSource();
            this.walletsListDTOCache
                .then(() => {
                    this.walletsListDTOCacheCreationTimestamp = Date.now();
                })
                .catch(() => {
                    this.walletsListDTOCache = null;
                    this.walletsListDTOCacheCreationTimestamp = null;
                });
        }

        return this.walletsListDTOCache;
    }

    public async getRemoteWallet(appName: string): Promise<WalletInfoRemote> {
        const walletsList = await this.getWallets();

        const wallet = walletsList.find(wallet => wallet.appName === appName);

        if (!wallet) {
            throw new TonConnectError(`Wallet info not found for appName: "${appName}"`);
        }

        if (!isWalletInfoRemote(wallet)) {
            throw new TonConnectError(`Wallet "${appName}" is not remote`);
        }

        return wallet;
    }

    private async fetchWalletsListFromSource(): Promise<WalletInfoDTO[]> {
        let walletsList: WalletInfoDTO[] = [];
        const startTime = performance.now();
        const abortController = new AbortController();
        const timeoutId = this.scheduleFetchAbort(abortController);

        try {
            const walletsResponse = await fetch(this.walletsListSource, {
                signal: abortController.signal
            });
            walletsList = await walletsResponse.json();

            if (!Array.isArray(walletsList)) {
                throw new FetchWalletsError(
                    'Wrong wallets list format, wallets list must be an array.'
                );
            }

            const wrongFormatWallets = walletsList.filter(
                wallet => !this.isCorrectWalletConfigDTO(wallet)
            );
            if (wrongFormatWallets.length) {
                logError(
                    `Wallet(s) ${wrongFormatWallets
                        .map(wallet => (wallet as WalletInfoDTO)?.name || 'unknown')
                        .join(
                            ', '
                        )} config format is wrong. They were removed from the wallets list.`
                );

                walletsList = walletsList.filter(wallet => this.isCorrectWalletConfigDTO(wallet));
            }

            const endTime = performance.now();
            const duration = Math.round(endTime - startTime);
            this.onDownloadDurationMeasured?.(duration);
        } catch (e) {
            logError(e);
            walletsList = FALLBACK_WALLETS_LIST;

            this.onDownloadDurationMeasured?.(undefined);
        } finally {
            clearTimeout(timeoutId);
        }

        return walletsList;
    }

    /**
     * Aborts the wallets list request once the configured timeout passes.
     * Returns the timer id, or `undefined` when the timeout is disabled.
     */
    private scheduleFetchAbort(
        abortController: AbortController
    ): ReturnType<typeof setTimeout> | undefined {
        if (!Number.isFinite(this.fetchTimeoutMs) || this.fetchTimeoutMs <= 0) {
            return undefined;
        }

        return setTimeout(() => {
            abortController.abort(
                new FetchWalletsError(
                    `Wallets list loading timed out after ${this.fetchTimeoutMs}ms.`
                )
            );
        }, this.fetchTimeoutMs);
    }

    private getCurrentlyInjectedWallets(): WalletInfoCurrentlyInjected[] {
        if (!isQaModeEnabled()) {
            return [];
        }

        try {
            return InjectedProvider.getCurrentlyInjectedWallets();
        } catch (e) {
            logError(e);
            return [];
        }
    }

    private walletConfigDTOListToWalletConfigList(walletConfigDTO: WalletInfoDTO[]): WalletInfo[] {
        return walletConfigDTO.map(walletConfigDTO => {
            const walletConfig: WalletInfoBase = {
                name: walletConfigDTO.name,
                appName: walletConfigDTO.app_name,
                imageUrl: walletConfigDTO.image,
                aboutUrl: walletConfigDTO.about_url,
                tondns: walletConfigDTO.tondns,
                platforms: walletConfigDTO.platforms,
                features: walletConfigDTO.features,
                ui:
                    walletConfigDTO.ui && typeof walletConfigDTO.ui === 'object'
                        ? { isButtonTransparent: walletConfigDTO.ui.isButtonTransparent === true }
                        : undefined
            };

            // A rank the picker cannot use is dropped rather than failing the whole wallet.
            const rank = walletConfigDTO.rank;
            if (typeof rank === 'number' && Number.isInteger(rank) && rank >= 1) {
                walletConfig.rank = rank;
            }

            walletConfigDTO.bridge.forEach(bridge => {
                if (bridge.type === 'sse') {
                    (walletConfig as WalletInfoRemote).bridgeUrl = bridge.url;
                    (walletConfig as WalletInfoRemote).universalLink =
                        walletConfigDTO.universal_url!;
                    (walletConfig as WalletInfoRemote).deepLink = walletConfigDTO.deepLink;
                }
                if (bridge.type === 'js') {
                    const jsBridgeKey = bridge.key;
                    (walletConfig as WalletInfoInjectable).jsBridgeKey = jsBridgeKey;
                    (walletConfig as WalletInfoInjectable).injected =
                        InjectedProvider.isWalletInjected(jsBridgeKey);
                    (walletConfig as WalletInfoInjectable).embedded =
                        InjectedProvider.isInsideWalletBrowser(jsBridgeKey);
                }
            });

            return walletConfig as WalletInfo;
        });
    }

    private mergeWalletsLists(list1: WalletInfo[], list2: WalletInfo[]): WalletInfo[] {
        const names = new Set(list1.concat(list2).map(item => item.name));

        return [...names.values()].map(name => {
            const list1Item = list1.find(item => item.name === name);
            const list2Item = list2.find(item => item.name === name);

            return {
                ...(list1Item && { ...list1Item }),
                ...(list2Item && { ...list2Item })
            } as WalletInfo;
        });
    }

    // eslint-disable-next-line complexity
    private isCorrectWalletConfigDTO(value: unknown): value is WalletInfoDTO {
        if (!value || !(typeof value === 'object')) {
            return false;
        }

        const containsName = 'name' in value;
        const containsAppName = 'app_name' in value;
        const containsImage = 'image' in value;
        const containsAbout = 'about_url' in value;
        const containsPlatforms = 'platforms' in value;

        if (
            !containsName ||
            !containsImage ||
            !containsAbout ||
            !containsPlatforms ||
            !containsAppName
        ) {
            return false;
        }

        if (
            !(value as { platforms: unknown }).platforms ||
            !Array.isArray((value as { platforms: unknown }).platforms) ||
            !(value as { platforms: string[] }).platforms.length
        ) {
            return false;
        }
        if (
            !('bridge' in value) ||
            !Array.isArray((value as { bridge: unknown }).bridge) ||
            !(value as { bridge: unknown[] }).bridge.length
        ) {
            return false;
        }

        const bridge = (value as { bridge: unknown[] }).bridge;

        if (bridge.some(item => !item || typeof item !== 'object' || !('type' in item))) {
            return false;
        }

        const sseBridge = bridge.find(item => (item as { type: string }).type === 'sse');

        if (sseBridge) {
            if (
                !(typeof sseBridge === 'object' && 'url' in sseBridge) ||
                !(sseBridge as { url: string }).url ||
                !(value as unknown as { universal_url: string }).universal_url
            ) {
                return false;
            }
        }

        const jsBridge = bridge.find(item => (item as { type: string }).type === 'js');

        if (jsBridge) {
            if (
                typeof jsBridge !== 'object' ||
                !('key' in jsBridge) ||
                !(jsBridge as { key: string }).key
            ) {
                return false;
            }
        }

        return true;
    }
}

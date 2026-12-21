import { UIWallet } from './ui-wallet';

/**
 * Overrides for the wallets list shown inside the connect modal — add
 * custom wallets, alter ordering, etc.
 */
export type WalletsListConfiguration = {
    /**
     * Extra wallets to append to the picker. Use this for wallets not yet
     * in the canonical
     * [wallets-list registry](https://github.com/ton-connect/wallets-list).
     * Entries appear after the registry wallets, unless they carry a
     * `rank`, which places them among the registry wallets as it places
     * those. An entry named like a registry wallet replaces that wallet,
     * rank included.
     */
    includeWallets?: UIWallet[];

    /**
     * Wallets to hide from the picker, named by `appName` or `name`
     * (case-insensitive). Use this for registry wallets your dApp cannot
     * support — for example, `['telegram']` hides the Telegram Money entry
     * for accounts where Money is unavailable. Exclusion wins over an
     * `includeWallets` entry of the same name. A wallet the user is already
     * connected with stays resolvable, so excluding it does not break an
     * existing session.
     */
    excludeWallets?: string[];
};

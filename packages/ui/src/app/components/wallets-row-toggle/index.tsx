import { Component, For, Show } from 'solid-js';
import { ArrowIcon } from 'src/app/components/icons';
import { Translation } from 'src/app/components/typography/Translation';
import { Styleable } from 'src/app/models/styleable';
import { animate } from 'src/app/utils/animate';
import { getWindow } from 'src/app/utils/web-api';
import { EASE_STANDARD, RESIZE_DURATION } from 'src/app/styles/motion';
import {
    ToggleChevronStyled,
    ToggleWalletImageStyled,
    ToggleWalletsStyled,
    WalletsRowToggleStyled
} from './style';

export interface WalletsRowToggleProps extends Styleable {
    id: string;

    /** The id of the row it folds, which is only in the document while the row is unfolded. */
    rowId: string;

    open: boolean;

    /** Icons of the first wallets of the row, up to three, previewed while it is folded. */
    walletIcons: string[];

    /** The key of the toggle's label, "Other wallets". */
    translationKey: string;

    onClick: () => void;
}

/**
 * With `isCompact`, the "Other wallets" pill that folds the wallets row of a wallets screen away
 * and unfolds it again, in place of the row's heading. Render the row in a `Transition` with
 * `unfoldWalletsRow` and `foldWalletsRow` so it moves with the toggle.
 */
export const WalletsRowToggle: Component<WalletsRowToggleProps> = props => (
    <WalletsRowToggleStyled
        class={props.class}
        id={props.id}
        type="button"
        aria-expanded={props.open}
        aria-controls={props.open ? props.rowId : undefined}
        onClick={() => props.onClick()}
        data-tc-wallets-row-toggle="true"
    >
        <Show when={props.walletIcons.length > 0}>
            <ToggleWalletsStyled open={props.open} aria-hidden="true">
                <For each={props.walletIcons.slice(0, 3)}>
                    {icon => <ToggleWalletImageStyled src={icon} />}
                </For>
            </ToggleWalletsStyled>
        </Show>
        <Translation translationKey={props.translationKey}>Other wallets</Translation>
        <ToggleChevronStyled open={props.open} aria-hidden="true">
            <ArrowIcon direction="bottom" />
        </ToggleChevronStyled>
    </WalletsRowToggleStyled>
);

const prefersReducedMotion = (): boolean =>
    !!getWindow()?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * The unfolded wallets come in from under the toggle as the modal grows to fit them, at the same
 * time as the toggle's icons fold away.
 */
export function unfoldWalletsRow(el: Element, done: () => void): void {
    if (prefersReducedMotion()) {
        done();
        return;
    }

    animate(
        el,
        [
            { opacity: 0, transform: 'translateY(-12px)' },
            { opacity: 1, transform: 'none' }
        ],
        { duration: RESIZE_DURATION, easing: EASE_STANDARD }
    ).finished.then(done, done);
}

/**
 * Folding back, everything moves at once: the toggle's icons return, the wallets fade out under
 * it, and the modal shrinks. The wallets leave the layout as they start to fade, so the modal
 * begins shrinking straight away instead of after them, and they fade where they were.
 */
export function foldWalletsRow(el: Element, done: () => void): void {
    if (prefersReducedMotion() || !(el instanceof HTMLElement)) {
        done();
        return;
    }

    // The tiles are on their way out: no focus or screen reader should land on them meanwhile
    el.setAttribute('inert', '');

    const { offsetTop, offsetLeft, offsetWidth } = el;
    Object.assign(el.style, {
        position: 'absolute',
        top: `${offsetTop}px`,
        left: `${offsetLeft}px`,
        width: `${offsetWidth}px`,
        pointerEvents: 'none'
    });

    animate(
        el,
        [
            { opacity: 1, transform: 'none' },
            { opacity: 0, transform: 'translateY(-12px)' }
        ],
        { duration: 260, easing: EASE_STANDARD, fill: 'forwards' }
    ).finished.then(done, done);
}

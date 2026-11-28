import { styled } from 'solid-styled-components';
import { BorderRadiusConfig } from 'src/app/models/border-radius-config';
import { plainFill } from 'src/app/components/button/style';
import { WalletImage } from 'src/app/components/wallet-item/wallet-image';
import { mixColor } from 'src/app/utils/css';
import { THEME } from 'src/models/THEME';
import { EASE_STANDARD } from 'src/app/styles/motion';

const toggleBorders: BorderRadiusConfig = {
    m: '22px',
    s: '12px',
    none: '0'
};

/**
 * With `isCompact`, the pill that folds the wallets row away and back. Each screen places it with
 * its own margins.
 */
export const WalletsRowToggleStyled = styled.button`
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 44px;
    padding: 0 16px 0 18px;
    border-radius: ${props => toggleBorders[props.theme!.borderRadius]};
    ${props => plainFill(props.theme!)}
    color: ${props => props.theme!.colors.text.primary};
    font-size: 15px;
    font-weight: 500;
    line-height: 20px;
    cursor: pointer;
`;

/**
 * The first wallets of the row as a stack of icons before the toggle's label, the first one in
 * front and the next ones tucked behind it in row order, each 2px smaller than the one before it (20,
 * 18 and 16px). The front icon sits 18px from the toggle's left edge, where the label starts once
 * the wallets are unfolded below and the stack fades and folds away. The 2px padding keeps the
 * icons' rings clear of the clipping, and the negative margins take it back out of the layout.
 */
export const ToggleWalletsStyled = styled.span<{ open: boolean }>`
    display: flex;
    align-items: center;
    isolation: isolate;
    overflow: hidden;
    padding: 2px;
    margin: -2px ${props => (props.open ? '-8px' : '0')} -2px -2px;
    max-width: ${props => (props.open ? '0' : '56px')};
    opacity: ${props => (props.open ? 0 : 1)};
    transition:
        max-width 0.42s ${EASE_STANDARD},
        margin 0.42s ${EASE_STANDARD},
        opacity 0.24s ${EASE_STANDARD};

    & > * {
        flex-shrink: 0;
    }

    & > * + * {
        margin-left: -10px;
    }

    & > :nth-child(1) {
        z-index: 3;
    }

    & > :nth-child(2) {
        z-index: 2;
        width: 18px;
        height: 18px;
        border-radius: 5.5px;
    }

    & > :nth-child(3) {
        width: 16px;
        height: 16px;
        border-radius: 5px;
    }

    @media (prefers-reduced-motion: reduce) {
        transition: none;
    }
`;

/**
 * One icon of the stack, ringed in the colour of the pill under it so each icon stands clear of the
 * one it covers.
 */
export const ToggleWalletImageStyled = styled(WalletImage)`
    width: 20px;
    height: 20px;
    border-radius: 6px;
    box-shadow: 0 0 0 2px
        ${props =>
            props.theme!.theme === THEME.DARK
                ? mixColor(
                      props.theme!.colors.background.tint,
                      props.theme!.colors.icon.secondary,
                      0.14
                  )
                : '#FFFFFF'};
`;

/** A small chevron beside the toggle's label that turns over as the wallets unfold. */
export const ToggleChevronStyled = styled.span<{ open: boolean }>`
    display: flex;

    & > svg {
        width: 12px;
        height: 12px;
    }

    transition: transform 0.42s ${EASE_STANDARD};
    transform: rotate(${props => (props.open ? '180deg' : '0deg')});

    @media (prefers-reduced-motion: reduce) {
        transition: none;
    }
`;

import { sheetIconButton } from 'src/app/components/icon-button/style';
import { styled } from 'solid-styled-components';
import {
    ConnectButton,
    Diamond,
    H1,
    H2,
    IconButton,
    Image,
    TelegramConnectButton
} from 'src/app/components';
import { BorderRadiusConfig } from 'src/app/models/border-radius-config';
import { plainFill } from 'src/app/components/button/style';
import { WalletsRowToggle } from 'src/app/components/wallets-row-toggle';

/** Both connect buttons span the modal, inset from its edges. */
const fullWidth = `
    margin-left: 20px;
    margin-right: 20px;
    width: calc(100% - 40px);

    @media (max-width: 375px) {
        margin-left: 16px;
        margin-right: 16px;
        width: calc(100% - 32px);
    }
`;

export const H1Styled = styled(H1)`
    margin-top: 38px;
    margin-bottom: 4px;
    padding: 0 24px;
`;

export const TelegramDiamondStyled = styled(Diamond)`
    margin: 0 auto 4px;
    filter: drop-shadow(0 8px 28px rgba(40, 120, 255, 0.45));
`;

/** Title of the Telegram-first screen, which has the diamond above it and no subtitle under it. */
export const TelegramH1Styled = styled(H1)`
    margin-top: 0;
    margin-bottom: 22px;
    padding: 0 24px;
    font-size: 22px;
    line-height: 28px;
    letter-spacing: -0.35px;
`;

export const H2Styled = styled(H2)<{
    maxWidth?: number;
    padding?: string;
    margin?: string;
}>`
    margin: ${props => props.margin ?? '0 0 28px 0'};
    padding: ${props => props.padding ?? '0 24px'};
    max-width: ${props => props.maxWidth}px;
    margin-left: ${props => (props.maxWidth ? 'auto' : '0px')};
    margin-right: ${props => (props.maxWidth ? 'auto' : '0px')};
    font-size: 14px;
    line-height: 18px;
`;

export const TelegramButtonStyled = styled(TelegramConnectButton)`
    ${fullWidth}
    margin-bottom: 10px;
`;

const iconBorders: BorderRadiusConfig = {
    m: '6px',
    s: '6px',
    none: '0'
};

/**
 * Gram Wallet's own button under Telegram's, with `withSecondaryButton`: the neutral pill of the
 * modal's secondary buttons, or no fill at all when the wallets registry asks for a transparent one.
 * Without the Telegram button it follows the title directly, and keeps the 22px the Telegram button
 * would leave under it.
 */
export const GramWalletButtonStyled = styled(ConnectButton)<{
    transparent?: boolean;
    afterTitle?: boolean;
}>`
    ${fullWidth}
    margin-top: ${props => (props.afterTitle ? '18px' : '0')};
    ${props => (props.transparent ? 'background: transparent;' : plainFill(props.theme!))}
    color: ${props => props.theme!.colors.text.primary};
`;

export const ButtonWalletIconStyled = styled(Image)`
    width: 24px;
    height: 24px;
    border-radius: ${props => iconBorders[props.theme!.borderRadius]};
`;

export const StyledLeftActionButton = styled(IconButton)`
    position: absolute;
    top: 16px;
    left: 16px;
    ${sheetIconButton}
`;

/** With `isCompact`, the toggle under the promoted buttons that folds the wallets row away and back. */
export const OtherWalletsToggleStyled = styled(WalletsRowToggle)`
    margin: 22px auto 10px;
`;

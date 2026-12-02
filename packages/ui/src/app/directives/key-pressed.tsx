import { Accessor, onCleanup, onMount } from 'solid-js';

const openDialogs: HTMLElement[] = [];
const tabStops = 'button, a[href], input, select, textarea, [tabindex]';

export default function modalKeyboard(dialog: HTMLElement, accessor: Accessor<() => void>): void {
    let opener: HTMLElement | null = null;

    const onKeyPress = (event: KeyboardEvent): void => {
        if (event.defaultPrevented || openDialogs.at(-1) !== dialog) {
            return;
        }

        if (event.key === 'Escape') {
            event.preventDefault();
            accessor()?.();
            return;
        }
        if (event.key !== 'Tab') {
            return;
        }

        const controls = Array.from(dialog.querySelectorAll<HTMLElement>(tabStops)).filter(
            control =>
                control.tabIndex >= 0 &&
                !control.matches(':disabled') &&
                !control.closest('[inert]') &&
                control.getClientRects().length > 0 &&
                getComputedStyle(control).visibility === 'visible'
        );
        const first = controls[0];
        const last = controls.at(-1);
        const active = document.activeElement;
        const boundary = event.shiftKey ? first : last;

        if (!dialog.contains(active) || active === dialog || active === boundary) {
            event.preventDefault();
            (event.shiftKey ? last : first)?.focus();
        }
    };

    onMount(() => {
        opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        openDialogs.push(dialog);
        dialog.focus({ preventScroll: true });
        document.addEventListener('keydown', onKeyPress);
    });

    onCleanup(() => {
        document.removeEventListener('keydown', onKeyPress);
        const index = openDialogs.indexOf(dialog);
        if (index < 0) {
            return;
        }

        openDialogs.splice(index, 1);
        const active = document.activeElement;
        if (
            index !== openDialogs.length ||
            (active !== document.body && !dialog.contains(active))
        ) {
            return;
        }

        const next = openDialogs.at(-1);
        if (opener?.isConnected && !opener.closest('[inert]') && (!next || next.contains(opener))) {
            opener.focus({ preventScroll: true });
        } else {
            next?.focus({ preventScroll: true });
        }
    });
}

declare module 'solid-js' {
    namespace JSX {
        interface Directives {
            keyPressed: () => void;
        }
    }
}

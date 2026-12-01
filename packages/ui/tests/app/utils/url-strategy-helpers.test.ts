import { describe, it, expect } from 'vitest';

import { decodeTelegramUrlParameters } from '@tonconnect/sdk';
import {
    carryUniversalLinkToTelegram,
    convertToTGDeepLink,
    enrichUniversalLink,
    removeParamsFromUniversalLink,
    removeEmbeddedRequestFromUniversalLink
} from 'src/app/utils/url-strategy-helpers';

describe.each([
    {
        link: 'https://example.com/wallet/connect',
        params: { traceId: 'trace123' },
        expected: 'https://example.com/wallet/connect?trace_id=trace123'
    },
    {
        link: 'https://example.com/wallet/connect',
        params: { sessionId: 'session123', traceId: 'trace123' },
        expected: 'https://example.com/wallet/connect?id=session123&trace_id=trace123'
    },
    {
        link: 'https://example.com/wallet/connect',
        params: { sessionId: null, traceId: 'trace123' },
        expected: 'https://example.com/wallet/connect?trace_id=trace123'
    },
    {
        link: 'https://example.com/wallet/connect?existing=param',
        params: { traceId: 'trace123', sessionId: 'session123' },
        expected:
            'https://example.com/wallet/connect?existing=param&id=session123&trace_id=trace123'
    },
    {
        link: 'https://example.com/wallet/connect',
        params: { traceId: 'trace123' },
        expected: 'https://example.com/wallet/connect?trace_id=trace123'
    },
    {
        link: 'https://example.com/wallet/connect?trace_id=trace246',
        params: { traceId: 'trace123' },
        expected: 'https://example.com/wallet/connect?trace_id=trace123'
    },
    {
        link: 'https://example.com/wallet/connect?id=session246&trace_id=trace246',
        params: { sessionId: 'session123', traceId: 'trace123' },
        expected: 'https://example.com/wallet/connect?id=session123&trace_id=trace123'
    },
    {
        link: 'https://t.me/wallet/start',
        params: { traceId: 'trace123' },
        expected: 'https://t.me/wallet/start?startapp=tonconnect-v__2-trace--5Fid__trace123'
    },
    {
        link: 'https://t.me/wallet/start?startapp=tonconnect',
        params: { traceId: 'trace123', sessionId: 'session123' },
        expected:
            'https://t.me/wallet/start?startapp=tonconnect-v__2-id__session123-trace--5Fid__trace123'
    },
    {
        link: 'https://t.me/wallet?attach=wallet',
        params: { traceId: 'trace123', sessionId: 'session123' },
        expected:
            'https://t.me/wallet/start?startapp=tonconnect-v__2-id__session123-trace--5Fid__trace123'
    },
    {
        link: 'https://t.me/wallet/start?startapp=tonconnect-v__2-id__ccf67f691306f64a6ad690facfef8c8e6a6a020ec8997019ae01a91eac490872-r__--7B--22manifestUrl--22--3A--22https--3A--2F--2Ftonconnect--2Dsdk--2Ddemo--2Ddapp--2Evercel--2Eapp--2Ftonconnect--2Dmanifest--2Ejson--22--2C--22items--22--3A--5B--7B--22name--22--3A--22ton--5Faddr--22--7D--2C--7B--22name--22--3A--22ton--5Fproof--22--2C--22payload--22--3A--22865f264e46f69ffcc9c8464ff4ee7b446d5caa9058f93bd7748a1c1505a51dbf--22--7D--5D--7D-ret__none',
        params: {
            traceId: '019a3107-22f1-713c-9496-14904c306ba8',
            sessionId: 'ccf67f691306f64a6ad690facfef8c8e6a6a020ec8997019ae01a91eac490872'
        },
        expected:
            'https://t.me/wallet/start?startapp=tonconnect-v__2-id__ccf67f691306f64a6ad690facfef8c8e6a6a020ec8997019ae01a91eac490872-r__--7B--22manifestUrl--22--3A--22https--3A--2F--2Ftonconnect--2Dsdk--2Ddemo--2Ddapp--2Evercel--2Eapp--2Ftonconnect--2Dmanifest--2Ejson--22--2C--22items--22--3A--5B--7B--22name--22--3A--22ton--5Faddr--22--7D--2C--7B--22name--22--3A--22ton--5Fproof--22--2C--22payload--22--3A--22865f264e46f69ffcc9c8464ff4ee7b446d5caa9058f93bd7748a1c1505a51dbf--22--7D--5D--7D-ret__none-trace--5Fid__019a3107--2D22f1--2D713c--2D9496--2D14904c306ba8'
    },
    {
        link: 'https://t.me/wallet/start?startapp=tonconnect-v__2-id__ccf67f691306f64a6ad690facfef8c8e6a6a020ec8997019ae01a91eac490872-trace--5Fid__019a3107--2D22f1--2D713c--2D9496--2D14904c306ba8-r__--7B--22manifestUrl--22--3A--22https--3A--2F--2Ftonconnect--2Dsdk--2Ddemo--2Ddapp--2Evercel--2Eapp--2Ftonconnect--2Dmanifest--2Ejson--22--2C--22items--22--3A--5B--7B--22name--22--3A--22ton--5Faddr--22--7D--2C--7B--22name--22--3A--22ton--5Fproof--22--2C--22payload--22--3A--22865f264e46f69ffcc9c8464ff4ee7b446d5caa9058f93bd7748a1c1505a51dbf--22--7D--5D--7D-ret__none',
        params: {
            traceId: '019a349b-ad98-7171-9a87-68c95e7e7515'
        },
        expected:
            'https://t.me/wallet/start?startapp=tonconnect-v__2-id__ccf67f691306f64a6ad690facfef8c8e6a6a020ec8997019ae01a91eac490872-r__--7B--22manifestUrl--22--3A--22https--3A--2F--2Ftonconnect--2Dsdk--2Ddemo--2Ddapp--2Evercel--2Eapp--2Ftonconnect--2Dmanifest--2Ejson--22--2C--22items--22--3A--5B--7B--22name--22--3A--22ton--5Faddr--22--7D--2C--7B--22name--22--3A--22ton--5Fproof--22--2C--22payload--22--3A--22865f264e46f69ffcc9c8464ff4ee7b446d5caa9058f93bd7748a1c1505a51dbf--22--7D--5D--7D-ret__none-trace--5Fid__019a349b--2Dad98--2D7171--2D9a87--2D68c95e7e7515'
    }
])('enrichUniversalLink', ({ link, params, expected }) => {
    it('should return valid url', () => {
        const result = enrichUniversalLink(link, params);
        expect(result).toBe(expected);
    });
});

describe.each([
    {
        link: 'https://example.com/connect?v=2&id=abc&req=encodedData',
        params: ['req'],
        expected: 'https://example.com/connect?v=2&id=abc'
    },
    {
        link: 'https://example.com/connect?v=2&id=abc&req=data&trace_id=t1',
        params: ['req', 'trace_id'],
        expected: 'https://example.com/connect?v=2&id=abc'
    },
    {
        link: 'https://example.com/connect?v=2&id=abc',
        params: ['req'],
        expected: 'https://example.com/connect?v=2&id=abc'
    },
    {
        link: 'https://example.com/connect?req=data',
        params: ['req'],
        expected: 'https://example.com/connect'
    },
    {
        link: 'https://example.com/connect?v=2&req=data',
        params: [],
        expected: 'https://example.com/connect?v=2&req=data'
    },
    {
        link: 'https://t.me/wallet/start?startapp=tonconnect-v__2-id__abc-req__encodedData',
        params: ['req'],
        expected: 'https://t.me/wallet/start?startapp=tonconnect-v__2-id__abc'
    },
    {
        link: 'https://t.me/wallet/start?startapp=tonconnect-v__2-id__abc-req__data-trace--5Fid__t1',
        params: ['req', 'trace_id'],
        expected: 'https://t.me/wallet/start?startapp=tonconnect-v__2-id__abc'
    },
    {
        link: 'https://t.me/wallet/start?startapp=tonconnect-v__2-id__abc',
        params: ['req'],
        expected: 'https://t.me/wallet/start?startapp=tonconnect-v__2-id__abc'
    },
    {
        link: 'https://t.me/wallet?attach=wallet&startapp=tonconnect-v__2-id__abc-req__data',
        params: ['req'],
        expected: 'https://t.me/wallet/start?startapp=tonconnect-v__2-id__abc'
    }
])('removeParamsFromUniversalLink', ({ link, params, expected }) => {
    it('should return valid url', () => {
        const result = removeParamsFromUniversalLink(link, params);
        expect(result).toBe(expected);
    });
});

describe.each([
    {
        link: 'https://example.com/connect?v=2&id=abc&e=base64EncodedRequest',
        expected: 'https://example.com/connect?v=2&id=abc'
    },
    {
        link: 'https://t.me/wallet/start?startapp=tonconnect-v__2-id__abc-e__base64EncodedRequest',
        expected: 'https://t.me/wallet/start?startapp=tonconnect-v__2-id__abc'
    },
    {
        link: 'https://example.com/connect?v=2&id=abc',
        expected: 'https://example.com/connect?v=2&id=abc'
    },
    {
        link: 'https://t.me/wallet/start?startapp=tonconnect-v__2-id__abc',
        expected: 'https://t.me/wallet/start?startapp=tonconnect-v__2-id__abc'
    },
    {
        link: 'https://example.com/connect?v=2&e=eyJtIjoic3QiLCJ2dSI6MTcwMH0%3D&id=abc',
        expected: 'https://example.com/connect?v=2&id=abc'
    }
])('removeEmbeddedRequestFromUniversalLink', ({ link, expected }) => {
    it('should return valid url', () => {
        const result = removeEmbeddedRequestFromUniversalLink(link);
        expect(result).toBe(expected);
    });
});

describe.each([
    {
        link: 'https://t.me/wallet/start?startapp=tonconnect-v__2-id__abc',
        expected: 'tg://resolve?domain=wallet&appname=start&startapp=tonconnect-v__2-id__abc'
    },
    {
        link: 'https://t.me/sendgrams?startapp=tonconnect-v__2-id__abc',
        expected: 'tg://resolve?domain=sendgrams&startapp=tonconnect-v__2-id__abc'
    }
])('convertToTGDeepLink', ({ link, expected }) => {
    it('should name the app only when the link has one', () => {
        expect(convertToTGDeepLink(link)).toBe(expected);
    });
});

describe('carryUniversalLinkToTelegram', () => {
    // As the connector builds a multi-bridge link: `tc://` and the request after it
    const request = 'v=2&id=abc&trace_id=t-1&r=%7B%22manifestUrl%22%3A%22https%3A%2F%2Fa.b%22%7D';
    const startApp =
        'tonconnect-v__2-id__abc-trace--5Fid__t--2D1-r__--7B--22manifestUrl--22--3A--22https--3A--2F--2Fa--2Eb--22--7D';

    it.each([
        // Telegram's own wallet, as the wallets list gives it
        ['https://t.me/sendgrams', 'https://t.me/sendgrams'],
        ['https://t.me/wallet?attach=wallet', 'https://t.me/wallet/start'],
        ['https://t.me/wallet/start', 'https://t.me/wallet/start']
    ])('builds the link the connector builds for the wallet at %s', (telegramLink, base) => {
        expect(carryUniversalLinkToTelegram(`tc://?${request}`, telegramLink)).toBe(
            `${base}?startapp=${startApp}`
        );
    });

    it('keeps the request whole, session and trace included', () => {
        const startApp = new URL(
            carryUniversalLinkToTelegram(`tc://?${request}`, 'https://t.me/wallet?attach=wallet')
        ).searchParams.get('startapp')!;

        expect(decodeTelegramUrlParameters(startApp.replace(/^tonconnect-/, ''))).toBe(request);
    });
});

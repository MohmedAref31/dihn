import { isAllowedCorsOrigin } from './cors.util';

describe('isAllowedCorsOrigin', () => {
  it('allows non-browser requests with no Origin header', () => {
    expect(
      isAllowedCorsOrigin(undefined, {
        allowedOrigins: ['https://dihn.vercel.app'],
        allowedExtensionIds: [],
        allowAllWhenEmpty: false,
      }),
    ).toBe(true);
  });

  it('allows any chrome-extension:// origin when allowedExtensionIds is empty', () => {
    expect(
      isAllowedCorsOrigin('chrome-extension://abcdefghijklmnopabcdefghijklmnop', {
        allowedOrigins: ['https://dihn.vercel.app'],
        allowedExtensionIds: [],
        allowAllWhenEmpty: false,
      }),
    ).toBe(true);
  });

  it('restricts chrome-extension:// origins when allowedExtensionIds is specified', () => {
    const opts = {
      allowedOrigins: ['https://dihn.vercel.app'],
      allowedExtensionIds: ['allowedext123'],
      allowAllWhenEmpty: false,
    };
    expect(isAllowedCorsOrigin('chrome-extension://allowedext123', opts)).toBe(true);
    expect(isAllowedCorsOrigin('chrome-extension://otherext999', opts)).toBe(false);
  });

  it('allows configured web origins and rejects untrusted web origins', () => {
    const opts = {
      allowedOrigins: ['https://dihn.vercel.app', 'http://localhost:3000'],
      allowedExtensionIds: [],
      allowAllWhenEmpty: false,
    };
    expect(isAllowedCorsOrigin('https://dihn.vercel.app', opts)).toBe(true);
    expect(isAllowedCorsOrigin('https://evil.example.com', opts)).toBe(false);
  });
});

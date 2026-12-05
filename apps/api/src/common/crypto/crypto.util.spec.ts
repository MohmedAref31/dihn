import {
  decryptSecret,
  encryptSecret,
  hashPassword,
  maskApiKey,
  signJwt,
  verifyJwt,
  verifyPassword,
} from './crypto.util';

describe('crypto.util', () => {
  it('hashes and verifies passwords with scrypt', () => {
    const hash = hashPassword('StrongPass123!');
    expect(hash.startsWith('scrypt:')).toBe(true);
    expect(verifyPassword('StrongPass123!', hash)).toBe(true);
    expect(verifyPassword('WrongPass123!', hash)).toBe(false);
  });

  it('signs and verifies HS256 JWTs and rejects tampering or expiry', () => {
    const token = signJwt(
      { sub: 'u1', email: 'a@b.com', workspaceId: 'w1' },
      'super-secret',
      600,
    );
    expect(verifyJwt(token, 'super-secret')).toEqual({
      sub: 'u1',
      email: 'a@b.com',
      workspaceId: 'w1',
    });
    expect(verifyJwt(token, 'wrong-secret')).toBeNull();
    expect(verifyJwt(`${token}x`, 'super-secret')).toBeNull();

    const expired = signJwt(
      { sub: 'u1', email: 'a@b.com', workspaceId: 'w1' },
      'super-secret',
      -10,
    );
    expect(verifyJwt(expired, 'super-secret')).toBeNull();
  });

  it('encrypts and decrypts API keys with AES-256-GCM and masks hints', () => {
    const secret = 'AIzaSyFakeExampleKey9f2a';
    const enc = encryptSecret(secret, 'enc-secret-key');
    expect(enc).toMatch(/^v1:/);
    expect(enc).not.toContain(secret);
    expect(decryptSecret(enc, 'enc-secret-key')).toBe(secret);
    expect(() => decryptSecret(enc, 'other-key')).toThrow();
    expect(maskApiKey(secret)).toBe('••••9f2a');
    expect(maskApiKey('abc')).toBe('••••');
  });
});

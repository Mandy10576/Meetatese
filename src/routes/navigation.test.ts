import { describe, expect, it, vi } from 'vitest';
vi.mock('../router.jsx', () => ({ navigate: vi.fn() }));
const { safeNext } = await import('./navigation');

describe('where to go after signing in', () => {
  it.each(['/checkout', '/account/orders', '/products/olive-green-pure-linen-shirt-men'])('allows the shop page %s', (p) => expect(safeNext(p)).toBe(p));
  it.each([
    'https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)', '/account', null, '', '/%2F%2Fevil.example', ' /checkout',
  ])('sends %s to the home page instead', (p) => expect(safeNext(p as string | null)).toBe('/'));
});

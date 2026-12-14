import { describe, expect, it } from 'vitest';
import { formatINR } from './products.js';

describe('prices on the site', () => {
  it.each([[2625, '₹2,625'], [2592.75, '₹2,592.75'], [3149.1, '₹3,149.10'], [0, '₹0'], [123456, '₹1,23,456'], ['2724.00', '₹2,724'], [99.999, '₹100']])('%s → %s', (n, s) =>
    expect(formatINR(n)).toBe(s));
});

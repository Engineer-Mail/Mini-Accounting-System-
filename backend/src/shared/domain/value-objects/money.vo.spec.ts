import { describe, expect, it } from 'vitest';
import { DomainError } from '../errors/domain.error.js';
import { Money } from './money.vo.js';

describe('Money value object', () => {
  it('rounds half-up to 2 decimal places', () => {
    expect(Money.of('10.005').toString()).toBe('10.01');
    expect(Money.of('10.004').toString()).toBe('10.00');
  });

  it('avoids floating-point drift on arithmetic', () => {
    const result = Money.of('0.1').add(Money.of('0.2'));
    expect(result.toString()).toBe('0.30');
  });

  it('calculates line total and invoice percentage discount accurately', () => {
    const line = Money.of('150.50').multiplyBy('3');
    expect(line.toString()).toBe('451.50');

    const discount = line.percentageOf('10');
    expect(discount.toString()).toBe('45.15');

    expect(line.subtract(discount).toString()).toBe('406.35');
  });

  it('rejects invalid monetary input with DomainError', () => {
    expect(() => Money.of('abc')).toThrow(DomainError);
  });
});

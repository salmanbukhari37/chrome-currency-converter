export interface Charges {
  bankPercent: number;
  taxPercent: number;
  /** PKR, charged once per payment however many games it covers. */
  fixedFee: number;
}

export interface PaymentCost {
  base: number;
  bank: number;
  tax: number;
  fixedFee: number;
  total: number;
}

export function hasCharges({ bankPercent, taxPercent, fixedFee }: Charges): boolean {
  return bankPercent > 0 || taxPercent > 0 || fixedFee > 0;
}

/** Both percentages apply to the converted price, not to each other. */
export function calculateCost(base: number, charges: Charges, wholePayment: boolean): PaymentCost {
  const bank = (base * charges.bankPercent) / 100;
  const tax = (base * charges.taxPercent) / 100;
  const fixedFee = wholePayment ? charges.fixedFee : 0;
  return { base, bank, tax, fixedFee, total: base + bank + tax + fixedFee };
}

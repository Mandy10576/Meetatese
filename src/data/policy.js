// Return & exchange terms. Change them here and the whole site updates.
export const POLICY = {
  windowDays: 14,        // days from delivery to request a return or exchange
  refundFeePercent: 2,   // transaction charge deducted from refunds
  codFee: 100,           // extra deduction (₹) on Cash on Delivery refunds
  refundHours: 72,       // refund started within this many hours of the item reaching us
  refundBankDays: 7,     // business days for the money to show in the account
  claimHours: 48,        // deadline to report a damaged, wrong or missing item
  whatsapp: '',          // business number, digits only with country code, e.g. '919800000000'
  email: '',             // support email address
};

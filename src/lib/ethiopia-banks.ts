export const ETHIOPIAN_BANKS_AND_WALLETS = [
  'Commercial Bank of Ethiopia (CBE)',
  'Telebirr (Ethio Telecom)',
  'Awash Bank',
  'Dashen Bank',
  'Bank of Abyssinia (BOA)',
  'Cooperative Bank of Oromia (CBO)',
  'Hibret Bank',
  'Nib International Bank',
  'Zemen Bank',
  'Wegagen Bank',
  'Other Bank / Wallet',
] as const;

export const ETHIOPIAN_PAYMENT_PROVIDERS = [
  { code: 'TELEBIRR', label: 'Telebirr (Ethio Telecom)' },
  { code: 'CBE', label: 'Commercial Bank of Ethiopia (CBE)' },
  { code: 'AWASH_BANK', label: 'Awash Bank' },
  { code: 'DASHEN_BANK', label: 'Dashen Bank' },
  { code: 'BANK_OF_ABYSSINIA', label: 'Bank of Abyssinia (BOA)' },
  { code: 'COOP_BANK_OROMIA', label: 'Cooperative Bank of Oromia (CBO)' },
  { code: 'BANK_TRANSFER', label: 'Bank Transfer (Other Ethiopian Bank)' },
  { code: 'CASH_ON_DELIVERY', label: 'Cash on Delivery' },
] as const;

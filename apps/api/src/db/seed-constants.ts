export const SEED_IDS = {
  superAdmin: '00000000-0000-4000-8000-000000000001',
  shops: {
    shopA: '10000000-0000-4000-8000-000000000001',
    shopB: '10000000-0000-4000-8000-000000000002',
  },
  owners: {
    ownerA: '20000000-0000-4000-8000-000000000001',
    ownerB: '20000000-0000-4000-8000-000000000002',
  },
  shippers: {
    shipperA1: '30000000-0000-4000-8000-000000000001',
    shipperA2: '30000000-0000-4000-8000-000000000002',
    shipperB1: '30000000-0000-4000-8000-000000000003',
    shipperB2: '30000000-0000-4000-8000-000000000004',
  },
} as const;

export const SEED_PHONES = {
  superAdmin: '0900000001',
  ownerA: '0905100001',
  ownerB: '0905200001',
  shipperA1: '0905100101',
  shipperA2: '0905100102',
  shipperB1: '0905200101',
  shipperB2: '0905200102',
} as const;

export const SEED_DEFAULT_PASSWORD = 'SmeDelivery@2026';

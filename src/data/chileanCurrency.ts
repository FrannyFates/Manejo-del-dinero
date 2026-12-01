import { resolveAssetUrl } from '../utils/assets';

export interface CurrencyOption {
  id: string;
  value: number;
  label: string;
  name: string;
  imageSrc: string;
  kind: 'coin' | 'bill';
}

export const CHILEAN_COINS: CurrencyOption[] = [
  {
    id: 'coin-10',
    value: 10,
    label: '+$10',
    name: 'Moneda de $10',
    imageSrc: resolveAssetUrl('/assets/aistudio/10-reverso_47748ffb.png'),
    kind: 'coin',
  },
  {
    id: 'coin-50',
    value: 50,
    label: '+$50',
    name: 'Moneda de $50',
    imageSrc: resolveAssetUrl('/assets/aistudio/50-reverso_da4af839.png'),
    kind: 'coin',
  },
  {
    id: 'coin-100-classic',
    value: 100,
    label: '+$100',
    name: 'Moneda de $100 (clásica)',
    imageSrc: resolveAssetUrl('/assets/aistudio/101-reverso_3cbeb741.png'),
    kind: 'coin',
  },
  {
    id: 'coin-100-bi',
    value: 100,
    label: '+$100',
    name: 'Moneda de $100 (bimetálica)',
    imageSrc: resolveAssetUrl('/assets/aistudio/100-reverso_b0b91c75.png'),
    kind: 'coin',
  },
  {
    id: 'coin-500',
    value: 500,
    label: '+$500',
    name: 'Moneda de $500',
    imageSrc: resolveAssetUrl('/assets/aistudio/500-reverso_c348f389.png'),
    kind: 'coin',
  },
];

export const CHILEAN_BILLS: CurrencyOption[] = [
  {
    id: 'bill-1000',
    value: 1000,
    label: '+$1.000',
    name: 'Billete de $1.000',
    imageSrc: resolveAssetUrl('/assets/aistudio/1000-anverso_07e2ed2c.jpg'),
    kind: 'bill',
  },
  {
    id: 'bill-2000',
    value: 2000,
    label: '+$2.000',
    name: 'Billete de $2.000',
    imageSrc: resolveAssetUrl('/assets/aistudio/2000-anverso_9559f81f.jpg'),
    kind: 'bill',
  },
  {
    id: 'bill-5000',
    value: 5000,
    label: '+$5.000',
    name: 'Billete de $5.000',
    imageSrc: resolveAssetUrl('/assets/aistudio/5000-anverso_69cb9bd2.jpg'),
    kind: 'bill',
  },
  {
    id: 'bill-10000',
    value: 10000,
    label: '+$10.000',
    name: 'Billete de $10.000',
    imageSrc: resolveAssetUrl('/assets/aistudio/10000-anverso_a72f7164.jpg'),
    kind: 'bill',
  },
  {
    id: 'bill-20000',
    value: 20000,
    label: '+$20.000',
    name: 'Billete de $20.000',
    imageSrc: resolveAssetUrl('/assets/aistudio/20000-anverso_91f418c7.jpg'),
    kind: 'bill',
  },
];

export const ALL_CHILEAN_CURRENCY: CurrencyOption[] = [
  ...CHILEAN_BILLS,
  ...CHILEAN_COINS,
];

const DENOMINATION_LOOKUP: CurrencyOption[] = [
  CHILEAN_BILLS[4], // 20000
  CHILEAN_BILLS[3], // 10000
  CHILEAN_BILLS[2], // 5000
  CHILEAN_BILLS[1], // 2000
  CHILEAN_BILLS[0], // 1000
  CHILEAN_COINS[4], // 500
  CHILEAN_COINS[3], // 100 bimetálica
  CHILEAN_COINS[1], // 50
  CHILEAN_COINS[0], // 10
];

export function decomposeAmountToItems(target: number): CurrencyOption[] {
  let remaining = Math.round(target);
  const result: CurrencyOption[] = [];

  for (const denom of DENOMINATION_LOOKUP) {
    while (remaining >= denom.value) {
      if (denom.value === 100 && result.filter((i) => i.value === 100).length % 2 === 1) {
        result.push(CHILEAN_COINS[2]);
      } else {
        result.push(denom);
      }
      remaining -= denom.value;
    }
  }
  return result;
}

import type { LocalizedFieldValue } from "../../components/localized-field";

export function validPricingText(...values: LocalizedFieldValue[]) {
  return values.every(({ ar, en }) =>
    [ar, en].every((value) => value.trim().length <= 1000 && !/[<>]/.test(value))
  );
}

export function validPricingOrder(value: string, maximum = 2147483647) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= maximum;
}

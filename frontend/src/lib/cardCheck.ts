export type CardBrand = "visa" | "mastercard" | "amex" | "discover";

const MISSING_CARD = "This card does not exist. Check the number and try again.";

export type CardCheck =
  | { ok: true; brand: CardBrand; last4: string }
  | { ok: false; message: string };

/** Checks in the browser whether the number can be a real card. Does not send the PAN or CVC. */
export function inspectCard(cardNumber: string, cvc: string): CardCheck {
  const digits = cardNumber.replace(/\D/g, "");
  const code = cvc.replace(/\D/g, "");
  const brand = detectBrand(digits);
  if (!brand || !lengthMatches(brand, digits.length) || !luhn(digits)) {
    return { ok: false, message: MISSING_CARD };
  }
  const cvcOk = brand === "amex" ? code.length === 4 : code.length === 3;
  if (!cvcOk) {
    return {
      ok: false,
      message: "The security code does not match this card.",
    };
  }
  return { ok: true, brand, last4: digits.slice(-4) };
}

function detectBrand(digits: string): CardBrand | null {
  if (/^4/.test(digits)) return "visa";
  if (/^(5[1-5]|2[2-7])/.test(digits)) return "mastercard";
  if (/^3[47]/.test(digits)) return "amex";
  if (/^6(?:011|5)/.test(digits)) return "discover";
  return null;
}

function lengthMatches(brand: CardBrand, length: number): boolean {
  if (brand === "amex") return length === 15;
  if (brand === "visa") return length === 13 || length === 16;
  return length === 16;
}

function luhn(digits: string): boolean {
  let sum = 0;
  let alternate = false;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let value = Number(digits[index]);
    if (alternate) {
      value *= 2;
      if (value > 9) value -= 9;
    }
    sum += value;
    alternate = !alternate;
  }
  return sum % 10 === 0;
}

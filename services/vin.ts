// VINs: the same rule as the API (kidride-backend/lib/vin.js) and the driver app.
// 17 letters and numbers, never I, O or Q, and the 9th character is a check digit
// that catches typing mistakes. The lookup goes straight from the browser to the US
// government's free VIN database (NHTSA vPIC), so it works before an account exists;
// the API looks the VIN up again when the application arrives.

const LETTERS: Record<string, number> = { A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8, J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9, S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9 };
const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

export const normalizeVin = (value: string): string => value.toUpperCase().replace(/[\s.-]/g, '');

/** What is wrong with a typed VIN, or null when it can be sent (or is not finished yet). */
export const vinError = (value: string): string | null => {
  const vin = normalizeVin(value);
  if (/[IOQ]/.test(vin)) return 'A VIN never has I, O or Q. They are probably 1 and 0.';
  if (!/^[A-Z0-9]*$/.test(vin)) return 'Use only letters and numbers.';
  if (vin.length < 17) return null;
  if (vin.length > 17) return 'A VIN has exactly 17 characters.';
  const sum = [...vin].reduce((total, char, index) => total + (/\d/.test(char) ? Number(char) : LETTERS[char] || 0) * WEIGHTS[index], 0);
  const digit = sum % 11 === 10 ? 'X' : String(sum % 11);
  return digit === vin[8] ? null : 'That VIN does not add up. Check each character.';
};

export const validVin = (value: string): boolean => normalizeVin(value).length === 17 && vinError(value) === null;

export interface VinLookup {
  make: string;
  model: string;
  year: string;
  bodyClass: string;
}

const title = (text: string) => text.toLowerCase().replace(/(^|[\s-])\S/g, (match) => match.toUpperCase());

/** The make, model and year a VIN belongs to. Throws a message for the driver when nothing is found. */
export const lookupVin = async (value: string): Promise<VinLookup> => {
  let row: Record<string, string> | undefined;
  try {
    const response = await fetch(`https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${encodeURIComponent(normalizeVin(value))}?format=json`, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error(String(response.status));
    row = (await response.json())?.Results?.[0];
  } catch {
    throw new Error('The VIN lookup is not answering right now. Type the car details in yourself.');
  }
  if (!row?.Make || !row.ModelYear) throw new Error('We could not find a car for that VIN. Check it, or type the car details in yourself.');
  return { make: title(row.Make), model: row.Model || '', year: String(row.ModelYear), bodyClass: row.BodyClass || '' };
};

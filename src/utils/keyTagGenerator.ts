/**
 * Generates clean, concise key-tag friendly identifiers
 * Example: "17 Iris Street", type "room", index 1 => "IRIS-R01"
 * Example: "17 Iris Street", type "bachelor", index 2 => "IRIS-B02"
 * Example: "Main House", garage 1 => "MH-G01"
 */

export function generateCodePrefix(propertyName: string): string {
  if (!propertyName || !propertyName.trim()) return 'BP';

  const cleaned = propertyName.trim();
  const words = cleaned.split(/\s+/).filter(w => !/^(street|st|road|rd|avenue|ave|crescent|cres|flat|flats|house|property|properties)$/i.test(w));
  
  if (words.length === 0) {
    return cleaned.slice(0, 4).toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  // If first word has numbers, e.g. "17 Iris"
  if (/^\d+/.test(words[0]) && words.length > 1) {
    const num = words[0];
    const namePart = words[1].slice(0, 4).toUpperCase();
    return `${num}${namePart}`.replace(/[^A-Z0-9]/g, '');
  }

  if (words.length === 1) {
    return words[0].slice(0, 5).toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  // Take initials or first word
  const firstWord = words[0];
  if (firstWord.length >= 3 && firstWord.length <= 6) {
    return firstWord.toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  return words.map(w => w[0]).join('').slice(0, 4).toUpperCase();
}

export function generateRoomKeyTag(
  prefix: string,
  type: 'room' | 'bachelor',
  roomIndex: number
): string {
  const safePrefix = (prefix || 'BP').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const typeLetter = type === 'bachelor' ? 'B' : 'R';
  const numFormatted = String(roomIndex).padStart(2, '0');
  return `${safePrefix}-${typeLetter}${numFormatted}`;
}

export function generateGarageKeyTag(
  prefix: string,
  garageIndex: number
): string {
  const safePrefix = (prefix || 'BP').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const numFormatted = String(garageIndex).padStart(2, '0');
  return `${safePrefix}-G${numFormatted}`;
}

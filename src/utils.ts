import { CrcVariant, CrcOptions, CrcResult, PolynomialMap, LookupTable, InputData } from './types.js';

/** Standard CRC polynomials for common variants. */
export const STANDARD_POLYNOMIALS: PolynomialMap = {
  [CrcVariant.CRC8]: 0x07,
  [CrcVariant.CRC16]: 0x8005,
  [CrcVariant.CRC32]: 0x04c11db7,
} as const;

/** Module-level cache for lookup tables, keyed by CRC variant. */
const lookupTableCache = new Map<CrcVariant, LookupTable>();

/**
 * Generate a lookup table for the specified variant.
 * @param variant - The CRC variant (CRC8, CRC16, or CRC32)
 * @returns Frozen lookup table for the specified variant
 */
function generateLookupTable(variant: CrcVariant): LookupTable {
  const polynomial = STANDARD_POLYNOMIALS[variant];
  const table: number[] = new Array(256);

  if (variant === CrcVariant.CRC8) {
    // Non-reflected table generation for CRC-8
    for (let byte = 0; byte < 256; byte++) {
      let crc = byte;
      for (let i = 0; i < 8; i++) {
        if (crc & 0x80) {
          crc = ((crc << 1) ^ polynomial) & 0xff;
        } else {
          crc = (crc << 1) & 0xff;
        }
      }
      table[byte] = crc;
    }
  } else {
    // Reflected table generation for CRC-16 and CRC-32
    const bits = variant === CrcVariant.CRC16 ? 16 : 32;
    const reflectedPoly = reflectValue(polynomial, bits);
    for (let byte = 0; byte < 256; byte++) {
      let crc = byte;
      for (let i = 0; i < 8; i++) {
        if (crc & 1) {
          crc = (crc >>> 1) ^ reflectedPoly;
        } else {
          crc >>>= 1;
        }
      }
      table[byte] = variant === CrcVariant.CRC32 ? (crc >>> 0) : (crc & 0xffff);
    }
  }

  return Object.freeze(table) as LookupTable;
}

/**
 * Retrieve the lookup table for a CRC variant, using cached results when available.
 * @param variant - The CRC variant (CRC8, CRC16, or CRC32)
 * @returns Frozen lookup table for the specified variant
 */
export function getLookupTable(variant: CrcVariant): LookupTable {
  if (!lookupTableCache.has(variant)) {
    lookupTableCache.set(variant, generateLookupTable(variant));
  }
  return lookupTableCache.get(variant)!;
}

/**
 * Clear the internal lookup table cache. Useful for testing memory constraints.
 */
export function clearLookupCache(): void {
  lookupTableCache.clear();
}

/**
 * Format a CRC checksum as zero-padded lowercase hexadecimal.
 * @param value - The numeric checksum value
 * @param variant - The CRC variant determining the output width (2/4/8 nibbles)
 * @returns Zero-padded hex string without '0x' prefix
 * @example
 * toHex(255, CrcVariant.CRC8) // "ff"
 * toHex(65535, CrcVariant.CRC16) // "ffff"
 */
export function toHex(value: number, variant: CrcVariant): string {
  const width = variant === CrcVariant.CRC8 ? 2 : variant === CrcVariant.CRC16 ? 4 : 8;
  return (value >>> 0).toString(16).toLowerCase().padStart(width, '0').slice(-width);
}

/**
 * Reflect (reverse) the bits of a single byte.
 * @param byte - Input byte (0-255)
 * @returns Bit-reversed byte
 * @example
 * reflectByte(0b10000000) // 1
 */
export function reflectByte(byte: number): number {
  let reflected = 0;
  for (let i = 0; i < 8; i++) {
    reflected = (reflected << 1) | ((byte >>> i) & 1);
  }
  return reflected & 0xff;
}

/**
 * Reflect (reverse) the bits of a value with specified bit width.
 * @param value - Input value to reflect
 * @param bitWidth - Width in bits (8, 16, or 32)
 * @returns Bit-reversed value
 * @example
 * reflectValue(0b1000000000000000, 16) // 1
 */
export function reflectValue(value: number, bitWidth: number): number {
  let reflected = 0;
  for (let i = 0; i < bitWidth; i++) {
    reflected = (reflected << 1) | ((value >>> i) & 1);
  }
  if (bitWidth === 32) return reflected >>> 0;
  return reflected & ((1 << bitWidth) - 1);
}

/**
 * Calculate CRC checksum for input data.
 * @param data - Input string or Uint8Array to checksum
 * @param variant - CRC variant to use for calculation
 * @param options - Optional configuration for initial value, final XOR, and reflection
 * @returns CrcResult containing numeric checksum and hex representation
 * @throws {TypeError} If variant is invalid or data contains out-of-range bytes
 * @example
 * const result = calculateCrc("hello", CrcVariant.CRC32);
 * console.log(result.hex); // "3610a686"
 */
export function calculateCrc(
  data: InputData,
  variant: CrcVariant,
  options?: CrcOptions
): CrcResult {
  if (!Object.values(CrcVariant).includes(variant)) {
    throw new TypeError(`Invalid CRC variant: ${String(variant)}`);
  }

  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;

  // Validate byte array contents
  for (let i = 0; i < bytes.length; i++) {
    if (bytes[i] < 0 || bytes[i] > 255) {
      throw new RangeError(`Byte at index ${i} out of range: ${bytes[i]}`);
    }
  }

  const table = getLookupTable(variant);
  const bits = variant === CrcVariant.CRC8 ? 8 : variant === CrcVariant.CRC16 ? 16 : 32;
  const mask = bits === 32 ? 0xffffffff : (1 << bits) - 1;
  const isReflectedTable = variant !== CrcVariant.CRC8;

  const opts: Required<CrcOptions> = {
    initialValue: options?.initialValue ?? (variant === CrcVariant.CRC32 ? 0xffffffff : 0),
    finalXor: options?.finalXor ?? 0,
    reflectInput: options?.reflectInput ?? false,
    reflectOutput: options?.reflectOutput ?? false,
  };

  let crc = opts.initialValue & mask;

  for (const byte of bytes) {
    let inputByte = byte;
    if (opts.reflectInput !== isReflectedTable) {
      inputByte = reflectByte(inputByte);
    }

    if (variant === CrcVariant.CRC8) {
      crc = table[(crc ^ inputByte) & 0xff];
    } else {
      // Reflected algorithm for CRC-16 and CRC-32
      crc = table[(crc & 0xff) ^ inputByte] ^ (crc >>> 8);
      if (bits === 16) crc &= 0xffff;
    }
  }

  if (opts.reflectOutput !== isReflectedTable) {
    crc = reflectValue(crc, bits);
  }

  crc = (crc ^ opts.finalXor) & mask;

  return {
    checksum: bits === 32 ? (crc >>> 0) : crc,
    hex: toHex(crc, variant),
  };
}

/**
 * Verify data integrity by recomputing CRC and comparing against expected value.
 * @param data - Original input data to verify
 * @param expected - Expected checksum as CrcResult object or raw number
 * @param variant - CRC variant used for the original computation
 * @param options - Optional configuration (must match original calculation)
 * @returns True if computed checksum matches expected value, false otherwise
 * @throws {TypeError} If variant is invalid
 * @example
 * const isValid = verifyCrc("hello", 0x3610a686, CrcVariant.CRC32);
 * const isValid2 = verifyCrc("hello", { checksum: 0x3610a686, hex: "3610a686" }, CrcVariant.CRC32);
 */
export function verifyCrc(
  data: InputData,
  expected: CrcResult | number,
  variant: CrcVariant,
  options?: CrcOptions
): boolean {
  const expectedChecksum = typeof expected === 'number' ? expected : expected.checksum;
  const result = calculateCrc(data, variant, options);
  return result.checksum === (expectedChecksum & (variant === CrcVariant.CRC32 ? 0xffffffff :
    variant === CrcVariant.CRC16 ? 0xffff : 0xff));
}
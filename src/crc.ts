import type { CrcVariant, CrcOptions, CrcResult, InputData } from "./types.js";

const STANDARD_POLYNOMIALS: Record<CrcVariant, number> = {
  [CrcVariant.CRC8]: 0x07,
  [CrcVariant.CRC16]: 0x8005,
  [CrcVariant.CRC32]: 0x04c11db7,
} as const satisfies Record<CrcVariant, number>;

const BIT_WIDTHS: Record<CrcVariant, number> = {
  [CrcVariant.CRC8]: 8,
  [CrcVariant.CRC16]: 16,
  [CrcVariant.CRC32]: 32,
} as const satisfies Record<CrcVariant, number>;

const BIT_MASKS: Record<CrcVariant, number> = {
  [CrcVariant.CRC8]: 0xff,
  [CrcVariant.CRC16]: 0xffff,
  [CrcVariant.CRC32]: 0xffffffff,
} as const satisfies Record<CrcVariant, number>;

/**
 * Reflect (reverse) the bits of a value.
 * @internal
 */
function reflectBits(value: number, bitCount: number): number {
  let reflected = 0;
  for (let i = 0; i < bitCount; i++) {
    if ((value & (1 << i)) !== 0) {
      reflected |= 1 << ((bitCount - 1) - i);
    }
  }
  return reflected;
}

/**
 * Generate a lookup table for the specified CRC variant and polynomial.
 * Uses the standard bit-by-bit polynomial division algorithm.
 *
 * @param polynomial - The polynomial to use (e.g., 0x04c11db7 for CRC-32)
 * @param variant - The CRC variant determining table type and bit width
 * @returns A typed array lookup table with 256 entries
 * @throws {RangeError} If polynomial exceeds the bit width of the variant
 *
 * @example
 * const table = generateLookupTable(0x04c11db7, CrcVariant.CRC32);
 * // Returns Uint32Array[256]
 */
export function generateLookupTable(
  polynomial: number,
  variant: CrcVariant
): Uint8Array | Uint16Array | Uint32Array {
  const width = BIT_WIDTHS[variant];
  const mask = BIT_MASKS[variant];

  if (polynomial > mask) {
    throw new RangeError(
      `Polynomial 0x${polynomial.toString(16)} exceeds ${width}-bit maximum for ${variant}`
    );
  }

  const topBit = 1 << (width - 1);
  const table: number[] = new Array(256);

  for (let byte = 0; byte < 256; byte++) {
    let crc = (byte << (width - 8)) & mask;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & topBit) !== 0) {
        crc = ((crc << 1) & mask) ^ polynomial;
      } else {
        crc = (crc << 1) & mask;
      }
    }
    table[byte] = crc;
  }

  switch (variant) {
    case CrcVariant.CRC8:
      return new Uint8Array(table);
    case CrcVariant.CRC16:
      return new Uint16Array(table);
    case CrcVariant.CRC32:
      return new Uint32Array(table);
  }
}

const tableCache = new Map<string, Uint8Array | Uint16Array | Uint32Array>();

function getCachedTable(polynomial: number, variant: CrcVariant): Uint8Array | Uint16Array | Uint32Array {
  const key = `${variant}-${polynomial}`;
  let table = tableCache.get(key);
  if (!table) {
    table = generateLookupTable(polynomial, variant);
    tableCache.set(key, table);
  }
  return table;
}

/**
 * Compute CRC checksum for input data.
 *
 * @param data - Input data as string (UTF-8 encoded) or Uint8Array
 * @param variant - CRC variant to use (CRC8, CRC16, or CRC32)
 * @param options - Optional configuration for initial value, final XOR, and reflection
 * @returns CRC result containing numeric checksum and hexadecimal string
 * @throws {TypeError} If data is not a string or Uint8Array
 * @throws {RangeError} If initial value or final XOR exceeds bit width
 *
 * @example
 * // Compute standard CRC-32
 * const result = computeCrc("Hello World", CrcVariant.CRC32);
 * console.log(result.hex); // "bd0f9e75"
 */
export function computeCrc(
  data: InputData,
  variant: CrcVariant,
  options: CrcOptions = {}
): CrcResult {
  if (typeof data !== "string" && !(data instanceof Uint8Array)) {
    throw new TypeError(`Expected string or Uint8Array, received ${typeof data}`);
  }

  const polynomial = STANDARD_POLYNOMIALS[variant];
  const width = BIT_WIDTHS[variant];
  const mask = BIT_MASKS[variant];

  const initial = options.initialValue ?? mask;
  const finalXor = options.finalXor ?? 0;
  const reflectIn = options.reflectInput ?? false;
  const reflectOut = options.reflectOutput ?? false;

  if (initial > mask) {
    throw new RangeError(`Initial value 0x${initial.toString(16)} exceeds ${width} bits`);
  }
  if (finalXor > mask) {
    throw new RangeError(`Final XOR 0x${finalXor.toString(16)} exceeds ${width} bits`);
  }

  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  const table = getCachedTable(polynomial, variant);

  let crc = initial;

  for (const byte of bytes) {
    const inputByte = reflectIn ? reflectBits(byte, 8) : byte;

    switch (variant) {
      case CrcVariant.CRC8: {
        crc = (table as Uint8Array)[(crc ^ inputByte) & 0xff];
        break;
      }
      case CrcVariant.CRC16: {
        const idx = ((crc >> 8) ^ inputByte) & 0xff;
        crc = ((crc << 8) ^ (table as Uint16Array)[idx]) & mask;
        break;
      }
      case CrcVariant.CRC32: {
        const idx = (crc ^ inputByte) & 0xff;
        crc = ((crc >>> 8) ^ (table as Uint32Array)[idx]) >>> 0;
        break;
      }
    }
  }

  if (reflectOut) {
    crc = reflectBits(crc, width);
  }

  crc = ((crc ^ finalXor) & mask) >>> 0;

  const hexWidth = Math.ceil(width / 4);
  const hex = crc.toString(16).padStart(hexWidth, "0").toLowerCase();

  return { checksum: crc, hex } satisfies CrcResult;
}

/**
 * Compute CRC-8 checksum with standard polynomial (0x07).
 *
 * @param data - Input data as string (UTF-8) or Uint8Array
 * @param options - Optional CRC configuration
 * @returns CRC-8 result with 8-bit checksum
 * @throws {TypeError} If data type is invalid
 *
 * @example
 * const result = computeCrc8("test");
 * console.log(result.hex); // "52"
 */
export function computeCrc8(data: InputData, options?: CrcOptions): CrcResult {
  return computeCrc(data, CrcVariant.CRC8, options);
}

/**
 * Compute CRC-16 checksum with standard polynomial (0x8005).
 *
 * @param data - Input data as string (UTF-8) or Uint8Array
 * @param options - Optional CRC configuration
 * @returns CRC-16 result with 16-bit checksum
 * @throws {TypeError} If data type is invalid
 *
 * @example
 * const result = computeCrc16("test");
 * console.log(result.hex); // "29e1"
 */
export function computeCrc16(data: InputData, options?: CrcOptions): CrcResult {
  return computeCrc(data, CrcVariant.CRC16, options);
}

/**
 * Compute CRC-32 checksum with standard polynomial (0x04c11db7).
 *
 * @param data - Input data as string (UTF-8) or Uint8Array
 * @param options - Optional CRC configuration
 * @returns CRC-32 result with 32-bit checksum
 * @throws {TypeError} If data type is invalid
 *
 * @example
 * const result = computeCrc32("test");
 * console.log(result.hex); // "9eceb24f"
 */
export function computeCrc32(data: InputData, options?: CrcOptions): CrcResult {
  return computeCrc(data, CrcVariant.CRC32, options);
}
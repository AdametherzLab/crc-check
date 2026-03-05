/**
 * Supported CRC algorithm variants.
 * @example
 * const variant = CrcVariant.CRC32;
 */
export enum CrcVariant {
  CRC8 = 'CRC8',
  CRC16 = 'CRC16',
  CRC32 = 'CRC32',
}

/**
 * Configuration options for CRC computation.
 * @example
 * const options: CrcOptions = {
 *   initialValue: 0xFFFFFFFF,
 *   finalXor: 0xFFFFFFFF,
 *   reflectInput: true,
 *   reflectOutput: true
 * };
 */
export interface CrcOptions {
  /** Initial value loaded into the CRC register before calculation */
  readonly initialValue?: number;
  /** Value XORed with the final result before returning */
  readonly finalXor?: number;
  /** If true, process input bytes LSB first (reflected input) */
  readonly reflectInput?: boolean;
  /** If true, reflect the output bits before final XOR */
  readonly reflectOutput?: boolean;
}

/**
 * Result container for CRC checksum operations.
 * @example
 * const result: CrcResult = {
 *   checksum: 0x12345678,
 *   hex: '12345678'
 * };
 */
export interface CrcResult {
  /** Numeric checksum value (0-255 for CRC-8, 0-65535 for CRC-16, 0-4294967295 for CRC-32) */
  readonly checksum: number;
  /** Lowercase hexadecimal representation without '0x' prefix */
  readonly hex: string;
}

/**
 * Maps CRC variants to their standard generator polynomials.
 * CRC-8: 0x07 (standard), CRC-16: 0x8005 (IBM/ARC), CRC-32: 0x04C11DB7 (IEEE 802.3)
 */
export type PolynomialMap = Readonly<Record<CrcVariant, number>>;

/**
 * Precomputed lookup table containing CRC values for all 256 possible byte values.
 * Used to accelerate CRC calculation by avoiding bit-by-bit processing.
 */
export type LookupTable = ReadonlyArray<number>;

/**
 * Acceptable input data types for CRC calculation.
 * Strings are encoded as UTF-8 bytes.
 */
export type InputData = string | Uint8Array;
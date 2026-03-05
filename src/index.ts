/**
 * CRC Check - A TypeScript CRC checksum calculator
 * 
 * Compute CRC-8, CRC-16, CRC-32 for strings and byte arrays.
 * Verify data integrity with lookup table optimization.
 */

// Type definitions
export type {
  CrcOptions,
  CrcResult,
  PolynomialMap,
  LookupTable,
  InputData,
} from "./types.js";

// CRC variant enum (runtime value)
export { CrcVariant } from "./types.js";

// Core CRC computation functions
export {
  generateLookupTable,
  computeCrc,
  computeCrc8,
  computeCrc16,
  computeCrc32,
} from "./crc.js";

// Utility functions and constants
export {
  STANDARD_POLYNOMIALS,
  getLookupTable,
  clearLookupCache,
  toHex,
  reflectByte,
  reflectValue,
  calculateCrc,
  verifyCrc,
} from "./utils.js";
import { describe, it, expect } from "bun:test";
import {
  CrcVariant,
  computeCrc8,
  computeCrc16,
  computeCrc32,
  verifyCrc,
  getLookupTable,
} from "../src/index.ts";

describe("crc-check public API", () => {
  it("computes CRC-8 checksum for known ASCII string", () => {
    const result = computeCrc8("123456789");
    expect(result.value).toBe(0xf4);
    expect(result.hex).toBe("f4");
    expect(result.variant).toBe(CrcVariant.CRC8);
  });

  it("computes CRC-16 checksum for Uint8Array input", () => {
    const data = new Uint8Array([0x31, 0x32, 0x33, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39]);
    const result = computeCrc16(data);
    expect(result.value).toBe(0xbb3d);
    expect(result.hex).toBe("bb3d");
    expect(result.variant).toBe(CrcVariant.CRC16);
  });

  it("computes CRC-32 checksum for canonical hello world string", () => {
    const result = computeCrc32("hello world");
    expect(result.value).toBe(0x0d5a3817);
    expect(result.hex).toBe("0d5a3817");
    expect(result.variant).toBe(CrcVariant.CRC32);
  });

  it("verifies CRC integrity with true for match and false for tampered value", () => {
    const data = "integrity check data";
    const computed = computeCrc32(data);
    
    expect(verifyCrc(data, computed, CrcVariant.CRC32)).toBe(true);
    expect(verifyCrc(data, computed.value, CrcVariant.CRC32)).toBe(true);
    
    const tamperedValue = computed.value ^ 0x00000001;
    expect(verifyCrc(data, tamperedValue, CrcVariant.CRC32)).toBe(false);
  });

  it("returns cached lookup table reference on repeated calls", () => {
    const tableFirst = getLookupTable(CrcVariant.CRC32);
    const tableSecond = getLookupTable(CrcVariant.CRC32);
    expect(tableFirst).toBe(tableSecond);
    expect(tableFirst.length).toBe(256);
    expect(tableFirst).toBeInstanceOf(Uint32Array);
  });
});
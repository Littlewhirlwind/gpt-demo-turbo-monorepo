// utils/uuid.ts

export function generateUUID(): string {
  // 使用浏览器或 Node.js 中的 crypto API 生成 UUID v4
  const bytes = crypto.getRandomValues(new Uint8Array(16))

  // Per RFC4122: 设置版本为4（UUIDv4），并设置 variant bits
  bytes[6] = (bytes[6] & 0x0f) | 0x40 // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80 // variant

  const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, '0'))

  return [
    hex.slice(0, 4).join(''),
    hex.slice(4, 6).join(''),
    hex.slice(6, 8).join(''),
    hex.slice(8, 10).join(''),
    hex.slice(10, 16).join(''),
  ].join('-')
}

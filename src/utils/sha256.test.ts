import { describe, it, expect } from 'vitest'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { sha256Hex, sha256HexUtf8, utf8Encode, utf8Decode } from './sha256'

const ROOT = path.resolve(__dirname, '..', '..')

describe('纯 TS SHA-256', () => {
  it('FIPS 180-4 标准测试向量', () => {
    expect(sha256HexUtf8('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
    expect(sha256HexUtf8('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
    expect(sha256HexUtf8('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq'))
      .toBe('248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1')
    const millionA = new Uint8Array(1_000_000).fill(0x61)
    expect(sha256Hex(millionA)).toBe('cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0')
  })

  it('中文与 emoji UTF-8 与 Node crypto 一致', () => {
    for (const text of ['慢记工具', '登机牌 boarding pass 🛫', '面朝大海，春暖花开', 'a'.repeat(55) + '中', 'a'.repeat(64) + '🎉']) {
      expect(sha256HexUtf8(text)).toBe(crypto.createHash('sha256').update(text, 'utf8').digest('hex'))
    }
  })

  it('UTF-8 编解码往返（中文与 emoji）', () => {
    for (const text of ['慢记工具', '登机牌 boarding pass 🛫', 'a'.repeat(55) + '中🎉']) {
      expect(utf8Decode(utf8Encode(text))).toBe(text)
      expect(sha256Hex(utf8Encode(text))).toBe(sha256HexUtf8(text))
    }
  })

  it('桌面单一源与移动端副本字节一致', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/utils/sha256.ts'))
    const dst = fs.readFileSync(path.join(ROOT, 'mobile/src/utils/sha256.ts'))
    expect(dst.equals(src)).toBe(true)
    const catSrc = fs.readFileSync(path.join(ROOT, 'src/constants/remote-content-catalog.json'))
    const catDst = fs.readFileSync(path.join(ROOT, 'mobile/src/data/remote-content-catalog.json'))
    expect(catDst.equals(catSrc)).toBe(true)
  })
})

/**
 * jsDelivr 镜像变体测试
 */
import { describe, it, expect } from 'vitest'
import { cdnUrlVariants, cdnAudioUrlVariants } from './cdn-mirror'

describe('cdnUrlVariants', () => {
  it('jsDelivr URL 生成镜像链（原 URL 在首位，含国内镜像兜底）', () => {
    const url = 'https://cdn.jsdelivr.net/gh/user/repo@master/public/poetry-audio/abc.mp3'
    expect(cdnUrlVariants(url)).toEqual([
      url,
      'https://cdn.jsdmirror.com/gh/user/repo@master/public/poetry-audio/abc.mp3',
      'https://jsd.onmicrosoft.cn/gh/user/repo@master/public/poetry-audio/abc.mp3',
      'https://fastly.jsdelivr.net/gh/user/repo@master/public/poetry-audio/abc.mp3',
    ])
  })

  it('非 jsDelivr URL 原样返回单元素', () => {
    const url = 'https://dict.youdao.com/dictvoice?audio=hello&type=2'
    expect(cdnUrlVariants(url)).toEqual([url])
  })

  it('域名前缀相似但非 jsDelivr 的 URL 不替换', () => {
    expect(cdnUrlVariants('https://cdn.jsdelivr.net.example.com/x')).toEqual([
      'https://cdn.jsdelivr.net.example.com/x',
    ])
  })
})

describe('cdnAudioUrlVariants（音频专用国内镜像首发链）', () => {
  it('国内镜像首发、后接 jsDelivr 主域与原镜像且不重复', () => {
    const path = '/gh/user/repo@master/public/poetry-audio/abc.mp3'
    expect(cdnAudioUrlVariants(`https://cdn.jsdelivr.net${path}`)).toEqual([
      `https://cdn.jsdmirror.com${path}`,
      `https://cdn.jsdelivr.net${path}`,
      `https://jsd.onmicrosoft.cn${path}`,
      `https://fastly.jsdelivr.net${path}`,
    ])
  })

  it('非 jsDelivr 音频地址原样返回单元素，空串返回空数组', () => {
    expect(cdnAudioUrlVariants('https://dict.youdao.com/dictvoice?audio=hi')).toEqual(['https://dict.youdao.com/dictvoice?audio=hi'])
    expect(cdnAudioUrlVariants('')).toEqual([])
  })
})

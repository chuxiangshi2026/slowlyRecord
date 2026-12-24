/**
 * 预生成口语连读音频的定位工具（移动端小程序）
 * 与桌面端 src/utils/speech-audio.ts 同一哈希口径，文件名与生成侧严格一致：
 * md5(f"{voice}|{rate}|{归一化文本}")，归一化 = trim + 小写 + 连续空白折叠为单空格
 * 音频托管在 GitHub/jsDelivr（public/speech-audio/），播放链首选国内镜像 cdn.jsdmirror.com
 * （直连国内节点、不跳 raw.githubusercontent.com），再回退 jsDelivr 主域与原镜像，命中后落本地缓存。
 */
import { md5Hex } from '@/utils/md5'
import { hasSpeechAudio } from '@/utils/remote-wordbank'
import { cdnUrlVariants } from './cdn-mirror'

// 与生成脚本默认参数一致；换音色/语速需重新生成全量音频并同步改这里
const SPEECH_VOICE = 'en-US-AvaNeural'
const SPEECH_RATE = '+5%'
const SPEECH_AUDIO_BASE = 'https://cdn.jsdelivr.net/gh/chuxiangshi2026/slowlyRecord@master/public/speech-audio'

export const normalizeSpeechText = (text: string): string =>
  text.trim().toLowerCase().replace(/\s+/g, ' ')

/**
 * 词库带预合成连读音频（speechAudio）时返回音频 URL，否则返回 null。
 * 换音色或语速后哈希变化，旧缓存自动失效。
 */
export function getSpeechAudioUrl(bankId: string, text: string): string | null {
  if (!text || !hasSpeechAudio(bankId)) return null
  const hash = md5Hex(`${SPEECH_VOICE}|${SPEECH_RATE}|${normalizeSpeechText(text)}`)
  return `${SPEECH_AUDIO_BASE}/${bankId}/${hash}.mp3`
}

/**
 * 预合成音频完整 URL 候选链：国内 CDN 镜像 cdn.jsdmirror.com 首发（实测直连国内 IP 200 直出 MP3），
 * 后接 jsDelivr 主域与原有两镜像；与预取共用首个地址，保证 downloadFile 落盘后的本地缓存 key 一致。
 */
export function getSpeechAudioUrls(bankId: string, text: string): string[] {
  const url = getSpeechAudioUrl(bankId, text)
  if (!url) return []
  const cnMirror = url.replace(/^https:\/\/cdn\.jsdelivr\.net/, 'https://cdn.jsdmirror.com')
  return [cnMirror, ...cdnUrlVariants(url)]
}

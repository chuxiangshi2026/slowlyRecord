/**
 * 单词条目动作核心：认识 / 忘记 / 已记完 / 发音。
 * MyListItem 的图标点击与 Word.vue 的页面级快捷键共用同一份实现，
 * 保证两条路径的 SRS 升级/降级行为完全一致（SRS 行为不允许分叉）。
 * 调用方负责各自的守卫（disableActions、goal 计数、事件上报）与界面反馈。
 */
import type {Word} from '@/types/words'
import {useWordsStore} from '@/stores/words'
import {computeLevelDown} from '@/utils/srs'
import {getPronunciationUrlSync, speakWithEdgeTTS, speakWithWebSpeech} from '@/utils/translation-api'
import {downloadAndStoreAudio} from '@/utils/audio-util'
import {getSpeechAudioHash, getSpeechAudioUrl} from '@/utils/speech-audio'
import {ElMessage, ElMessageBox} from 'element-plus'

/**
 * 认识（答对）：按记忆牢固度 +1~3 级（封顶 12），满级标记为已记住。
 * 入参必须是 wordsStore.words 中的真实引用（虚拟列表复用时 props.word 可能不是最新引用）。
 */
export function applyRemember(targetWord: Word): boolean {
  const wordsStore = useWordsStore()

  // 创建新对象而非直接修改原对象，确保 Vue 响应式系统能正确检测到变更
  const updatedWord: Word = {
    ...targetWord,
    isReview: false,
    explainedHidden: true,
    learnDate: new Date(),
  }

  // 根据记忆牢固度决定升级速度
  const firmness = wordsStore.memoryFirmness
  let levelIncrement = 1 // 默认正常：+1级
  if (firmness === '较强') {
    levelIncrement = 2 // 较强：+2级
  } else if (firmness === '极强') {
    levelIncrement = 3 // 极强：+3级
  }
  // 升级等级，但不超过12级
  const currentLevel = Number(targetWord.level) || 1
  updatedWord.level = Math.min(currentLevel + levelIncrement, 12) as Word['level']

  // 升到满级时标记为已记住
  if (updatedWord.level >= 12) {
    updatedWord.remember = true
  }

  wordsStore.addAndUpdateWord(updatedWord)
  return true
}

/**
 * 忘记（答错）：等级降 4 级（最低 1 级，12 级答错降到 8 级，不清零回 1）。
 * 1 级词无法继续降级时重置学习计时重新开始。
 */
export function applyForget(targetWord: Word): boolean {
  const wordsStore = useWordsStore()

  // 创建新对象而非直接修改原对象，确保 Vue 响应式系统能正确检测到变更
  const updatedWord: Word = {...targetWord}

  const currentLevel = Number(targetWord.level) || 1
  if (currentLevel > 1) {
    updatedWord.level = computeLevelDown(currentLevel) as Word['level']
    updatedWord.remember = false
    updatedWord.isReview = true
    updatedWord.learnDate = new Date()
  } else {
    // level 为 1 时无法继续降级，重置学习计时重新开始学习
    updatedWord.learnDate = new Date()
    // 保持原有 isReview 状态不变
    ElMessage.info('已重新开始学习该词')
  }
  if (updatedWord.level < 12) {
    updatedWord.remember = false
  }
  updatedWord.explainedHidden = updatedWord.level !== 1

  wordsStore.addAndUpdateWord(updatedWord)
  return true
}

/**
 * 已记完：二次确认后直接标记为记住（满级 12），不再参与复习。
 * 用户取消确认时返回 false。
 */
export async function applyRemembered(targetWord: Word): Promise<boolean> {
  // 二次确认，避免误触直接满级
  try {
    await ElMessageBox.confirm('直接标记为已记住（满级 12），不再参与复习？', '已记完', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning',
    })
  } catch {
    // 用户取消
    return false
  }

  const updatedWord: Word = {
    ...targetWord,
    learnDate: new Date(),
    level: 12 as Word['level'],
    isReview: false,
    explainedHidden: true,
    remember: true,
  }
  useWordsStore().addAndUpdateWord(updatedWord)
  return true
}

// 模块级单例音频：同一时刻只播放一个词条的发音
// （与原逐条目 isPlaying 锁等价，且虚拟列表外的当前词也能播放）
let sharedAudio: HTMLAudioElement | null = null
let isPlayingAudio = false
// 播放代际：新播放打断旧播放时递增，只有最新一代能释放全局播放锁，
// 旧播放迟到的收尾回调（加载超时/play reject/兜底定时器）不会误清新播放的锁
let playGeneration = 0

const getSharedAudio = (): HTMLAudioElement => {
  if (!sharedAudio) {
    sharedAudio = document.createElement('audio')
  }
  return sharedAudio
}

// 获取本地存储的音频 URL（只返回 Data URL，不返回 http URL）
// skipPronunciation：speechAudio 词库跳过 pronunciation 字段快路径，只用哈希键缓存（换音色后旧缓存自动失效）
const getLocalAudioUrl = (word: Word, cacheKey: string, skipPronunciation: boolean): string | null => {
  // 首先检查单词对象中的 pronunciation 字段是否包含 Data URL（已缓存的音频）
  if (!skipPronunciation && word.pronunciation && word.pronunciation.startsWith('data:audio')) {
    return word.pronunciation
  }

  // 如果 pronunciation 是 http URL，说明未缓存，返回 null 让调用方下载
  if (word.pronunciation && word.pronunciation.startsWith('http')) {
    return null
  }

  // 回退到 localStorage，转换为 Data URL
  const stored = localStorage.getItem(`audio_${cacheKey}`)
  if (stored) {
    try {
      const uint8Array = new Uint8Array(JSON.parse(stored))
      // 检测音频类型（根据前几个字节）
      let mimeType = 'audio/mpeg' // 默认 MP3
      if (uint8Array[0] === 0x52 && uint8Array[1] === 0x49 && uint8Array[2] === 0x46) {
        mimeType = 'audio/wav' // RIFF 头表示 WAV
      }
      let binary = ''
      const bytes = new Uint8Array(uint8Array)
      const len = bytes.byteLength
      for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i])
      }
      const base64 = btoa(binary)
      return `data:${mimeType};base64,${base64}`
    } catch (e) {
      console.error('Failed to parse stored audio data:', e)
    }
  }
  return null
}

/**
 * 播放词条发音：本地缓存 → 预生成口语音频 → Edge TTS → 有道 TTS → Web Speech 逐级降级。
 * 新播放打断上一个播放（先停止/释放再播新词，不丢弃新播放），同一时刻仍只播一个；
 * 播放锁有兜底释放：异常路径、play() reject、ended/error 均不触发时的超时兜底都会解锁，不会永久占用。
 */
export async function playWordPronunciation(word: Word): Promise<void> {
  // 打断旧播放：立即停掉共享音频；旧播放的锁释放回调因代际守卫失效，播放锁由本代接管
  playGeneration += 1
  const generation = playGeneration
  const stale = () => generation !== playGeneration
  getSharedAudio().pause()

  isPlayingAudio = true
  const wordsStore = useWordsStore()
  const cacheKey = word.text.replace(/\s+/g, '')
  // 本代播放的资源收尾：兜底定时器 + 事件监听 + 播放锁；任何出口都经 dispose，只影响本代
  let safetyTimer: ReturnType<typeof setTimeout> | undefined
  const onEndedOrError = () => dispose()
  const dispose = () => {
    if (safetyTimer) {
      clearTimeout(safetyTimer)
      safetyTimer = undefined
    }
    if (sharedAudio) {
      sharedAudio.removeEventListener('ended', onEndedOrError)
      sharedAudio.removeEventListener('error', onEndedOrError)
    }
    // 已被更新的播放打断：锁归新播放所有，不能误清
    if (stale()) return
    isPlayingAudio = false
  }
  try {
    // speechAudio 词库：缓存键用内容哈希（含音色/语速），换音色后旧缓存自动失效
    // 词条自带 speechBankId 标记优先（导入时打上），其次才是当前词库 id（直接以内置库为当前词库的场景）
    const speechBankId = word.speechBankId || wordsStore.currentWordBankId
    const speechHash = getSpeechAudioHash(speechBankId, word.text)

    // 先尝试从本地获取音频 URL
    let audioSrc = getLocalAudioUrl(word, speechHash ?? cacheKey, !!speechHash)

    // 如果没有本地缓存，按优先级下载音频
    if (!audioSrc) {
      // 优先级0: 预生成口语连读音频（speechAudio 词库默认发音，不可关闭）
      const speechUrl = getSpeechAudioUrl(speechBankId, word.text)
      if (speechUrl && speechHash) {
        const speechResult = await downloadAndStoreAudio(speechUrl, speechHash, false, 0)
        if (speechResult) {
          audioSrc = speechResult.dataUrl
        }
      }
    }

    if (!audioSrc) {
      // 优先级1: 尝试 Edge TTS (音质最好)
      try {
        const edgeSuccess = await speakWithEdgeTTS(word.text)
        if (edgeSuccess) {
          dispose()
          return
        }
      } catch (error) {
        console.log('Edge TTS 失败:', error)
      }
      // 本代已被新播放打断：让位于新播放，不再占用共享音频/播放锁
      if (stale()) return

      // 优先级2: 有道在线 TTS（仅英语；其他语言跳过，直接走 Web Speech）
      const youdaoUrl = getPronunciationUrlSync(word.text)
      const youdaoResult = youdaoUrl ? await downloadAndStoreAudio(youdaoUrl, cacheKey, false) : null

      if (youdaoResult) {
        audioSrc = youdaoResult.dataUrl
        word.pronunciation = youdaoResult.dataUrl
        wordsStore.addAndUpdateWord(word)
      } else {
        // 优先级3: Web Speech API (离线备用)
        const success = speakWithWebSpeech(word.text)
        if (success) {
          dispose()
          return
        }
        // 所有方案都失败
        if (!stale()) {
          ElMessage.error('发音播放失败，请检查网络连接')
        }
        dispose()
        return
      }
    }

    // 被打断后落回的过期流程：不覆盖新播放的音频
    if (stale()) return

    if (audioSrc) {
      const audio = getSharedAudio()
      // 重置音频元素
      audio.pause()
      audio.currentTime = 0
      audio.src = audioSrc

      // 播放结束或出错时释放播放锁
      audio.addEventListener('ended', onEndedOrError)
      audio.addEventListener('error', onEndedOrError)
      // 兜底释放：部分 WebView ended 不触发、或音频被外部 pause 时，超时强制停止并解锁，避免锁永久占用
      safetyTimer = setTimeout(() => {
        audio.pause()
        dispose()
      }, 30_000)

      // 等待音频加载完成后再播放（带超时）
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('音频加载超时'))
        }, 5000)

        audio.oncanplay = () => {
          clearTimeout(timeout)
          resolve()
        }
        audio.onerror = () => {
          clearTimeout(timeout)
          reject(new Error('音频加载失败'))
        }
      })

      await audio.play()
    } else {
      dispose()
    }
  } catch (error) {
    console.error('播放失败:', error)
    // 最后尝试 Web Speech API（仅本代仍是最新播放时才降级，避免打断新播放）
    if (!stale()) {
      try {
        const success = speakWithWebSpeech(word.text)
        if (success) {
          console.log('Web Speech API 降级播放成功')
        }
      } catch (e) {
        console.error('Web Speech API 也失败:', e)
      }
    }
    dispose()
  }
}

// 播放锁观测（测试/调试）：当前是否持有全局播放锁
export function isPronunciationPlaying(): boolean {
  return isPlayingAudio
}

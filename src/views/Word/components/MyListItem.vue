<template>

  <!--ref="root"-->
  <div class="list-item" :class="[{ 'shortcut-enabled': wordsStore.shortcutEnabled, 'first-item': isFocus }, densityClass]"
       ref="itemRef" :data-word="cleanWordText" tabindex="0" @keydown="handleKeyDown" @click="onClick">

    <p class="word">
      <!-- 彩色词根词缀显示，词组保留原始空格；悬停看全文/词根详情（原生 title 字号不可调，改用 el-tooltip） -->
      <el-tooltip effect="dark" placement="top" popper-class="word-title-tip"
                  :disabled="!wordTitleTip" :content="wordTitleTip">
        <span v-if="isPhraseWord" class="word-components">{{ word.text }}</span>
        <span v-else class="word-components">
          <span
              v-for="(comp, index) in wordComponents"
              :key="index"
              :class="getComponentClass(comp.type)"
          >
            {{ comp.text }}
          </span>
        </span>
      </el-tooltip>
      <span class="phonetic">{{ displayPhonetic }}</span>
      <span v-if="word.freq" class="word-freq" :title="`词频排名 ${word.freq}（数字越小越常用）`">#{{ word.freq }}</span>
    </p>
    <div class="level">
      <el-tooltip class="box-item" effect="dark" :content="levelTooltip" placement="top" popper-class="small-tooltip">
        <i :class="`iconfont icon-level-${word.level}`"></i>
      </el-tooltip>
    </div>
    <div class="operate">
      <div class="operate-group">
        <el-tooltip class="box-item" effect="dark" content="播放" placement="top" popper-class="small-tooltip">
          <i class="iconfont icon-player iconHover" @click.stop="play"/>
        </el-tooltip>
        <!-- 添加audio标签  -->

        <audio ref="audioPlayer" hidden></audio>
        <el-tooltip class="box-item" effect="dark" content="释义" placement="top" popper-class="small-tooltip">
          <i class="iconfont icon-translate iconHover" @click="translation()"/>
        </el-tooltip>
      </div>
      <div class="operate-group">
        <el-tooltip class="box-item" effect="dark" content="认识（答对，按记忆牢固度升级）" placement="top" popper-class="small-tooltip">
          <i class="iconfont icon-check iconHover" @click="remember" :class="{ disabled: disableActions!=0 }"></i>
        </el-tooltip>
        <el-tooltip class="box-item" effect="dark" content="忘记（答错，等级降 4 级，最低 1 级）" placement="top" popper-class="small-tooltip">
          <i class="iconfont icon-close iconHover" @click="forget"
             :class="{ disabled: disableActions==1||disableActions==3}"></i>
        </el-tooltip>
        <el-tooltip class="box-item" effect="dark" content="已记完（直接标记为记住，不再参与复习）" placement="top" popper-class="small-tooltip">
          <i class="iconfont icon-lock iconHover" @click="remembered" :class="{ disabled: disableActions!=0 }"></i>
        </el-tooltip>
        <el-tooltip class="box-item" effect="dark" content="删除"
                    placement="top" popper-class="small-tooltip">
          <i class="iconfont icon-delete iconHover" @click="deleteWord" :class="{ disabled: disableActions==1 }"></i>
        </el-tooltip>
      </div>
    </div>
    <div>
<!--      hiddenExplain===word.text?word.explainedHidden: -->
      <div class="translation" :hidden="(showExplained===-1?!word.explainedHidden:showExplained) == 0">
        <!--             @keydown.ctrl.enter="saveExplanation"-->
        <div class="translate-editable" contenteditable="true"
             @blur="saveExplanation"
             @keydown="handleKeydown"
             ref="explanationRef"
        >{{ word.explains }}
        </div>
        <!--        <div class="edit-tip"></div>-->
        <!--&lt;!&ndash;        按 Ctrl+Enter 保存编辑&ndash;&gt;-->
      </div>
      <!-- 例句：AI 翻译加词时存储，旧数据/内置词库无例句时不占位；跟随释义显隐（隐藏释义复习时不泄底） -->
      <div v-if="word.examples?.length" class="word-examples" :hidden="(showExplained===-1?!word.explainedHidden:showExplained) == 0">
        <p v-for="(example, index) in word.examples.slice(0, 2)" :key="index" class="example-line">
          <span class="example-en">{{ example.english }}</span>
          <span class="example-zh">{{ example.chinese }}</span>
        </p>
      </div>
      <div class="sentence_wrapper achieve"></div>
    </div>
  </div>


</template>

<script setup lang="ts">
import { getPronunciationUrlSync } from '@/utils/translation-api';
import type {Word} from "@/types/words";
import { analyzeWord, getComponentClass, generateDetailedTooltip, type WordComponent } from "@/utils/word-analysis";
import { isPhrase } from "@/utils/text-utils";

const itemRef = ref<HTMLElement | null>(null);


defineExpose({
  $el: itemRef
});

// 接收word传参，并传递给子组件
const props = withDefaults(defineProps<{
  word: Word,
  disableActions?: number  //0 待复习  1已复习  2 已记完 3 全部
  showExplained?: number  //-1 显示原逻辑， 1显示全部 0 隐藏全部
  isFirst?: boolean  // 是否是第一个元素
  wordIndex?: number  // 在过滤后列表中的索引
  // hiddenExplain?: string
}>(), {
  disableActions: 0,
  showExplained: -1,
  wordIndex: -1,
  // hiddenExplain: ''
});
const wordModel = defineModel<Word>({required: true})

const emit = defineEmits(['translation', 'remember', 'forget', 'delete', 'toggle-explained'])

// 删除锁，防止连续点击
const isDeleting = ref(false)


import {DEFAULT_INTERVALS} from "@/constants";
import {clampLevel, computeLevelDown} from "@/utils/srs";
// import {useUsersStore} from "@/stores/users.ts";
import {useWordsStore} from "@/stores/words.ts";
import {bufferToWave, downloadAndStoreAudio} from "@/utils/audio-util.ts";
import {getSpeechAudioUrl, getSpeechAudioHash} from "@/utils/speech-audio.ts";
import {trackEvent} from "@/utils/stats";
import {computed, nextTick, onMounted, ref, toRef} from "vue";
import {ElMessage, ElMessageBox} from "element-plus";

const wordsStore = useWordsStore();
import {useUiStore} from "@/stores/ui.ts";
const uiStore = useUiStore();

// 字号档位驱动的列表密度：小字号=紧凑（隐藏音标、释义截一行），大字号=宽松（音标常驻、释义最多三行）
const densityClass = computed(() => {
  if (uiStore.uiZoom <= 0.95) return 'density-compact';
  if (uiStore.uiZoom >= 1.1) return 'density-comfort';
  return '';
});
// 是否处于焦点状态
const isFocus = ref(false);

// 显示音标（过滤掉URL，防止发音链接显示为音标）
const displayPhonetic = computed(() => {
  const phonetic = props.word.phonetic || '';
  // 如果音标字段包含URL（http/https），则不显示
  if (phonetic.match(/^https?:\/\//i)) {
    return '';
  }
  return phonetic;
});

// 将分钟数换算为人类可读的复习间隔
const formatInterval = (minutes: number): string => {
  if (minutes < 60) {
    return `${minutes} 分钟`;
  }
  if (minutes < 24 * 60) {
    return `${Math.round(minutes / 60)} 小时`;
  }
  return `${Math.round(minutes / (24 * 60))} 天`;
};

// 等级图标提示：等级与下次复习间隔
const levelTooltip = computed(() => {
  const level = Number(props.word.level) || 0;
  const minutes = DEFAULT_INTERVALS[clampLevel(level)];
  return `等级 ${level}/12 · 下次复习约 ${formatInterval(minutes)}后`;
});

const isPhraseWord = computed(() => isPhrase(props.word));

// 清理单词文本中的空白字符（换行、回车、空格等），仅用于单词词根词缀解析
const cleanWordText = computed(() => props.word.text.replace(/\s+/g, ''));

// 解析单词成分（词根、前缀、后缀等）
const wordComponents = computed<WordComponent[]>(() => {
  if (isPhraseWord.value) return [];
  return analyzeWord(cleanWordText.value);
});

// 词根词缀详细提示文本
const wordComponentsTooltip = computed(() => {
  return generateDetailedTooltip(wordComponents.value);
});

// 悬停提示内容：长句/词组显示全文；普通单词显示词根词缀详情（无详情则不出提示）
const wordTitleTip = computed(() => {
  if (isPhraseWord.value) return props.word.text;
  return wordComponentsTooltip.value;
});
onMounted(async () => {
  // 如果是第一个元素，则自动获取焦点
  if (props.isFirst) {
    await nextTick(); // 确保DOM渲染完成
    setTimeout(() => {
      if (wordsStore.shortcutEnabled && itemRef.value) {
        itemRef.value.focus();
        isFocus.value = true;
      }
    }, 100); // 延迟确保DOM完全渲染
  }
});
/*
   编辑释义+快捷键保存
 */
const explanationRef = ref<HTMLElement | null>(null);
// 处理键盘事件
const handleKeydown = (event: KeyboardEvent) => {
  // 检查快捷键是否启用
  /*if (!wordsStore.shortcutEnabled) {
    return;
  }*/
  // 检查是否按下了 Ctrl+Enter
  if (event.ctrlKey && event.key === 'Enter') {
    saveExplanation(event);
    // 保存后失去焦点
    if (explanationRef.value) {
      explanationRef.value.blur();
    }
    // 阻止默认行为
    event.preventDefault();
  }
};

// 检查快捷键是否启用
// const isShortcutEnabled = () => {
//   wordsStore.shortcutEnabled
//   const savedStatus = localStorage.getItem('shortcutEnabled');
//   return savedStatus !== null ? savedStatus === 'true' : true; // 默认启用
// };

// 新增键盘事件处理
const handleKeyDown = (event: KeyboardEvent) => {

  // 检查快捷键是否启用
  if (!wordsStore.shortcutEnabled) {
    return;
  }
  // console.log("快捷键")
  // 检查是否按下 Shift+R (记住)
  if (event.shiftKey && event.key.toLowerCase() === 'r') {
    console.log("shift+r快捷键被按下")
    event.preventDefault();
    remember();
  }
  // 检查是否按下 Shift+F (忘记)
  else if (event.shiftKey && event.key.toLowerCase() === 'f') {
    console.log("shift+f快捷键被按下")
    event.preventDefault();
    forget();
  }
  // 检查是否按下 Shift+P (发音)
  else if (event.shiftKey && event.key.toLowerCase() === 'p') {
    console.log("shift+p快捷键被按下")
    event.preventDefault();
    play();
  }
  // 检查是否按下 Shift+T (翻译)
  else if (event.shiftKey && event.key.toLowerCase() === 't') {
    console.log("shift+t快捷键被按下")
    event.preventDefault();
    translation();
  }
};

// 点击事件处理 - 获取焦点
const onClick = () => {
  // 检查快捷键是否启用，只有启用时才获取焦点
  if (wordsStore.shortcutEnabled && itemRef.value) {
    itemRef.value.focus();
  }
  // 自动发音：选中单词时自动播放
  if (wordsStore.autoSpeak) {
    play();
  }
};
// 获得焦点时的处理
const onFocus = () => {
  console.log("组件获得焦点");
};


// 保存释义
const saveExplanation = (event: Event) => {
  const target = event.target as HTMLElement;
  const newExplanation = target.innerText.trim();

  // 通过 _id 直接定位 wordsStore.words 中的真实对象
  const realWord = wordsStore.words.find(w => w._id === props.word._id);
  if (!realWord) return;

  // 只有当内容发生变化时才更新
  if (newExplanation !== realWord.explains) {
    realWord.explains = newExplanation;
    // 同步回 wordModel
    if (wordModel.value && wordModel.value._id === realWord._id) {
      Object.assign(wordModel.value, realWord);
    }
    wordsStore.addAndUpdateWord(realWord);
  }
}


//不影响父组件的值 ，因为这个值不需要传回父组件
// const hiddenExplain = ref(props.hiddenExplain);
// const hiddenExplain = toRef(props, 'hiddenExplain');
const hiddenExplain = ref('');
// const hiddenExplain = ;
// 翻译
const translation = () => {
  hiddenExplain.value = cleanWordText.value
  wordModel.value.explainedHidden = !wordModel.value.explainedHidden;
  emit('toggle-explained');
}


// 获取audio元素的引用
const audioPlayer = ref<HTMLAudioElement | null>(null);
const localAudioUrl = ref<string | null>(null);

// 获取本地存储的音频 URL（只返回 Data URL，不返回 http URL）
// skipPronunciation：speechAudio 词库跳过 pronunciation 字段快路径，只用哈希键缓存（换音色后旧缓存自动失效）
const getLocalAudioUrl = (wordId: string, skipPronunciation: boolean = false): string | null => {
  // 首先检查单词对象中的 pronunciation 字段是否包含 Data URL（已缓存的音频）
  if (!skipPronunciation && props.word.pronunciation && props.word.pronunciation.startsWith('data:audio')) {
    // 直接使用 Data URL
    return props.word.pronunciation;
  }

  // 如果 pronunciation 是 http URL，说明未缓存，返回 null 让调用方下载
  // 注意：如果存储的是百度 URL，也会返回 null，使用有道重新下载
  if (props.word.pronunciation && props.word.pronunciation.startsWith('http')) {
    // 检测并清理旧的百度 URL
    if (props.word.pronunciation.includes('fanyi.baidu.com')) {
      console.log('检测到旧的百度发音URL，将使用有道重新下载');
    }
    return null;
  }

  // 回退到 localStorage，转换为 Data URL
  const stored = localStorage.getItem(`audio_${wordId}`);
  if (stored) {
    try {
      const uint8Array = new Uint8Array(JSON.parse(stored));
      // 检测音频类型（根据前几个字节）
      let mimeType = 'audio/mpeg'; // 默认 MP3
      if (uint8Array[0] === 0x52 && uint8Array[1] === 0x49 && uint8Array[2] === 0x46) {
        mimeType = 'audio/wav'; // RIFF 头表示 WAV
      }
      // 转换为 Base64
      let binary = '';
      const bytes = new Uint8Array(uint8Array);
      const len = bytes.byteLength;
      for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const base64 = btoa(binary);
      return `data:${mimeType};base64,${base64}`;
    } catch (e) {
      console.error('Failed to parse stored audio data:', e);
    }
  }
  return null;
};

// 下载并存储音频文件
/*const downloadAndStoreAudio = async (url: string, wordId: string) => {
  try {
    const response = await fetch(url);
    const blob = await response.blob();

    // 存储到 localStorage (注意：localStorage 有大小限制)
    // const arrayBuffer = await blob.arrayBuffer();
    // const uint8Array = new Uint8Array(arrayBuffer);
    // localStorage.setItem(`audio_${wordId}`, JSON.stringify(Array.from(uint8Array)));


    // 创建一个音频上下文用于处理音频
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();

    // 读取音频数据
    const arrayBuffer = await blob.arrayBuffer();
    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

    // 降低音频质量以减小文件大小
    // 降低采样率到 22050Hz (标准是 44100Hz)
    const targetSampleRate = 22050;
    const offlineContext = new OfflineAudioContext(
        audioBuffer.numberOfChannels,
        (audioBuffer.duration * targetSampleRate) | 0,
        targetSampleRate
    );

    // 创建源节点
    const source = offlineContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(offlineContext.destination);
    source.start();

    // 渲染降低采样率的音频
    const renderedBuffer = await offlineContext.startRendering();

    // 转换为 WAV 格式的 Blob
    const wavBlob = bufferToWave(renderedBuffer, targetSampleRate);

    // 存储到 localStorage (注意：localStorage 有大小限制)
    const wavArrayBuffer = await wavBlob.arrayBuffer();
    const uint8Array = new Uint8Array(wavArrayBuffer);
    localStorage.setItem(`audio_${wordId}`, JSON.stringify(Array.from(uint8Array)));


    // 同时存储到单词对象的 pronunciation 字段（base64编码）
    const reader = new FileReader();
    reader.onload = () => {
      wordModel.value.pronunciation = reader.result as string;
      // 更新数据库中的单词
      wordsStore.addAndUpdateWord(wordModel.value);
    };
    reader.readAsDataURL(blob);
    // 创建本地 URL
    localAudioUrl.value = URL.createObjectURL(blob);
  } catch (error) {
    console.error('Failed to download and store audio:', error);
  }
};*/


// 播放语音
/*
const play = () => {

  if (audioPlayer.value) {
    audioPlayer.value.play().catch(error => {
      console.error('播放失败:', error);
    });
  }

}
*/

// 添加一个变量来跟踪播放状态
let isPlaying = false;
// 播放音频
const play = async () => {
  // 防止重复点击造成的播放冲突
  if (isPlaying) {
    console.log('播放正在进行中，请稍后再试');
    return;
  }

  isPlaying = true;
  const wordId = cleanWordText.value;
  try {
    // speechAudio 词库：缓存键用内容哈希（含音色/语速），换音色后旧缓存自动失效
    // 词条自带 speechBankId 标记优先（导入时打上），其次才是当前词库 id（直接以内置库为当前词库的场景）
    const speechBankId = props.word.speechBankId || wordsStore.currentWordBankId;
    const speechHash = getSpeechAudioHash(speechBankId, props.word.text);

    // 先尝试从本地获取音频 URL
    localAudioUrl.value = getLocalAudioUrl(speechHash ?? wordId, !!speechHash);
    console.log('本地音频URL:', localAudioUrl.value ? '已缓存' : '未缓存');

    // 播放音频：优先使用本地 Data URL
    let audioSrc = localAudioUrl.value;

    // 如果没有本地缓存，按优先级下载音频
    if (!audioSrc) {
      // 优先级0: 预生成口语连读音频（speechAudio 词库默认发音，不可关闭）
      const speechUrl = getSpeechAudioUrl(speechBankId, props.word.text);
      if (speechUrl && speechHash) {
        const speechResult = await downloadAndStoreAudio(speechUrl, speechHash, false, 0);
        if (speechResult) {
          audioSrc = speechResult.dataUrl;
          localAudioUrl.value = speechResult.dataUrl;
          // 不写回 word.pronunciation：音色以哈希缓存为准，避免旧音色随词库文档残留
          console.log('预生成连读音频下载成功，使用 Data URL 播放');
        }
      }
    }

    if (!audioSrc) {
      console.log('没有本地缓存，开始下载音频...');

      // 优先级1: 尝试 Edge TTS (音质最好)
      try {
        console.log('尝试 Edge TTS...');
        const {speakWithEdgeTTS} = await import('@/utils/translation-api.ts');
        const edgeSuccess = await speakWithEdgeTTS(props.word.text);
        if (edgeSuccess) {
          console.log('Edge TTS 播放成功');
          isPlaying = false;
          return;
        }
      } catch (error) {
        console.log('Edge TTS 失败:', error);
      }

      // 优先级2: 有道在线 TTS（仅英语；其他语言跳过，直接走 Web Speech）
      console.log('Edge TTS 不可用，尝试有道 TTS...');
      const youdaoUrl = getPronunciationUrlSync(props.word.text);
      const youdaoResult = youdaoUrl ? await downloadAndStoreAudio(youdaoUrl, wordId, false) : null;

      if (youdaoResult) {
        audioSrc = youdaoResult.dataUrl;
        localAudioUrl.value = youdaoResult.dataUrl;
        wordModel.value.pronunciation = youdaoResult.dataUrl;
        wordsStore.addAndUpdateWord(wordModel.value);
        console.log('有道 TTS 下载成功，使用 Data URL 播放');
      } else {
        // 优先级3: Web Speech API (离线备用)
        console.warn('有道 TTS 也失败，尝试 Web Speech API...');
        const {speakWithWebSpeech} = await import('@/utils/translation-api.ts');
        const success = speakWithWebSpeech(props.word.text);
        if (success) {
          console.log('Web Speech API 播放成功');
          isPlaying = false;
          return;
        }
        // 所有方案都失败
        ElMessage.error('发音播放失败，请检查网络连接');
        isPlaying = false;
        return;
      }
    }

    console.log('播放音频源:', audioSrc.substring(0, 50) + '...');

    if (audioPlayer.value && audioSrc) {
      // 重置音频元素
      audioPlayer.value.pause();
      audioPlayer.value.currentTime = 0;
      audioPlayer.value.src = audioSrc;

      // 监听播放完成事件
      const onEnded = () => {
        console.log('音频播放完成');
        isPlaying = false;
        audioPlayer.value!.removeEventListener('ended', onEnded);
      };

      // 监听播放错误事件
      const onError = (e: Event) => {
        console.error('音频播放错误:', e);
        isPlaying = false;
        audioPlayer.value!.removeEventListener('ended', onEnded);
        audioPlayer.value!.removeEventListener('error', onError);
      };

      audioPlayer.value.addEventListener('ended', onEnded);
      audioPlayer.value.addEventListener('error', onError);

      // 等待音频加载完成后再播放（带超时）
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('音频加载超时'));
        }, 5000);

        audioPlayer.value!.oncanplay = () => {
          clearTimeout(timeout);
          resolve(undefined);
        };

        audioPlayer.value!.onerror = () => {
          clearTimeout(timeout);
          reject(new Error('音频加载失败'));
        };
      });

      await audioPlayer.value.play();
      console.log('开始播放');
    } else {
      console.warn('音频源无效，无法播放');
      isPlaying = false;
    }
  } catch (error) {
    console.error('播放失败:', error);
    // 最后尝试 Web Speech API
    try {
      const {speakWithWebSpeech} = await import('@/utils/translation-api.ts');
      const success = speakWithWebSpeech(props.word.text);
      if (success) {
        console.log('Web Speech API 降级播放成功');
      }
    } catch (e) {
      console.error('Web Speech API 也失败:', e);
    }
    isPlaying = false;
  }
};


/**
 * 认识
 *
 * upReview 已保证只有到了复习时间的词才出现在待复习列表中，
 * 因此能点"认识"就说明是有效复习——直接升级并更新 learnDate。
 */
const remember = () => {

  // 如果disableActions为true，则不执行操作
  if (props.disableActions) return;

  // 通过 _id 直接定位 wordsStore.words 中的真实对象，避免 RecycleScroller 复用导致 wordModel 指向错误引用
  const targetWord = wordsStore.words.find(w => w._id === props.word._id);
  if (!targetWord) {
    console.error('remember: 在 wordsStore.words 中找不到单词', props.word._id, props.word.text);
    return;
  }

  // 保存当前单词文本和索引，以便列表刷新后聚焦到下一个
  wordsStore.lastFocusWordText = cleanWordText.value;
  wordsStore.lastFocusWordIndex = props.wordIndex;

  // 创建新对象而非直接修改原对象，确保 Vue 响应式系统能正确检测到变更
  const updatedWord: Word = {
    ...targetWord,
    isReview: false,
    explainedHidden: true,
    learnDate: new Date(),
  };

  // 根据记忆牢固度决定升级速度
  const firmness = wordsStore.memoryFirmness;
  let levelIncrement = 1; // 默认正常：+1级
  if (firmness === '较强') {
    levelIncrement = 2; // 较强：+2级
  } else if (firmness === '极强') {
    levelIncrement = 3; // 极强：+3级
  }
  // 升级等级，但不超过12级
  const currentLevel = Number(targetWord.level) || 1;
  updatedWord.level = Math.min(currentLevel + levelIncrement, 12) as Word['level'];

  // 升到满级时标记为已记住
  if (updatedWord.level >= 12) {
    updatedWord.remember = true;
  }

  console.log(`[认识] 记忆牢固度: ${firmness}, 提升: +${levelIncrement}级, 当前等级: ${updatedWord.level}`);

  // 同步回 wordModel，保持 v-model 一致
  if (wordModel.value && wordModel.value._id === updatedWord._id) {
    Object.assign(wordModel.value, updatedWord);
  }

  wordsStore.addAndUpdateWord(updatedWord)
  trackEvent('review', 'answer', 'remember')
}

/**
 * 已记完,不再复习
 */
const remembered = async () => {

  if (props.disableActions) return;

  // 通过 _id 直接定位 wordsStore.words 中的真实对象
  const targetWord = wordsStore.words.find(w => w._id === props.word._id);
  if (!targetWord) {
    console.error('remembered: 在 wordsStore.words 中找不到单词', props.word._id, props.word.text);
    return;
  }

  // 二次确认，避免误触直接满级
  try {
    await ElMessageBox.confirm('直接标记为已记住（满级 12），不再参与复习？', '已记完', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning',
    });
  } catch {
    // 用户取消
    return;
  }

  // 保存当前单词文本和索引，以便列表刷新后聚焦到下一个
  wordsStore.lastFocusWordText = cleanWordText.value;
  wordsStore.lastFocusWordIndex = props.wordIndex;

  // 创建新对象而非直接修改原对象，确保 Vue 响应式系统能正确检测到变更
  const updatedWord: Word = {
    ...targetWord,
    learnDate: new Date(),
    level: 12 as Word['level'],
    isReview: false,
    explainedHidden: true,
    remember: true,
  };

  // 同步回 wordModel
  if (wordModel.value && wordModel.value._id === updatedWord._id) {
    Object.assign(wordModel.value, updatedWord);
  }

  wordsStore.addAndUpdateWord(updatedWord)
}

// 忘记
const forget = () => {
  // 通过 _id 直接定位 wordsStore.words 中的真实对象
  const targetWord = wordsStore.words.find(w => w._id === props.word._id);
  if (!targetWord) {
    console.error('forget: 在 wordsStore.words 中找不到单词', props.word._id, props.word.text);
    return;
  }

  console.log("忘记方法", targetWord)

  // 保存当前单词文本和索引，以便列表刷新后聚焦到下一个
  wordsStore.lastFocusWordText = cleanWordText.value;
  wordsStore.lastFocusWordIndex = props.wordIndex;

  // 创建新对象而非直接修改原对象，确保 Vue 响应式系统能正确检测到变更
  const updatedWord: Word = { ...targetWord };

  const currentLevel = Number(targetWord.level) || 1;
  if (currentLevel > 1) {
    // 与 srs.ts/听写统一：降级封顶 -4（12 级答错降到 8 级，不再清零回 1）
    updatedWord.level = computeLevelDown(currentLevel) as Word['level'];
    updatedWord.remember = false;
    updatedWord.isReview = true;
    updatedWord.learnDate = new Date();
  } else {
    // level 为 1 时无法继续降级，重置学习计时重新开始学习
    console.log("1级单词忘记，重置学习计时")
    updatedWord.learnDate = new Date();
    // 保持原有 isReview 状态不变
    ElMessage.info('已重新开始学习该词');
  }
  if (updatedWord.level < 12) {
    updatedWord.remember = false;
  }
  updatedWord.explainedHidden = updatedWord.level !== 1;

  // 同步回 wordModel
  if (wordModel.value && wordModel.value._id === updatedWord._id) {
    Object.assign(wordModel.value, updatedWord);
  }

  wordsStore.addAndUpdateWord(updatedWord)
  trackEvent('review', 'answer', 'forget')
}
// 删除单词
const deleteWord = () => {
  if (isDeleting.value) return;
  isDeleting.value = true;
  emit('delete');
  // 延迟重置锁，防止连续点击
  setTimeout(() => {
    isDeleting.value = false;
  }, 300);
}

</script>

<style scoped lang="scss">

.disabled {
  opacity: 0.5;
  pointer-events: none;
  color: var(--utools-text-disabled);
}

/* 操作按钮组样式 */
.operate-group {
  display: flex;
  align-items: center;
  gap: 4px;
}

/* 词根词缀样式 */
.word-components {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0;
  cursor: help;
  /* 确保 title 提示能够正常工作 */
  pointer-events: auto;
}

/* 词根 - 红色加粗 */
.word-root {
  color: var(--utools-danger);
  font-weight: bold;
}

/* 前缀 - 主题绿 */
.word-prefix {
  color: var(--utools-primary);
}

/* 后缀 - 绿色 */
.word-suffix {
  color: var(--utools-success);
}

/* 合成词 - 橙色 */
.word-compound {
  color: var(--utools-warning);
  font-weight: 600;
}

/* 子单词 - 默认色 */
.word-subword {
  color: var(--utools-text);
}

/* 完整单词 - 默认色 */
.word-whole {
  color: var(--utools-text);
}

/* 为获得焦点的元素添加视觉反馈 */
.list-item:focus {
  outline: 1px solid var(--utools-primary);
  border-radius: 2px;
}

/* 只有在快捷键启用时才显示聚焦效果 */
.list-item.shortcut-enabled:focus {
  outline: 1px solid var(--utools-primary);
  border-radius: 2px;
  box-shadow: 0 0 0 2px var(--utools-primary-light);
}

/* 快捷键关闭时不显示聚焦效果 */
.list-item:not(.shortcut-enabled):focus {
  outline: none;
}

/* 第一个元素的样式 */
.list-item.first-item {
  border-color: var(--utools-primary);
}

/* 词频排名标记：内置词库才有，弱化展示 */
.word-freq {
  margin-left: 6px;
  font-size: 11px;
  color: var(--utools-text-tertiary);
  cursor: help;
}

/* 单词/句子原文：长句在 30px 大字下会撑很多行，限 3 行省略，全文悬停 tooltip 查看 */
.word .word-components {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
  word-break: break-word;
}

/* 原文/词根详情 tooltip：原生 title 字号不可调，这里放大到 15px 方便看长句全文 */
:global(.el-popper.word-title-tip) {
  font-size: 15px;
  line-height: 1.6;
  max-width: 560px;
  white-space: pre-line;
  word-break: break-word;
}

/* 暗黑模式下 el-tooltip 的 dark 效果会变成浅灰底（--el-text-color-primary 在深色主题里是浅色），这里固定回深色底 */
:global(.utools-dark .el-popper.word-title-tip) {
  background: #1e1e1e;
  color: #e6e6e6;
}

:global(.utools-dark .el-popper.word-title-tip .el-popper__arrow::before) {
  background: #1e1e1e;
  border-color: #1e1e1e;
}

/* 例句：AI 翻译加词才有（旧数据/内置词库不占位）。英文最多 3 行换行、中文单行截断；
   卡片高度不限（Word 列表内 .word-row .list-item 已放开 max-height），由 DynamicScroller 按行实测 */
.word-examples {
  margin-top: 6px;
  display: flex;
  flex-direction: column;
  gap: 4px;

  .example-line {
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 1px;
    line-height: 1.5;

    .example-en {
      color: var(--utools-text-secondary);
      font-size: 13px;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 3;
      overflow: hidden;
      word-break: break-word;
    }

    .example-zh {
      color: var(--utools-text-tertiary);
      font-size: 12px;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
  }
}

/* ===== 字号档位密度适配 ===== */
/* 小字号档：紧凑模式——隐藏音标、释义截单行，同屏显示更多单词 */
.density-compact {
  .phonetic {
    display: none;
  }

  .translation .translate-editable {
    max-height: 1.4em;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;

    /* 点击编辑时解除截断，保证长释义可编辑 */
    &:focus {
      max-height: none;
      overflow: visible;
      white-space: normal;
    }
  }
}

/* 大字号档：宽松模式——音标常驻、释义最多三行，减少同屏条数 */
.density-comfort {
  .translation .translate-editable {
    display: -webkit-box;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;

    /* 点击编辑时解除行数限制 */
    &:focus {
      display: block;
      -webkit-line-clamp: unset;
      overflow: visible;
    }
  }
}

</style>

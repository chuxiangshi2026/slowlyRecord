/**
 * 听写「忘记」静默守卫：桌面与小程序都不再弹提示，但等级/错误统计必须保留。
 * 提示文案是用户明确要求去掉的，加回来算回归。
 */
import {readFileSync} from 'node:fs'
import {describe, expect, it} from 'vitest'

const desktopSource = readFileSync(new URL('./Dictation.vue', import.meta.url), 'utf-8')
const mobileSource = readFileSync(
  new URL('../../../mobile/src/subPackages/pages-tools/dictation/dictation.vue', import.meta.url),
  'utf-8'
)

function forgetBody(source: string): string {
  const start = source.indexOf('async function handleForget')
  expect(start).toBeGreaterThan(-1)
  return source.slice(start).split('\nfunction ')[0]
}

describe('听写忘记的交互', () => {
  it('桌面端不弹「已忘记」提示，仍按规则降级', () => {
    const body = forgetBody(desktopSource)
    expect(body).not.toContain('ElMessage')
    expect(body).toContain('computeLevelDown')
    expect(body).toContain('upReview')
  })

  it('小程序端不弹「已忘记」提示，保留振动与错误计数', () => {
    const body = forgetBody(mobileSource)
    expect(body).not.toContain('showToast')
    expect(body).toContain("vibrateOnJudge('wrong')")
    expect(body).toContain('stats.value.wrong++')
  })
})

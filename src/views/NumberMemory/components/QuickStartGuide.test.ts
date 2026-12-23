// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import '@testing-library/jest-dom'
import { render, screen, fireEvent } from '@testing-library/vue'
import ElementPlus from 'element-plus'
import QuickStartGuide from './QuickStartGuide.vue'

describe('QuickStartGuide 可操作引导', () => {
  it('用真实回忆练习收尾并把示例交给工作台', async () => {
    const { emitted } = render(QuickStartGuide, {
      props: { modelValue: true },
      global: {
        plugins: [ElementPlus],
        stubs: { 'el-dialog': { template: '<div role="dialog"><slot /><slot name="footer" /></div>' } },
      },
    })

    await fireEvent.click(screen.getByRole('button', { name: '下一步' }))
    await fireEvent.click(screen.getByRole('button', { name: '下一步' }))
    const answerInput = await screen.findByLabelText('试着输入刚才的数字')
    await fireEvent.update(answerInput, '13912345678')
    await fireEvent.click(screen.getByRole('button', { name: '核对一下' }))
    expect(screen.getByText(/完全正确/)).toBeInTheDocument()
    await fireEvent.click(screen.getByRole('button', { name: '用这个示例开始' }))
    expect(emitted('useExample')?.[0]).toBeTruthy()
  })
})

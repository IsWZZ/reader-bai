/* eslint-disable vue/one-component-per-file -- 组件测试需要多个最小视图组件 */
import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { describe, expect, it } from 'vitest'
import SlotHost from '@renderer/shell/SlotHost.vue'
import type { ShellView } from '@renderer/shell/types'

const DemoView = defineComponent({
  template: '<div class="demo-view">demo</div>'
})

const createView = (overrides: Partial<ShellView> = {}): ShellView => ({
  id: 'demo',
  slot: 'main',
  labelKey: 'library.title',
  titleKey: 'library.title',
  component: DemoView,
  ...overrides
})

describe('SlotHost', () => {
  it('renders the active view and marks it with its id', () => {
    const wrapper = mount(SlotHost, { props: { view: createView() } })

    expect(wrapper.find('.demo-view').exists()).toBe(true)
    expect(wrapper.find('[data-view-id="demo"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('demo')
  })

  it('renders nothing when the slot has no active view', () => {
    const wrapper = mount(SlotHost, { props: { view: null } })

    expect(wrapper.find('.demo-view').exists()).toBe(false)
    expect(wrapper.find('[data-view-id]').exists()).toBe(false)
    expect(wrapper.html()).toBe('<!--v-if-->')
  })

  it('updates when the slot switches to another view', async () => {
    const wrapper = mount(SlotHost, { props: { view: createView() } })
    const other = defineComponent({ template: '<div class="other-view">other</div>' })

    await wrapper.setProps({ view: createView({ id: 'other', component: other }) })

    expect(wrapper.find('.demo-view').exists()).toBe(false)
    expect(wrapper.find('[data-view-id="other"]').exists()).toBe(true)
  })
})

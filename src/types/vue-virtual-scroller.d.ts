declare module 'vue-virtual-scroller' {
    import { Plugin } from 'vue'
    const plugin: Plugin
    export default plugin

    // 导出其他组件
    export const RecycleScroller: any
    export const DynamicScroller: any
    export const DynamicScrollerItem: any
}



import {fileURLToPath, URL} from 'node:url'
import {createRequire} from 'node:module'

const require = createRequire(import.meta.url)
const {pruneBundledWordbanks} = require('./scripts/prune-bundled-wordbanks.cjs')

import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
import vueJsx from '@vitejs/plugin-vue-jsx'
import vueDevTools from 'vite-plugin-vue-devtools'
import Components from 'unplugin-vue-components/vite'
import {ElementPlusResolver} from 'unplugin-vue-components/resolvers'

// https://vite.dev/config/
export default defineConfig({
    base: './',
    plugins: [
        vue(),
        vueJsx(),
        vueDevTools(),
        // Element Plus 按需引入：自动解析模板里的 <el-*> 组件并注入对应样式，避免全量打包
        Components({resolvers: [ElementPlusResolver({importStyle: 'css'})]}),
        pruneBundledWordbanks(),
    ],
    resolve: {
        alias: {
            '@': fileURLToPath(new URL('./src', import.meta.url))
        },
    },
    // 配置代理
    server: {
        host: '0.0.0.0',
        port: 3000,
        proxy: {
            '/api/youdao': { // 有道API代理
                target: 'https://openapi.youdao.com',  // 后台服务器的源
                changeOrigin: true,   // 修改源
                rewrite: (path) => path.replace(/^\/api\/youdao/, "")   //  /api/youdao 替换为空字符串
            },
            '/api/baidu-ocr': { // 百度OCR API代理
                target: 'https://aip.baidubce.com',  // 后台服务器的源
                changeOrigin: true,   // 修改源
                rewrite: (path) => path.replace(/^\/api\/baidu-ocr/, "")   //  /api/baidu-ocr 替换为空字符串
            },
            '/api/ali': { // 阿里云API代理
                target: 'https://mt.aliyuncs.com',  // 阿里云服务器
                changeOrigin: true,   // 修改源
                rewrite: path => path.replace(/^\/api\/ali/, '') // 去掉前缀
            }
        }
    }, css: {
        preprocessorOptions: {
            scss: {
                // api: 'modern-compiler'
            }
        }
    } ,build: {
        assetsDir: 'assets',
        rollupOptions: {
            input: {
                main: './index.html'
            },
            output: {
                manualChunks: {
                    // ECharts/ZRender 体积大、变动少，独立成包避免与业务代码交织重复 transform
                    echarts: ['echarts/core', 'echarts/charts', 'echarts/components', 'echarts/renderers'],
                    'vue-vendor': ['vue', 'vue-router', 'pinia', 'pinia-plugin-persistedstate', 'vue-virtual-scroller'],
                },
            },
        },
        chunkSizeWarningLimit: 1500,
    },
    optimizeDeps: {
        // 预构建 ECharts 各 barrel，build 时复用缓存可显著减少逐文件 transform
        include: [
            'echarts/core',
            'echarts/charts',
            'echarts/components',
            'echarts/renderers',
        ],
    },
    assetsInclude: ['**/*.woff2', '**/*.woff', '**/*.ttf', '**/*.traineddata'],
    define: {
        __LOG_LEVEL__: 1,              // 2=WARN， 0=DEBUG， 4=SILENT
        __PLATFORM__: JSON.stringify(process.env.VITE_PLATFORM || 'utools'),
        __STORE_BUILD__: JSON.stringify(process.env.VITE_STORE_BUILD === 'true'),
    },
    esbuild: {
        pure: ['log.d', 'log.i', 'console.log'],      // 生产环境把 debug/info 日志与 console.log 整行抹掉
    },
})

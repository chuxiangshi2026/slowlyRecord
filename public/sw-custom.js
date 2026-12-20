// 由 vite.config.web.ts 的 workbox.importScripts 引入。
// 旧版本 SW 的 navigateFallback 指向 index.html（应用壳），会把根路径锁在旧单词列表；
// 新 SW 激活时把仍停留在根路径的旧页面刷新一次，让服务器返回新的官网首页。
self.addEventListener('activate', function (event) {
  event.waitUntil(
    (async function () {
      try {
        await self.clients.claim()
      } catch (e) { /* 忽略 */ }
      try {
        var clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
        await Promise.all(clients.map(async function (client) {
          try {
            var url = new URL(client.url)
            if (url.pathname === '/' || url.pathname === '/index.html') {
              await client.navigate(client.url)
            }
          } catch (e) { /* 忽略单个客户端刷新失败 */ }
        }))
      } catch (e) { /* 忽略 */ }
    })()
  )
})

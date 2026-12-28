<div align="center">

# 🌌 Komari Glassmorphism

## 为 Komari Monitor 打造的毛玻璃主题

在首页查看服务器运行状态和实时指标，还可以把常看的数据放在最显眼的位置。

**简体中文** | [English](./README_en.md)

![版本](https://img.shields.io/github/v/release/sanrokamlan-prog/komari-theme-Glassmorphism?style=for-the-badge&label=release&color=10b981)
![Vue](https://img.shields.io/badge/Vue-3-42b883?style=for-the-badge&logo=vue.js)
![Vite](https://img.shields.io/badge/Vite-7-646cff?style=for-the-badge&logo=vite)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-38bdf8?style=for-the-badge&logo=tailwindcss)
![Bun](https://img.shields.io/badge/Bun-%3E%3D1.2-000000?style=for-the-badge&logo=bun)
![许可证](https://img.shields.io/badge/license-MIT-blue?style=for-the-badge)

**[📥 下载发布包](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases)** ·
**[🚀 安装](#-安装--升级)** ·
**[✨ 功能](#-节点详情页全面升级)** ·
**[⚙️ 设置](#️-主题设置)** ·
**[🛠️ 开发](#️-本地开发)**

</div>

---

**状态页语言**

在 Komari 后台打开毛玻璃主题设置，找到「状态页语言」。默认使用简体中文（`zh-CN`），也可以选择英文（`en-US`）。保存后刷新状态页，首页和节点详情页就会使用所选语言。

访客可以点击页头的语言图标切换语言，浏览器会记住这次选择。要恢复站点默认语言，选择「跟随站点」即可。切换语言不会改变后台语言，也不会翻译用户填写的内容。

**添加新语言**

1. 以印尼语为例，运行 `bun run i18n:add id-ID`。脚本会复制现有的英文（`en-US`）文件，供你翻译。
2. 打开 `src/i18n/locales/id-ID/meta.json`，核对语言名称（用该语言书写）、书写方向和 Komari 使用的语言标识。
3. 翻译 `admin.json` 等 JSON 文件中的文案，保留键名、命名参数和配置标记。状态页文案使用 [Vue I18n 消息语法](https://vue-i18n.intlify.dev/guide/essentials/syntax)，后台设置项使用纯文本。
4. 运行 `bun run i18n:sync` 更新语言列表和主题清单，再运行 `bun run i18n:check` 和 `bun run build`。
5. 在 Komari 后台测试新语言。提交 PR 时，请一并提交自动生成的文件。

**主题设置**

设置项的名称和说明会随 Komari 后台语言切换。由于下拉框直接显示已保存的值，各语言版本统一使用英文预设名。中文界面会在说明中列出对应的中文名称。

升级后，如果预设仍显示旧名称，请先保存其他更改。然后在主题设置中点击「升级后检查旧版预设名称（请先保存其他更改）」。如果旧版后台没有这个入口，请以管理员身份登录，在状态页所在域名下打开 `/?presetLabels=zh-CN`。核对后点击「更新名称」，再返回主题设置。这一步可以跳过，不影响预设效果。

如果使用 Komari 1.2.x，请运行 `bun run build:legacy`，再上传 `legacy/` 目录中的 ZIP 文件。使用 Komari 1.6.2 时，常规构建的主题包支持多语言名称和描述。

## 📸 预览

<div align="center">

<img src="docs/preview.png" width="80%" alt="Komari Glassmorphism 首页的节点卡片和监控指标" />

</div>

---

## 🚀 项目简介

| 项目     | 说明                                                               |
| :------- | :----------------------------------------------------------------- |
| 当前版本 | **v3.5.1**                                                         |
| 安装方式 | 将主题 ZIP 文件导入已部署的 Komari Monitor                         |
| 界面风格 | 毛玻璃卡片、动态背景、浅色和深色模式，可按北京时间自动切换         |
| 数据来源 | 优先使用 Metric Store，必要时自动切换到旧版接口，兼容 Komari 1.2.x |
| 高级工具 | 节点拓扑、性价比分析、健康摘要、快照导出和访客安全审计             |
| 发布包   | `komari-theme-Glassmorphism-build-<short-sha>.zip`                 |

> v3 把节点指标、Ping 结果、流量和费用放在同一个页面，方便日常巡检。健康摘要和其他运维工具也能从首页直接打开。

---

## 📡 v3.5.1 · 触屏首页卡片通透风格与独立模糊控制

[发布说明](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.5.1) · 2026-12-28 (UTC)

- [#67](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/issues/67) 在 **主题设置 → 02 · 首页布局** 新增 **手机首页卡片通透风格**（`Default` / `Detail` / `Light Glass` / `Custom`），并将 **底色比例** 与 **背景模糊度** 拆为两个独立数值项（`0–100`）。默认 `Default` 保持原效果不变；选 `Detail` 可一键对齐详情页的 50% 半透明无模糊效果；选 `Custom` 可独立调节底色透明度与背景模糊强度。
- 修复触屏设备轻点卡片后沿用鼠标 `:hover` 样式导致卡片变实的问题，并调整触屏入场动画填充模式以避免背景模糊层残留。

---

## 📡 v3.5.0 · 状态页语言与多语言主题设置

[发布说明](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.5.0) · 2026-12-16 (UTC)

- [#65](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/pull/65) 新增英文支持。管理员可设置站点默认语言，访客可单独切换首页和节点详情页的语言。
- 主题设置项的名称和说明会随 Komari 后台语言切换。升级后，管理员可以检查并更新旧版预设的名称，原有配置会保留。
- 导出访客审计记录时，浏览器和操作系统摘要也支持翻译。修正了英文界面中节点数量的单复数形式。
- 首页延迟曲线会根据采样间隔调整分段数，减少探测频率较低时出现的空段。定位访客时先查询首选数据源，失败后再并行查询其他数据源。

---

## 📡 v3.4.5 · 性能优化、图表峰值还原、毛玻璃列表与智能搜索

[发布说明](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.4.5) · 2026-11-23 (UTC)

- **发布包更小，加载更快**。地球的 4 张贴图全部压缩为 WebP（2.99 MB → 439 KB，减少 85.3%）。与 v3.4.4 相比，正式发布的 ZIP 包从 **7.62 MB 缩至 5.21 MB（减少 31.7%）**。3D 地球改在浏览器空闲时初始化。访客定位组件改为异步加载，查询结果在 `sessionStorage` 中缓存 30 分钟。此版本会并行查询多个数据源。移除 `@iconify/json` 等未使用的依赖，并缓存读取到的 Vite 构建配置。
- **优化运行性能，降低后台功耗**。页面切到后台时，首页主轮询、详情页实时图表定时器、汇总时钟和自定义视频背景都会自动暂停，回到前台后立即刷新。移除 `NodeGeneralCards` 对节点列表的深度监听，浅比较时也会检查 `node.ping`。请求重试采用带随机抖动的指数退避，等待期间可中止。移除地球国旗标签的 `filter: blur()` 过渡效果。
- **修正图表和延迟统计中的偏差**
  - 后端已将历史负载数据降采样至最多 700 个点，详情页不再按 15 分钟间隔做二次降采样。网络速率改用 `max` 聚合，保留突发峰值，与顶部「近一天峰值」一致。网络图 Y 轴补上了 `/s` 单位，连接数和进程数改为显示整数。
  - 如果最近一次 Ping 探测丢包，详情页不再把几小时前的旧值当作最新延迟。
  - 在此版本中，首页小卡片的延迟曲线将最近一小时分为 60 个时段，每段一分钟，按 `count` 加权计算平均延迟。鼠标悬停时还会显示该分钟内的峰值。
- **改进列表视图、搜索和界面细节**
  - 列表视图改为一张完整的毛玻璃表格。点击 CPU、内存、硬盘或流量列的表头即可排序。厂商名称过长时会自动收缩，避免截断 ASN。将鼠标悬停在指标上，即可在毛玻璃气泡中查看完整明细。
  - 全局 `DataTooltip` 和三网历史数据提示由纯黑气泡改为毛玻璃气泡，卡片上的 Swap 提示也采用同一样式。
  - 首页搜索框收起时只显示图标按钮，展开后与卡片右边缘对齐，支持 `/` 和 `Ctrl+K` 快捷键。搜索时，可用 `|` 或 `，` 分隔多个条件，匹配任一条件即可。用 `-` 或 `!` 可排除匹配项。新增按城市、厂商、ASN、硬件规格（`2c`、`4g`、`512m`）和状态词搜索的功能。修复了 `se`、`de`、`in` 等由 2 个字母组成的地区代码误匹配技术字段的问题。
  - 首页快捷控制栏与顶部汇总卡片的右边缘对齐。修复了移动端搜索框展开方向错误和窄屏下卡片显示不全的问题。详情页可用 `Alt + ←/→` 或 `[` / `]` 切换节点。IP 地区查询的空结果缓存时间缩短至 10 分钟，详情页遇到缓存的空结果时会自动重试。城市和地区名称统一用英文显示。

---

## 📡 v3.4.4 · 后台新标签页、城市定位与窗口 Ping 统计

[发布说明](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.4.4) · 2026-10-29 (UTC)

- 后台入口改为原生链接（Issue [#63](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/issues/63)）。现在可以用鼠标中键点击、按住 Ctrl / Cmd 点击，或通过右键菜单在新标签页中打开后台。普通点击仍在当前标签页打开。
- 城市定位按主题设置中的顺序查询数据源，只有在查询失败或当前数据源处于退避期时才尝试下一个。不同的数据源配置各自管理缓存和并发请求。修改配置后会立即重新定位，旧请求的结果不会覆盖新结果，也不会影响退出登录后的公开视图。修复了中文、日文等非英文城市名被归入同一组的问题。升级后会自动重新查询旧版缓存中的地理位置，无需手动清除浏览器数据。
- 这些定位问题已通过固定数据回归测试。由于缺少反馈者当时的 IP 地址和查询结果，我们还无法确定日本节点显示的城市为何发生变化。不同城市的 IP 也可能在第三方数据库中被归到同一座城市。遇到这种情况，可以把更准确的数据源排在前面。
- 首页三网曲线和方柱现在都显示**最近一小时的平均延迟和丢包率**，统计时段与历史摘要一致（Issue [#64](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/issues/64)）。即使最近一次探测恢复正常，这一小时内的丢包率也不会被重置为 0。没有历史数据时，延迟和丢包率均显示横线。所有探测都失败时，显示“不可达 / 100%”。首页的普通总览此前就已使用历史平均值。

---

## 📡 v3.4.3 · 解除失效的 Ping 任务绑定

[发布说明](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.4.3) · 2026-10-20 (UTC)

- 修复 Issue [#62](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/issues/62) 中旧绑定占用名额却无法移除的问题。现在，即使后台已删除 Ping 任务，全局任务编辑器和单台服务器的任务编辑器也会列出已选但不在当前任务列表中的 ID。逐个移除旧绑定并保存后，就可以选择替代线路。
- 即使任务列表为空或加载失败，也能移除旧绑定。搜索时不会隐藏移除入口，也不会自动清空原有配置。保存时仍会验证管理员身份，并保留其他节点的配置和无关设置。

---

## 📡 v3.4.2 · 延迟曲线比例校准与地球 IP 对齐

[发布说明](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.4.2) · 2026-10-14 (UTC)

- 修复 Issue [#61](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/issues/61)：详情页延迟图按 `max(实际跨度, 10ms, 最大延迟 × 20%)` 计算纵轴跨度，再按刻度取整。首页小曲线的最小跨度为 8 ms，避免细微波动占满整张图。
- 之前，节点卡片上的三网小曲线直接用直线连接采样点，所以转折处看起来很尖。现在改用三次贝塞尔曲线，各锚点的切线保持水平，曲线不会在采样点之间过冲。缺测处仍会断开，孤立的采样点仍用横线表示。这次只调整了延迟图表，CPU、内存、流量等指标的曲线不变。
- 修复 Issue [#60](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/issues/60) 中同一节点在卡片和地球上可能显示不同国家的问题。此前，卡片国旗取自后台返回的 `region`，地球坐标则由主题查询 IP 库获取。现在，卡片国旗和地球上的节点位置共用同一次 IP 定位的结果，只有查询失败时才使用后台返回的 `region`。
- 主题设置第 02 节新增 **地球 IP 查询地址**，默认填入项目原有的四个数据源。每行填一个地址，查询时会将 `{ip}` 替换为节点 IP，失败后按顺序尝试下一个地址。可自行增删、修改地址，也可换成自建接口。内置地址各有专用解析器，其他地址使用通用解析器，支持 `latitude/longitude`、`lat/lon/lng`、`loc: "lat,lng"` 以及可选字段 `city` / `country_code` / `org` / `asn`。
- 主题设置第 05 节新增 **前台显示节点标签**，默认关闭。这个开关统一控制卡片、列表和详情页是否显示自定义标签。无论是否开启，都可以在 Komari 后台的节点编辑页查看和维护标签。
- 查询地址留空时，地球和卡片都直接使用后台返回的地区数据。如果填入的内容无法识别，主题会按默认顺序查询内置数据源，避免因笔误意外关闭定位。
- lint、类型检查和主题打包均已通过。Release On Version Bump、Code Quality 和 Visual Regression 三个工作流也都运行成功。

---

## 📡 v3.4.1 · 下游三网布局与任务设置

[发布说明](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.4.1) · 2026-10-12 (UTC)

- 直接移植了 towersip 三网小曲线的共享列宽、行高、状态配色、名称缩写和历史数据浮窗。compact 卡片的高度只增加了 24 px。
- 三网延迟和新版样式可分别开关。移植了任务编辑器，可全局勾选任务，也可为每台服务器单独勾选。保存前会验证管理员身份，并保留其他配置。
- 改善了 Ping 统计浮窗、小提示、未选中标签和未显示任务的文字对比度。
- lint、类型检查和主题打包均已通过。浏览器回归测试全部通过（**42/42**）。

---

## 📡 v3.4.0 · 三网小曲线与兼容性优化

[发布说明](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.4.0) · 2026-10-12 (UTC)

- 修复 Issue [#59](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/issues/59)：弹窗内任务提示保持可见并避让屏幕边缘。
- 为 CPU / 负载和进程补上图例，统一了各指标卡片的图例样式、图标大小和水平对齐方式。同步调整了手机端的页头、弹窗布局和安全区适配。
- 公共 Ping 任务共用缓存和刷新机制，减少重复请求。页面切到后台或设备离线时暂停刷新任务列表。页面回到前台且设备联网后，列表会继续刷新。实时状态更新不受影响。
- 如果浏览器不支持 WebGL、地球初始化失败或 WebGL 上下文丢失，页面会自动切换到平铺地图。城市定位会过滤非公网 IP 和无效坐标，支持回退到 IPv6，并丢弃过期查询结果。访客仍可查看国家地图，能否调用外部接口查询城市取决于登录权限。
- 在手机上再次轻点即可关闭任务提示，滑动或长按不会误触。Ping 图表新增 7 / 15 / 30 天快捷选项，保留原有的 6 / 12 小时选项。具体显示哪些选项取决于后端的数据保留时长。
- 主题设置第 05 节新增 **分组标签显示节点数**，默认关闭。统计时会计入离线节点，属于多个分组的节点在每个组中各计一次。访客看到的数量不含隐藏节点。

### 在首页显示三网延迟曲线（A4）

在后台 **主题设置 → 05 · 节点卡片、列表与快捷控制** 开启 **显示三网延迟**，选择线路，再开启 **三网新版样式**。两个开关默认关闭，卡片默认尺寸仍为 compact。

- 每张卡片最多显示三条线路。每条线路都显示名称、最近一小时的平均延迟、历史曲线和丢包率。没有历史数据时，延迟和丢包率均显示横线。最近一小时内所有探测都失败时，显示“不可达”。
- 将鼠标悬停在曲线上，或在手机上轻点曲线，即可查看对应时段的历史数据。在手机上滑动仍可滚动页面，轻点浮窗外部即可收起。也可以用键盘左右方向键选择采样点，按 Escape 关闭浮窗。点击线路名称可打开完整的 Ping 图表。
- 在 **三网延迟任务** 中可选择 1～3 个任务，按选择顺序显示。不选任务时恢复总览。主题兼容后台返回的数字数组、JSON 字符串和旧版 `20,10,30` 格式。如果旧版后台将 `pingtasks` 显示为文本，可直接在下文介绍的首页编辑器中勾选任务，无需输入 ID。
- 以管理员身份登录后，点击首页顶部的 **按服务器配置 Ping 任务**。你可以勾选全局任务，也可以为每台服务器单独勾选任务，还可以分别开启或关闭三网延迟和新版样式。单独指定任务的服务器会优先使用自己的设置。清空该服务器的任务选择，即可恢复全局设置。保存时会验证登录状态，并将改动合并到最新配置中，保留其他节点的配置和无关设置。
- 新版样式直接移植了 towersip 的共享网格列、16 px 小曲线、20 px 行高、状态配色和名称缩写。卡片宽度和列数仍由原来的尺寸设置决定。选用 compact 时，即使显示三条曲线，卡片也只比默认高度多 24 px。关闭新版样式后，每条线路的延迟和丢包率改用柱状图显示。
- 当前版本复用首页最近一小时的 Ping 历史数据。方柱最多显示 20 个时段，小曲线根据采样间隔调整时段数，最多显示 60 个时段。曲线在缺测处断开，最近一次探测值不会取代这一小时的平均值。

本次还改进了公共任务缓存和后台暂停刷新机制，调整了手机端安全区和详情页顶部布局。图例的对齐方式、同名任务的图例和浮窗文本转义也做了改进。代码来源、方案取舍和验证结果见 [融合记录](docs/fork-integration-2026-10-12.md)。

---

## 📜 历史版本速览

以下按 [GitHub Releases](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases) 的发布时间（UTC）倒序排列。点击版本号查看发布页，开发记录见 [AICACHE.md](AICACHE.md)。

- **[v3.3.8](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.3.8)** · 2026-10-10 · 详情页和财务模块的选择器改用主题的 Select 组件，修复了暗色模式下的弹层显示问题（[#56](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/issues/56)）。支持读取嵌套数据中的 GPU 使用率，修正了显存占用比例（[#53](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/pull/53)）。
- **[v3.3.7](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.3.7)** · 2026-08-19 · 累计流量历史改为显示每个时段的最后一个值，避免降采样时取平均值导致流量偏低（[#49](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/pull/49)）。
- **[v3.3.6](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.3.6)** · 2026-08-14 · 平铺地图和球形地球共用同一套总览卡片配置。新增 Code Quality 工作流。
- **[v3.3.5](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.3.5)** · 2026-08-11 · 详情页的 Ping 任务按后台设置的顺序显示。
- **[v3.3.4](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.3.4)** · 2026-08-10 · 到期前最后 5 天标红，剩余 6–10 天时标黄。查询短时段的 CPU 历史数据时，若新接口缺少数据，会自动改用旧接口。
- **[v3.3.3](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.3.3)** · 2026-07-30 · 统一了免费节点的文字说明和剩余价值的计算口径（[#37](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/issues/37)）。
- **[v3.3.2](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.3.2)** · 2026-07-29 · 节点卡片的指标标题旁新增线性图标，mini 卡片改用固定尺寸的图标。
- **[v3.3.1](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.3.1)** · 2026-07-29 · 离开首页时立即释放 Ping 查询资源。修复了提前续费后剩余价值被错误封顶的问题（[#35](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/issues/35)）。
- **[v3.3.0](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.3.0)** · 2026-07-25 · 扩展搜索功能，新增收藏和节点对比，改进健康异常排行和延迟挂载，新增 7 个视觉回归测试场景。恢复 PWA 配置并修复 iOS 图标（[#29](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/pull/29)）。
- **[v3.2.0](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.2.0)** · 2026-07-16 · 恢复地球原有尺寸，修复了平铺地图的暗色样式影响整个页面的问题。
- **[v3.1.9](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.1.9)** · 2026-07-16 · 内嵌管理端切回官方 `komari-web`，新增按量费用估算器，支持持久保存 `local:` 背景。移除按月成本排序的快捷选项。
- **[v3.1.8](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.1.8)** · 2026-07-15 · 修复了卡片上的 Swap 悬浮提示显示不全的问题。
- **[v3.1.7](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.1.7)** · 2026-07-15 · 修复了切换路由后页面只显示背景的问题。完整方案会显示所有可用的首页总览指标。升级了内嵌管理端。
- **[v3.1.6](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.1.6)** · 2026-07-15 · 为官方管理端的亮色和暗色模式添加了覆盖样式。点击延迟 / 丢包格即可打开完整图表。支持导出访客审计记录。提前适配 [Komari PR #604](https://github.com/komari-monitor/komari/pull/604) 和 [komari-web PR #82](https://github.com/komari-monitor/komari-web/pull/82) 中的流量单价、小时单价以及计算首次开机费所用的时间戳。
- **[v3.1.5](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.1.5)** · 2026-07-15 · 新增色觉辅助配色，搭配安全色、纹理、线型和文字。新增访客安全审计，提前适配 [Komari PR #602](https://github.com/komari-monitor/komari/pull/602) 中的可信来源 IP 与操作记录。
- **[v3.1.4](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.1.4)** · 2026-07-14 · 首页各时段的丢包率改为按各任务的样本数加权计算，不再用整段时间的平均值覆盖各时段的结果。
- **[v3.1.3](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.1.3)** · 2026-07-14 · 开启减弱动画后，切换路由时不再丢失 DOM 锚点。
- **[v3.1.2](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.1.2)** · 2026-07-14 · 应用启动时，各项初始化任务独立并行执行，单项失败不再影响整个应用启动。
- **[v3.1.1](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.1.1)** · 2026-07-13 · 修复暗色背景和列表 Ping 气泡的遮挡问题，恢复普通节点 Ping 历史的公开访问，避免旧请求覆盖新结果。
- **[v3.1.0](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.1.0)** · 2026-07-13 · 节点详情页新增监控指标面板。
- **[v3.0.3](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.0.3)** · 2026-07-13 · 限制节点详情页单次请求的历史记录数，减轻后端压力。
- **[v3.0.2](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.0.2)** · 2026-07-12 · 精简首页节点卡片，保留详情页的磁盘预测与样本不足提示。
- **[v3.0.1](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.0.1)** · 2026-07-12 · 新增审计日志面板和负载图自定义时间范围。
- **[v3.0.0](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.0.0)** · 2026-07-12 · 新增节点拓扑、性价比分析、健康摘要和快照导出。

<details>
<summary>v3.0.0 之前的版本</summary>

- **[v2.3.1](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v2.3.1)** · 2026-07-08 · 修复节点实时指标不刷新的问题。
- **[v2.3.0](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v2.3.0)** · 2026-07-08 · 新增 `mini` 节点卡片。
- **[v2.2.0](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v2.2.0)** · 2026-07-08 · 改进节点列表、厂商识别和城市定位。
- **[v2.1.1](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v2.1.1)** · 2026-07-06 · 金额保留货币符号，去掉重复的货币代码。
- **[v2.1.0](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v2.1.0)** · 2026-06-30 · 支持按北京时间自动切换日夜模式，也可在浏览器中手动切换。新增多种货币。
- **[v2.0.4](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v2.0.4)** · 2026-06-27 · 与 v2.0.3 指向同一提交 `1070994`。
- **[v2.0.3](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v2.0.3)** · 2026-06-26 · 调整地球连线弧度，使其更贴近球面。
- **[v2.0.2](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v2.0.2)** · 2026-06-26 · RPC 默认使用 HTTP。
- **[v2.0.1](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v2.0.1)** · 2026-06-26 · 降低地球渲染、首页统计和轮询开销。
- **[v2.0.0](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v2.0.0)** · 2026-06-24 · 首页可选择真实贴图地球、点阵地球或平铺地图。
- **[v1.1.0](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v1.1.0)** · 2026-06-22 · 在线天数改为按机器运行时间计算。手机端的分组和快捷控制栏支持横向滑动。
- **[v1.0.6](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v1.0.6)** · 2026-06-22 · 发布包 `abefd2a` 支持自定义首页快捷控制。
- **[v1.0.5](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v1.0.5)** · 2026-06-21 · 修复背景图边缘缺失的问题。
- **[v1.0.4](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v1.0.4)** · 2026-06-21 · 新增节点卡片尺寸选项和厂商别名。
- **[v1.0.3](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v1.0.3)** · 2026-06-21 · 更新打包预览图的缓存标识。
- **[v1.0.2](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v1.0.2)** · 2026-06-21 · 更新主题预览版本。
- **[v1.0.1](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v1.0.1)** · 2026-06-21 · 支持自定义首页总览卡片，更新预览图。
- **[v1.0.0](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v1.0.0)** · 2026-06-14 · 改进节点详情和厂商识别，支持对访客隐藏价格。
- **[0.23](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/komari)** · 2026-06-09 · 优化地球显示效果，发布标签为 `komari`。
- **[v0.0.22](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v0.0.22)** · 2026-06-07 · 新增设备评分，改进界面和地球连线效果。
- **[v0.0.21](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v0.0.21)** · 2026-06-06 · 发布毛玻璃主题压缩包。

</details>

---

## ✨ 节点详情页全面升级

打开节点详情页，就能按类别查看 Komari 和 komari-web 支持的各项指标。

| 分类        | 支持指标                                              |
| :---------- | :---------------------------------------------------- |
| 💻 CPU      | CPU 使用率、系统负载、进程数                          |
| 🧠 内存     | 内存和交换空间的用量及总量                            |
| 💾 存储     | 磁盘用量、总容量、预计写满时间                        |
| 🚀 GPU      | GPU 总体使用率和各设备使用率、显存用量及总量、温度    |
| 🌐 网络     | 上下行速率、计费周期流量、累计流量、TCP 和 UDP 连接数 |
| 📡 网络质量 | Ping 延迟、丢包率、各任务的汇总统计                   |
| 🌡️ 温度     | 系统温度、GPU 温度                                    |

> 详情页将 25 项指标分成 12 类图表，方便对照查看相关数据。

### 📐 详情页布局

| 项目       | 说明                                                  |
| :--------- | :---------------------------------------------------- |
| 概览卡     | 18 类指标，7 套预设                                   |
| 图表面板   | 12 类图表，10 个选项（含自定义和高级 JSON）           |
| 概览卡布局 | 手机显示 2 列，中等宽度的屏幕显示 3 列，宽屏显示 4 列 |
| 标签页     | 可将概览、负载和延迟分成三个标签页                    |
| 旧版配置   | 仍可使用旧版图表键名、卡位和 JSON 模板                |

---

## 🎨 自定义节点详情页

在主题设置中选择预设方案，就能切换布局。也可以按希望显示的顺序填入卡片和图表的英文键名，无需修改源码。

| 功能                     | 支持情况 |
| :----------------------- | :------- |
| 概览卡预设               | ✅       |
| 图表预设                 | ✅       |
| 用英文键名指定卡片和图表 | ✅       |
| 用中文或英文逗号分隔键名 | ✅       |
| 用空格或分号分隔键名     | ✅       |
| 一次粘贴多行键名         | ✅       |
| 在后台查看键名说明       | ✅       |
| 沿用旧版配置             | ✅       |

### 如何选择预设

| 预设                 | 适用场景                                                                                                  |
| :------------------- | :-------------------------------------------------------------------------------------------------------- |
| 资源（`Resources`）  | CPU、内存和磁盘使用情况                                                                                   |
| 网络（`Network`）    | 实时网速、流量和连接数。要查看延迟和丢包率，请选择 `Latency`                                              |
| GPU                  | GPU 使用率、显存、温度、CPU 和内存。开启「显示 GPU 指标图」后，只有上报了 GPU 数据的节点才会显示 GPU 图表 |
| 运维（`Operations`） | 资源使用情况、连接数、进程数、温度和网络质量                                                              |
| 完整（`Full`）       | 包含全部 12 类图表，实际显示哪些图表取决于主题设置和节点上报的数据                                        |
| 自定义（`Custom`）   | 自行选择卡片和图表，并指定显示顺序                                                                        |

---

## 📈 Metric 接口升级

主题优先使用新版接口，同时兼容旧版 Komari 后端。

```text
新版 Metric API 有效
        ↓
public:queryMetrics / public:getPingMetricStats
        ↓
所需数据不完整或接口不可用
        ↓
common:getRecords / 回退到旧版历史记录接口
        ↓
保持图表与 Ping 正常展示
```

| 项目                        | 状态                                             |
| :-------------------------- | :----------------------------------------------- |
| `public:queryMetrics`       | ✅ 优先使用                                      |
| `public:getPingMetricStats` | ✅ 优先使用                                      |
| `common:getRecords`         | ✅ 自动回退                                      |
| 自定义 `start` / `end`      | ✅ Metric 接口使用精确起止时间，旧接口按小时查询 |
| Metric 返回的 `null` 值     | ✅ 保留曲线断点，不计为丢包                      |
| 旧接口用负值标记丢包        | ✅ 兼容                                          |

---

## 📶 Ping 模块增强

| 优化项目                               | 状态 |
| :------------------------------------- | :--- |
| 最小值 / 最大值 / 平均值 / 最新值      | ✅   |
| P50 / P99 / 波动率                     | ✅   |
| 多任务丢包统计                         | ✅   |
| 保留丢包率为 100% 的任务               | ✅   |
| 缺测点不再误判为丢包                   | ✅   |
| 自定义起止时间                         | ✅   |
| 新旧接口自动切换                       | ✅   |
| 快速切换时，旧请求的结果不会覆盖新数据 | ✅   |

可以用来分析网络抖动、排查短时丢包，或定位特定时间段内的异常。

---

## 🪟 首页驾驶舱

- 首页可显示真实贴图地球、点阵地球或平铺地图。
- 支持卡片和列表两种视图，节点较多时列表自动启用虚拟化渲染。
- 卡片密度有 `mini` / `compact` / `comfortable` / `large` 四档，默认为 `compact`。
- 首页总览卡片可选官方、基础、运维、资源、财务、流量、GPU、资产、完整或自定义方案。
- 快捷控制支持收藏、总流量、上下行速率、峰值、离线、高负载和即将到期。要显示月成本，请在首页总览卡片中添加 `monthlyCost`。
- 卡片和列表以纯文本显示节点的 `message` 提示，不使用 `v-html`。
- 可以设置图片或视频背景、选择毛玻璃配色，也可以开启色觉辅助配色或减弱动画。

---

## 🧰 首页高级工具

开启首页工具后，访客可对比节点。下列工具仅限管理员登录后使用。

| 工具          | 用途                                                              |
| :------------ | :---------------------------------------------------------------- |
| 🗺️ 拓扑分析   | 按 ASN、厂商、分组和标签分析节点之间的关系，找出异常集中的位置    |
| 💰 性价比排行 | 比较每个 CPU 核心和每 GB 内存的成本、流量额度及每个计费周期的费用 |
| 🩺 健康摘要   | 汇总负载、磁盘、流量、离线状态和 Ping 相关风险                    |
| 📤 快照导出   | 导出 JSON / CSV，内置 CSV 公式注入防护                            |
| 📜 审计日志   | 查看管理员和访客记录及结构化安全信息，支持导出为 JSON / CSV       |

---

## 🧱 底层架构

新功能都按以下顺序发起调用。

```text
Component
    ↓
Composable
    ↓
Service
    ↓
RequestManager / CacheService
    ↓
API / RPC
```

这套架构还支持以下功能。

- [x] 请求去重与并发限制
- [x] 请求超时与重试、取消请求后的资源清理
- [x] 缓存过期机制、按最近使用情况淘汰缓存、引用计数
- [x] 优先使用 Metric Store，必要时回退到旧接口
- [x] 共享 Ping / 负载历史数据流
- [x] 登录权限与敏感操作校验
- [x] Vue 响应式节点索引和实时更新

---

## 🔒 公开访问与安全边界

首页和节点详情页无需登录即可访问。使用涉及敏感数据的功能时，主题会单独检查权限。

| 访客可查看             | 仅管理员可用                     |
| :--------------------- | :------------------------------- |
| 普通节点状态与实时指标 | 隐藏节点                         |
| 负载 / Ping 历史图表   | 拓扑、性价比、健康摘要           |
| Ping 延迟与丢包统计    | 快照导出与审计日志               |
| 公开的厂商元数据       | 增强地理定位、磁盘预测等敏感功能 |

主题还提供以下安全措施。

- 快照导出需要管理员登录。可选的二级密码由浏览器校验，不能替代服务端权限检查。
- 导出 CSV 时，会处理以 `=`、`+`、`-`、`@`、`|` 等字符开头的内容，防止公式注入。
- 限制 Markdown 链接和图片可用的 URL 协议，拦截 `javascript:`。
- 可对未登录的访客隐藏价格、费用卡片和后台入口。
- 登录过期后，页面会切换到公开视图，监控面板仍可使用。

---

## 📱 WebKit / iOS 兼容

| 环境                         | 策略                                                 |
| :--------------------------- | :--------------------------------------------------- |
| Safari 15.4+                 | 以此版本为构建时的语法兼容目标，支持基本功能         |
| Safari 16.4+                 | 以此版本为完整呈现 Tailwind CSS v4 样式的基准        |
| 不支持 `oklch` / `color-mix` | 改用 sRGB 颜色变量和备用样式，保证文字清晰可读       |
| 旧版 WebKit                  | 关闭开销较大的毛玻璃效果，避免界面透明或文字难以辨认 |
| Firefox                      | 在卡片密集的区域和控制层禁用多层 `backdrop-filter`   |

> 在旧版浏览器内核上，优先保证基本功能可用、文字清晰可读。视觉效果可能与现代浏览器有所不同。

---

## ⚙️ 主题设置

所有设置项都在 [`komari-theme.json`](komari-theme.json) 中定义，可以直接在 Komari 后台调整，无需修改代码。

在 **主题设置 → 02 · 首页布局 → 手机首页卡片通透风格** 调整触屏设备的首页总览卡和节点卡片：默认 `Default` 保持与桌面一致；`Detail` 对齐节点详情卡（50% 半透明底色 + 无模糊）；`Light Glass` 为轻透毛玻璃（70% 底色 + 轻度模糊）；选 `Custom` 后可通过「手机首页卡片底色比例」和「手机首页卡片背景模糊度」两个数值独立调整底色透明度与背景模糊。

| 分类                     | 代表设置                                                                                   |
| :----------------------- | :----------------------------------------------------------------------------------------- |
| 基础与外观               | 状态页语言、主题模式、更新间隔、RPC 模式、默认视图、卡片尺寸                               |
| 首页布局                 | 公告、地球样式、地球 IP 查询地址、访客信息、毛玻璃 / 色觉辅助配色                          |
| 首页总览卡片             | 10 套方案、自定义键名和显示顺序                                                            |
| 高级工具与隐私           | 首页工具开关、向访客隐藏后台入口和价格、厂商别名、导出二级密码                             |
| 节点卡片、列表与快捷控制 | 分组节点数、三网延迟、按服务器配置 Ping 任务、快捷按钮、列表信息、标签、离线置底和预警阈值 |
| 节点详情概览卡片         | 18 类指标卡、7 套方案、分区标签页                                                          |
| 节点详情图表             | 12 类图表、10 个选项（含自定义和高级 JSON）、GPU 图表和自定义键名                          |
| 自定义背景               | 亮色和暗色模式下的背景 URL、图片 / 视频、模糊和遮罩                                        |

---

## 📦 安装 / 升级

### 方式一：通过 GitHub 仓库安装

在 Komari 后台的「主题管理」中填入以下仓库地址，即可获取最新版主题。

```text
https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism
```

### 方式二：手动上传主题包

1. 打开 [GitHub 发布页](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases)。
2. 在最新版本的附件中下载 `komari-theme-Glassmorphism-build-*.zip`。
3. 登录 Komari Monitor 后台，进入 **设置 → 主题管理**。
4. 上传 ZIP 文件并启用主题。
5. 打开主题设置，按需调整外观、卡片、快捷控制和高级工具。

> 请上传发布页提供的主题包。GitHub 自动生成的源码压缩包不含构建好的主题。如果使用 Komari 1.2.x，请从源码构建兼容版，并上传 `legacy/` 目录中的 ZIP 文件。

---

## 🛠️ 本地开发

开发环境需要 Node.js `^20.19.0` 或 `>=22.12.0`，以及 Bun `>=1.2.0`。请在仓库根目录运行以下命令。

```bash
bun install
bun run dev
bun run lint
bun run build
bun run test:visual
bun run preview
```

确认页面变化符合预期后，运行以下命令更新基准截图。

```bash
bun run test:visual:update
```

首次运行视觉测试前，请先执行 `bunx playwright install chromium`。测试生成的截图差异保存在 `test-results/` 和 `playwright-report/` 中。如果视觉测试在 GitHub Actions 上失败，工作流会自动上传这些文件，供你下载查看。

构建完成后，仓库根目录中会多出一个目录和一个主题包。

- `dist/`
- `komari-theme-Glassmorphism-build-<short-sha>.zip`

主题包的目录结构如下。

```text
komari-theme.json
preview.png
dist/
```

> 发布新版本时，只需修改 [`komari-theme.json`](komari-theme.json) 顶层的 `version` 字段。请勿在 `package.json` 中添加顶层 `version` 字段。

---

## ⭐ 支持项目

如果这个项目对你有帮助，欢迎用以下方式支持我们。

- ⭐ 给本项目加星标
- 🍴 Fork 本仓库并贡献代码
- 💬 反馈问题或提出功能建议
- 📢 分享给更多 Komari 用户

每一颗星都是项目持续更新和维护的动力。

---

## ☕ 捐赠与赞助

捐赠将用于新功能开发、问题修复、性能优化、文档完善和项目的长期维护。

感谢 **可乐杯里泡枸杞**、**Leo Lin**、**HelloWorldx**、**johnmill** 的捐赠支持。

---

## 🙏 致谢

感谢原主题作者 **Tokinx**，感谢 [Komari](https://github.com/komari-monitor/komari)、[Komari Naive](https://github.com/tonyliuzj/komari-naive)、Vue、Vite、reka-ui、Tailwind CSS，以及所有反馈问题、提交合并请求和提出建议的朋友。

感谢以下衍生项目的作者分享优化代码。我们根据主线架构移植或改写了其中的部分功能。各项改动对应的提交 SHA 和实现差异见 [融合记录](docs/fork-integration-2026-10-12.md)。

| 作者 / 项目                                                                                                                                                  | 本次采用的代码和设计                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [towersip](https://github.com/towersip) · [komari-theme-Glassmorphism](https://github.com/towersip/komari-theme-Glassmorphism)                               | 移植了 A4 三网 SVG 小曲线、共享网格列、行高、状态配色、名称缩写、历史时段浮窗和独立的样式开关，支持选择并保存全局任务和单台服务器的任务。还参考了 iOS 安全区的处理方式。主线默认关闭此功能，保留实际极值和曲线断点，区分手机上的轻点和滑动，并适配了保存时的权限校验和配置合并。 |
| [thinkemm](https://github.com/thinkemm) · [komari-theme-Glassmorphism](https://github.com/thinkemm/komari-theme-Glassmorphism)                               | 为公共 Ping 任务列表添加带有效期（TTL）的缓存，取消历史数据请求时清理相关任务信息，并在响应式节点对象中保留最新的 Ping 状态。                                                                                                                                                    |
| [VoyagerProbe](https://github.com/VoyagerProbe) · [Glassmorphism-Plus](https://github.com/VoyagerProbe/Glassmorphism-Plus)                                   | 对 Ping 浮窗中的 HTML 进行转义，为同名任务提供各自的图例。用 EWMA 平滑曲线时保留缺测处的断点，窄屏下避免坐标轴标签重叠。主线还参考了共享调度、切到后台时暂停刷新和返回前台时恢复刷新的机制，以及手机端页头和弹窗的布局，按现有的服务划分重新实现了这些功能。                     |
| [pwremilk](https://github.com/pwremilk) · [komari-theme-Glassmorphism-custom](https://github.com/pwremilk/komari-theme-Glassmorphism-custom)                 | WebGL 不可用时自动切换到平铺地图。主线还会检测渲染器，在初始化失败或上下文丢失时也会切换到平铺地图，并同步地图布局。                                                                                                                                                             |
| [3560912451zz-stack](https://github.com/3560912451zz-stack) · [komari-theme-Glassmorphism](https://github.com/3560912451zz-stack/komari-theme-Glassmorphism) | 查询地理位置时过滤非公网 IP、无效的零坐标和过期结果。主线重写了 IPv4 / IPv6 地址字面量的完整解析逻辑和映射地址过滤逻辑，并按查询轮次防止旧结果覆盖新结果。                                                                                                                       |
| [casiuna](https://github.com/casiuna) · [Glassmorphism-Enhanced](https://github.com/casiuna/Glassmorphism-Enhanced)                                          | 用 IPv4 查询城市失败后，改用 IPv6 查询。主线保留了登录权限校验、缓存和并发请求去重机制，查不到城市时仍可回退到国家级定位。                                                                                                                                                       |
| [zfloong](https://github.com/zfloong) · [komari-theme-Glassmorphism](https://github.com/zfloong/komari-theme-Glassmorphism)                                  | 新增 Ping 图表的 7 / 15 / 30 天快捷选项。主线保留原有的 6 / 12 小时选项，并根据后端的数据保留时长筛选可用选项。                                                                                                                                                                  |

本次还参考了 thinkemm 的分组计数和 VoyagerProbe 的手机手势处理方式。分组计数可在设置中开启，默认关闭。手势处理已适配现有的 reka-ui 提示组件。

这些项目均采用 MIT 许可证。本仓库的 [LICENSE](LICENSE) 保留了原始版权和许可声明。

## 📄 许可证

[MIT](LICENSE)

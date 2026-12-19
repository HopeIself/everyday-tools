# Everyday Tools · 离线日用工具

八款可以单独安装的中文 Android 工具。每款都有独立的数据目录，无需注册或配置服务器。六款还可以直接在浏览器里试用。

| [时迹](daytrace) | [主线](mainline) | [日衡](daymark) | [晚安屿](moonisle) |
|:---:|:---:|:---:|:---:|
| ![时迹首页](docs/daytrace.png) | ![主线计划](docs/mainline.png) | ![日衡总览](docs/daymark.png) | ![晚安屿](docs/moonisle.png) |
| 计时与补记 | 分解项目，安排专注时段 | 每日记录和每周复盘 | 睡前用机提醒 |

| [躺姿提醒](restcue) | [冲突训练器](dialogue) | [型动](workout) | [3D 打印报价](printquote) |
|:---:|:---:|:---:|:---:|
| ![握姿校准入口](docs/restcue.png) | ![对话练习题](docs/dialogue.png) | ![训练清单](docs/workout.png) | ![打印报价示例](docs/printquote.png) |
| 根据握姿提醒休息 | 18 个场景，支持双人练习 | 跟练计时与本地复盘 | 材料、工时、电费与加价 |

## 先试一款

下载并解压本仓库，打开对应模块下的 `web/index.html`。也可以在仓库根目录启动本地预览，打开 [打印报价](http://127.0.0.1:8080/printquote/web/) 或 [双人练习](http://127.0.0.1:8080/dialogue/web/)。

```sh
python -m http.server 8080 --bind 127.0.0.1
```

- **时迹**　点一个活动开始计时，切换活动会结束上一段。自动采集、文件备份和计步需要 Android，睡眠与用餐推测默认关闭。
- **主线**　在「计划」中把示例换成自己的目标，按里程碑本地拆解。在设置里调整工作时段、休息日和提醒强度。周末默认休息。
- **日衡**　先设置四项目标，再记录当天实际值。示例预览独立于正式记录。
- **冲突训练器**　选题后点「双人练习」，把角色卡交给同伴。也可自行复制提示词，使用外部对话工具。
- **型动**　选择课程、组数和组间休息时间。复盘只展示最近三次训练，不包含体围数据。
- **3D 打印报价**　用示例核对成本 6.08 元与加价 20% 后的 7.30 元。命令行也可运行 `python printquote/quote.py printquote/examples/standard-order.json`。
- **晚安屿、躺姿提醒**　需要 Android。先设定时段或提醒延迟，再按提示选择所需权限。握姿可能误判，校准数据仅在当前设备使用。

## 构建 Android 应用

使用 JDK 17、Gradle 8.9、Android SDK Platform 35 和 Build Tools 35.0.0。设置 `JAVA_HOME` 和 `ANDROID_HOME`，将 Gradle 加入 PATH。首次构建需要下载依赖。界面为中文，建议使用近期版本的 Android System WebView。

```sh
# 只构建晚安屿
gradle :moonisle:assembleDebug

# 构建全部并检查
gradle assembleDebug testDebugUnitTest lintDebug
```

调试包生成在 `模块名/build/outputs/apk/debug/`。日衡、型动和打印报价最低 Android 8，其余最低 Android 9。调试签名由本地开发环境生成。正式分发请使用自己的签名。

## 数据与权限

八个应用的调试包均不申请互联网权限。浏览器预览的数据保存在当前浏览器中，与 Android 不互通。清除应用或网站数据可能丢失记录。备份文件、剪贴板和导出的报告可能含有私人内容，请自行保管。

| 功能 | 何时使用权限 |
|---|---|
| 时迹 | 手动计时无需使用情况权限。主动开启后才读取应用使用和亮灭屏事件。步行识别另需设备支持。 |
| 主线 | 通知和精确闹钟用于计划提醒。可选文件由系统选择器读取。拆解可离线完成，没有内置模型服务。 |
| 晚安屿 | 使用前台服务、悬浮窗和屏幕状态在指定时段提醒，支持重启后尝试恢复。 |
| 躺姿提醒 | 基础提醒使用运动传感器和悬浮窗。可选前摄辅助默认关闭，使用 ML Kit 在本机处理。游戏免打扰需要使用情况权限。确认息屏需自行启用设备管理权限，卸载前请先停用。 |

示图来自全新 Android 15 模拟器。真机的省电策略、后台提醒、传感器精度与重启恢复需要另行验证。

## 运行测试

使用 Node.js 22 或更高版本和 Python 3.11 或更高版本。界面测试另需 Playwright 与 Chromium，可用环境变量 `CHROME_PATH` 指定浏览器，日衡使用 `EDGE_PATH`。

```sh
node --test daytrace/tests/core.test.js daymark/tests/model.test.cjs
node mainline/tests/engine.cjs
(cd printquote && python -m unittest discover -s tests)
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/offline.cjs
node daymark/tests/browser-flow.cjs
(cd daytrace && node tests/ui.cjs)
(cd mainline && node tests/flows.cjs)
(cd workout && node tests/flow.cjs)
```

以上括号为 Bash 语法。在 PowerShell 中进入各模块目录后单独执行括号中的测试命令。

## 许可

本仓库原创代码采用 [MIT](LICENSE)。[Lucide 图标](mainline/web/lucide-LICENSE.txt) 和 [big.js](printquote/web/vendor/big.LICENCE.md) 保留各自的许可证。躺姿提醒通过 Gradle 引用 Google ML Kit 人脸检测库，第三方依赖按其各自条款使用。

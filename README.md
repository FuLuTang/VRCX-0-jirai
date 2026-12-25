<div align="center">

# <img src="src-tauri/icons/icon.png" alt="VRCX-0-jirai" width="64" height="64"> VRCX-0-jirai

### **专为"地雷人"打造的视奸神器**

</div>

这是 [VRCX-0](https://github.com/Map1en/VRCX-0) 的地雷版，继承了旧版 [VRCX-jirai](https://github.com/FuLuTang/VRCX-jirai) 的社交记录功能，并搬到了新架构上（Rust + Tauri 2 + React/TypeScript）。

> 上游 VRCX-0 的功能（好友、动态、世界、图库、AI 助手、VR 悬浮层、备份等）全部保留，这里只列地雷版多出来的部分。上游说明见 [VRCX-0 README](https://github.com/Map1en/VRCX-0#readme)。

> 虽然 VRCX 已经很好用了，但要想成为一名合格的 **地雷男/女**，光知道朋友在不在线怎么够？<br>你还需要知道 TA 和谁在一起 ~~、去了哪里、待了多久、为什么不陪你玩~~ 👁️...

于是就有了这个版本。

| 目标平台          | 下载链接 / 安装说明                                                                   |
| :---------------- | :------------------------------------------------------------------------------------ |
| **Windows**       | [发布页 (Releases)](https://github.com/FuLuTang/VRCX-0-jirai/releases)                |
| 💡 **老地雷用户** | 装上新版后会直接读取旧版数据（数据在 `%APPDATA%\VRCX`，新版会自动导入），不用重新积累 |
| **MacOS / Linux** | 需要手动构建，请参考下文 [从源码构建](#从源码构建)                                    |

<div align="center">

> 抵制不良关系，拒绝盲目地雷。<br>注意自我保护，谨防受骗上当。<br>适度视奸益脑，沉迷 VRC 伤身。<br>合理安排关系，享受健康生活。

</div>

> 叠甲：`功能仅供娱乐，勿用非法用途!`<br>地雷版只多了“数据展示”的功能，所有数据都来自本机的 VRCX 数据库和公开接口，不实现任何“不该获取到的信息”。如果你认为某类信息不该被获取，请向上游 VRCX-0 反馈，而不是向我。

> 开 🟡黄灯🔴红灯 即可直接使本软件核心功能失效。

# 地雷版功能

- :couple: **双人关系**
    - 搜名字或直接填 UID，查两个人什么时候在同一个房间待过、谁先进的，以及你当时在不在场。
- :hourglass_flowing_sand: **关系时间轴**
    - 按时间段列出你和谁同房最久（按占比排），可以拖动、缩放，也能只看好友。
- :spider_web: **好友关系图**
    - 除了互为好友的连线，还显示你追踪的陌生人、自己画的关系线和以前的关系。缺名字的节点会尽量补上名字。
- :sparkles: **或许是好友**
    - 在关系图的「手动关系」里，根据同房和共同好友记录推荐可能认识的两个人，可以看证据和分数，确认或忽略。
    - 开了通知的话，有人进房时如果两人都在场会提醒你，同一段同房只提醒一次。
- :detective: **追踪陌生人**
    - 在陌生人资料页加入追踪，侧栏可以看名单，软件会定期抓他的简介和状态。成了好友就不在名单里显示，删好友后自动回来。
- :mag: **信息补全**
    - 自动抓取好友和追踪对象的资料，状态栏显示进度（点一下打开面板），工具页可以立即刷新或取消，设置「社交」里可以关掉。
    - 状态和签名的变化都会记下来。
- :scroll: **简介历史**
    - 资料页里拖滑杆，对比不同时间的简介，像看 Git Diff 一样看 TA 偷偷改了啥。间隔不到 24 小时的几次修改会合并成一次。
- :bar_chart: **灯色分布**
    - 资料页「活动记录」里统计在线时各种状态灯（绿/蓝/黄/红）的时长占比，看看 TA 平时到底是"在线营业"还是"真·在线"。
- :arrows_counterclockwise: **补记上线**
    - 打开软件时好友已经在线、记录里却没有上线，就补上一条，不让记录断档。
- :framed_picture: **拖图上传**
    - 把图片拖进动态页，直接转到图库对应分类裁剪上传。
- :handshake: **自动加入开发者群**
    - 默认开启，可以在高级设置里关掉。
- :jack_o_lantern: **地雷主题**
    - 在登录页选择，走主题市场安装启用；选回默认就停用。
- :arrow_up: **应用内自动更新**
    - Windows 上可以在软件内自动下载并安装新版，安装后自动重开；其他系统请去发布页手动下载。

> :warning: **隐私提醒**：以上记录只来自本机看到的数据，离线期间的活动补不回来，也不能当成别人关系的证据。别人的关系不是你的八卦素材，视奸归视奸，尊重一下当事人，好吗？

# 安装与更新

到[发布页](https://github.com/FuLuTang/VRCX-0-jirai/releases)下载安装包。旧版地雷用户会收到更新提示，直接装上新版即可，旧数据会自动导入。

Windows 装上后，以后有新版本，客户端会在后台下载，确认后安装并自动重开；其他系统请到发布页下载。

# 从源码构建

需要 Node.js 24.10+、npm 11.5+ 和稳定版 Rust。Windows 还要装 Visual Studio Build Tools 的「使用 C++ 的桌面开发」，并在 Developer PowerShell 里运行。

```bash
git clone https://github.com/FuLuTang/VRCX-0-jirai.git
cd VRCX-0-jirai
npm ci
npm run tauri:dev
```

只编译、不签名不打包：`npm run tauri:build -- --no-sign --no-bundle`

# Contact 社群

- `Discord`: [福禄器](https://discord.gg/gDDCWqvKUw)

# 许可

[GPLv3](LICENSE)。[vrchat-output-log](crates/vrchat-output-log)、[vrchat-location](crates/vrchat-location) 和 [vrchat-output-log-js](crates/vrchat-output-log-js) 另采用 MIT 或 Apache-2.0。

本项目与 VRChat Inc. 无关，也未获其认可。

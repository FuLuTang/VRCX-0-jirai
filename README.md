<div align="center">

# <img src="src-tauri/icons/icon.png" alt="VRCX-0-jirai" width="64" height="64"> VRCX-0-jirai

### **专为"地雷人"打造的视奸神器**

</div>

这是 [VRCX-0](https://github.com/Map1en/VRCX-0) 的地雷版，继承旧版 [VRCX-jirai](https://github.com/FuLuTang/VRCX-jirai) 的社交记录功能，并搬到了新架构上（Rust + Tauri 2 + React/TypeScript）。上游 VRCX-0 的功能全部保留，上游说明见 [VRCX-0 README](https://github.com/Map1en/VRCX-0#readme)。

> 虽然 VRCX 已经很好用了，但要想成为一名合格的 **地雷男/女**，光知道朋友在不在线怎么够？<br>你还需要知道 TA 和谁在一起 ~~、去了哪里、待了多久、为什么不陪你玩~~ 👁️...

于是就有了这个版本。

| 目标平台          | 下载链接 / 安装说明                                                                                                                                |
| :---------------- | :------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Windows**       | [发布页 (Releases)](https://github.com/FuLuTang/VRCX-0-jirai/releases)，安装包为 `VRCX-0-jirai_<版本>_windows_x86_64_setup.exe`                    |
| **macOS**         | [发布页 (Releases)](https://github.com/FuLuTang/VRCX-0-jirai/releases)，下载 `.dmg`。首次打开若被拦截，到「系统设置 → 隐私与安全性」点「仍要打开」 |
| **Linux**         | [发布页 (Releases)](https://github.com/FuLuTang/VRCX-0-jirai/releases)，提供 `.AppImage`、`.deb` 和 `.rpm`                                         |
| 💡 **老地雷用户** | 装上新版会直接导入旧数据（数据在 `%APPDATA%\VRCX`，新版会自动读取），不用从零积累                                                                  |

<div align="center">

> 抵制不良关系，拒绝盲目地雷。<br>注意自我保护，谨防受骗上当。<br>适度视奸益脑，沉迷 VRC 伤身。<br>合理安排关系，享受健康生活。

</div>

> 叠甲：`功能仅供娱乐，勿用非法用途!`<br>地雷版只多了“数据展示”的功能，所有数据都来自本机的 VRCX 数据库和公开接口，不实现任何“不该获取到的信息”。如果你认为某类信息不该被获取，请向上游 VRCX-0 反馈，而不是向我。

> 开 🟡黄灯🔴红灯 即可直接使本软件核心功能失效。

地雷版的使用者会自动加入「地雷版开发者群」。理由是：**被视奸者亦有知情权**。群成员列表里会出现这些人，普通玩家（即使不用地雷版）也能从中发现自己可能正在被视奸，然后自己决定隐私策略，比如开🟡黄灯。可以在高级设置里关闭自动加入。

# 地雷版功能

## 关系（图表页）

- :couple: **双人关系**
    - 搜名字或直接填 UID，查两人什么时候在同一个房间待过。
    - 每次同房会显示**本地记录的峰值人数**（不是房间容量）。
    - 两人进房时间相差 3 分钟以内标为「**双向奔赴**」；否则标出谁是跟随的一方（左侧/右侧跟随）。
    - 支持切换「显示自己是否在场」，回忆那些你也在场的修罗场，或你不在场时他们背着你干了什么。
- :hourglass_flowing_sand: **关系时间轴**
    - 看每个时间段里和谁同房最久（按占比排），可以拖动、缩放，也能只看好友。拖动时图表跟手，停下后再补数据。
- :spider_web: **好友关系图**
    - 除了互为好友的连线，还显示追踪的陌生人、手动画的关系线和以前的关系。
    - :new: **自动补名字**：缺名字的节点会按 ID 去补上名字。
- :sparkles: **或许是好友** :new:
    - 在关系图的「手动关系」里，根据同房和共同好友记录推荐可能认识的两个人，可以看证据和分数，确认或忽略。
    - 开了通知的话，真实进入实例且双方同时在场时会提醒，连续同房只提醒一次，离开后再次同房可以重新触发。

## 资料

- :detective: **追踪陌生人**
    - 在陌生人资料页加入追踪，侧栏「追踪的非好友」可以看名单。
    - 成了好友就不在名单里显示，删好友后自动回来。
- :mag: **信息补全**
    - 按账号自动抓取好友和追踪对象的资料。状态栏显示进度（点一下打开面板），工具页可以立即刷新或取消，设置「社交」里可以关掉。
    - :new: **状态与签名变化记录**：灯色和签名一变就记一条，简介变化也照记，都进好友动态和资料历史。
- :scroll: **简介历史**
    - 在资料页像看 Git Diff 一样，标出 TA 删掉和加上的字，拖滑杆切换不同时间的版本。
    - 间隔不到 24 小时的几次修改会合并成一条，不再满屏垃圾信息。
- :bar_chart: **灯色分布**
    - 在资料页「活动记录」里，统计在线期间绿、蓝、黄、红各种灯色的时长占比。
    - 离线时间会被排除，只算真正在线的时间。
- :arrows_counterclockwise: **补记上线** :new:
    - 打开软件时好友已经在线、记录里却没有上线，就补上一条。

## 日常

- :framed_picture: **拖图上传** :new:
    - 把图片拖进动态页，直接转到图库的裁剪上传流程。
- :jack_o_lantern: **地雷主题** :new:
    - 在登录页一键选择，走主题市场安装并启用「地雷主题」，选回默认就停用。
- :handshake: **自动加入开发者群**
    - 可以在高级设置里关掉。
- :arrow_up: **应用内自动更新** :new:
    - Windows 上发现新版会在后台下载，确认后自动安装并重开，流程和原版 VRCX-0 一样。
    - 其他系统请到发布页手动下载。

> :warning: **隐私提醒**：以上记录只来自本机看到的数据，离线期间的活动补不回来，也不能当成别人关系的证据。别人的关系不是你的八卦素材，视奸归视奸，尊重一下当事人，好吗？

# 旧版有、这版暂时没有

| 功能                                     | 描述             |
| ---------------------------------------- | ---------------- |
| :footprints: **自动跟随**                | 旧版也没做完     |
| :busts_in_silhouette: **多账号同时登录** | 目前只能切换账号 |

# 上游 VRCX-0 带来的能力

上游的功能都原样保留，具体用法见 [VRCX-0 README](https://github.com/Map1en/VRCX-0#readme)。比如：

| 功能                         |
| ---------------------------- |
| :robot: **AI 助手**          |
| :calendar: **活动时间线**    |
| :gift: **年度回顾**          |
| :speech_balloon: **Chatbox** |
| :arrow_left: **侧边栏模式**  |
| :electric_plug: **MCP**      |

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

## Star History

[![Star History Chart](https://api.star-history.com/image?repos=FuLuTang/VRCX-0-jirai&type=date&legend=top-left)](https://www.star-history.com/?repos=FuLuTang%2FVRCX-0-jirai&type=date&legend=top-left)

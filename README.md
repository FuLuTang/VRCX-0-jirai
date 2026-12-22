<div align="center">

# <img src="images/brand/VRCX-0.png" alt="VRCX-0" width="28"> VRCX-0-jirai

[VRCX-0](https://github.com/Map1en/VRCX-0) 的地雷版：把旧版 [VRCX-jirai](https://github.com/FuLuTang/VRCX-jirai) 的社交记录功能搬到新架构上。

[下载](https://github.com/FuLuTang/VRCX-0-jirai/releases) · [上游说明](https://github.com/Map1en/VRCX-0#readme) · [开发说明](docs/jirai-port/README.md)

</div>

上游的功能（好友、动态、世界、图库、AI 助手、VR 悬浮层、备份等）全部保留，这里只列地雷版多出来的部分。

## 地雷版功能

### 关系（图表页）

- **双人关系**：搜名字或直接填 UID，查两个人什么时候在同一个房间、谁先进的，以及你当时在不在场。
- **关系时间轴**：看每个时间段里和谁同房最久（按占比排），可以拖动、缩放、只看好友。
- **好友关系图**：除了互为好友的连线，还显示追踪的陌生人、自己画的关系线和以前的关系。缺名字的节点会尽量补上名字。
- **或许是好友**：在关系图的「手动关系」里，根据同房和共同好友记录推荐可能认识的两个人，可看证据和分数，确认或忽略。开了通知的话，有人进房时如果两人都在场会提醒，同一段同房只提醒一次。

### 资料

- **追踪陌生人**：在陌生人资料页加入追踪，侧栏可看名单，软件会定期抓他的简介和状态。成了好友就不在名单里显示，删好友后自动回来。
- **信息补全**：自动抓取好友和追踪对象的资料，状态栏显示进度（点一下打开面板），工具页可立即刷新或取消，设置「社交」里可关。
- **简介历史**：资料页里拖滑杆对比不同时间的简介；间隔不到 24 小时的几次修改合并成一次。
- **灯色分布**：资料页「活动记录」里统计在线时各种状态灯的时长占比。
- **补记上线**：打开软件时好友已经在线、记录里却没有上线，就补一条。

### 日常

- **拖图上传**：把图片拖进动态页，直接转到图库对应分类裁剪上传。
- **自动加入开发者群**：默认开启，可在高级设置里关掉。
- **地雷主题**：在登录页选，走主题市场安装启用；选回默认就停用。

以上记录只来自本机看到的数据，离线期间的活动补不回来，也不能当成别人关系的证据。

## 安装与更新

到[发布页](https://github.com/FuLuTang/VRCX-0-jirai/releases)下载安装包。以后有新版本，客户端会自己在后台下载，确认后安装并自动重开，流程和原版一样（目前只有 Windows 能自动安装，其他系统打开下载页）。更新弹窗里可以选正式版或测试版。

## 从源码构建

需要 Node.js 24.10+、npm 11.5+ 和稳定版 Rust。Windows 还要装 Visual Studio Build Tools 的「使用 C++ 的桌面开发」，并在 Developer PowerShell 里运行。

```bash
git clone https://github.com/FuLuTang/VRCX-0-jirai.git
cd VRCX-0-jirai
npm ci
npm run tauri:dev
```

只编译、不签名不打包：`npm run tauri:build -- --no-sign --no-bundle`

## 许可

[GPLv3](LICENSE)。[vrchat-output-log](crates/vrchat-output-log)、[vrchat-location](crates/vrchat-location) 和 [vrchat-output-log-js](crates/vrchat-output-log-js) 另采用 MIT 或 Apache-2.0。

本项目与 VRChat Inc. 无关，也未获其认可。

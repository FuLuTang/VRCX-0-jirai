<div align="center">

# <img src="images/VRCX-0.png" alt="项目图标" width="32"> VRCX-0-jirai

基于 [VRCX-0](https://github.com/Map1en/VRCX-0) 的地雷版：延续 [VRCX-jirai](https://github.com/FuLuTang/VRCX-jirai) 的部分社交记录与展示功能。

</div>

这是面向 VRChat 的非官方桌面客户端分支。它以 VRCX-0 的 Rust、Tauri 和 React 实现为基础，将旧版 VRCX-jirai 的部分功能按新架构重新实现；不是旧版 Electron 客户端的直接升级，也不代表旧版数据库或全部交互都已原样迁移。

> 本页描述的是本仓库 `main` 分支中的代码。上游 VRCX-0 的安装包不包含下列地雷版功能；部分桌面交互仍需在实际运行环境中手动验收。

## 已实现的地雷版功能

### 社交记录与关系图

- **共同实例查询**：在两位好友的已有位置记录中查找同处一个实例的时间段，查看重叠时长、进入先后和自己是否也在场。结果只反映本地已记录的历史，不能据此断言两人约好同行。
- **关系时间线**：按已保存的位置与上下线历史展示与各人的相处时间，支持按时间范围查看和好友筛选。
- **好友关系图增强**：在互惠好友关系图上显示已跟踪的非好友，并通过独立的手动关系记录添加或删除绿色关系线；人工添加的线不会写入上游互惠关系快照。
- **追踪非好友**：可通过用户编号或非好友资料页管理追踪名单，在侧栏查看；资料刷新会将已跟踪对象纳入个人简介和状态变更记录。名单与历史按当前登录账户隔离，不会把追踪对象伪装成好友。
- **关系推荐（“或许是好友”）**：基于本地已记录的同房与互惠证据给出可疑好友对及分数，可确认或忽略；分数只是旁证，不代表真实关系。进房时的提醒覆盖层默认开启，只在双方同时在场的真实进入时提示，同一段连续同房只提醒一次，离开后可以再次触发。
- **关系类型管理**：手动关系线支持指定关系类型，并可与 API 互惠关系、历史旧关系区分显示；优先级依次为 API、手动、旧记录。
- **资料快照**：打开资料或抓取资料时写入当时的简介与在线状态快照；缺失字段不会清空已保存的值，也不会伪装成变化。

### 个人资料与历史

- **个人简介差异**：在用户资料中对比历史简介的增删内容；相近时间内的多次修改会合并展示，可用滑杆在合并后的历史时间点之间切换查看，并显示对应的时间范围。
- **在线状态分布**：在用户资料中按需统计已有记录中的在线灯色时长与占比，计算时排除离线区间；自己只统计有记录的游戏在线区间，不能代表网页或账号的全部在线时长。
- **自身状态历史**：自己账号的灯色变化与在线区间使用独立的本机记录查询，不混入好友动态。
- **启动时补记上线**：好友列表加载后，若好友目前在线，而最近一条上下线记录为离线或尚无记录，就以当前确认时间写入一条上线记录；不会倒推实际上线时间或补写下线记录。
- **自动资料抓取**：启动、重连或定时对账后，对好友及已跟踪的非好友去重抓取资料；仅在简介或受支持的在线状态确有变化时写入历史。抓取与关系建议并行进行，不扫描完整关系网。同步进度可在工具页的“信息补全”中查看：面板会显示本轮进度、逐人计数、下次运行或重试时间（取自原生调度），也可取消正在运行的任务；关闭面板不会中断后台任务。
- **状态栏进度**：状态栏显示本轮抓取的实时进度与失败数，点击可直接打开信息补全面板。

### 日常操作

- **动态页图片拖放**：将单张图片拖入好友动态页的指定区域，可转到图库中对应的图片、图标、表情、贴纸或照片分类，继续使用现有的裁剪与上传流程。
- **开发者群自动加入**：在设置启用对应选项后，加载当前账户的群组列表时，若尚未加入指定群组，会尝试加入并刷新列表。此操作依赖 VRChat 群组接口及账户权限。

以上条目描述的是现有功能入口和数据处理边界，并不保证网络接口始终可用，也不保证离线期间未被记录的活动能够恢复。VRChat 的隐私设置和接口可见性仍然适用；请尊重他人的隐私，不要把本地记录或推测当作他人的真实关系证明。

## VRCX-0 基础能力

本项目保留 VRCX-0 的好友、动态、世界、图库等基础功能，以及其本地数据存储与桌面应用架构。VRCX-0 支持导入原版 VRCX 的已有数据和设置；具体行为以所运行版本为准。这里列出的地雷版功能是**在 VRCX-0 基础上的增量**，并非将上游已有功能据为本分支原创。

## 上游 VRCX-0 功能与资料

以下为上游介绍，性能和安装包数据针对上游发布版。

A desktop toolbox for VRChat — friends and instances, worlds and avatars, screenshots, groups, notifications, chatbox, VR overlay and backups, all in one app. It's a [sibling project](https://github.com/vrcx-team/VRCX/releases/tag/v2026.05.03) of [VRCX](https://github.com/vrcx-team/VRCX), rewritten from the ground up by one of VRCX's former maintainers. It brings over your VRCX data and settings, does nearly everything VRCX does, and stays fast and light even with years of history.

On top of that: Social AI that answers questions about your VRChat social life through the AI service you already use, an Activity timeline of every visit, Sidebar Mode, built-in chatbox features, and more.

### Highlights

- **Seamless migration** — imports your VRCX database and settings
  automatically; VRCX's own database is never modified, so you can switch back
  at any time
- **Years of history stay smooth** — data that makes VRCX sluggish runs
  smoothly in VRCX-0, even on low-end PCs and home servers
- **About 50%–70% less memory than VRCX** — just tens of MB in background
  mode, with all core features still running
- **Smaller than a single avatar bundle** — just over 10 MB to download, just
  over 30 MB installed; less than a tenth the size of VRCX

### Compared with VRCX

| Feature               | VRCX                                                                   | VRCX-0 (+ = added)                                                                                                                          |
| --------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| **Social automation** | Switch status when alone or with others; auto-reply to invite requests | + Schedules, multiple context rules with priorities, previous status restored                                                               |
| **Notifications**     | Desktop, TTS, XSOverlay, OVR Toolkit, wrist overlay                    | + Desktop Overlay, Discord webhooks, Do Not Disturb; per-event filtering on every channel                                                   |
| **VR overlay**        | Browser-rendered (100 MB+); OpenVR                                     | + Native rendering (tens of MB); OpenXR (**tested with WiVRn**)                                                                             |
| Screenshots           | View and search metadata                                               | + Grid view, favorites, batch management, ZIP export, frames, send to Discord                                                               |
| Avatar details        | Performance rank and file size                                         | + Full performance stats against each platform's limits                                                                                     |
| Backup                | VRChat registry settings                                               | + Scheduled database backups, one-click restore                                                                                             |
| Friend locations      | Group friends by instance                                              | + Worlds view                                                                                                                               |
| Group management      | Set visibility one group at a time                                     | + Batch leave and batch visibility; group roles in the player list                                                                          |
| Themes                | Built-in themes, preset theme colors, custom CSS file                  | + Community themes, background image, in-app CSS editor, custom accent color                                                                |
| Multiple accounts     | Game logs from all accounts mixed together                             | Game log kept per account; play VRChat on another account without affecting this one; run separate VRChat profiles, each with its own login |

Nearly everything else VRCX does, VRCX-0 does too.

### Only in VRCX-0

#### Social

- **Social AI** — insights into your VRChat social life: who you play with
  most, who you're drifting away from, when friends are most likely online;
  just connect the AI service you already use
- **Activity** — look back on each visit on a timeline, with the world, who was
  there, and your screenshots; see the non-friends you keep running into
- **Year in review** — look back on your year in VRChat: how much you played and
  when, the worlds you visited, the friends you spent the most time with, the
  new friends you made, and your photos
- **Sharing** — share links for world collections, worlds, avatars, and
  instances

#### While you play

- **Chatbox** — built-in chatbox features like those in [VRCOSC](https://github.com/VolcanicArts/VRCOSC), with no extra
  app to run: rotate your status and the song that's playing, show your heart
  rate straight from a band or chest strap over your PC's Bluetooth, or from an
  Apple Watch, Galaxy Watch and more via [Pulsoid](https://pulsoid.net/)
  (coming in 2.38.0), and translate the messages you send automatically
- **Pinned worlds** — pin a world to the sidebar to see its public instances
  and which friends are there, and join from right there

#### On your desktop

- **Sidebar Mode** — keep an eye on friends from a narrow sidebar; docks to the
  screen edge and auto-hides on Windows and macOS
- **Desktop Overlay** — a small desktop window of recent notifications for
  desktop-mode players, in place of system notifications; Windows only
- **Keyboard shortcuts** — common actions without the mouse; global hotkey on
  Windows

#### Data and privacy

- **Game Log import** — fill in the Game Log from VRChat's own logs for times
  VRCX-0 wasn't running
- **Lock** — lock the interface with a code to protect your privacy

### For advanced users

- **MCP server** — ask Claude, ChatGPT, Cursor and other AI tools about your
  VRChat history: who you play with most, where you met someone, when friends
  are usually online; see [guides/mcp.md](guides/mcp.md)
- **Integration API** — real-time in-game data for third-party apps; see
  [guides/integration-api.md](guides/integration-api.md)
- **Self-hosted Recorder (experimental)** — runs on your own server and keeps
  your Feed recording while VRCX-0 is closed; the gap fills in the next time
  you open it; see [guides/recorder.md](guides/recorder.md)
- **Headless mode** — run without a UI; see
  [guides/headless.md](guides/headless.md)

### 上游安装包

以下文件及 AUR 包来自上游，不含地雷版功能。

| Platform                               | File                                                                                                                                        |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Windows                                | `VRCX-0_<version>_windows_x86_64_setup.exe`                                                                                                 |
| macOS (Apple Silicon)                  | `VRCX-0_<version>_macos_aarch64.dmg`                                                                                                        |
| macOS (Intel)                          | `VRCX-0_<version>_macos_x86_64.dmg`                                                                                                         |
| Linux                                  | `.AppImage`, `.deb`, or `.rpm`                                                                                                              |
| Arch Linux (AUR, community-maintained) | [`vrcx-0-bin`](https://aur.archlinux.org/packages/vrcx-0-bin) or [`vrcx-0`](https://aur.archlinux.org/packages/vrcx-0) (builds from source) |

## Privacy

To help improve the app, VRCX-0 collects anonymous usage information: a random
install ID and only the information it needs. Sensitive data is removed before
anything is sent. It's on by default; turn it off under **Settings → Advanced →
Collect Anonymous Usage Information**. Even when it's off, VRCX-0 still sends
one basic record after each update, so active installs can be counted. If
you're not comfortable with that, this software may not be the right fit for
you.

## FAQ

<details>
<summary>Is there a VRCX alternative for macOS and Linux?</summary>

VRCX-0 runs on Windows, macOS (Apple Silicon and Intel) and Linux. Most
features work on all three; a few, such as the Desktop Overlay, are Windows
only.

</details>

<details>
<summary>How do I move from VRCX? Can I go back?</summary>

Install VRCX-0 and it imports your VRCX database and settings automatically.
VRCX's own database is never modified, so you can switch back at any time.

</details>

<details>
<summary>Can I use ChatGPT, Claude or other AI with my VRChat data?</summary>

Yes. Social AI in VRCX-0 works with the AI service you already use, and the
MCP server lets AI tools such as Claude, ChatGPT/Codex and Cursor query your
local history. See [guides/mcp.md](guides/mcp.md).

</details>

<details>
<summary>Does it work in VR?</summary>

Yes. The VR overlay adds a wrist panel and notifications in your headset. It
renders natively and supports both OpenVR (SteamVR) and OpenXR.

</details>

## Feedback

- Questions and chat: [Discord](https://discord.gg/fehKP3SVPN)
- Bug reports and feature requests: [GitHub Issues](https://github.com/Map1en/VRCX-0/issues)
- Contributing: VRCX-0 is built together with its community, and bug fixes and features are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md)
- Dev blog: [blog.vrcx-0.dev](https://blog.vrcx-0.dev/en/)

## How it's built

- A Rust workspace of about 30 crates owns all business logic, the VRChat protocol, storage and background work; the React 19 interface only renders
- One runtime powers the desktop app, headless mode, the MCP server and the AI assistant
- IPC between Rust and the interface is fully typed, with TypeScript bindings generated from Rust
- Layer boundaries are enforced by architecture tests in CI
- The VR overlay renders natively and supports both OpenVR and OpenXR
- Two parsers are also published on their own for other Rust projects: [vrchat-output-log](https://crates.io/crates/vrchat-output-log) for VRChat logs and [vrchat-location](https://crates.io/crates/vrchat-location) for instance locations. The log parser is also on npm as [vrchat-output-log](https://www.npmjs.com/package/vrchat-output-log) for Node.js
  [![vrchat-output-log on crates.io](https://img.shields.io/crates/v/vrchat-output-log?style=flat&label=vrchat-output-log&color=4c566a&labelColor=1f2328)](https://crates.io/crates/vrchat-output-log) [![vrchat-location on crates.io](https://img.shields.io/crates/v/vrchat-location?style=flat&label=vrchat-location&color=4c566a&labelColor=1f2328)](https://crates.io/crates/vrchat-location) [![vrchat-output-log on npm](https://img.shields.io/npm/v/vrchat-output-log?style=flat&label=npm%20vrchat-output-log&color=4c566a&labelColor=1f2328)](https://www.npmjs.com/package/vrchat-output-log)

See [ARCHITECTURE.md](ARCHITECTURE.md) for the full picture.

## 获取与使用

请先确认需要的是本仓库的构建，而不是[上游 VRCX-0 的发布包](https://github.com/Map1en/VRCX-0/releases)。如需查看本项目是否提供可用安装包，请访问[本仓库发布页](https://github.com/FuLuTang/VRCX-0-jirai/releases)；没有适用的发布包时，可按下文从源码构建。首次使用前建议备份自己的数据。

常用入口：

| 想做什么                                       | 在应用中查看的位置                   |
| ---------------------------------------------- | ------------------------------------ |
| 查看两位好友的共同实例、关系时间线或好友关系图 | 图表页面                             |
| 查看简介差异与在线状态分布                     | 用户资料页                           |
| 添加或移除追踪对象                             | 非好友资料菜单、侧栏追踪名单         |
| 添加或移除人工关系线                           | 图表页面的好友关系图                 |
| 查看或取消自动资料抓取                         | 工具页面的“信息补全”                 |
| 上传好友动态页的图片                           | 将单张图片拖入动态页面显示的投放区域 |

## 从源码构建

需要 Node.js 24.10 或更新版本、npm 11.5 或更新版本，以及稳定版 Rust 工具链。Windows 还需要安装 Visual Studio 构建工具中的“使用 C++ 的桌面开发”组件，并在可用的开发者命令行环境中构建。其他系统还需满足 [Tauri 的平台依赖](https://v2.tauri.app/start/prerequisites/)。

```bash
git clone https://github.com/FuLuTang/VRCX-0-jirai.git
cd VRCX-0-jirai
npm ci
npm run tauri:dev
```

不签名且不打安装包的构建命令：

```bash
npm run tauri:build -- --no-sign --no-bundle
```

参与开发前可阅读[贡献说明](CONTRIBUTING.md)。

## 功能记录

| 阶段       | 已落实的内容                                                                                 |
| ---------- | -------------------------------------------------------------------------------------------- |
| 基础移植   | 分支品牌、个人简介差异、共同实例查询和关系时间线                                             |
| 后续移植   | 在线状态分布、动态页到图库的图片拖放、开发者群自动加入、信息补全（同步工作流）与启动上线补记 |
| 数据与资料 | 已跟踪非好友、独立的手动关系线、好友及追踪对象的资料变化抓取                                 |

本表是功能范围记录，不作为安装包版本号或发布承诺；详细的历史与实现边界以仓库代码和提交记录为准。

## 许可与声明

The `vrchat-output-log` and `vrchat-location` crates in [crates/vrchat-output-log](crates/vrchat-output-log) and [crates/vrchat-location](crates/vrchat-location), and the `vrchat-output-log` npm package built from [crates/vrchat-output-log-js](crates/vrchat-output-log-js), are licensed separately under MIT or Apache-2.0.

[![FOSSA Status](https://app.fossa.com/api/projects/git%2Bgithub.com%2FMap1en%2FVRCX-0.svg?type=shield)](https://app.fossa.com/projects/git%2Bgithub.com%2FMap1en%2FVRCX-0?ref=badge_large)

本项目遵循 [GNU 通用公共许可证第 3 版](LICENSE)。VRCX-0-jirai 与 VRChat 官方无隶属或背书关系；VRChat 及相关标识属于各自权利人。

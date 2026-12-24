# 地雷版开发说明

## 功能对应的代码

旧版提交指 [VRCX-jirai](https://github.com/FuLuTang/VRCX-jirai) 里的实现，方便对照。

| 功能                     | 旧版提交           | 主要代码                                                                                                                                                                 |
| ------------------------ | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 双人关系                 | 03bbb72a           | `crates/persistence/src/jirai_pair_copresence.rs`、`src/features/charts/jiraiPairCopresence.ts`、`src/features/charts/components/RelationshipUserPicker.tsx`             |
| 关系时间轴               | 9db97bac           | `crates/persistence/src/feed/jirai_timeline.rs`、`src/features/charts/RelationshipTimelinePageImpl.tsx`、`src/features/charts/jiraiTimelineCache.ts`                     |
| 关系图、手动关系、旧关系 | f66d455c、1d9cd77c | `crates/persistence/src/mutual_graph.rs`、`src/features/charts/mutual-friends/jiraiMutualGraphNames.ts`、`src/components/dialogs/user-dialog/jiraiMutualHistoryNames.ts` |
| 或许是好友               | 392365f0           | `src/features/charts/relationshipRecommendationsAlgorithm.ts`、`crates/application-game/src/activity_events/relationship_recommendations.rs`                             |
| 追踪陌生人               | f66d455c           | `src/state/jiraiTrackedVisibility.ts`、`src/services/jiraiTrackedNonfriendsCoordinator.ts`                                                                               |
| 信息补全                 | dbe0885e           | `src/services/jiraiEnhancedFetchScheduler.ts`、`src/services/enhancedProfileFetchRequest.ts`                                                                             |
| 简介历史                 | 0ed033b9           | `src/components/dialogs/user-dialog/bioHistory.ts`、`crates/persistence/src/realtime/self_status_history.rs`                                                             |
| 灯色分布                 | 137abf6f           | `src/components/dialogs/user-dialog/components/statusDistribution.ts`                                                                                                    |
| 补记上线                 | —                  | `src/services/startupOnlineBackfillExecutor.ts`、`crates/persistence/src/realtime/jirai.rs`                                                                              |
| 拖图上传                 | 055c55b5           | `src/features/tools/useFeedImageDropIntake.ts`                                                                                                                           |
| 自动加入开发者群         | a77c6cf6           | `src/services/jiraiDevGroupAutoJoinService.ts`                                                                                                                           |
| 地雷主题                 | —                  | `src/features/themes/components/JiraiThemePicker.tsx`（社区主题 `jirai-kei-theme`）                                                                                      |
| 更新                     | settings.js        | `crates/outbound-adapters/src/github_release_catalog.rs`、`src-tauri/src/bootstrap/jirai_updater.rs`（直接下载 release 里的安装包，不用签名）                            |

## 没搬过来的旧功能

- 自动跟随好友进房、手动伪造进出房记录：不做。
- 快捷搜索里搜本地保存的简介：不做。
- 批量清理「简介突然被清空」的记录：分不清真改还是异常，不做。
- 多账号同时在线：现在只能切号。设计草案见[多账户进程隔离 RFC](多账户进程隔离-RFC.md)。

## 自己的数据表

数据库版本号跟上游走，地雷版的表在 `ensure_*_tables` 里按需创建，不占上游的迁移号：

- `{用户}_tracked_nonfriends`：追踪名单。成了好友也不删。
- `{用户}_manual_relations_MANUEL`：自己画的关系线。
- `{用户}_mutual_graph_friends_old`、`{用户}_mutual_graph_links_old`：以前的共同好友关系和日期。

关系图相关的表结构见 [mutual-graph-schema.svg](mutual-graph-schema.svg)（由 `mutual-graph-schema.mcd` 用 Mocodo 生成）。

## 跟上游同步

只在 [Map1en/VRCX-0](https://github.com/Map1en/VRCX-0) 打 tag 时合并：正式版合 tag 本身，测试版合 `<tag>^`。依赖版本也跟上游。地雷版代码尽量放在 `jirai*` 开头的独立文件里，少改上游文件。

版本号用发版日期，如 `2026.12.24`（月、日不补零），写在 `src-tauri/tauri.conf.json` 和 `src-tauri/Cargo.toml`。合并上游时这两处保留我们的日期，并把 `src/shared/constants/jirai.ts` 里的上游版本改成刚合并的 tag，「关于」页会显示它。数据库版本号仍跟上游。

发版：在 Actions 里手动运行 Release，生成的是草稿，检查后再发布。安装包名为 `VRCX-0-jirai_<版本>_windows_x86_64_setup.exe`。

## 待办

- [ ] 关系推荐算法直接返回中文。改成返回原因和参数，由界面按语言显示。
- [ ] 两套请求队列各自限流，合并成一套。
- [ ] `PrivacyLock` 靠整页刷新切换，改成直接切状态。
- [ ] 地雷版仓库地址在六处写死，统一成一个常量。
- [ ] 开发者群 ID 写死在代码里，和自动加入逻辑分开。
- [ ] `GameLogProcessor` 里混了地雷版逻辑，挪到独立模块。

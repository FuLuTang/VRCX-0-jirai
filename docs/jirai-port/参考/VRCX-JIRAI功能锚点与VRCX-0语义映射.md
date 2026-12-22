# 地雷版功能与代码映射

旧版提交见[功能对照](../旧版功能清单.md)。以下路径从本仓库根目录算起。

## 关系与图表

- 双人关系：`src/features/charts/components/RelationshipUserPicker.tsx` 负责搜索和 UID 输入。`crates/persistence/src/jirai_pair_copresence.rs` 按两人查询游戏日志，`src/features/charts/jiraiPairCopresence.ts` 结合动态判断本人是否在场。
- 时间轴：`crates/persistence/src/feed/jirai_timeline.rs` 按范围查询。`src/features/charts/RelationshipTimelinePageImpl.tsx` 在缩放停止 250 毫秒后补数据，`jiraiTimelineCache.ts` 按天缓存统计结果。
- 关系图：`crates/persistence/src/mutual_graph.rs` 管理关系数据。`src/features/charts/mutual-friends/jiraiMutualGraphNames.ts` 和 `src/components/dialogs/user-dialog/jiraiMutualHistoryNames.ts` 共用名字查询队列。关系推荐的评分另见 `src/features/charts/relationshipRecommendationsAlgorithm.ts`。

图表页保留 TypeScript 检查，通过生成的命令绑定调用后端，不直接写 `invoke`。

## 资料与账号

- `src/state/jiraiTrackedVisibility.ts` 根据当前账号的好友名单过滤追踪对象。列表、计数和非好友抓取都跳过好友，不因成为好友删除记录。
- `src/services/jiraiEnhancedFetchScheduler.ts` 按账号调度。开关跟随 `preferencesStore`，无需每 10 秒轮询。信息补全面板通过 i18n 显示文案。
- `src/services/enhancedProfileFetchRequest.ts` 从 `ProfileFetchResponse.receipt` 读取简介和状态的更新结果，不给资料或错误对象追加 `$jirai*` 字段。
- `crates/persistence/src/realtime/self_status_history.rs` 查询本人 Bio 时合并 `self_profile_log` 和旧 `feed_bio` 中本人的记录，不把它们写进好友动态。
- `src/services/jiraiDevGroupAutoJoinService.ts` 在会话就绪后检查群组。切号引起的 `CancelledError` 和 `AbortError` 不弹提示。

## 桌面入口

- `src/features/tools/useFeedImageDropIntake.ts` 接收动态页拖入的图片，交给图库处理。
- `src/features/themes/components/JiraiThemePicker.tsx` 通过社区主题服务安装并启用 `jirai-kei-theme`，不随应用打包地雷主题 CSS。
- `crates/outbound-adapters/src/github_release_catalog.rs` 读取地雷版发布信息。更新弹窗在浏览器打开发布页。客户端不使用 Tauri updater 插件，`.github/workflows/release.yml` 不生成更新签名和更新清单。

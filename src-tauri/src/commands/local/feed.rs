#![allow(non_snake_case)]

use crate::error::AppError;
use crate::state::AppState;
use tauri::State;

use vrcx_0_contracts::feed::{
    FeedLatestQueryInput, FeedReadModelOutput, FeedRowOutput, FeedRowsQueryInput,
    FeedSearchQueryInput,
};
use vrcx_0_contracts::jirai::{
    ProfileFeedReconcileInput, ProfileFeedReconcileOutput, SelfBioHistoryInput,
    SelfStatusHistoryInput, StartupOnlineBackfillInput, StartupOnlineBackfillOutput,
};

use crate::commands::blocking::run_blocking;

#[tauri::command(async)]
#[specta::specta]
pub fn app__feed_persistence_set_disabled(
    state: State<'_, AppState>,
    disabled: bool,
) -> Result<(), AppError> {
    state
        .runtime_host()
        .local_data()
        .set_feed_persistence_disabled(disabled)
        .map_err(AppError::from)
}

#[tauri::command]
#[specta::specta]
pub async fn app__avatar_feed_history_cleanup(
    state: State<'_, AppState>,
    cutoff_date: Option<String>,
) -> Result<vrcx_0_application::avatars::AvatarFeedCleanupOutcome, AppError> {
    let local_data = state.runtime_host().local_data().clone();
    tauri::async_runtime::spawn_blocking(move || {
        local_data.cleanup_avatar_feed_history(cutoff_date)
    })
    .await
    .map_err(|error| AppError::Custom(format!("avatar feed cleanup task: {error}")))?
    .map_err(AppError::from)
}

#[tauri::command]
#[specta::specta]
pub async fn app__startup_online_backfill_insert(
    state: State<'_, AppState>,
    input: StartupOnlineBackfillInput,
) -> Result<StartupOnlineBackfillOutput, AppError> {
    let local_data = state.runtime_host().local_data().clone();
    run_blocking("startup online backfill", move || {
        local_data.startup_online_backfill_insert(input)
    })
    .await
}

#[tauri::command]
#[specta::specta]
pub async fn app__profile_feed_reconcile(
    state: State<'_, AppState>,
    input: ProfileFeedReconcileInput,
) -> Result<ProfileFeedReconcileOutput, AppError> {
    let local_data = state.runtime_host().local_data().clone();
    run_blocking("profile feed reconcile", move || {
        local_data.profile_feed_reconcile(input)
    })
    .await
}

#[tauri::command]
#[specta::specta]
pub async fn app__self_status_history_query(
    state: State<'_, AppState>,
    input: SelfStatusHistoryInput,
) -> Result<Vec<FeedRowOutput>, AppError> {
    let local_data = state.runtime_host().local_data().clone();
    tauri::async_runtime::spawn_blocking(move || local_data.self_status_history(input))
        .await
        .map_err(|error| AppError::Custom(format!("self status history query: {error}")))?
        .map_err(AppError::from)
}

#[tauri::command]
#[specta::specta]
pub async fn app__self_bio_history_query(
    state: State<'_, AppState>,
    input: SelfBioHistoryInput,
) -> Result<Vec<FeedRowOutput>, AppError> {
    let local_data = state.runtime_host().local_data().clone();
    tauri::async_runtime::spawn_blocking(move || local_data.self_bio_history(input))
        .await
        .map_err(|error| AppError::Custom(format!("self Bio history query: {error}")))?
        .map_err(AppError::from)
}

#[tauri::command]
#[specta::specta]
pub async fn app__feed_latest_query(
    state: State<'_, AppState>,
    query: FeedLatestQueryInput,
) -> Result<FeedReadModelOutput, AppError> {
    let local_data = state.runtime_host().local_data().clone();
    tauri::async_runtime::spawn_blocking(move || local_data.query_feed_latest(query))
        .await
        .map_err(|error| AppError::Custom(format!("feed latest query task: {error}")))?
        .map_err(AppError::from)
}

#[tauri::command]
#[specta::specta]
pub async fn app__feed_search_query(
    state: State<'_, AppState>,
    query: FeedSearchQueryInput,
) -> Result<FeedReadModelOutput, AppError> {
    let local_data = state.runtime_host().local_data().clone();
    tauri::async_runtime::spawn_blocking(move || local_data.query_feed_search(query))
        .await
        .map_err(|error| AppError::Custom(format!("feed search query task: {error}")))?
        .map_err(AppError::from)
}

#[tauri::command]
#[specta::specta]
pub async fn app__feed_rows_query(
    state: State<'_, AppState>,
    query: FeedRowsQueryInput,
) -> Result<Vec<FeedRowOutput>, AppError> {
    let local_data = state.runtime_host().local_data().clone();
    tauri::async_runtime::spawn_blocking(move || local_data.feed_rows_query(query))
        .await
        .map_err(|error| AppError::Custom(format!("feed rows query task: {error}")))?
        .map_err(AppError::from)
}

#[tauri::command]
#[specta::specta]
pub async fn app__relationship_timeline_range(
    state: State<'_, AppState>,
    user_id: String,
    from: String,
    to: String,
    limit: i64,
    cursor: Option<vrcx_0_contracts::feed::FeedCursorInput>,
) -> Result<Vec<FeedRowOutput>, AppError> {
    let local_data = state.runtime_host().local_data().clone();
    run_blocking("relationship timeline range", move || {
        local_data.relationship_timeline_range(user_id, from, to, limit, cursor)
    })
    .await
}

#[tauri::command]
#[specta::specta]
pub async fn app__relationship_timeline_bounds(
    state: State<'_, AppState>,
    user_id: String,
) -> Result<Vec<Option<String>>, AppError> {
    let local_data = state.runtime_host().local_data().clone();
    run_blocking("relationship timeline bounds", move || {
        local_data.relationship_timeline_bounds(user_id)
    })
    .await
}

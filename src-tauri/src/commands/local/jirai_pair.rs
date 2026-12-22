#![allow(non_snake_case)]

use tauri::State;
use vrcx_0_contracts::jirai::JiraiPairOutput;

use crate::commands::blocking::run_blocking;
use crate::error::AppError;
use crate::state::AppState;

#[tauri::command]
#[specta::specta]
pub async fn app__jirai_pair_copresence(
    state: State<'_, AppState>,
    left_id: String,
    left_name: String,
    right_id: String,
    right_name: String,
    feed_locations: Vec<String>,
) -> Result<JiraiPairOutput, AppError> {
    let local_data = state.runtime_host().local_data().clone();
    run_blocking("pair copresence query", move || {
        local_data.jirai_pair_copresence(left_id, left_name, right_id, right_name, feed_locations)
    })
    .await
}

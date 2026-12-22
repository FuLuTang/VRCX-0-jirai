use std::sync::Arc;
use vrcx_0_application_core::RuntimeOperationStatus;

use serde::Serialize;
use tauri::{Emitter, Manager};
use tauri_plugin_notification::NotificationExt;
use vrcx_0_application::auth::AuthenticatedRuntimePhaseSnapshot;
use vrcx_0_application_core::RuntimeEventSink;
use vrcx_0_application_core::{format_runtime_output_event, RuntimeOutputLevel, RuntimeOutputMode};
use vrcx_0_application_core::{
    BackendRuntimeMode, BackendRuntimePhase, BackendRuntimeTelemetry, BackendRuntimeTelemetryKind,
    RuntimeVrchatAuthFailurePayload,
};
use vrcx_0_application_core::{
    RuntimeTask, RuntimeTaskExecutor, RuntimeTaskHandle, TaskJoinFuture, TokioTaskHandle,
};
use vrcx_0_contracts::RuntimeEventPayload;
use vrcx_0_core::realtime::RealtimeWsStatusPayload;
use vrcx_0_runtime_host_desktop::notification::{DesktopNotificationAction, DesktopNotifier};
use vrcx_0_runtime_host_desktop::RuntimeHostActions;

use crate::state::AppState;

use super::notification::{
    handle_runtime_auth_failure_notification, handle_runtime_auth_failure_recovery,
};

#[derive(Clone)]
struct TauriRuntimeEventSink {
    app_handle: tauri::AppHandle,
}

impl TauriRuntimeEventSink {
    fn new(app_handle: tauri::AppHandle) -> Self {
        Self { app_handle }
    }
}

impl RuntimeEventSink for TauriRuntimeEventSink {
    fn emit(&self, event: &str, payload: serde_json::Value) {
        log_gui_background_runtime_info(&self.app_handle, event, &payload);
        emit_to_main_window_if_visible(&self.app_handle, event, payload);
    }
}

#[derive(Clone)]
pub(super) struct TauriDesktopNotifier {
    app_handle: tauri::AppHandle,
}

impl TauriDesktopNotifier {
    pub(super) fn new(app_handle: tauri::AppHandle) -> Self {
        Self { app_handle }
    }
}

impl DesktopNotifier for TauriDesktopNotifier {
    fn show(
        &self,
        title: &str,
        body: Option<&str>,
        image: Option<&str>,
        play_sound: bool,
        attention: bool,
        action: Option<&DesktopNotificationAction>,
    ) -> Result<(), String> {
        if attention {
            if let Some(window) = self.app_handle.get_webview_window("main") {
                if let Err(error) =
                    window.request_user_attention(Some(tauri::UserAttentionType::Informational))
                {
                    tracing::debug!("[Desktop] taskbar flash failed: {error}");
                }
            }
        }

        #[cfg(windows)]
        if let Some(action) = action {
            return show_actionable_windows_notification(
                &self.app_handle,
                title,
                body,
                image,
                play_sound,
                attention,
                action.clone(),
            );
        }

        #[cfg(not(windows))]
        let _ = action;
        let mut notification = self.app_handle.notification().builder();
        notification = notification.title(title);
        if let Some(body) = body {
            notification = notification.body(body);
        }
        if let Some(icon) = image.filter(|value| !value.trim().is_empty()) {
            notification = notification.icon(icon);
        }
        if play_sound {
            use crate::commands::host::window::{
                default_desktop_notification_sound, queue_ready_notification_sound,
            };
            notification = notification.sound(if attention {
                queue_ready_notification_sound()
            } else {
                default_desktop_notification_sound()
            });
        }
        notification
            .show()
            .map_err(|error| format!("notification: {error}"))
    }
}

#[cfg(windows)]
fn show_actionable_windows_notification(
    app: &tauri::AppHandle,
    title: &str,
    body: Option<&str>,
    image: Option<&str>,
    play_sound: bool,
    attention: bool,
    action: DesktopNotificationAction,
) -> Result<(), String> {
    use tauri_winrt_notification::{IconCrop, Sound, Toast};

    let app_id = windows_notification_app_id(app)?;
    let app_handle = app.clone();
    let mut notification = Toast::new(&app_id)
        .title(title)
        .sound(play_sound.then_some(if attention {
            Sound::Reminder
        } else {
            Sound::Default
        }))
        .on_activated(move |_| {
            crate::desktop_notification_activation::queue_desktop_notification_activation(
                &app_handle,
                action.clone(),
            );
            Ok(())
        });
    if let Some(body) = body {
        notification = notification.text2(body);
    }
    if let Some(image) = image.filter(|value| !value.trim().is_empty()) {
        notification = notification.icon(std::path::Path::new(image), IconCrop::Circular, "");
    }
    notification
        .show()
        .map_err(|error| format!("notification: {error}"))
}

#[cfg(windows)]
fn windows_notification_app_id(app: &tauri::AppHandle) -> Result<String, String> {
    use tauri_winrt_notification::Toast;

    let executable = tauri::utils::platform::current_exe()
        .map_err(|error| format!("notification executable: {error}"))?;
    let executable_directory = executable
        .parent()
        .ok_or_else(|| "notification executable directory is unavailable".to_string())?
        .display()
        .to_string()
        .to_ascii_lowercase();
    if executable_directory.ends_with("\\target\\debug")
        || executable_directory.ends_with("\\target\\release")
    {
        return Ok(Toast::POWERSHELL_APP_ID.to_string());
    }
    Ok(app.config().identifier.clone())
}

fn emit_to_main_window_if_visible<S>(app_handle: &tauri::AppHandle, event: &str, payload: S) -> bool
where
    S: Serialize + Clone,
{
    if is_gui_background_runtime_hidden(app_handle) {
        return false;
    }
    let Some(window) = app_handle.get_webview_window("main") else {
        return false;
    };
    if window.is_visible().is_err() {
        return false;
    }
    match window.emit(event, payload) {
        Ok(()) => true,
        Err(error) => {
            tracing::debug!(error = %error, event, "skipped frontend event emit");
            false
        }
    }
}

fn is_gui_background_runtime_hidden(app_handle: &tauri::AppHandle) -> bool {
    let Some(state) = app_handle.try_state::<AppState>() else {
        return false;
    };
    let snapshot = state.runtime_host().backend_runtime_snapshot();
    snapshot.mode == BackendRuntimeMode::Background
        && snapshot.phase == BackendRuntimePhase::Running
}

fn log_gui_background_runtime_info(
    app_handle: &tauri::AppHandle,
    event: &str,
    payload: &serde_json::Value,
) {
    if event == RealtimeWsStatusPayload::EVENT_NAME {
        let Some(state) = app_handle.try_state::<AppState>() else {
            return;
        };
        let snapshot = state.runtime_host().backend_runtime_snapshot();
        if snapshot.mode != BackendRuntimeMode::Background
            || snapshot.phase != BackendRuntimePhase::Running
        {
            return;
        }
        log_runtime_output_event(RuntimeOutputMode::Background, event, payload);
        return;
    }

    if event != BackendRuntimeTelemetry::EVENT_NAME {
        return;
    }
    let Some(telemetry) = serde_json::from_value::<BackendRuntimeTelemetry>(payload.clone()).ok()
    else {
        return;
    };

    if telemetry.kind == BackendRuntimeTelemetryKind::RuntimeStopped {
        if telemetry.snapshot.mode == BackendRuntimeMode::Background {
            log_runtime_output_event(RuntimeOutputMode::Background, event, payload);
        }
        return;
    }
    let Some(state) = app_handle.try_state::<AppState>() else {
        return;
    };
    let current_snapshot = state.runtime_host().backend_runtime_snapshot();
    if current_snapshot.mode != BackendRuntimeMode::Background
        || !matches!(
            current_snapshot.phase,
            BackendRuntimePhase::Starting
                | BackendRuntimePhase::Authenticating
                | BackendRuntimePhase::Running
        )
    {
        return;
    }
    if telemetry.snapshot.mode != BackendRuntimeMode::Background
        || !is_background_runtime_info_phase(telemetry.snapshot.phase)
    {
        return;
    }

    log_runtime_output_event(RuntimeOutputMode::Background, event, payload);
}

fn is_background_runtime_info_phase(phase: BackendRuntimePhase) -> bool {
    matches!(
        phase,
        BackendRuntimePhase::Starting
            | BackendRuntimePhase::Authenticating
            | BackendRuntimePhase::Running
    )
}

fn log_runtime_output_event(mode: RuntimeOutputMode, event: &str, payload: &serde_json::Value) {
    let Some(line) = format_runtime_output_event(mode, event, payload) else {
        return;
    };
    match line.level {
        RuntimeOutputLevel::Info => tracing::info!("{}", line.message),
        RuntimeOutputLevel::Warn => tracing::warn!("{}", line.message),
        RuntimeOutputLevel::Error => tracing::error!("{}", line.message),
    }
}

#[derive(Clone)]
struct TauriRuntimeHostActions {
    app_handle: tauri::AppHandle,
}

impl TauriRuntimeHostActions {
    fn new(app_handle: tauri::AppHandle) -> Self {
        Self { app_handle }
    }
}

impl RuntimeHostActions for TauriRuntimeHostActions {
    fn focus_main_window(&self) {
        if let Some(window) = self.app_handle.get_webview_window("main") {
            let _ = window.set_focus();
        }
    }

    fn set_tray_icon_notification(&self, notify: bool) {
        crate::commands::host::window::set_tray_icon_notification(&self.app_handle, notify);
    }

    fn vrchat_auth_failed(&self, failure: &RuntimeVrchatAuthFailurePayload) {
        handle_runtime_auth_failure_recovery(&self.app_handle, failure);
        handle_runtime_auth_failure_notification(&self.app_handle, failure);
    }

    fn refresh_tray_menu(&self) {
        if let Some(state) = self.app_handle.try_state::<AppState>() {
            if let Err(error) = super::refresh_tray_menu(&self.app_handle, &state) {
                tracing::warn!(error = %error, "failed to refresh tray menu");
            }
        }
    }

    #[cfg(windows)]
    fn open_activity_target(&self, action: DesktopNotificationAction) {
        crate::desktop_notification_activation::queue_desktop_notification_activation(
            &self.app_handle,
            action,
        );
    }
}

#[derive(Clone)]
pub(super) struct TauriRuntimeTaskExecutor;

fn block_on_task_join(future: TaskJoinFuture<'_>) -> Option<bool> {
    block_on_runtime_task(future)
}

pub(crate) fn block_on_runtime_task<F>(future: F) -> Option<F::Output>
where
    F: std::future::Future,
{
    match tokio::runtime::Handle::try_current() {
        Ok(handle) if handle.runtime_flavor() == tokio::runtime::RuntimeFlavor::MultiThread => {
            Some(tokio::task::block_in_place(|| handle.block_on(future)))
        }
        Ok(_) => None,
        Err(_) => Some(tauri::async_runtime::block_on(future)),
    }
}

impl RuntimeTaskExecutor for TauriRuntimeTaskExecutor {
    fn spawn(&self, task: RuntimeTask) -> Box<dyn RuntimeTaskHandle> {
        Box::new(TokioTaskHandle::new(
            tauri::async_runtime::handle().inner().spawn(task),
            block_on_task_join,
        ))
    }
}

pub(super) fn observe_tray_realtime_phase(app: &tauri::AppHandle, state: &AppState) {
    let tray_app = app.clone();
    state
        .runtime_host()
        .add_authenticated_runtime_phase_observer(Arc::new(
            move |snapshot: &AuthenticatedRuntimePhaseSnapshot| {
                crate::commands::host::window::set_tray_realtime_interrupted(
                    &tray_app,
                    snapshot.realtime_interrupted(),
                );
            },
        ));
}

pub(super) fn start_host_services(app: &tauri::AppHandle, state: &AppState) {
    state
        .runtime_host()
        .set_runtime_event_sink(TauriRuntimeEventSink::new(app.clone()));
    state
        .runtime_host()
        .set_runtime_host_actions(TauriRuntimeHostActions::new(app.clone()));
    state.runtime_host().start_telemetry_runtime();
    state.runtime_host().start_data_services();
    state.runtime_host().start_game_services();
    state.runtime_host().start_desktop_services();
}

pub(super) fn start_mcp_server_if_enabled(app: &tauri::AppHandle) {
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let Some(state) = app.try_state::<AppState>() else {
            return;
        };
        match state.mcp_controller().start_from_config().await {
            Ok(status) => {
                if matches!(status.state, vrcx_0_mcp::McpServerState::Running) {
                    state.runtime_host().record_sync(
                        "mcpServer",
                        RuntimeOperationStatus::Running,
                        format!(
                            "MCP server listening on port {}.",
                            status.port.unwrap_or_default()
                        ),
                        0,
                    );
                }
            }
            Err(error) => {
                state
                    .runtime_host()
                    .record_sync_failure("mcpServer", error.to_string());
            }
        }
    });
}

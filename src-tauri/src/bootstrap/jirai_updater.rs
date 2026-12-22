use std::process::Command;
use std::time::Duration;

use async_trait::async_trait;
use semver::Version;
use tempfile::TempDir;
use tokio::io::AsyncWriteExt;
use vrcx_0_application_core::{
    Error, Result, UpdaterCheckRequest, UpdaterDownloadOutcome, UpdaterDownloadProgress,
    UpdaterInstallHandle, UpdaterMetadata, UpdaterPort, UpdaterProgressCallback,
};
use vrcx_0_core::proxy::with_remote_dns;

// Keep the unused upstream adapter type-checked against the same port contract.
const _: fn(tauri::AppHandle) -> super::adapters::TauriUpdaterPort =
    super::adapters::TauriUpdaterPort::new;

pub(super) struct JiraiUpdaterPort {
    app: tauri::AppHandle,
}

impl JiraiUpdaterPort {
    pub(super) fn new(app: tauri::AppHandle) -> Self {
        Self { app }
    }
}

fn network_error(error: reqwest::Error) -> Error {
    Error::Custom(error.without_url().to_string())
}

fn metadata(request: &UpdaterCheckRequest) -> Result<UpdaterMetadata> {
    let invalid = || Error::Custom("Invalid Windows update asset.".into());
    let current = Version::parse(&request.current_version).map_err(|_| invalid())?;
    let version = Version::parse(&request.expected_version).map_err(|_| invalid())?;
    let url = reqwest::Url::parse(&request.manifest_url).map_err(|_| invalid())?;
    let suffix = format!("/VRCX-0_{version}_windows_x86_64_setup.exe");
    if !cfg!(all(windows, target_arch = "x86_64"))
        || request.target != "windows-x86_64-stable"
        || (!request.allow_downgrades && version <= current)
        || url.scheme() != "https"
        || url.host_str() != Some("github.com")
        || !url.path().contains("/releases/download/")
        || !url.path().ends_with(&suffix)
    {
        return Err(invalid());
    }
    Ok(UpdaterMetadata {
        current_version: request.current_version.clone(),
        version: request.expected_version.clone(),
        date: None,
        body: None,
    })
}

#[async_trait]
impl UpdaterPort for JiraiUpdaterPort {
    async fn check(&self, request: UpdaterCheckRequest) -> Result<Option<UpdaterMetadata>> {
        metadata(&request).map(Some)
    }

    async fn download(
        &self,
        request: UpdaterCheckRequest,
        on_progress: UpdaterProgressCallback,
    ) -> Result<UpdaterDownloadOutcome> {
        let metadata = metadata(&request)?;
        let mut client = reqwest::Client::builder()
            .https_only(true)
            .connect_timeout(Duration::from_secs(15))
            .read_timeout(Duration::from_secs(30));
        if let Some(proxy) = request.proxy {
            let proxy =
                reqwest::Proxy::all(with_remote_dns(&proxy).as_ref()).map_err(network_error)?;
            client = client.proxy(proxy);
        }
        let mut response = client
            .build()
            .map_err(network_error)?
            .get(request.manifest_url)
            .send()
            .await
            .and_then(reqwest::Response::error_for_status)
            .map_err(network_error)?;
        let content_length = response.content_length();
        let installer = tempfile::tempdir().map_err(Error::Io)?;
        let mut file = tokio::fs::File::create_new(installer.path().join("setup.exe"))
            .await
            .map_err(Error::Io)?;
        on_progress(UpdaterDownloadProgress::Started { content_length });
        let mut received = 0;
        while let Some(chunk) = response.chunk().await.map_err(network_error)? {
            received += chunk.len() as u64;
            if content_length.is_some_and(|size| received > size) {
                return Err(Error::Custom("Installer exceeds expected size.".into()));
            }
            file.write_all(&chunk).await.map_err(Error::Io)?;
            on_progress(UpdaterDownloadProgress::Progress {
                chunk_length: chunk.len(),
            });
        }
        file.flush().await.map_err(Error::Io)?;
        drop(file);
        if received == 0 || content_length.is_some_and(|size| received != size) {
            return Err(Error::Custom("Incomplete installer download.".into()));
        }
        on_progress(UpdaterDownloadProgress::Finished);
        Ok(UpdaterDownloadOutcome {
            metadata,
            handle: UpdaterInstallHandle(Box::new(installer)),
        })
    }

    async fn install(&self, handle: UpdaterInstallHandle) -> Result<()> {
        let installer = handle
            .0
            .downcast::<TempDir>()
            .map_err(|_| Error::Custom("Invalid installer handle.".into()))?;
        let _child = Command::new(installer.keep().join("setup.exe"))
            .args(["/P", "/UPDATE", "/R"])
            .spawn()
            .map_err(Error::Io)?;
        self.app.exit(0);
        Ok(())
    }
}

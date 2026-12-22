use std::process::Command;
use std::time::Duration;

use async_trait::async_trait;
use semver::Version;
use sha2::{Digest, Sha256};
use tempfile::TempDir;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use vrcx_0_application_core::{
    Error, Result, UpdaterCheckRequest, UpdaterDownloadOutcome, UpdaterDownloadProgress,
    UpdaterInstallHandle, UpdaterMetadata, UpdaterPort, UpdaterProgressCallback,
};
use vrcx_0_core::proxy::with_remote_dns;

pub(super) struct JiraiUpdaterPort {
    app: tauri::AppHandle,
}

impl JiraiUpdaterPort {
    pub(super) fn new(app: tauri::AppHandle) -> Self {
        Self { app }
    }
}

struct Installer {
    dir: TempDir,
    digest: String,
    size: Option<u64>,
}

impl Installer {
    fn path(&self) -> std::path::PathBuf {
        self.dir.path().join("setup.exe")
    }

    async fn verify(&self) -> Result<std::fs::File> {
        let mut options = std::fs::File::options();
        options.read(true);
        // Keep the verified file locked against writes and deletion through CreateProcess.
        #[cfg(windows)]
        std::os::windows::fs::OpenOptionsExt::share_mode(&mut options, 1);
        let mut file = tokio::fs::File::from_std(options.open(self.path()).map_err(Error::Io)?);
        let mut hash = Sha256::new();
        let mut buf = vec![0; 65536];
        let mut size = 0;
        loop {
            let count = file.read(&mut buf).await.map_err(Error::Io)?;
            if count == 0 {
                break;
            }
            hash.update(&buf[..count]);
            size += count as u64;
        }
        let actual = format!("sha256:{:x}", hash.finalize());
        if size == 0
            || self.size.is_some_and(|expected| size != expected)
            || !self.digest.eq_ignore_ascii_case(&actual)
        {
            return Err(Error::Custom("Installer integrity check failed.".into()));
        }
        Ok(file.into_std().await)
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
        let digest = request
            .digest
            .ok_or_else(|| Error::Custom("Missing installer digest.".into()))?;
        let mut client = reqwest::Client::builder()
            .https_only(true)
            .connect_timeout(Duration::from_secs(15))
            .read_timeout(Duration::from_secs(30));
        if let Some(proxy) = request.proxy {
            let proxy = reqwest::Proxy::all(with_remote_dns(&proxy).as_ref())
                .map_err(network_error)?;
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
        let content_length = request.size.or_else(|| response.content_length());
        let installer = Installer {
            dir: tempfile::tempdir().map_err(Error::Io)?,
            digest,
            size: content_length,
        };
        let mut file = tokio::fs::File::create_new(installer.path())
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
        installer.verify().await?;
        on_progress(UpdaterDownloadProgress::Finished);
        Ok(UpdaterDownloadOutcome {
            metadata,
            handle: UpdaterInstallHandle(Box::new(installer)),
        })
    }

    async fn install(&self, handle: UpdaterInstallHandle) -> Result<()> {
        let installer = handle
            .0
            .downcast::<Installer>()
            .map_err(|_| Error::Custom("Invalid installer handle.".into()))?;
        // Automatic downloads can sit pending until the user confirms.
        let _verified = installer.verify().await?;
        let _child = Command::new(installer.path())
            .args(["/P", "/UPDATE", "/R"])
            .spawn()
            .map_err(Error::Io)?;
        self.app.exit(0);
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn rejects_truncated_and_replaced_installers() {
        let installer = Installer {
            dir: tempfile::tempdir().unwrap(),
            digest: format!("sha256:{:x}", Sha256::digest(b"abc")),
            size: Some(3),
        };
        std::fs::write(installer.path(), b"abc").unwrap();
        installer.verify().await.unwrap();
        std::fs::write(installer.path(), b"xyz").unwrap();
        assert!(installer.verify().await.is_err());
        std::fs::write(installer.path(), b"ab").unwrap();
        assert!(installer.verify().await.is_err());
    }
}

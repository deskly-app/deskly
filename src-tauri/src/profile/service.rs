use base64::Engine;
use chrono::Utc;
use tauri::{AppHandle, State};

use crate::auth::store::AuthStore;
use crate::core::client::factory::VtopRequestFactory;
use crate::core::client::template::VtopQueryTemplate;
use crate::core::error::BackendError;
use crate::profile::parser::parse_student_profile;
use crate::profile::types::{ProfileImageResponse, ProfileResponse};

pub struct ProfileService;

fn detect_image_mime(bytes: &[u8]) -> &'static str {
    if bytes.starts_with(&[0x89, 0x50, 0x4E, 0x47]) {
        "image/png"
    } else if bytes.starts_with(b"GIF8") {
        "image/gif"
    } else if bytes.len() >= 12 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WEBP" {
        "image/webp"
    } else {
        "image/jpeg"
    }
}

impl ProfileService {
    pub async fn get_student_profile(
        app: &AppHandle,
        store: &State<'_, AuthStore>,
    ) -> Result<ProfileResponse, BackendError> {
        let parsed = VtopQueryTemplate::execute_query(
            app,
            store,
            |tokens| {
                let nocache = format!("@{}", Utc::now().timestamp_millis());
                VtopRequestFactory::create_form_request(
                    "/vtop/studentsRecord/StudentProfileAllView",
                    vec![
                        ("verifyMenu", "true".to_string()),
                        ("nocache", nocache),
                    ],
                    tokens,
                )
            },
            |html| parse_student_profile(html),
        )
        .await?;

        Ok(ProfileResponse {
            success: true,
            data: Some(parsed),
            error: None,
        })
    }

    pub async fn get_student_image(
        app: &AppHandle,
        store: &State<'_, AuthStore>,
        register_number: Option<String>,
    ) -> Result<ProfileImageResponse, BackendError> {
        let requested_id = register_number
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());

        let (_filename, bytes) = VtopQueryTemplate::execute_download(app, store, move |tokens| {
            let target_id = requested_id
                .as_deref()
                .unwrap_or(tokens.authorized_id.as_str());
            let encoded_id = urlencoding::encode(target_id);
            let endpoint = format!("/vtop/users/image/?id={encoded_id}");
            VtopRequestFactory::create_get_binary_request(&endpoint, tokens, "profile.jpg")
        })
        .await?;

        if bytes.is_empty() {
            return Err(BackendError::ParseError(
                "Received empty image response from VTOP".to_string(),
            ));
        }

        let mime = detect_image_mime(&bytes);
        let b64 = base64::engine::general_purpose::STANDARD.encode(&bytes);
        let data_url = format!("data:{mime};base64,{b64}");

        Ok(ProfileImageResponse {
            success: true,
            data_url: Some(data_url),
            error: None,
        })
    }
}

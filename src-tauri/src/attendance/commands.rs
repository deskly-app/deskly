use tauri::{AppHandle, State};

use crate::attendance::service::AttendanceService;
use crate::attendance::types::{AttendanceDetailResponse, AttendanceResponse, SemestersResponse};
use crate::auth::store::AuthStore;

#[tauri::command]
pub async fn attendance_get_current(
    app: AppHandle,
    store: State<'_, AuthStore>,
) -> Result<AttendanceResponse, String> {
    AttendanceService::get_current(&app, &store)
        .await
        .map_err(Into::into)
}

#[tauri::command]
pub async fn attendance_get_detail(
    app: AppHandle,
    class_id: String,
    slot_name: String,
    course_id: Option<String>,
    course_type: Option<String>,
    semester_id: Option<String>,
    store: State<'_, AuthStore>,
) -> Result<AttendanceDetailResponse, String> {
    AttendanceService::get_detail(
        &app,
        &store,
        class_id,
        slot_name,
        course_id,
        course_type,
        semester_id,
    )
    .await
    .map_err(Into::into)
}

#[tauri::command]
pub async fn attendance_get_semesters(
    app: AppHandle,
    store: State<'_, AuthStore>,
) -> Result<SemestersResponse, String> {
    AttendanceService::get_semesters(&app, &store)
        .await
        .map_err(Into::into)
}

#[tauri::command]
pub fn attendance_sync_widget(
    app: AppHandle,
    records: Vec<crate::attendance::types::AttendanceRecord>,
    od_hours: Option<i32>,
) -> Result<(), String> {
    crate::attendance::widget::sync_attendance_widget(&app, &records, od_hours);
    Ok(())
}

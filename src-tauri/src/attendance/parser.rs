use scraper::{Html, Selector};

use super::types::{AttendanceDetailRecord, AttendanceRecord, Faculty, Semester};

fn clean_text(raw: &str) -> String {
    raw.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn cell_text(cells: &[scraper::ElementRef<'_>], index: usize) -> String {
    cells
        .get(index)
        .map(|c| clean_text(&c.text().collect::<String>()))
        .unwrap_or_default()
}

fn parse_i32(value: &str) -> i32 {
    value.trim().parse::<i32>().unwrap_or(0)
}

fn parse_f64(value: &str) -> f64 {
    value
        .trim()
        .trim_end_matches('%')
        .trim()
        .parse::<f64>()
        .unwrap_or(0.0)
}

fn extract_quoted_args(call_expr: &str) -> Vec<String> {
    let mut args = Vec::new();
    let mut current = String::new();
    let mut quote_char: Option<char> = None;

    for ch in call_expr.chars() {
        match quote_char {
            Some(q) if ch == q => {
                args.push(current.trim().to_string());
                current.clear();
                quote_char = None;
            }
            Some(_) => current.push(ch),
            None if ch == '\'' || ch == '"' => {
                quote_char = Some(ch);
            }
            None => {}
        }
    }
    args
}

fn extract_detail_args(raw_html: &str) -> (String, String) {
    // New VTOP format: callStudentAttendanceDetailDisplay('CH20262705','24BCE1454','CH_BCSE301L_00100','TH')
    if let Some(start) = raw_html.find("callStudentAttendanceDetailDisplay(") {
        let rest = &raw_html[start + "callStudentAttendanceDetailDisplay(".len()..];
        if let Some(end_paren) = rest.find(')') {
            let args = extract_quoted_args(&rest[..end_paren]);
            let course_id = args.get(2).cloned().unwrap_or_default();
            let course_type = args.get(3).cloned().unwrap_or_default();
            return (course_id, course_type);
        }
    }

    // Legacy VTOP format: processViewAttendanceDetail('classId', 'slotName')
    let needle = "processViewAttendanceDetail(";
    if let Some(start) = raw_html.find(needle) {
        let rest = &raw_html[start + needle.len()..];
        if let Some(end_paren) = rest.find(')') {
            let args = extract_quoted_args(&rest[..end_paren]);
            let first = args.first().cloned().unwrap_or_default();
            let second = args.get(1).cloned().unwrap_or_default();
            return (first, second);
        }
    }
    (String::new(), String::new())
}

fn parse_course_detail(raw: &str) -> (String, String, String) {
    let parts: Vec<&str> = raw.split(" - ").map(str::trim).filter(|s| !s.is_empty()).collect();
    match parts.len() {
        0 => (String::new(), String::new(), String::new()),
        1 => (parts[0].to_string(), String::new(), String::new()),
        2 => (parts[0].to_string(), parts[1].to_string(), String::new()),
        _ => (
            parts[0].to_string(),
            parts[1..parts.len() - 1].join(" - "),
            parts[parts.len() - 1].to_string(),
        ),
    }
}

fn parse_class_detail(raw: &str) -> (String, String) {
    let parts: Vec<&str> = raw.split(" - ").map(str::trim).filter(|s| !s.is_empty()).collect();
    let class_id = parts.first().cloned().unwrap_or_default().to_string();
    let slot = parts.get(1).cloned().unwrap_or_default().to_string();
    (class_id, slot)
}

fn parse_faculty_detail(raw: &str) -> Faculty {
    let parts: Vec<&str> = raw.split(" - ").map(str::trim).filter(|s| !s.is_empty()).collect();
    Faculty {
        id: String::new(),
        name: parts.first().cloned().unwrap_or_default().to_string(),
        school: parts.get(1).cloned().unwrap_or_default().to_string(),
    }
}

fn map_course_type_to_code(course_type: &str) -> String {
    let normalized = course_type.trim().to_lowercase();
    match normalized.as_str() {
        "lab only" | "lo" => "LO".to_string(),
        "embedded theory" | "eth" => "ETH".to_string(),
        "embedded lab" | "ela" => "ELA".to_string(),
        "theory only" | "th" => "TH".to_string(),
        "soft skill" | "ss" => "SS".to_string(),
        "project" | "pjt" => "PJT".to_string(),
        _ => {
            let upper = course_type.trim().to_uppercase();
            if upper.len() <= 4 && upper.chars().all(|c| c.is_ascii_alphanumeric()) {
                upper
            } else {
                String::new()
            }
        }
    }
}

pub fn extract_semesters_from_html(html: &str) -> Result<Vec<Semester>, String> {
    let document = Html::parse_document(html);
    let option_selector = Selector::parse("select#semesterSubId option")
        .map_err(|_| "Invalid selector for semester options".to_string())?;

    let mut semesters = Vec::new();
    for option in document.select(&option_selector) {
        let id = option
            .value()
            .attr("value")
            .unwrap_or("")
            .trim()
            .to_string();
        let name = clean_text(&option.text().collect::<String>());
        if !id.is_empty() {
            semesters.push(Semester { id, name });
        }
    }

    if semesters.is_empty() {
        return Err("No semester options found in VTOP response".to_string());
    }

    Ok(semesters)
}

pub fn parse_attendance(html: &str) -> Result<Vec<AttendanceRecord>, String> {
    let document = Html::parse_document(html);
    let tbody_row_selector = Selector::parse("#AttendanceDetailDataTable tbody tr, #getStudentDetails table tbody tr")
        .map_err(|_| "Invalid selector for attendance tbody rows".to_string())?;
    let fallback_row_selector = Selector::parse("#getStudentDetails table tr")
        .map_err(|_| "Invalid selector for attendance rows".to_string())?;
    let cell_selector =
        Selector::parse("td").map_err(|_| "Invalid selector for attendance cells".to_string())?;
    let p_selector =
        Selector::parse("p").map_err(|_| "Invalid selector for faculty paragraphs".to_string())?;
    let a_selector =
        Selector::parse("a[onclick]").map_err(|_| "Invalid selector for detail link".to_string())?;

    let tbody_rows: Vec<_> = document.select(&tbody_row_selector).collect();
    let rows = if !tbody_rows.is_empty() {
        tbody_rows
    } else {
        document.select(&fallback_row_selector).collect()
    };

    let mut records = Vec::new();
    for row in rows {
        let cells: Vec<_> = row.select(&cell_selector).collect();

        if cells.len() >= 14 {
            // Legacy 14-column VTOP layout
            let faculty_ps: Vec<_> = cells[5].select(&p_selector).collect();
            let faculty = Faculty {
                id: faculty_ps
                    .first()
                    .map(|x| clean_text(&x.text().collect::<String>()))
                    .unwrap_or_default(),
                name: faculty_ps
                    .get(1)
                    .map(|x| clean_text(&x.text().collect::<String>()))
                    .unwrap_or_default(),
                school: faculty_ps
                    .get(2)
                    .map(|x| clean_text(&x.text().collect::<String>()))
                    .unwrap_or_default(),
            };

            let view_html = cells[13].inner_html();
            let (class_id, arg_course_type) = extract_detail_args(&view_html);
            let course_type_str = cell_text(&cells, 3);
            let resolved_course_type_code = if !arg_course_type.is_empty() {
                arg_course_type
            } else {
                map_course_type_to_code(&course_type_str)
            };

            records.push(AttendanceRecord {
                sl_no: parse_i32(&cell_text(&cells, 0)),
                course_code: cell_text(&cells, 1),
                course_title: cell_text(&cells, 2),
                course_type: course_type_str,
                slot: cell_text(&cells, 4),
                faculty,
                attendance_type: cell_text(&cells, 6),
                attended_classes: parse_i32(&cell_text(&cells, 9)),
                total_classes: parse_i32(&cell_text(&cells, 10)),
                attendance_percentage: parse_f64(&cell_text(&cells, 11)),
                status: cell_text(&cells, 12),
                course_id: (!class_id.is_empty()).then_some(class_id.clone()),
                course_type_code: (!resolved_course_type_code.is_empty())
                    .then_some(resolved_course_type_code),
                class_id,
            });
        } else if cells.len() >= 10 {
            // New 10-column VTOP #AttendanceDetailDataTable layout
            let sl_text = cell_text(&cells, 0);
            if sl_text.eq_ignore_ascii_case("sl.no.") {
                continue;
            }

            let class_group = cell_text(&cells, 1);
            let (course_code, course_title, course_type) =
                parse_course_detail(&cell_text(&cells, 2));
            let (class_id, slot) = parse_class_detail(&cell_text(&cells, 3));
            let faculty = parse_faculty_detail(&cell_text(&cells, 4));
            let attended_classes = parse_i32(&cell_text(&cells, 5));
            let total_classes = parse_i32(&cell_text(&cells, 6));
            let attendance_percentage = parse_f64(&cell_text(&cells, 7));
            let status = cell_text(&cells, 8);

            let onclick_str = cells[9]
                .select(&a_selector)
                .next()
                .and_then(|a| a.value().attr("onclick"))
                .unwrap_or("");
            let (extracted_course_id, extracted_course_type) = extract_detail_args(onclick_str);
            let resolved_course_type_code = if !extracted_course_type.is_empty() {
                extracted_course_type
            } else {
                map_course_type_to_code(&course_type)
            };

            records.push(AttendanceRecord {
                sl_no: parse_i32(&sl_text),
                class_id: if !class_id.is_empty() {
                    class_id
                } else {
                    extracted_course_id.clone()
                },
                course_id: (!extracted_course_id.is_empty()).then_some(extracted_course_id),
                course_type_code: (!resolved_course_type_code.is_empty())
                    .then_some(resolved_course_type_code),
                course_code,
                course_title,
                course_type,
                slot,
                faculty,
                attendance_type: class_group,
                attended_classes,
                total_classes,
                attendance_percentage,
                status,
            });
        }
    }

    Ok(records)
}

pub fn parse_attendance_details(html: &str) -> Result<Vec<AttendanceDetailRecord>, String> {
    let document = Html::parse_document(html);
    let detail_tbody_selector = Selector::parse("#StudentAttendanceDetailDataTable tbody tr")
        .map_err(|_| "Invalid selector for attendance detail table".to_string())?;
    let fallback_row_selector = Selector::parse("table tr")
        .map_err(|_| "Invalid selector for attendance detail rows".to_string())?;
    let cell_selector = Selector::parse("td")
        .map_err(|_| "Invalid selector for attendance detail cells".to_string())?;

    let detail_rows: Vec<_> = document.select(&detail_tbody_selector).collect();
    let rows_iter: Vec<_> = if !detail_rows.is_empty() {
        detail_rows
    } else {
        document.select(&fallback_row_selector).skip(1).collect()
    };

    let mut records = Vec::new();
    for row in rows_iter {
        let cells: Vec<_> = row.select(&cell_selector).collect();
        if cells.len() < 5 {
            continue;
        }

        let serial_text = cell_text(&cells, 0);
        if serial_text.eq_ignore_ascii_case("sl.no.") {
            continue;
        }

        records.push(AttendanceDetailRecord {
            serial_no: parse_i32(&serial_text),
            date: cell_text(&cells, 1),
            slot: cell_text(&cells, 2),
            day_and_time: cell_text(&cells, 3),
            status: cell_text(&cells, 4),
        });
    }

    Ok(records)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_extract_detail_args() {
        let html_two_args = r#"<button onclick="processViewAttendanceDetail('CH_BCSE301P_00100', 'LO')">View</button>"#;
        assert_eq!(
            extract_detail_args(html_two_args),
            ("CH_BCSE301P_00100".to_string(), "LO".to_string())
        );

        let html_one_arg = r#"<a onclick="processViewAttendanceDetail('CH2026270501989')">View</a>"#;
        assert_eq!(
            extract_detail_args(html_one_arg),
            ("CH2026270501989".to_string(), String::new())
        );

        let html_new = r#"javascript: callStudentAttendanceDetailDisplay('CH20262705','24BCE1454','CH_BCSE301L_00100','TH');"#;
        assert_eq!(
            extract_detail_args(html_new),
            ("CH_BCSE301L_00100".to_string(), "TH".to_string())
        );
    }

    #[test]
    fn test_parse_attendance_new_10_col_table() {
        let html = r#"
        <div class="form-group" id="getStudentDetails">
            <table id="AttendanceDetailDataTable" class="table table-bordered table-hover responsive">
                <thead>
                    <tr><td>Sl.No.</td><td>Class Group</td><td>Course Detail</td><td>Class Detail</td><td>Faculty Detail</td><td>Attended</td><td>Total</td><td>Pct</td><td>Debar</td><td>Detail</td></tr>
                </thead>
                <tbody>
                    <tr>
                        <td><span>1</span></td>
                        <td><span>General (Semester)</span></td>
                        <td><span>BCSE301L - Software Engineering - Theory Only</span></td>
                        <td><span>CH2026270501977 - A1+TA1 - AB3-405</span></td>
                        <td><span>PRAKASH B - SCOPE</span></td>
                        <td><span>3</span></td>
                        <td><span>6</span></td>
                        <td><span><span style="color: red;">50%</span></span></td>
                        <td><span>-</span></td>
                        <td><a onclick="javascript: callStudentAttendanceDetailDisplay(&#39;CH20262705&#39;,&#39;24BCE1454&#39;,&#39;CH_BCSE301L_00100&#39;,&#39;TH&#39;);">Show</a></td>
                    </tr>
                    <tr>
                        <td><span>9</span></td>
                        <td><span>General (Semester)</span></td>
                        <td><span>BSTS302P - Advanced Competitive Coding - II - Soft Skill</span></td>
                        <td><span>CH2026270500111 - D1+TD1 - AB3-405</span></td>
                        <td><span>FACE (APT) - ACAD</span></td>
                        <td><span>2</span></td>
                        <td><span>3</span></td>
                        <td><span><span>67%</span></span></td>
                        <td><span>-</span></td>
                        <td><a onclick="javascript: callStudentAttendanceDetailDisplay(&#39;CH20262705&#39;,&#39;24BCE1454&#39;,&#39;CH_BSTS302P_00100&#39;,&#39;SS&#39;);">Show</a></td>
                    </tr>
                </tbody>
            </table>
        </div>
        "#;

        let records = parse_attendance(html).expect("should parse new 10-col attendance");
        assert_eq!(records.len(), 2);

        assert_eq!(records[0].course_code, "BCSE301L");
        assert_eq!(records[0].course_title, "Software Engineering");
        assert_eq!(records[0].course_type, "Theory Only");
        assert_eq!(records[0].class_id, "CH2026270501977");
        assert_eq!(records[0].slot, "A1+TA1");
        assert_eq!(records[0].faculty.name, "PRAKASH B");
        assert_eq!(records[0].faculty.school, "SCOPE");
        assert_eq!(records[0].attended_classes, 3);
        assert_eq!(records[0].total_classes, 6);
        assert_eq!(records[0].attendance_percentage, 50.0);
        assert_eq!(records[0].course_id.as_deref(), Some("CH_BCSE301L_00100"));
        assert_eq!(records[0].course_type_code.as_deref(), Some("TH"));

        assert_eq!(records[1].course_code, "BSTS302P");
        assert_eq!(records[1].course_title, "Advanced Competitive Coding - II");
        assert_eq!(records[1].course_type, "Soft Skill");
        assert_eq!(records[1].attendance_percentage, 67.0);
        assert_eq!(records[1].course_id.as_deref(), Some("CH_BSTS302P_00100"));
        assert_eq!(records[1].course_type_code.as_deref(), Some("SS"));
    }

    #[test]
    fn test_parse_attendance_details_new_vtop_fragment() {
        let html = r#"
        <div id="StudentAttendanceDetailFragment">
            <div class="modal" id="StudentAttendanceDetailModal">
                <div class="modal-body">
                    <table id="StudentCourseDetailDataTable" class="table table-bordered responsive">
                        <thead>
                            <tr><td>Class Group</td><td>Course Detail</td><td>Class Detail</td><td>Faculty Detail</td><td>Registered</td><td>Date</td><td>Status</td><td>Debar</td></tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td><span>General (Semester)</span></td>
                                <td><span>BCSE301P - Software Engineering Lab - Lab Only</span></td>
                                <td><span>CH2026270501989 - L11+L12 - AB3 - 412</span></td>
                                <td><span>PRAKASH B - SCOPE</span></td>
                                <td><span>31-10-2026 10:10:42</span></td>
                                <td><span>01-11-2026 / Manual</span></td>
                                <td><span>Present : 2</span></td>
                                <td><span>-</span></td>
                            </tr>
                        </tbody>
                    </table>
                    <table id="StudentAttendanceDetailDataTable" class="table table-bordered table-hover responsive">
                        <thead>
                            <tr><td>Sl.No.</td><td>Date</td><td>Slot</td><td>Day / Time</td><td>Status</td></tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td align="center"><span>1</span></td>
                                <td align="center"><span>15-12-2026</span></td>
                                <td align="center"><span>L11+L12</span></td>
                                <td align="center"><span>TUE / 11:40-13:20</span></td>
                                <td align="center"><span><span>Present</span></span></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
        "#;

        let parsed = parse_attendance_details(html).expect("should parse detail fragment");
        assert_eq!(parsed.len(), 1);
        assert_eq!(parsed[0].serial_no, 1);
        assert_eq!(parsed[0].date, "15-12-2026");
        assert_eq!(parsed[0].slot, "L11+L12");
        assert_eq!(parsed[0].day_and_time, "TUE / 11:40-13:20");
        assert_eq!(parsed[0].status, "Present");
    }
}

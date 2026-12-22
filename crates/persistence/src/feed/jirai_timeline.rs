use super::query::{
    feed_base_columns, feed_row_from_unified_row, push_feed_select, row_opt_string,
    FeedSelectOptions, FEED_GPS_PROJECTION, FEED_GPS_SOURCE_RANK, FEED_ONLINE_OFFLINE_PROJECTION,
    FEED_ONLINE_OFFLINE_SOURCE_RANK,
};
use super::types::{FeedCursorInput, FeedRowOutput};
use crate::database::DatabaseService;
use crate::realtime::{ensure_realtime_tables, normalize_user_table_prefix};
use crate::Error;
use chrono::{DateTime, Timelike, Utc};
use serde_json::Value;
use std::collections::HashMap;

const MAX_TIMELINE_PAGE_SIZE: i64 = 10_000;

// Bounds are normalized to UTC; persisted timestamps are compared as strings.
// Mixed offsets or precision in persisted data do not sort chronologically.
fn normalize_bound(value: &str) -> Result<String, Error> {
    let instant = DateTime::parse_from_rfc3339(value)
        .map_err(|_| Error::Database("Invalid timeline timestamp".into()))?
        .with_timezone(&Utc);
    if instant.nanosecond() != 0 {
        return Err(Error::Database(
            "Timeline bounds must be whole seconds".into(),
        ));
    }
    Ok(instant.format("%Y-%m-%dT%H:%M:%S").to_string())
}

/// Indexed chronological range dedicated to the relationship timeline.
pub fn relationship_timeline_range(
    db: &DatabaseService,
    user_id: &str,
    from: &str,
    to: &str,
    limit: i64,
    cursor: Option<FeedCursorInput>,
) -> Result<Vec<FeedRowOutput>, Error> {
    let prefix = normalize_user_table_prefix(user_id)?;
    ensure_realtime_tables(db, &prefix)?;
    let mut params = HashMap::new();
    params.insert("@from".into(), Value::String(normalize_bound(from)?));
    params.insert("@to".into(), Value::String(normalize_bound(to)?));
    let limit = limit.clamp(1, MAX_TIMELINE_PAGE_SIZE);
    params.insert("@limit".into(), Value::from(limit));
    params.insert("@per_table".into(), Value::from(limit));
    if let Some(ref cursor) = cursor {
        params.insert(
            "@cursor_created_at".into(),
            Value::String(cursor.created_at.clone()),
        );
        params.insert("@cursor_row_id".into(), Value::from(cursor.row_id));
    }
    let mut selects = Vec::new();
    for (table, projection, rank, kind) in [
        ("feed_gps", FEED_GPS_PROJECTION, FEED_GPS_SOURCE_RANK, ""),
        (
            "feed_online_offline",
            FEED_ONLINE_OFFLINE_PROJECTION,
            FEED_ONLINE_OFFLINE_SOURCE_RANK,
            "AND type = 'Offline'",
        ),
    ] {
        push_feed_select(
            &mut selects,
            &prefix,
            table,
            projection,
            FeedSelectOptions {
                source_rank: rank,
                where_sql: &format!("created_at >= @from AND created_at < @to {kind}"),
                cursor_source_rank: cursor.as_ref().map(|c| c.source_rank),
                order_sql: "created_at DESC, id DESC",
                created_at_expression: "created_at",
                cursor_created_at_expression: "@cursor_created_at",
            },
        );
    }
    let sql = format!(
        "SELECT {} FROM ({}) ORDER BY created_at_sort DESC, source_rank DESC, id DESC LIMIT @limit",
        feed_base_columns(),
        selects.join(" UNION ALL ")
    );
    Ok(db
        .execute(&sql, &params)?
        .iter()
        .map(|row| feed_row_from_unified_row(row))
        .collect())
}

pub fn relationship_timeline_bounds(
    db: &DatabaseService,
    user_id: &str,
) -> Result<Vec<Option<String>>, Error> {
    let prefix = normalize_user_table_prefix(user_id)?;
    ensure_realtime_tables(db, &prefix)?;
    let mut result = Vec::new();
    for direction in ["ASC", "DESC"] {
        let sql = format!("SELECT created_at FROM (SELECT * FROM (SELECT created_at FROM {prefix}_feed_gps WHERE created_at IS NOT NULL AND created_at != '' ORDER BY created_at {direction} LIMIT 1) UNION ALL SELECT * FROM (SELECT created_at FROM {prefix}_feed_online_offline WHERE type = 'Offline' AND created_at IS NOT NULL AND created_at != '' ORDER BY created_at {direction} LIMIT 1)) ORDER BY created_at {direction} LIMIT 1");
        let rows = db.execute(&sql, &HashMap::new())?;
        result.push(rows.first().and_then(|row| row_opt_string(row, 0)));
    }
    Ok(result)
}

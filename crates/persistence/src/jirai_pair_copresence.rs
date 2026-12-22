use serde_json::json;
use vrcx_0_contracts::jirai::{JiraiPairLocation, JiraiPairOutput, JiraiPairRow};
use vrcx_0_core::OwnerId;

use crate::common::{row_i64, row_string, ParamsBuilder};
use crate::database::DatabaseService;
use crate::ownership::owner_id_for_filter;
use crate::Error;

const PAIR_SQL: &str = "
WITH pair AS (
    SELECT id, created_at, type, display_name, user_id, location, time
    FROM gamelog_join_leave
    WHERE owner_id IN (0, @owner) AND location <> ''
      AND type IN ('OnPlayerJoined', 'OnPlayerLeft')
      AND (
        (user_id <> '' AND user_id IN (@left_id, @right_id))
        OR ((user_id IS NULL OR user_id = '') AND display_name <> ''
            AND display_name IN (@left_name, @right_name) AND @left_name <> @right_name)
      )
)
SELECT * FROM pair
UNION ALL
SELECT id, created_at, 'Location', world_name, NULL, location, time
FROM gamelog_location
WHERE owner_id IN (0, @owner) AND time > 0 AND location IN (
    SELECT location FROM pair UNION SELECT value FROM json_each(@feed_locations)
)
";

pub fn query(
    db: &DatabaseService,
    owner: &OwnerId,
    left_id: &str,
    left_name: &str,
    right_id: &str,
    right_name: &str,
    feed_locations: &[String],
) -> Result<JiraiPairOutput, Error> {
    let params = ParamsBuilder::new()
        .set("owner", owner_id_for_filter(db, owner)?)
        .set("left_id", left_id)
        .set("left_name", left_name)
        .set("right_id", right_id)
        .set("right_name", right_name)
        .set("feed_locations", json!(feed_locations).to_string())
        .build();
    let mut rows = Vec::new();
    let mut locations = Vec::new();
    for row in db.execute(PAIR_SQL, &params)? {
        let kind = row_string(&row, 2);
        let row_id = row_i64(&row, 0);
        let created_at = row_string(&row, 1);
        let location = row_string(&row, 5);
        let time = row_i64(&row, 6);
        if kind == "Location" {
            locations.push(JiraiPairLocation {
                row_id,
                created_at,
                kind,
                location,
                time,
                world_name: row_string(&row, 3),
            });
        } else {
            rows.push(JiraiPairRow {
                row_id,
                created_at,
                kind,
                location,
                time,
                display_name: row_string(&row, 3),
                user_id: row_string(&row, 4),
            });
        }
    }
    Ok(JiraiPairOutput { rows, locations })
}

#[cfg(test)]
mod tests {
    use super::*;
    use rusqlite::{named_params, Connection};

    #[test]
    fn serializes_pair_evidence_in_camel_case() -> serde_json::Result<()> {
        let output = JiraiPairOutput {
            rows: vec![JiraiPairRow {
                kind: "OnPlayerLeft".into(),
                user_id: "a".into(),
                created_at: "2026-01-01T00:00:00Z".into(),
                ..Default::default()
            }],
            locations: vec![JiraiPairLocation {
                world_name: "World".into(),
                ..Default::default()
            }],
        };
        let value = serde_json::to_value(output)?;
        assert_eq!(value["rows"][0]["type"], "OnPlayerLeft");
        assert_eq!(value["rows"][0]["userId"], "a");
        assert_eq!(value["rows"][0]["createdAt"], "2026-01-01T00:00:00Z");
        assert_eq!(value["locations"][0]["worldName"], "World");
        Ok(())
    }

    #[test]
    fn limits_to_pair_and_related_visits() -> rusqlite::Result<()> {
        let db = Connection::open_in_memory()?;
        db.execute_batch(
            "
            CREATE TABLE gamelog_join_leave (id INTEGER PRIMARY KEY, created_at, type,
                display_name, user_id, location, time, owner_id);
            CREATE TABLE gamelog_location (id INTEGER PRIMARY KEY, created_at, world_name,
                location, time, owner_id);
            INSERT INTO gamelog_join_leave VALUES
                (1, 0, 'OnPlayerJoined', 'old', 'a', 'room', 0, 7),
                (2, 1, 'OnPlayerLeft', 'B', '', 'room', 1, 0),
                (3, 1, 'OnPlayerLeft', 'B', 'other', 'room', 1, 7),
                (4, 1, 'OnPlayerLeft', 'A', NULL, 'room', 1, 7),
                (5, 1, 'OnPlayerLeft', 'B', 'b', 'room', 1, 8);
            INSERT INTO gamelog_location VALUES
                (6, 0, '', 'room', 1, 7), (7, 0, '', 'unrelated', 1, 7),
                (8, 0, '', 'room', 1, 8), (9, 0, '', 'feed', 1, 7);
        ",
        )?;
        let mut stmt = db.prepare(PAIR_SQL)?;
        assert!(stmt.readonly());
        let mut ids = stmt
            .query_map(
                named_params! {
                    "@owner": 7, "@left_id": "a", "@right_id": "b",
                    "@left_name": "A", "@right_name": "B",
                    "@feed_locations": r#"["feed"]"#,
                },
                |row| row.get::<_, i64>(0),
            )?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        ids.sort_unstable();
        assert_eq!(ids, [1, 2, 4, 6, 9]);
        Ok(())
    }
}

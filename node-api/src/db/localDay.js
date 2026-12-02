// SQL fragments for queries that join entries e to users u.
const ENTRY_DAY = '(e.created_at AT TIME ZONE u.timezone)::date';
const TODAY = '(CURRENT_TIMESTAMP AT TIME ZONE u.timezone)::date';

module.exports = { ENTRY_DAY, TODAY };

ALTER TABLE entries ADD COLUMN guest_draft_id UUID;
ALTER TABLE entries ADD CONSTRAINT entries_user_guest_draft_unique UNIQUE (user_id, guest_draft_id);

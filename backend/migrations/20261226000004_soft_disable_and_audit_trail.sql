-- ============================================================================
-- Migration 009: Universal Soft-Disable Status & Audit Preservation Columns
--   - Adds 'disabled' to school.user_status enum
--   - Ensures is_deleted, deleted_at, deleted_by exist on all operational tables
-- ============================================================================
ALTER TYPE school.user_status ADD VALUE IF NOT EXISTS 'disabled';

ALTER TABLE school.help_videos
  ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deleted_by INTEGER;

ALTER TABLE school.exchange_rates
  ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deleted_by INTEGER;

ALTER TABLE school.schedule_templates
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deleted_by INTEGER;

ALTER TABLE school.payments
  ADD COLUMN IF NOT EXISTS deleted_by INTEGER;

ALTER TABLE school.staff
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deleted_by INTEGER;

ALTER TABLE school.supply_lists
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deleted_by INTEGER;

ALTER TABLE school.supply_items
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deleted_by INTEGER;

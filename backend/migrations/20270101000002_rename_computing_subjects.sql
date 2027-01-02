-- Normalize all computing subject names to simply "Computación"
UPDATE school.subjects
SET name = 'Computación', updated_at = NOW()
WHERE id IN (26, 36, 47, 59, 72, 76)
  AND is_deleted = FALSE
  AND name <> 'Computación';

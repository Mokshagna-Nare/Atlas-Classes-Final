import { describe, expect, it } from 'vitest';
import { formatDateTime } from '../dates';

describe('formatDateTime', () => {
  it('writes the month as a word and AM/PM in capitals', () => {
    expect(formatDateTime(new Date(2026, 11, 16, 10, 12).toISOString())).toMatch(/^16 Dec 2026, 10:12\sAM$/);
    expect(formatDateTime(new Date(2026, 10, 28, 14, 0).toISOString())).toMatch(/^28 Nov 2026, 2:00\sPM$/);
  });
  it('treats missing, broken and 1 Jan 1970 dates as not set', () => {
    for (const value of [null, undefined, '', 'not a date', 0, '1970-01-01T00:00:00Z']) expect(formatDateTime(value)).toBeNull();
  });
});

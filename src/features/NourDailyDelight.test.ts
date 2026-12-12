import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  getDayPart,
  nourGentleErrorMessage,
  nourIsRealDateKey,
  nourListWindow,
  nourLocalDateKey,
  nourSafeCount,
  nourSafeDayOfMonth,
  nourFormatGrowthMeasurement,
  nourSafeDateLabel,
  nourSafeGrowthMeasurement,
  nourCompareTaskTimes,
  nourCompletedMonths,
  nourDateKeyForTimeZoneDisplay,
  nourLocalDayIndex,
  nourIsUpcomingDateTime,
  nourSafeDiagnosticCategory,
  taskTimeToMinutes,
} from './NourDailyDelight';

describe('taskTimeToMinutes', () => {
  it('reads 24-hour times as minutes of the day', () => {
    assert.equal(taskTimeToMinutes('00:00'), 0);
    assert.equal(taskTimeToMinutes('07:30'), 450);
    assert.equal(taskTimeToMinutes('17:00'), 1020);
    assert.equal(taskTimeToMinutes('24:00'), 1440);
  });

  it('reads Arabic 12-hour markers, including Arabic-Indic digits', () => {
    assert.equal(taskTimeToMinutes('07:00 ص'), 420);
    assert.equal(taskTimeToMinutes('01:30 م'), 810);
    assert.equal(taskTimeToMinutes('12:00 ص'), 0);
    assert.equal(taskTimeToMinutes('12:00 م'), 720);
    assert.equal(taskTimeToMinutes('٠٧:٣٠ ص'), 450);
    assert.equal(taskTimeToMinutes('٠١:٣٠ م'), 810);
    assert.equal(taskTimeToMinutes('7:30 صباحًا'), 450);
    assert.equal(taskTimeToMinutes('7:30 مساءً'), 1170);
  });

  it('does not mistake letters inside other Arabic words for a marker', () => {
    // «اليوم» فيها م، لكن الوقت صباحي صراحة.
    assert.equal(taskTimeToMinutes('اليوم 07:30 ص'), 450);
    assert.equal(taskTimeToMinutes('اليوم 07:30'), 450);
  });

  it('reads English AM/PM markers', () => {
    assert.equal(taskTimeToMinutes('7:30 AM'), 450);
    assert.equal(taskTimeToMinutes('1:30 PM'), 810);
    assert.equal(taskTimeToMinutes('12:00 a.m.'), 0);
    assert.equal(taskTimeToMinutes('12:00 p.m.'), 720);
  });

  it('orders a morning task before an afternoon task', () => {
    assert.ok(taskTimeToMinutes('07:00 ص') < taskTimeToMinutes('01:30 م'));
  });

  it('reads markers attached to the time or written without tanween', () => {
    assert.equal(taskTimeToMinutes('07:30م'), 1170);
    assert.equal(taskTimeToMinutes('7:30PM'), 1170);
    assert.equal(taskTimeToMinutes('7:30 مساءا'), 1170);
    assert.equal(taskTimeToMinutes('12:00 صباحا'), 0);
    assert.equal(taskTimeToMinutes('7:30 مساء الخير'), 1170);
  });

  it('does not read a marker word that merely starts like one', () => {
    assert.equal(taskTimeToMinutes('07:30 مهم'), 450);
    assert.equal(taskTimeToMinutes('07:30 صحة'), 450);
  });

  it('puts missing or invalid times at the end', () => {
    for (const value of [undefined, null, '', 'مرن', '25:00', '24:30', '07:60', '123:45', '13:30 م', '13:30 PM', '00:30 م', '0:30 AM']) {
      assert.equal(taskTimeToMinutes(value), Number.POSITIVE_INFINITY, String(value));
    }
  });
});

describe('nourGentleErrorMessage', () => {
  it('is gentle, localized, and never echoes a raw database/save error', () => {
    const raw = 'duplicate key value violates unique constraint "child_life_records_pkey" for child 123e4567';
    for (const isEn of [false, true]) {
      for (const kind of ['save', 'load'] as const) {
        const message = nourGentleErrorMessage(isEn, kind);
        assert.ok(message.length > 0);
        assert.ok(!message.includes(raw));
        assert.ok(!/constraint|pkey|123e4567|supabase|sql/i.test(message));
      }
    }
    assert.match(nourGentleErrorMessage(false, 'save'), /ما اتحفظش/);
    assert.match(nourGentleErrorMessage(true, 'load'), /try again/i);
  });
});

describe('nourSafeDiagnosticCategory', () => {
  it('classifies errors without keeping their raw text', () => {
    assert.equal(nourSafeDiagnosticCategory(new Error('Failed to fetch')), 'network');
    assert.equal(nourSafeDiagnosticCategory('JWT expired for user someone@example.com'), 'session');
    assert.equal(nourSafeDiagnosticCategory({ message: 'new row violates row-level security policy' }), 'permission');
    assert.equal(nourSafeDiagnosticCategory('duplicate key value violates unique constraint'), 'duplicate');
    assert.equal(nourSafeDiagnosticCategory('invalid input syntax for type uuid'), 'validation');
    assert.equal(nourSafeDiagnosticCategory(null), 'unknown');
    assert.equal(nourSafeDiagnosticCategory(undefined), 'unknown');
  });
});

describe('nourLocalDateKey', () => {
  it('uses the local calendar day, not UTC', () => {
    // 00:30 محليًا: toISOString في الرياض (+03) كانت هترجع اليوم اللي قبله.
    assert.equal(nourLocalDateKey(new Date(2026, 11, 13, 0, 30)), '2026-12-13');
    assert.equal(nourLocalDateKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
    assert.equal(nourLocalDateKey(new Date(Number.NaN)), '');
  });
});

describe('nourSafeCount', () => {
  it('never lets NaN, negatives, or fractions reach the UI', () => {
    assert.equal(nourSafeCount(Number.NaN), 0);
    assert.equal(nourSafeCount(-3), 0);
    assert.equal(nourSafeCount(2.9), 2);
    assert.equal(nourSafeCount(Number.POSITIVE_INFINITY), 0);
  });
});

describe('nourSafeGrowthMeasurement', () => {
  it('keeps real recorded measurements inside the save bounds', () => {
    assert.equal(nourSafeGrowthMeasurement(102.5, 'heightCm'), 102.5);
    assert.equal(nourSafeGrowthMeasurement('16.2', 'weightKg'), 16.2);
    assert.equal(nourSafeGrowthMeasurement(250, 'heightCm'), 250);
    assert.equal(nourSafeGrowthMeasurement(0.1, 'weightKg'), 0.1);
  });

  it('never displays out-of-range or non-numeric values as a measurement', () => {
    for (const value of [0, -3, 9999, Number.NaN, Number.POSITIVE_INFINITY, '', 'abc', null, undefined, true, {}]) {
      assert.equal(nourSafeGrowthMeasurement(value, 'heightCm'), null, String(value));
      assert.equal(nourSafeGrowthMeasurement(value, 'weightKg'), null, String(value));
    }
    // صيغ رقمية ملتوية من تفاصيل حرة مش قياس متسجل صراحة.
    for (const value of ['1e2', '0x64', ' 102,5 ', '+102', '.5']) {
      assert.equal(nourSafeGrowthMeasurement(value, 'heightCm'), null, value);
    }
    assert.equal(nourSafeGrowthMeasurement(0.5, 'heightCm'), null);
    assert.equal(nourSafeGrowthMeasurement(250.1, 'heightCm'), null);
    assert.equal(nourSafeGrowthMeasurement(200.1, 'weightKg'), null);
  });
});

describe('getDayPart', () => {
  it('maps boundary hours to one calm greeting', () => {
    assert.equal(getDayPart(4), 'night');
    assert.equal(getDayPart(5), 'morning');
    assert.equal(getDayPart(12), 'day');
    assert.equal(getDayPart(17), 'evening');
    assert.equal(getDayPart(21), 'night');
    assert.equal(getDayPart(Number.NaN), 'night');
    assert.equal(getDayPart(11.9), 'morning');
  });
});

describe('nourIsRealDateKey', () => {
  it('accepts real calendar dates, including leap day', () => {
    assert.equal(nourIsRealDateKey('2026-12-13'), true);
    assert.equal(nourIsRealDateKey('2028-02-29'), true);
    assert.equal(nourIsRealDateKey('2000-02-29'), true);
  });

  it('rejects dates that do not exist instead of rolling into the next month', () => {
    for (const value of ['2026-02-31', '2026-02-29', '1900-02-29', '2026-04-31', '2026-13-01', '2026-00-10', '2026-01-00', '2026-1-05', '13-12-2026', '', null, undefined]) {
      assert.equal(nourIsRealDateKey(value), false, String(value));
    }
  });
});

describe('nourListWindow', () => {
  it('caps the first render and reports exactly how many stay hidden', () => {
    assert.deepEqual(nourListWindow(100, 24), { shown: 24, hidden: 76, nextVisible: 48 });
    assert.deepEqual(nourListWindow(10, 24), { shown: 10, hidden: 0, nextVisible: 34 });
    assert.deepEqual(nourListWindow(0, 24), { shown: 0, hidden: 0, nextVisible: 24 });
  });

  it('never lets NaN, negatives, or fractions reach the UI', () => {
    assert.deepEqual(nourListWindow(Number.NaN, Number.NaN), { shown: 0, hidden: 0, nextVisible: 24 });
    assert.deepEqual(nourListWindow(-5, -1), { shown: 0, hidden: 0, nextVisible: 24 });
    assert.deepEqual(nourListWindow(50.9, 24.9), { shown: 24, hidden: 26, nextVisible: 48 });
  });
});

describe('nourCompareTaskTimes', () => {
  it('orders real times and puts missing or invalid times last, stably', () => {
    assert.ok(nourCompareTaskTimes('07:00 ص', '01:30 م') < 0);
    assert.ok(nourCompareTaskTimes('01:30 م', '07:00 ص') > 0);
    assert.equal(nourCompareTaskTimes('07:30', '07:30'), 0);
    assert.ok(nourCompareTaskTimes('07:30', undefined) < 0);
    assert.ok(nourCompareTaskTimes('مرن', '07:30') > 0);
    // اتنين من غير وقت: متساويين، مش NaN يبوّظ ترتيب القائمة.
    assert.equal(nourCompareTaskTimes(undefined, 'مرن'), 0);
    assert.equal(nourCompareTaskTimes(null, ''), 0);
    const sorted = ['مرن', '01:30 م', undefined, '07:00 ص']
      .slice()
      .sort(nourCompareTaskTimes);
    assert.deepEqual(sorted, ['07:00 ص', '01:30 م', 'مرن', undefined]);
  });
});

describe('nourFormatGrowthMeasurement', () => {
  it('shows at most one decimal, like the 0.1 entry step', () => {
    assert.equal(nourFormatGrowthMeasurement(102.546, 'heightCm'), '102.5');
    assert.equal(nourFormatGrowthMeasurement('16.24', 'weightKg'), '16.2');
    assert.equal(nourFormatGrowthMeasurement(100, 'heightCm'), '100');
    assert.equal(nourFormatGrowthMeasurement(0.14, 'weightKg'), '0.1');
  });

  it('never formats an out-of-range value as a measurement', () => {
    for (const value of [0, -3, 9999, Number.NaN, '', 'abc', null, undefined]) {
      assert.equal(nourFormatGrowthMeasurement(value, 'heightCm'), null, String(value));
    }
  });
});

describe('nourSafeDateLabel', () => {
  it('formats a real recorded date', () => {
    const label = nourSafeDateLabel('2026-12-13T12:00:00.000Z', true);
    assert.ok(label && label.includes('2026'));
  });

  it('shows a date-only value on its recorded day in any timezone', () => {
    // Date بيقرا التاريخ بس UTC: غرب جرينتش كان 13 ديسمبر يتعرض 12.
    const label = nourSafeDateLabel('2026-12-13', true);
    assert.ok(label && label.includes('13') && label.includes('2026'), String(label));
    const oldYear = nourSafeDateLabel('0099-01-02', true);
    assert.ok(oldYear && oldYear.includes('99') && !oldYear.includes('1999'), String(oldYear));
  });

  it('never lets Invalid Date reach a child record', () => {
    for (const value of ['', '  ', 'not-a-date', '2026-13-40', '2026-02-31T12:00:00.000Z', null, undefined, 42, {}]) {
      assert.equal(nourSafeDateLabel(value, false), null, String(value));
    }
  });
});

describe('nourSafeDayOfMonth', () => {
  it('keeps only a real recorded day of the month', () => {
    assert.equal(nourSafeDayOfMonth(1), 1);
    assert.equal(nourSafeDayOfMonth(31), 31);
    // من غير يوم متسجل ما نخترعش «يوم 1»، و45 مش يوم في أي شهر.
    for (const value of [undefined, null, 0, 32, 45, 1.5, Number.NaN, '15']) {
      assert.equal(nourSafeDayOfMonth(value), null, String(value));
    }
  });
});

describe('nourIsUpcomingDateTime', () => {
  const today = '2026-12-13';
  const now = 10 * 60;
  it('keeps future dates and today at or after now', () => {
    assert.equal(nourIsUpcomingDateTime('2026-12-14', '07:00', today, now), true);
    assert.equal(nourIsUpcomingDateTime(today, '10:00', today, now), true);
    assert.equal(nourIsUpcomingDateTime(today, '01:30 م', today, now), true);
    assert.equal(nourIsUpcomingDateTime(today, '', today, now), true);
    assert.equal(nourIsUpcomingDateTime(today, undefined, today, now), true);
  });
  it('drops past, unreal, and today-with-invalid-time appointments', () => {
    assert.equal(nourIsUpcomingDateTime('2026-12-12', '23:00', today, now), false);
    assert.equal(nourIsUpcomingDateTime(today, '09:59', today, now), false);
    assert.equal(nourIsUpcomingDateTime('2026-02-31', '12:00', today, now), false);
    // وقت تالف النهاردة مش «آخر اليوم»: ما يتقدّمش كأقرب موعد طول اليوم.
    assert.equal(nourIsUpcomingDateTime(today, '25:00', today, now), false);
    assert.equal(nourIsUpcomingDateTime(today, 'مرن', today, now), false);
    assert.equal(nourIsUpcomingDateTime(null, '12:00', today, now), false);
    assert.equal(nourIsUpcomingDateTime(today, '12:00', '2026-02-31', now), false);
    assert.equal(nourIsUpcomingDateTime(today, '12:00', today, Number.NaN), true);
  });
});

describe('nourDateKeyForTimeZoneDisplay', () => {
  it('keeps the recorded day when noon-local is shown in the country timezone', () => {
    // جهاز بعيد عن بلد الأسرة (سفر): ظهر الجهاز بتوقيت البلد ممكن يبقى
    // اليوم اللي قبله أو بعده، والموعد المتسجل هو اللي لازم يتعرض.
    for (const timeZone of ['Asia/Riyadh', 'Africa/Cairo', 'Pacific/Kiritimati', 'Pacific/Niue', 'UTC']) {
      for (const dateKey of ['2026-12-13', '2026-01-01', '2028-02-29']) {
        const adjusted = nourDateKeyForTimeZoneDisplay(dateKey, timeZone);
        const [year, month, day] = adjusted.split('-').map(Number);
        const shown = new Intl.DateTimeFormat('en-CA', {
          timeZone,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(new Date(year, month - 1, day, 12));
        assert.equal(shown, dateKey, `${timeZone} ${dateKey}`);
      }
    }
  });

  it('leaves unreal dates and unknown timezones untouched', () => {
    assert.equal(nourDateKeyForTimeZoneDisplay('2026-02-31', 'Asia/Riyadh'), '2026-02-31');
    assert.equal(nourDateKeyForTimeZoneDisplay('2026-12-13', 'Not/AZone'), '2026-12-13');
  });
});

describe('nourLocalDayIndex', () => {
  it('rotates at local midnight, not UTC midnight', () => {
    const justAfterMidnight = new Date(2026, 11, 13, 0, 30);
    const sameLocalDayNoon = new Date(2026, 11, 13, 12, 0);
    const previousLocalDay = new Date(2026, 11, 12, 23, 30);
    assert.equal(nourLocalDayIndex(justAfterMidnight), nourLocalDayIndex(sameLocalDayNoon));
    assert.equal(nourLocalDayIndex(justAfterMidnight), nourLocalDayIndex(previousLocalDay) + 1);
    assert.equal(nourLocalDayIndex(new Date(Number.NaN)), 0);
  });
});

describe('nourCompletedMonths', () => {
  it('completes the month on the last day of a shorter month', () => {
    assert.equal(nourCompletedMonths('2026-01-31', new Date(2026, 1, 27, 12)), 0);
    assert.equal(nourCompletedMonths('2026-01-31', new Date(2026, 1, 28, 12)), 1);
    assert.equal(nourCompletedMonths('2024-02-29', new Date(2025, 1, 27, 12)), 11);
    assert.equal(nourCompletedMonths('2024-02-29', new Date(2025, 1, 28, 12)), 12);
    assert.equal(nourCompletedMonths('2026-03-31', new Date(2026, 3, 30, 12)), 1);
  });

  it('never invents an age for unreal or future birth dates', () => {
    assert.equal(nourCompletedMonths('2026-02-31', new Date(2026, 11, 13, 12)), null);
    assert.equal(nourCompletedMonths('2026-12-14', new Date(2026, 11, 13, 12)), null);
    assert.equal(nourCompletedMonths('2026-12-13', new Date(2026, 11, 13, 0, 30)), 0);
  });
});

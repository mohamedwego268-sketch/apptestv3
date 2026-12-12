import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { safeHttpsUrl } from './safeHttpsUrl';

describe('safeHttpsUrl', () => {
  it('accepts a plain https URL and returns the normalized href', () => {
    assert.equal(
      safeHttpsUrl('https://example.com/path?q=1'),
      'https://example.com/path?q=1',
    );
  });

  it('rejects non-https and script/data schemes', () => {
    assert.equal(safeHttpsUrl('http://example.com/x'), undefined);
    assert.equal(safeHttpsUrl('javascript:alert(1)'), undefined);
    assert.equal(safeHttpsUrl('data:text/html;base64,PHNjcmlwdD4='), undefined);
    assert.equal(safeHttpsUrl('//example.com/x'), undefined);
    assert.equal(safeHttpsUrl('blob:https://example.com/id'), undefined);
    assert.equal(safeHttpsUrl('file:///etc/passwd'), undefined);
  });

  it('rejects embedded credentials and malformed values', () => {
    assert.equal(safeHttpsUrl('https://user:pass@example.com/x'), undefined);
    assert.equal(safeHttpsUrl('not a url'), undefined);
    assert.equal(safeHttpsUrl(''), undefined);
    assert.equal(safeHttpsUrl(null), undefined);
    assert.equal(safeHttpsUrl(undefined), undefined);
    assert.equal(safeHttpsUrl('https://example.com/a b'), undefined);
  });

  it('rejects local/private hosts but keeps public https (incl. signed URLs)', () => {
    assert.equal(safeHttpsUrl('https://localhost/x'), undefined);
    assert.equal(safeHttpsUrl('https://127.0.0.1/x'), undefined);
    assert.equal(safeHttpsUrl('https://192.168.1.5/x'), undefined);
    assert.equal(safeHttpsUrl('https://10.0.0.2/x'), undefined);
    assert.equal(safeHttpsUrl('https://[::1]/x'), undefined);
    // تنكّرات المضيف المحلي: نقطة أخيرة وIPv4-mapped IPv6 وأشكال رقمية بديلة.
    assert.equal(safeHttpsUrl('https://localhost./x'), undefined);
    assert.equal(safeHttpsUrl('https://[::ffff:127.0.0.1]/x'), undefined);
    assert.equal(safeHttpsUrl('https://[::ffff:192.168.1.5]/x'), undefined);
    assert.equal(safeHttpsUrl('https://0x7f000001/x'), undefined);
    assert.equal(safeHttpsUrl('https://2130706433/x'), undefined);
    assert.equal(
      safeHttpsUrl('https://project.supabase.co/storage/v1/object/sign/a.png?token=abc'),
      'https://project.supabase.co/storage/v1/object/sign/a.png?token=abc',
    );
    assert.equal(safeHttpsUrl('  https://example.com/x  '), 'https://example.com/x');
  });
});

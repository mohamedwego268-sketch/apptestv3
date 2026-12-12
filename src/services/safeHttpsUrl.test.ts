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

  it('rejects ambiguous forms, internal names and non-standard ports', () => {
    assert.equal(safeHttpsUrl('https:example.com/x'), undefined);
    assert.equal(safeHttpsUrl('https:\\\\example.com/x'), undefined);
    assert.equal(safeHttpsUrl('https://example.com:8443/x'), undefined);
    assert.equal(safeHttpsUrl('https://intranet/x'), undefined);
    assert.equal(safeHttpsUrl('https://files.internal/x'), undefined);
    assert.equal(safeHttpsUrl('https://printer.home.arpa/x'), undefined);
    assert.equal(safeHttpsUrl('https://192.0.2.10/x'), undefined);
    assert.equal(safeHttpsUrl('https://[64:ff9b::127.0.0.1]/x'), undefined);
    assert.equal(safeHttpsUrl('https://[2001:db8::1]/x'), undefined);
    // IPv6 عام وHTTPS قياسي يفضلوا شغالين.
    assert.equal(safeHttpsUrl('https://[2606:4700:4700::1111]/x'), 'https://[2606:4700:4700::1111]/x');
    assert.equal(safeHttpsUrl('https://images.unsplash.com/photo-1?w=800'), 'https://images.unsplash.com/photo-1?w=800');
  });

  it('second review: special-use ranges and malformed hostnames are rejected', () => {
    for (const url of [
      'https://192.0.0.1/x',
      'https://[ff02::1]/x',
      'https://[fec0::1]/x',
      'https://[2001:0:4136:e378:8000:63bf:3fff:fdd2]/x',
      'https://[2002:7f00:1::1]/x',
      'https://[3fff::1]/x',
      'https://[5f00::1]/x',
      'https://@example.com/x',
      'https://exam_ple.com/x',
      'https://%65xample.com/x',
      'https://sub..example.com/x',
      'https://-bad.example.com/x',
      'https://example.com/\u202eevil',
      'https://0177.0.0.1/x',
      'https://127.1/x',
    ]) {
      assert.equal(safeHttpsUrl(url), undefined, url);
    }
    // محتوى حقيقي حالي يفضل شغال: صور وروابط موقعة ومضيف عام.
    assert.equal(
      safeHttpsUrl('https://images.unsplash.com/photo-1?auto=format&fit=crop&w=900&q=80'),
      'https://images.unsplash.com/photo-1?auto=format&fit=crop&w=900&q=80',
    );
    assert.equal(
      safeHttpsUrl('https://project.supabase.co/storage/v1/object/sign/a.png?token=abc'),
      'https://project.supabase.co/storage/v1/object/sign/a.png?token=abc',
    );
  });
  it('stage4: special-use service ranges are not public hosts', () => {
    for (const url of [
      'https://192.31.196.1/x', 'https://192.52.193.1/x',
      'https://192.88.99.1/x', 'https://192.175.48.1/x',
    ]) {
      assert.equal(safeHttpsUrl(url), undefined, url);
    }
    assert.ok(safeHttpsUrl('https://images.unsplash.com/photo-1'));
  });
});

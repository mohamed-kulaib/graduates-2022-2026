// Validate the challenge on the server, before acquiring the existing write lock.
// Properties Service supplies the per-portal secret; never log tokens or citizen data.
function officeChallenge_(data, expectedAction) {
  if (!data || Array.isArray(data) || typeof data !== 'object') return '';
  var token = data.turnstile_token;
  if (typeof token !== 'string' || token.length < 1 || token.length > 2048) return '';
  var secret = PropertiesService.getScriptProperties().getProperty('TURNSTILE_SECRET');
  if (!secret) return '';
  try {
    var r = UrlFetchApp.fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'post', payload: { secret: secret, response: token },
      muteHttpExceptions: true, followRedirects: false
    });
    if (r.getResponseCode() !== 200) return '';
    var result = JSON.parse(r.getContentText());
    if (result.success !== true || result.hostname !== 'mohamed-kulaib.github.io' ||
        result.action !== expectedAction) return '';
    var hash = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token);
    return 'office_ts_' + hash.map(function(b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
  } catch (e) { return ''; }
}
// Call only while holding the existing script lock, to reject close concurrent replays.
// Cache may evict early; Cloudflare's own single-use validation remains mandatory.
function officeUseChallenge_(digest) {
  if (!/^office_ts_[a-f0-9]{64}$/.test(digest)) return false;
  var cache = CacheService.getScriptCache();
  if (cache.get(digest)) return false;
  cache.put(digest, '1', 300);
  return true;
}

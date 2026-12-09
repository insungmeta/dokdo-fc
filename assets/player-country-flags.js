/* Optional country flags for DOKDO FC. See docs/player-country-flags.md. */
(() => {
  'use strict';
  // Public site and repository. Add only player-approved display values.
  // [exact EA gamertag, ISO 3166-1 alpha-2 country code]
  const declarations = [];
  const key = name => String(name ?? '').trim().toLowerCase();
  const countries = new Map();
  const conflicts = new Set();
  const isoRegion = new Intl.DisplayNames('en', {type:'region', fallback:'none'});
  for (const [name, code] of declarations) {
    const k = key(name);
    if (!k || !/^[A-Z]{2}$/.test(code) || ['EU','EZ','QO','UN','XA','XB','ZZ'].includes(code) || !isoRegion.of(code)) continue;
    if (countries.has(k) && countries.get(k) !== code) conflicts.add(k);
    countries.set(k, code);
  }
  for (const k of conflicts) countries.delete(k);
  const labels = {
    en: isoRegion,
    ko: new Intl.DisplayNames('ko', {type:'region', fallback:'none'})
  };
  const escape = s => s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  window.dokdoCountryFlag = (name, lang = new URLSearchParams(location.search).get('lang')) => {
    const code = countries.get(key(name));
    if (!code) return '';
    const langKey = lang === 'en' ? 'en' : 'ko';
    const label = escape(labels[langKey].of(code) || code);
    const emoji = [...code].map(c => String.fromCodePoint(0x1f1e6 + c.charCodeAt(0) - 65)).join('');
    return '<i class="dfc-country-flag" role="img" translate="no" aria-label="'+label+'" title="'+label+'">'+emoji+'</i>';
  };
})();

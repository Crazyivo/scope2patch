const states = ['suspected', 'confirmed', 'patched', 'verified-fixed', 'dismissed', 'untested'];
const severities = ['critical', 'high', 'medium', 'low', 'info'];
const requiredText = (value, name, max = 12000) => {
  if (typeof value !== 'string' || !value.trim() || value.length > max)
    throw new Error('Invalid ' + name);
  return value;
};
export function validateReport(input) {
  if (input?.version !== 1 || !Array.isArray(input.findings) || input.findings.length > 500)
    throw new Error('Expected report version 1 with at most 500 findings');
  requiredText(input.title, 'report title', 300);
  if (!Array.isArray(input.coverage) || input.coverage.length > 200)
    throw new Error('Provide explicit coverage and untested areas');
  const ids = new Set();
  for (const f of input.findings) {
    requiredText(f.id, 'finding id', 100);
    if (ids.has(f.id)) throw new Error('Duplicate finding id');
    ids.add(f.id);
    requiredText(f.title, 'finding title', 300);
    if (!states.includes(f.status) || !severities.includes(f.severity))
      throw new Error('Invalid finding status or severity');
    requiredText(f.summary, 'finding summary');
    if (!Array.isArray(f.evidence) || f.evidence.length > 100)
      throw new Error('Each finding needs an evidence array');
    for (const e of f.evidence) {
      if (!['reproduction', 'patch', 'retest', 'regression', 'note'].includes(e.kind))
        throw new Error('Unknown evidence kind');
      requiredText(e.detail, 'evidence detail');
      if (e.ref !== undefined) {
        requiredText(e.ref, 'evidence reference', 500);
        if (!/^[\w./-]+$/.test(e.ref) || e.ref.split('/').includes('..') || e.ref.startsWith('/'))
          throw new Error('Evidence references must be relative artifact paths');
      }
    }
    const has = (kind) => f.evidence.some((e) => e.kind === kind);
    if (['confirmed', 'patched', 'verified-fixed'].includes(f.status) && !has('reproduction'))
      throw new Error(f.status + ' requires reproduction evidence');
    if (['patched', 'verified-fixed'].includes(f.status) && !has('patch'))
      throw new Error(f.status + ' requires patch evidence');
    if (f.status === 'verified-fixed' && (!has('retest') || !has('regression')))
      throw new Error('verified-fixed requires retest and regression evidence');
    if (f.status === 'dismissed' && !has('note'))
      throw new Error('Dismissed findings require an explanation');
  }
  for (const c of input.coverage) {
    requiredText(c.area, 'coverage area', 300);
    if (!['tested', 'partial', 'untested'].includes(c.status))
      throw new Error('Invalid coverage status');
    requiredText(c.detail, 'coverage detail');
  }
  return input;
}
export function escapeHtml(s) {
  return String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}
const md = (s) =>
  escapeHtml(s)
    .replace(/[\\\x60*_{}\[\]()<>#!|~]/g, '\\$&')
    .replace(/\r?\n/g, ' ');
export function renderMarkdown(input) {
  const r = validateReport(input);
  return (
    '# ' +
    md(r.title) +
    '\n\nEvidence records are supplied by the operator. Status validation does not independently verify their truth.\n\n' +
    r.findings
      .map(
        (f) =>
          '## ' +
          md(f.id) +
          ': ' +
          md(f.title) +
          '\n\n' +
          f.severity +
          ' · ' +
          f.status +
          '\n\n' +
          md(f.summary) +
          '\n\n' +
          f.evidence
            .map(
              (e) =>
                '- **' + e.kind + '**: ' + md(e.detail) + (e.ref ? ' (' + md(e.ref) + ')' : ''),
            )
            .join('\n'),
      )
      .join('\n\n') +
    '\n\n## Coverage\n\n' +
    r.coverage
      .map((c) => '- **' + md(c.area) + '** — ' + c.status + ': ' + md(c.detail))
      .join('\n') +
    '\n'
  );
}
export function renderHtml(input) {
  const r = validateReport(input),
    h = escapeHtml;
  return (
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src ' +
    "'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'" +
    '"><title>' +
    h(r.title) +
    '</title><style>body{font:16px/1.6 system-ui;max-width:900px;margin:40px auto;padding:0 24px;color:#17202a;background:#fafafa}article{background:white;padding:24px;border:1px solid #d5dce3;border-radius:10px;margin:24px 0}small{color:#526171}code{overflow-wrap:anywhere}h1,h2{line-height:1.2}</style><h1>' +
    h(r.title) +
    '</h1><p>Evidence records are supplied by the operator. Status validation does not independently verify their truth.</p>' +
    r.findings
      .map(
        (f) =>
          '<article><small>' +
          h(f.severity) +
          ' · ' +
          h(f.status) +
          '</small><h2>' +
          h(f.id) +
          ': ' +
          h(f.title) +
          '</h2><p>' +
          h(f.summary) +
          '</p><ul>' +
          f.evidence
            .map(
              (e) =>
                '<li><strong>' +
                h(e.kind) +
                '</strong>: ' +
                h(e.detail) +
                (e.ref ? ' <code>' + h(e.ref) + '</code>' : '') +
                '</li>',
            )
            .join('') +
          '</ul></article>',
      )
      .join('') +
    '<h2>Coverage</h2><ul>' +
    r.coverage
      .map(
        (c) =>
          '<li><strong>' + h(c.area) + '</strong> — ' + h(c.status) + ': ' + h(c.detail) + '</li>',
      )
      .join('') +
    '</ul></html>'
  );
}

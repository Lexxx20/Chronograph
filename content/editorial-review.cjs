'use strict';
// This file and the editorial ledger are local build inputs only. They are never
// included in the feed, APK, or the user's saved progress.
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const ledger = path.join(__dirname, 'editorial-review.jsonl');

const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const keyOf = row => JSON.stringify([row.date || null, row.id]);
function fingerprints(rows, visuals) {
  const versions = new Map(), days = new Map();
  for (const q of rows) {
    const key = keyOf(q);
    assert(!versions.has(key), 'Duplicate editorial record ' + key);
    const digest = hash([q.id, q.date, q.edition, q.title, q.date ? q.position : null,
      q.group, q.epoch, q.region, q.level, q.question, q.options, q.clue, q.note,
      q.source, q.illustrated, ...(q.subtitle ? [q.subtitle] : [])]);
    versions.set(key, digest);
    if (q.date) {
      // The title, illustration and other cards can disclose an answer, even
      // if the question itself did not change.
      if (!days.has(q.date)) days.set(q.date, [hash(visuals.get(q.edition))]);
      days.get(q.date).push(digest);
    }
  }
  const context = new Map([...days].map(([date, items]) => [date, hash(items)]));
  for (const q of rows) {
    if (q.date) versions.set(keyOf(q), hash([context.get(q.date), versions.get(keyOf(q))]));
  }
  return versions;
}
function attach(rows, visuals, file = ledger) {
  const versions = fingerprints(rows, visuals);
  const records = new Map();
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean)) {
    const r = JSON.parse(line);
    const key = keyOf(r);
    assert(typeof r.id === 'string' && !records.has(key), 'Invalid or duplicate review ' + key);
    assert(/^\d{4}-\d{2}-\d{2}$/.test(r.reviewed) && /^[a-f0-9]{64}$/.test(r.digest));
    assert(typeof r.sourceRead === 'boolean' && typeof r.comment === 'string' && r.comment.trim());
    records.set(key, r);
  }
  const stats = {reviewed:0, sourceRead:0, stale:0, pending:0, missing:0};
  // Linked checks only remain valid while both the source row and daily context match.
  const bankByDigest=new Map(rows.filter(q=>!q.date).map(q=>{
    const key=keyOf(q), digest=versions.get(key), record=records.get(key);
    return [digest,{q,valid:record?.sourceRead && record.digest===digest}];
  }));
  for (const q of rows) {
    const key = keyOf(q), r = records.get(key);
    delete q.review;
    delete q.needsReview;
    q.digest = versions.get(key);
    if (!r) { stats.pending++; continue; }
    records.delete(key);
    if (r.digest !== q.digest) { stats.stale++; q.needsReview=true; continue; }
    q.review = {reviewed:r.reviewed, sourceRead:r.sourceRead, comment:r.comment};
    if (!r.sourceRead && r.bankDigest && r.crossChecked) {
      const match=bankByDigest.get(r.bankDigest);
      if (!match?.valid || !q.date || match.q.id!==q.id || match.q.note!==q.note ||
          match.q.source!==q.source || match.q.options[0]!==q.options[0]) {
        delete q.review;
        q.needsReview=true;
        stats.stale++;
        continue;
      }
      q.review.sourceViaBank=r.bankDigest;
      stats.sourceViaBank=(stats.sourceViaBank||0)+1;
    }
    stats.reviewed++;
    if (r.sourceRead) stats.sourceRead++;
  }
  stats.missing = records.size;
  return stats;
}
module.exports = {attach, fingerprints, keyOf};

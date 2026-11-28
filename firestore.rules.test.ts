import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const draftPath = path.resolve(process.cwd(), 'DRAFT_firestore.rules');
const activePath = fs.existsSync(rulesPath) ? rulesPath : draftPath;

test('Firestore rules enforce Eight Pillars security invariants', () => {
  const rules = fs.readFileSync(activePath, 'utf8');

  // Pillar 1 & Phase 4: Default-deny catch-all and rules_version = 2
  assert.match(rules, /rules_version\s*=\s*'2'/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write:\s*if false;\s*\}/);

  // Pillar 2 & 3: ID hardening and validation helpers used on create/update
  assert.match(rules, /function isValidId\(id\)/);
  assert.match(rules, /isValidUserProfile\(incoming\(\), userId\)/);
  assert.match(rules, /isValidFamilyRoutine\(incoming\(\), userId, routineId\)/);
  assert.match(rules, /isValidCommunityPledge\(incoming\(\), pledgeId\)/);
  assert.match(rules, /isValidPledgeSupporter\(incoming\(\), pledgeId, supporterId\)/);

  // Pillar 6: PII isolation (users list denied, get/write restricted to verified owner)
  assert.match(rules, /match \/users\/\{userId\}[\s\S]*allow list:\s*if false;/);
  assert.match(rules, /request\.auth\.token\.email_verified == true/);

  // Pillar 7: Atomicity guarantee on pledge creation & supporter join/leave
  assert.match(rules, /existsAfter\(/);
  assert.match(rules, /getAfter\(/);

  // Pillar 8: No blanket allow list: if isSignedIn()
  assert.doesNotMatch(rules, /allow list:\s*if isSignedIn\(\)\s*;/);
});

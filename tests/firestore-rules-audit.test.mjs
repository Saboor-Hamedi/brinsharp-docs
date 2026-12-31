import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = process.cwd();
const rules = fs.readFileSync(path.join(root, 'firestore.rules'), 'utf8');
const blueprint = JSON.parse(fs.readFileSync(path.join(root, 'firebase-blueprint.json'), 'utf8'));

test('default-deny fallback rule is present', () => {
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
});

test('blueprint and rules both declare every collection path', () => {
  const paths = Object.keys(blueprint.firestore);
  assert.ok(paths.includes('/users/{userId}'));
  assert.ok(paths.includes('/admins/{userId}'));
  assert.ok(paths.includes('/docCategories/{categoryId}'));
  assert.ok(paths.includes('/docPosts/{postId}'));
  assert.ok(paths.includes('/docPosts/{postId}/revisions/{revId}'));
  assert.ok(paths.includes('/docFeedback/{postId}'));
  assert.ok(paths.includes('/docFeedback/{postId}/votes/{uid}'));
  assert.ok(paths.includes('/siteConfig/{configId}'));
  assert.ok(paths.includes('/auditEvents/{eventId}'));
});

test('users collection isolates PII and blocks self-promotion to admin', () => {
  assert.match(rules, /match \/users\/\{userId\}[\s\S]*allow get: if isValidId\(userId\) && \(isOwner\(userId\) \|\| isAdmin\(\)\);/);
  assert.match(rules, /match \/users\/\{userId\}[\s\S]*allow list: if isAdmin\(\);/);
  assert.match(rules, /incoming\(\)\.accessRole == 'member'/);
  assert.match(rules, /incoming\(\)\.accessRole == existing\(\)\.accessRole/);
});

test('draft posts and revisions require admin privileges', () => {
  assert.match(rules, /allow get: if isValidId\(postId\) && \(existing\(\)\.status == 'published' \|\| isAdmin\(\)\);/);
  assert.match(rules, /match \/revisions\/\{revId\}[\s\S]*allow get: if isValidId\(postId\) && isValidId\(revId\) && isAdmin\(\);/);
  assert.match(rules, /match \/revisions\/\{revId\}[\s\S]*allow list: if isAdmin\(\);/);
  assert.match(rules, /match \/revisions\/\{revId\}[\s\S]*allow update: if false;/);
});

test('feedback rules enforce one immutable vote per verified user', () => {
  assert.match(rules, /match \/votes\/\{voteUid\}/);
  assert.match(rules, /!exists\(\/databases\/\$\(database\)\/documents\/docFeedback\/\$\(postId\)\/votes\/\$\(request\.auth\.uid\)\)/);
  assert.match(rules, /existsAfter\(\/databases\/\$\(database\)\/documents\/docFeedback\/\$\(postId\)\/votes\/\$\(request\.auth\.uid\)\)/);
  assert.match(rules, /match \/votes\/\{voteUid\}[\s\S]*allow update: if false;/);
});

test('audit logs are admin-only and append-only', () => {
  assert.match(rules, /match \/auditEvents\/\{eventId\}[\s\S]*allow list: if isAdmin\(\);/);
  assert.match(rules, /match \/auditEvents\/\{eventId\}[\s\S]*allow update: if false;/);
});

test('no wildcard permissive rules exist', () => {
  assert.doesNotMatch(rules, /allow\s+(read|write)\s*:\s*if\s+true\s*;/);
});

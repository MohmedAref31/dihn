import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BRAIN_DUMP_PRESETS,
  FOCUS_CAP_DEFAULT,
  distillLocalBrainDump,
} from '../src/components/landing/landing-data';

test('Every curated Brain Dump preset obeys the Focus Cap of 3 and includes concrete Entry Steps', () => {
  assert.equal(BRAIN_DUMP_PRESETS.length, 3);
  for (const preset of BRAIN_DUMP_PRESETS) {
    assert.ok(preset.nowTask.title.length > 0);
    assert.ok(preset.nowTask.entryStep.length > 0);
    assert.ok(preset.nowTask.smallerEntryStep.length > 0);
    assert.ok(preset.nowTask.easierTaskTitle.length > 0);
    assert.ok(preset.nowTask.easierEntryStep.length > 0);
    assert.ok(
      1 + preset.todayQueue.length <= FOCUS_CAP_DEFAULT,
      `Preset ${preset.id} exceeds Focus Cap`,
    );
  }
});

test('distillLocalBrainDump splits multi-clause Arabic dumps, enforces Focus Cap 3, and parks ideas/overflow', () => {
  const result = distillLocalBrainDump(
    'لازم أرسل التقرير، وأرد على رسالة الفريق، وأرتّب المكتب، وأراجع الفاتورة، وعندي فكرة مشروع جانبي',
  );

  assert.equal(result.nowTask.title, 'أرسل التقرير');
  assert.match(result.nowTask.smallerEntryStep, /الملف/);
  assert.deepEqual(result.todayQueue, ['أرد على رسالة الفريق', 'أرتّب المكتب']);
  assert.ok(result.nowTask.entryStep.length > 0);
  assert.ok(result.nowTask.smallerEntryStep.length > 0);
  assert.equal(result.todayQueue.length, 2, 'Today Queue must cap at Focus Cap - 1 (2)');
  assert.ok(
    1 + result.todayQueue.length <= FOCUS_CAP_DEFAULT,
    'Now + Today Queue must not exceed Focus Cap',
  );
  assert.ok(result.memoryVault.length >= 2, 'Overflow and idea clauses must park in Memory Vault');
  assert.ok(result.memoryVault.some((item) => item.includes('مشروع جانبي')));
});

test('distillLocalBrainDump handles empty or whitespace input calmly', () => {
  const result = distillLocalBrainDump('   \n  ');
  assert.ok(result.nowTask.title.length > 0);
  assert.ok(result.nowTask.entryStep.length > 0);
  assert.equal(result.todayQueue.length, 0);
  assert.equal(result.memoryVault.length, 0);
});

test('distillLocalBrainDump promotes a single parked-style note to Now Task when nothing else exists', () => {
  const result = distillLocalBrainDump('فكرة أداة صغيرة لتنظيم الروابط');
  assert.equal(result.nowTask.title, 'فكرة أداة صغيرة لتنظيم الروابط');
  assert.equal(result.todayQueue.length, 0);
  assert.equal(result.memoryVault.length, 0);
});

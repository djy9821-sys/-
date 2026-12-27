import test from 'node:test';
import assert from 'node:assert/strict';

import { AUTO_GROUP } from '../src/utils/autoArchive.js';
import {
  askToKeepStorage, BACKUP_EVERY_DAYS, BACKUP_MANY_NEW, BACKUP_MIN, BACKUP_SNOOZE_DAYS, backupReminderOf, describeBackupReminder, isIosSafari, isWorthKeeping, markBackedUp, readBackupState, snoozeBackup,
} from '../src/utils/backupReminder.js';

const DAY = 86_400_000;
const NOW = new Date('2026-12-27T12:00:00+08:00').getTime();
const filed = (count, createdAt = NOW - 90 * DAY) => Array.from({ length: count }, (_, index) => ({ id: `f${index}`, name: '试盘', group: 'customer', createdAt }));
const auto = (count, extra = {}) => Array.from({ length: count }, (_, index) => ({ id: `a${index}`, name: '试盘', group: AUTO_GROUP, createdAt: NOW - DAY, ...extra }));
const fakeStorage = () => {
  const data = new Map();
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
};

test('只数值得留的：归到分组里的，和对过往事的；随手排的不算', () => {
  assert.equal(isWorthKeeping({ group: 'friend' }), true);
  assert.equal(isWorthKeeping({ group: AUTO_GROUP }), false);
  assert.equal(isWorthKeeping({ group: AUTO_GROUP, pastCheck: { answers: { y2020: 'bad' }, total: 3, hits: 2, mainHits: 2 } }), true);
  assert.equal(backupReminderOf(auto(200), { now: NOW }), null, '自动记了两百条也不催');
  assert.equal(backupReminderOf(filed(BACKUP_MIN - 1), { now: NOW }), null, '一两条不催');
  assert.deepEqual(backupReminderOf([...filed(BACKUP_MIN), ...auto(50)], { now: NOW }), { kind: 'never', count: BACKUP_MIN, lastAt: 0 });
});

test('备份过以后：又添了十条马上提醒，三条以上的隔一个月提醒，少于三条不提醒', () => {
  const lastAt = NOW - 5 * DAY;
  assert.equal(backupReminderOf(filed(30, lastAt - DAY), { lastAt, now: NOW }), null, '都备份过了');
  const some = [...filed(30, lastAt - DAY), ...filed(BACKUP_MANY_NEW - 1, lastAt + 1)];
  assert.equal(backupReminderOf(some, { lastAt, now: NOW }), null);
  assert.deepEqual(backupReminderOf([...some, ...filed(1, lastAt + 1)], { lastAt, now: NOW }), { kind: 'again', count: BACKUP_MANY_NEW, lastAt });
  const old = NOW - (BACKUP_EVERY_DAYS + 1) * DAY;
  assert.deepEqual(backupReminderOf(filed(BACKUP_MIN, old + 1), { lastAt: old, now: NOW }), { kind: 'again', count: BACKUP_MIN, lastAt: old });
  assert.equal(backupReminderOf(filed(BACKUP_MIN - 1, old + 1), { lastAt: old, now: NOW }), null);
  // 打开旧盘会改更新时间，不算又添了一条。
  const reopened = filed(20, lastAt - DAY).map((record) => ({ ...record, updatedAt: NOW }));
  assert.equal(backupReminderOf(reopened, { lastAt, now: NOW }), null);
});

test('点「过几天再说」歇一个星期；备份的日子记得住；存储坏了照旧提醒，不出错', () => {
  const storage = fakeStorage();
  assert.deepEqual(readBackupState(storage), { lastAt: 0, snoozedUntil: 0 });
  snoozeBackup(NOW, storage);
  const records = filed(5);
  assert.equal(backupReminderOf(records, { ...readBackupState(storage), now: NOW + DAY }), null);
  assert.equal(backupReminderOf(records, { ...readBackupState(storage), now: NOW + BACKUP_SNOOZE_DAYS * DAY })?.count, 5);
  markBackedUp(NOW, storage);
  assert.equal(readBackupState(storage).lastAt, NOW);
  storage.setItem('gushupai-last-backup', '坏了');
  assert.equal(readBackupState(storage).lastAt, 0);
  const broken = { getItem: () => { throw new Error('读不了'); }, setItem: () => { throw new Error('写不了'); } };
  assert.deepEqual(readBackupState(broken), { lastAt: 0, snoozedUntil: 0 });
  assert.doesNotThrow(() => { markBackedUp(NOW, broken); snoozeBackup(NOW, broken); });
  assert.equal(backupReminderOf(null, { now: NOW }), null);
});

test('提醒的话：几条、为什么、怎么办；会自己清数据的只对苹果手机的 Safari 说', () => {
  const never = describeBackupReminder({ kind: 'never', count: 12, lastAt: 0 });
  assert.equal(never, '12 条命盘只存在这台设备的浏览器里。换手机、清浏览器数据，就没了。下载一份备份，存到网盘，或者发给自己。');
  const again = describeBackupReminder({ kind: 'again', count: 10, lastAt: new Date(2026, 11, 1, 9).getTime() }, { safari: true });
  assert.equal(again, '上回备份是 12 月 1 日，之后又添了 10 条，只存在这台设备的浏览器里。换手机、清浏览器数据，就没了；苹果手机的 Safari，七天没点进来也可能自动清掉。下载一份备份，存到网盘，或者发给自己。');
  assert.equal(describeBackupReminder(null), '');

  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
  assert.equal(isIosSafari({ userAgent: iphone }), true);
  assert.equal(isIosSafari({ userAgent: iphone, standalone: true }), false, '加到主屏幕的另算日子');
  assert.equal(isIosSafari({ userAgent: iphone.replace('Version/18.1', 'CriOS/131.0') }), false);
  assert.equal(isIosSafari({ userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36' }), false);
  assert.equal(isIosSafari({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15', maxTouchPoints: 5 }), true, '平板报的是电脑的名字');
  assert.equal(isIosSafari({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15', maxTouchPoints: 0 }), false);
  assert.equal(isIosSafari(undefined), false);
});

test('请浏览器别自动清档案：火狐会弹窗，不去问；别的问一次，不给也不出错', async () => {
  const calls = [];
  const nav = (userAgent, persisted, answer) => ({ userAgent, storage: { persisted: async () => persisted, persist: async () => { calls.push(userAgent); return answer; } } });
  assert.equal(await askToKeepStorage(nav('Chrome', false, true)), true);
  assert.equal(await askToKeepStorage(nav('Chrome', true, false)), true, '已经答应过的不再问');
  assert.equal(await askToKeepStorage(nav('Safari', false, false)), false);
  assert.equal(await askToKeepStorage(nav('Firefox', false, true)), false);
  assert.deepEqual(calls, ['Chrome', 'Safari']);
  assert.equal(await askToKeepStorage({ storage: {} }), false);
  assert.equal(await askToKeepStorage({ storage: { persist: async () => { throw new Error('不给'); } } }), false);
});

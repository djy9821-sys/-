/**
 * 该不该提醒备份。档案只存在这台设备的浏览器里：换手机、清浏览器数据就没了；苹果手机的 Safari 还会自己清——
 * 用了七天浏览器、一次都没点进这个网站的，网页存的东西会被系统删掉（MDN「Storage quotas and eviction criteria」）。
 *
 * 只数值得留的：归到分组里的，和对过往事的。起盘时自动记下、没动过的不算，免得谁排几张盘都被催。
 * 「又添了几条」看存入的时间，不看更新时间：打开一张旧盘也会改更新时间，算进去就数多了。
 */
import { isAutoRecord } from './autoArchive.js';
import { pastCountsOf } from './pastRecord.js';

const LAST_KEY = 'gushupai-last-backup';
const SNOOZE_KEY = 'gushupai-backup-snooze';
const DAY = 86_400_000;

/** 存了几条才提醒；备份以后又添了多少条马上提醒；没那么多的，隔多少天提醒；点了「过几天再说」，歇几天。 */
export const BACKUP_MIN = 3;
export const BACKUP_MANY_NEW = 10;
export const BACKUP_EVERY_DAYS = 30;
export const BACKUP_SNOOZE_DAYS = 7;

/** 备份、推迟提醒以后发这个事件，页面上的提醒跟着收起来。 */
export const BACKUP_EVENT = 'backup-updated';

export const isWorthKeeping = (record) => !isAutoRecord(record) || pastCountsOf(record) !== null;

const readTime = (storage, key) => {
  try {
    const value = Number(storage?.getItem(key));
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
};
const writeTime = (storage, key, value) => {
  try {
    storage?.setItem(key, String(value));
  } catch {
    // 记不住也不要紧：下回照旧提醒
  }
  try {
    globalThis.window?.dispatchEvent?.(new Event(BACKUP_EVENT));
  } catch {
    // 没有页面的环境
  }
};

export const readBackupState = (storage = globalThis.localStorage) => ({ lastAt: readTime(storage, LAST_KEY), snoozedUntil: readTime(storage, SNOOZE_KEY) });
export const markBackedUp = (now = Date.now(), storage = globalThis.localStorage) => writeTime(storage, LAST_KEY, now);
export const snoozeBackup = (now = Date.now(), storage = globalThis.localStorage) => writeTime(storage, SNOOZE_KEY, now + BACKUP_SNOOZE_DAYS * DAY);

/**
 * @param {Array<object>} records 档案里的全部记录
 * @param {{ lastAt?: number, snoozedUntil?: number, now?: number }} state readBackupState 的结果
 * @returns {{ kind: 'never'|'again', count: number, lastAt: number }|null} 不用提醒时是 null
 */
export const backupReminderOf = (records, { lastAt = 0, snoozedUntil = 0, now = Date.now() } = {}) => {
  if (now < snoozedUntil) return null;
  const kept = (records ?? []).filter(isWorthKeeping);
  if (!lastAt) return kept.length >= BACKUP_MIN ? { kind: 'never', count: kept.length, lastAt: 0 } : null;
  const added = kept.filter((record) => Number(record.createdAt) > lastAt).length;
  const due = added >= BACKUP_MANY_NEW || (added >= BACKUP_MIN && now - lastAt >= BACKUP_EVERY_DAYS * DAY);
  return due ? { kind: 'again', count: added, lastAt } : null;
};

/**
 * 请浏览器别在存储紧张的时候自动清掉档案。Chrome、Edge、Safari 自己决定给不给，不弹窗；火狐会弹窗问人，就不去问了。
 * @returns {Promise<boolean>} 答应了没有
 */
export const askToKeepStorage = async (nav = globalThis.navigator) => {
  if (typeof nav?.storage?.persist !== 'function' || /Firefox|FxiOS/.test(nav.userAgent ?? '')) return false;
  try {
    return (await nav.storage.persisted?.()) || (await nav.storage.persist());
  } catch {
    return false;
  }
};

/** 是不是苹果手机、平板自带的 Safari（别的浏览器、加到主屏幕的不算）：会自己清数据的只说给它听。 */
export const isIosSafari = (nav = globalThis.navigator) => {
  const agent = nav?.userAgent ?? '';
  const apple = /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && (nav?.maxTouchPoints ?? 0) > 1);
  return apple && /Safari/.test(agent) && !/CriOS|FxiOS|EdgiOS|OPiOS|MicroMessenger|WhatsApp/.test(agent) && nav?.standalone !== true;
};

/** 提醒的话。 */
export const describeBackupReminder = (reminder, { safari = false } = {}) => {
  if (!reminder) return '';
  const at = new Date(reminder.lastAt);
  const lead = reminder.kind === 'never'
    ? `${reminder.count} 条命盘只存在这台设备的浏览器里。`
    : `上回备份是 ${at.getMonth() + 1} 月 ${at.getDate()} 日，之后又添了 ${reminder.count} 条，只存在这台设备的浏览器里。`;
  return `${lead}换手机、清浏览器数据，就没了${safari ? '；苹果手机的 Safari，七天没点进来也可能自动清掉' : ''}。下载一份备份，存到网盘，或者发给自己。`;
};

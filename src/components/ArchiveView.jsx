import React, { useEffect, useMemo, useState } from 'react';
import {
    AlertCircle,
    Archive,
    ArrowLeft,
    ArrowRight,
    Briefcase,
    CheckCircle2,
    Download,
    Folder,
    Heart,
    History,
    Search,
    Trash2,
    Upload,
    User,
    Users,
    X,
} from 'lucide-react';
import { archiveManager } from '../utils/archiveManager';
import { parseClockTime, recordToBaziForm } from '../utils/baziRecord';
import { AUTO_GROUP, AUTO_GROUP_LABEL, AUTO_RECORD_LIMIT, clearAutoRecords, isAutoArchiveEnabled, isAutoRecord, setAutoArchiveEnabled } from '../utils/autoArchive';
import { describeLiuYaoRecord, isLiuYaoRecord } from '../utils/liuyaoRecord';
import { describePastStanding } from '../utils/pastRecord';
import { track } from '../utils/analytics';
import { isNativeShell } from '../utils/nativeShell';
import { askToKeepStorage, describeBackupReminder, isIosSafari, isWorthKeeping, markBackedUp, snoozeBackup } from '../utils/backupReminder';
import PastLedgerCard from './archive/PastLedgerCard';
import { useBackupReminder } from './archive/useBackupReminder';

const GROUP_META = {
    self: { label: '自己', icon: User },
    father: { label: '父亲', icon: Users },
    mother: { label: '母亲', icon: Users },
    son: { label: '儿子', icon: Users },
    daughter: { label: '女儿', icon: Users },
    girlfriend: { label: '女友', icon: Heart },
    boyfriend: { label: '男友', icon: Heart },
    family: { label: '家人', icon: Users },
    friend: { label: '朋友', icon: Users },
    customer: { label: '客户', icon: Briefcase },
    other: { label: '其他', icon: Folder },
    ungrouped: { label: '未分组', icon: Folder },
    // 起盘时自动记下的：还没归到上面哪一组。
    [AUTO_GROUP]: { label: AUTO_GROUP_LABEL, icon: History },
};

const GROUP_ORDER = [
    'self', 'father', 'mother', 'son', 'daughter', 'girlfriend', 'boyfriend',
    'family', 'friend', 'customer', 'other', 'ungrouped', AUTO_GROUP,
];

const TIME_LABELS = {
    0: '早子时', 1: '丑时', 2: '寅时', 3: '卯时', 4: '辰时', 5: '巳时', 6: '午时',
    7: '未时', 8: '申时', 9: '酉时', 10: '戌时', 11: '亥时', 12: '晚子时',
};

const TYPE_LABELS = {
    ziwei: '紫微斗数',
    bazi: '八字',
    liuyao: '六爻卦例',
    money: '金钱卦',
    unknown: '其他记录',
};

const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

const toDisplayText = (value, fallback = '') => (
    typeof value === 'string' || typeof value === 'number'
        ? String(value).trim() || fallback
        : fallback
);

const getGroupId = (record) => {
    const groupId = toDisplayText(record?.group, 'ungrouped');
    return hasOwn(GROUP_META, groupId) ? groupId : 'other';
};

const getGroupMeta = (groupId) => (
    hasOwn(GROUP_META, groupId) ? GROUP_META[groupId] : GROUP_META.other
);

const getRecordDate = (record) => toDisplayText(
    record?.birthDate
    || record?.solarDate
    || record?.data?.birthDate
    || record?.data?.solarDate,
    '日期未记录',
);

const getRecordType = (record) => (
    hasOwn(TYPE_LABELS, record?.type) ? TYPE_LABELS[record.type] : TYPE_LABELS.unknown
);

const getCalendarLabel = (record) => {
    if (record?.calendarType === 'lunar') return '农历';
    if (record?.calendarType === 'solar' || (!record?.calendarType && record?.solarDate)) return '公历';
    return '历法未记录';
};

const getGenderLabel = (record) => (
    record?.gender === 'male' ? '乾造' : record?.gender === 'female' ? '坤造' : '性别未记录'
);

const canOpenRecord = (record) => (record?.type === 'liuyao' ? isLiuYaoRecord(record) : record?.type === 'bazi' ? recordToBaziForm(record) !== null : record?.type === 'ziwei'
    && ['male', 'female'].includes(record?.gender)
    && (
        ['solar', 'lunar'].includes(record?.calendarType)
        || (!record?.calendarType && Boolean(record?.solarDate || record?.data?.solarDate))
    )
    && record?.timeHour != null
    && record.timeHour !== ''
    && Number.isInteger(Number(record?.timeHour))
    && Number(record?.timeHour) >= 0
    && Number(record?.timeHour) <= 12
    && getRecordDate(record) !== '日期未记录');

const prepareImportedRecord = (record) => {
    if (!isPlainObject(record)) return null;
    const id = toDisplayText(record.id);
    const name = toDisplayText(record.name);
    if (!id || !name) return null;

    const timeHour = Number(record.timeHour);
    const importedType = toDisplayText(record.type, 'unknown');
    const importedGroup = toDisplayText(record.group, 'ungrouped');
    return {
        ...record,
        id,
        name,
        type: hasOwn(TYPE_LABELS, importedType) ? importedType : 'unknown',
        group: hasOwn(GROUP_META, importedGroup) ? importedGroup : 'other',
        note: toDisplayText(record.note),
        gender: ['male', 'female'].includes(record.gender) ? record.gender : undefined,
        calendarType: ['solar', 'lunar'].includes(record.calendarType) ? record.calendarType : undefined,
        birthDate: toDisplayText(record.birthDate),
        solarDate: toDisplayText(record.solarDate),
        timeHour: Number.isInteger(timeHour) && timeHour >= 0 && timeHour <= 12 ? timeHour : undefined,
        data: isPlainObject(record.data) ? record.data : {},
        createdAt: Number.isFinite(Number(record.createdAt)) ? Number(record.createdAt) : Date.now(),
        updatedAt: Number.isFinite(Number(record.updatedAt)) ? Number(record.updatedAt) : Date.now(),
    };
};

// 往事对得怎样那一小段的颜色：对上的绿，一半的黄，对不上的红。
const PAST_TONE_CLASS = { good: 'font-bold text-[#245a52]', mixed: 'font-bold text-[#7f4b12]', bad: 'font-bold text-[#8f3027]', neutral: '' };

// 列表里每条记录的说明文字：命盘记录显示生辰，六爻卦例显示本卦变卦与起卦时间。八字对过往事的，末尾带一段对得怎样（{ text, tone }）。
const getRecordSummaryParts = (record) => {
    if (record?.type === 'liuyao') {
        const summary = describeLiuYaoRecord(record);
        return [getRecordType(record), summary.topicText, summary.hexagramText, summary.castText, summary.dayText, summary.methodText].filter(Boolean);
    }
    return [
        getRecordType(record), getGenderLabel(record), `${getCalendarLabel(record)} ${getRecordDate(record)}`, getRecordTime(record), getAutoRecordedAt(record),
        describePastStanding(record),
    ].filter(Boolean);
};

// 自动记录：标出是哪天记下的，方便按「昨天排的那个人」来找。
const getAutoRecordedAt = (record) => {
    if (!isAutoRecord(record)) return '';
    const at = new Date(Number(record.updatedAt ?? record.createdAt));
    if (Number.isNaN(at.getTime())) return '';
    const pad = (value) => String(value).padStart(2, '0');
    return `${at.getMonth() + 1}月${at.getDate()}日 ${pad(at.getHours())}:${pad(at.getMinutes())} 记`;
};

const getRecordTime = (record) => {
    if (record?.type === 'bazi' && record?.data?.timeMode === 'unknown') return '时辰不详';
    if (record?.timeHour == null || record.timeHour === '') return '时辰未记录';
    const value = Number(record?.timeHour);
    const label = Number.isInteger(value) && TIME_LABELS[value] ? TIME_LABELS[value] : '';
    // 八字精确到分钟的命盘：显示钟表时间，时辰是按真太阳时换算的结果。
    const exactClock = record?.type === 'bazi' && record?.data?.timeMode === 'exact' && parseClockTime(record.data.clockTime);
    if (exactClock && label) return `${record.data.clockTime} ${label}`;
    return label || '时辰未记录';
};

export default function ArchiveView({ onBack, onLoadRecord }) {
    const [records, setRecords] = useState([]);
    const [activeGroup, setActiveGroup] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [pendingDeleteId, setPendingDeleteId] = useState(null);
    const [notice, setNotice] = useState(null);
    // 起盘后自动记到档案的开关，和「清空自动记录」的二次确认。
    const [autoEnabled, setAutoEnabled] = useState(() => isAutoArchiveEnabled());
    const [confirmingClearAuto, setConfirmingClearAuto] = useState(false);
    const backupReminder = useBackupReminder();

    useEffect(() => {
        const refreshRecords = () => setRecords(archiveManager.getRecords());
        refreshRecords();
        if (archiveManager.getRecords().some(isWorthKeeping)) askToKeepStorage();
        window.addEventListener('archive-updated', refreshRecords);
        return () => window.removeEventListener('archive-updated', refreshRecords);
    }, []);

    const groupCounts = useMemo(() => records.reduce((counts, record) => {
        const groupId = getGroupId(record);
        counts[groupId] = (counts[groupId] ?? 0) + 1;
        return counts;
    }, {}), [records]);

    const groupOptions = useMemo(() => {
        const presentGroups = Object.keys(groupCounts);
        const orderedGroups = [
            ...GROUP_ORDER.filter((groupId) => presentGroups.includes(groupId)),
            ...presentGroups.filter((groupId) => !GROUP_ORDER.includes(groupId)).sort(),
        ];
        return [
            { id: 'all', label: '全部', icon: Archive, count: records.length },
            ...orderedGroups.map((groupId) => ({
                id: groupId,
                ...getGroupMeta(groupId),
                count: groupCounts[groupId],
            })),
        ];
    }, [groupCounts, records.length]);

    // 标题下面那一行：归好组的有几组，起盘时自动记下、还没归组的有几条。
    const autoCount = groupCounts[AUTO_GROUP] ?? 0;
    const filedGroupCount = Object.keys(groupCounts).length - (autoCount > 0 ? 1 : 0);
    const summaryLine = records.length === 0
        ? (autoEnabled ? '排过的八字、紫微命盘会自动记在这里' : '排盘后点「存入档案」，命盘会留在这里')
        : filedGroupCount > 0
            ? `已整理为 ${filedGroupCount} 个分组${autoCount > 0 ? `，另有 ${autoCount} 条自动记录` : ''}`
            : `${autoCount} 条都是起盘时自动记下的，还没有归到分组`;

    const resolvedActiveGroup = activeGroup === 'all' || groupCounts[activeGroup]
        ? activeGroup
        : 'all';

    const filteredRecords = useMemo(() => {
        const query = searchQuery.trim().toLocaleLowerCase('zh-CN');
        return records.filter((record) => {
            const matchesGroup = resolvedActiveGroup === 'all' || getGroupId(record) === resolvedActiveGroup;
            const searchableText = [
                toDisplayText(record?.name),
                toDisplayText(record?.note),
                ...getRecordSummaryParts(record).map((part) => (typeof part === 'string' ? part : part.text)),
                getGroupMeta(getGroupId(record)).label,
            ].filter(Boolean).join(' ').toLocaleLowerCase('zh-CN');
            return matchesGroup && (!query || searchableText.includes(query));
        });
    }, [records, resolvedActiveGroup, searchQuery]);

    const groupedRecords = useMemo(() => {
        if (resolvedActiveGroup !== 'all') {
            return filteredRecords.length > 0
                ? [{ id: resolvedActiveGroup, ...getGroupMeta(resolvedActiveGroup), records: filteredRecords }]
                : [];
        }

        const recordsByGroup = filteredRecords.reduce((groups, record) => {
            const groupId = getGroupId(record);
            if (!groups.has(groupId)) groups.set(groupId, []);
            groups.get(groupId).push(record);
            return groups;
        }, new Map());

        const orderedIds = [
            ...GROUP_ORDER.filter((groupId) => recordsByGroup.has(groupId)),
            ...Array.from(recordsByGroup.keys()).filter((groupId) => !GROUP_ORDER.includes(groupId)).sort(),
        ];
        return orderedIds.map((groupId) => ({
            id: groupId,
            ...getGroupMeta(groupId),
            records: recordsByGroup.get(groupId),
        }));
    }, [resolvedActiveGroup, filteredRecords]);

    const confirmDelete = (record) => {
        const deleted = archiveManager.deleteRecord(record.id);
        if (!deleted) {
            setNotice({ type: 'error', message: '删除失败，请检查浏览器存储空间后重试。' });
            return;
        }
        setRecords(archiveManager.getRecords());
        setPendingDeleteId(null);
        setNotice({ type: 'success', message: `“${record.name || '未命名'}”已从档案中删除。` });
        track('archive_delete', { record_type: record.type ?? 'unknown' });
    };

    const toggleAutoArchive = (enabled) => {
        if (!setAutoArchiveEnabled(enabled)) {
            setNotice({ type: 'error', message: '设置没有保存下来，请检查浏览器存储后重试。' });
            return;
        }
        setAutoEnabled(enabled);
        setNotice({
            type: 'info',
            message: enabled
                ? '已打开：以后每次起盘都会在「自动记录」里记一条。'
                : '已关闭：以后起盘不再自动记录，要留的命盘请点「存入档案」。已经记下的不会删除。',
        });
        track('archive_auto_toggle', { enabled });
    };

    const confirmClearAuto = () => {
        const removed = clearAutoRecords(archiveManager);
        setConfirmingClearAuto(false);
        if (!removed) {
            setNotice({ type: 'error', message: '清空失败，请检查浏览器存储空间后重试。' });
            return;
        }
        setRecords(archiveManager.getRecords());
        setPendingDeleteId(null);
        setNotice({ type: 'success', message: `已清空 ${removed.length} 条自动记录；归到分组里的命盘没有动。` });
        track('archive_auto_clear', { count: removed.length });
    };

    const handleBackup = () => {
        archiveManager.exportData();
        markBackedUp();
        setNotice({ type: 'success', message: isNativeShell() ? `已打开系统分享面板保存 ${records.length} 条档案的 JSON 备份：可存到「文件」或发给自己。` : `已下载 ${records.length} 条档案的 JSON 备份。再存一份到网盘，或者发给自己，手机丢了也找得回来。` });
        track('archive_export', { count: records.length });
    };

    const handleImport = (event) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (!file) return;
        if (file.size > MAX_IMPORT_BYTES) {
            setNotice({ type: 'error', message: '备份文件超过 2MB，为保护本机档案未执行导入。' });
            return;
        }

        setNotice({ type: 'info', message: `正在读取“${file.name}”…` });
        const reader = new FileReader();
        reader.onload = ({ target }) => {
            try {
                const parsed = JSON.parse(String(target?.result ?? ''));
                if (!Array.isArray(parsed)) throw new Error('备份根节点不是数组');

                const existingIds = new Set(archiveManager.getRecords().map((record) => toDisplayText(record?.id)).filter(Boolean));
                const prepared = parsed.map(prepareImportedRecord);
                const valid = prepared.filter(Boolean);
                const fresh = valid.filter((record) => !existingIds.has(record.id));
                const invalidCount = prepared.length - valid.length;
                const conflictCount = valid.length - fresh.length;

                if (fresh.length === 0) {
                    setNotice({
                        type: 'info',
                        message: conflictCount > 0
                            ? `未新增档案：${conflictCount} 条同 ID 档案已保留本机版本${invalidCount ? `，另跳过 ${invalidCount} 条无效记录` : ''}。`
                            : '备份中没有可导入的有效档案。',
                    });
                    return;
                }

                const result = archiveManager.importData(JSON.stringify(fresh));
                if (!result.success) throw new Error(result.error || '写入失败');
                setRecords(archiveManager.getRecords());
                setPendingDeleteId(null);
                track('archive_import', { count: fresh.length, skipped: invalidCount + conflictCount });
                setNotice({
                    type: 'success',
                    message: `新增 ${fresh.length} 条档案${conflictCount ? `，保留 ${conflictCount} 条本机同 ID 档案` : ''}${invalidCount ? `，跳过 ${invalidCount} 条无效记录` : ''}。`,
                });
            } catch {
                setNotice({ type: 'error', message: '导入失败：请选择由本页面导出的 JSON 备份文件。' });
            }
        };
        reader.onerror = () => {
            setNotice({ type: 'error', message: '文件读取失败，请重新选择备份文件。' });
        };
        reader.readAsText(file);
    };

    const clearFilters = () => {
        setActiveGroup('all');
        setSearchQuery('');
    };

    return (
        <div className="relative flex h-full flex-1 flex-col overflow-hidden bg-[#090806] text-stone-100 animate-in fade-in duration-300">
            <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
                <div className="absolute -right-28 -top-24 size-72 rounded-full bg-[#245f58]/10 blur-3xl" />
                <div className="absolute -bottom-32 -left-20 size-72 rounded-full bg-[#8f352d]/10 blur-3xl" />
            </div>

            <header
                className="relative z-10 flex shrink-0 items-center gap-3 border-b border-[#d8cbae]/10 bg-[#0d0b09]/90 px-3 pb-3 backdrop-blur-xl sm:px-4"
                style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
            >
                <button
                    type="button"
                    onClick={onBack}
                    aria-label="返回首页"
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-[#d5b876] transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#61a69c]"
                >
                    <ArrowLeft className="size-5" aria-hidden="true" />
                </button>
                <div className="flex min-w-0 items-center gap-2.5">
                    <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-[#9f3c32]/50 bg-[#782a25]/30 font-serif text-sm font-bold text-[#e0aaa3]" aria-hidden="true">藏</span>
                    <div className="min-w-0">
                        <h1 className="truncate text-lg font-bold tracking-[0.14em]">命盘档案</h1>
                        <p className="text-[12px] tracking-[0.18em] text-stone-400">本机保存 · 随时调阅</p>
                    </div>
                </div>
            </header>

            <main className="relative z-10 flex-1 overflow-y-auto px-3 py-4 sm:px-4 sm:py-6">
                <div className="mx-auto max-w-4xl space-y-4">
                    <section className="overflow-hidden rounded-[24px] border border-[#d0c4b2] bg-[#f2eadc] text-[#302a25] shadow-2xl shadow-black/25" aria-labelledby="archive-summary-title">
                        <div className="flex flex-col gap-4 border-b border-[#cabda8]/80 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                            <div>
                                <p className="text-[12px] font-semibold tracking-[0.2em] text-[#6b6258]">本机档案库</p>
                                <h2 id="archive-summary-title" className="mt-1 font-serif text-2xl font-bold text-[#2e2924]">
                                    共 {records.length} 条命盘
                                </h2>
                                <p className="mt-1 text-xs leading-5 text-[#5f574f]">{summaryLine}</p>
                            </div>
                            <div className="grid grid-cols-2 gap-2 sm:flex">
                                <label className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#82745f] bg-[#fffaf0]/70 px-3 text-sm font-bold text-[#5c544a] transition-colors hover:bg-[#fffaf0] focus-within:ring-2 focus-within:ring-[#2d6b62]">
                                    <Upload className="size-4 text-[#2d6b62]" aria-hidden="true" />
                                    导入档案
                                    <input type="file" accept="application/json,.json" onChange={handleImport} className="sr-only" />
                                </label>
                                <button
                                    type="button"
                                    onClick={handleBackup}
                                    disabled={records.length === 0}
                                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#2d6b62] px-3 text-sm font-bold text-white transition-colors hover:bg-[#245950] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#70b2a8] disabled:cursor-not-allowed disabled:bg-[#9a9488]"
                                >
                                    <Download className="size-4" aria-hidden="true" />
                                    下载备份
                                </button>
                            </div>
                        </div>

                        {backupReminder && (
                            <div className="border-b border-[#b06a1f]/35 bg-[#b06a1f]/[0.09] px-4 py-3 sm:px-6" role="note" data-testid="archive-backup-reminder">
                                <p className="text-sm leading-6 text-[#6b3f0e]"><b className="font-bold">该备份了。</b>{describeBackupReminder(backupReminder, { safari: isIosSafari() })}</p>
                                <div className="mt-1.5 flex flex-wrap items-center gap-x-4">
                                    <button type="button" onClick={handleBackup} className="inline-flex min-h-11 items-center rounded-xl bg-[#7f4b12] px-4 text-sm font-bold text-white hover:bg-[#6b3f0e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b06a1f]">现在备份</button>
                                    <button type="button" onClick={() => { snoozeBackup(); track('backup_snooze'); }} className="inline-flex min-h-11 items-center text-sm font-bold text-[#7f4b12] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b06a1f]">过几天再说</button>
                                </div>
                            </div>
                        )}

                        <p className="border-b border-[#cabda8]/70 px-4 py-2 text-[12px] leading-5 text-[#6b6258] sm:px-6">
                            备份文件里有姓名和出生资料，没有加密，请存到信得过的地方。换了手机，在这一页点「导入档案」就能找回来。
                        </p>

                        <PastLedgerCard records={records} onOpen={onLoadRecord} />

                        <label className="flex min-h-11 cursor-pointer items-start gap-2.5 border-b border-[#cabda8]/70 px-4 py-2.5 sm:px-6">
                            <input type="checkbox" checked={autoEnabled} onChange={(event) => toggleAutoArchive(event.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[#2d6b62]" />
                            <span className="text-xs leading-5 text-[#5c544a]">
                                <strong className="font-bold text-[#3b342e]">起盘后自动记到档案</strong>
                                <span className="block text-[12px] text-[#6b6258]">排过的八字、紫微命盘自动记在「{AUTO_GROUP_LABEL}」里，只存在这台设备上，最多留 {AUTO_RECORD_LIMIT} 条。别人共用这台设备时可以关掉。</span>
                            </span>
                        </label>

                        {notice && (
                            <div
                                role={notice.type === 'error' ? 'alert' : 'status'}
                                aria-live="polite"
                                className={`mx-4 mt-4 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs leading-5 sm:mx-6 ${notice.type === 'error'
                                    ? 'border-[#a33b30]/35 bg-[#a33b30]/[0.07] text-[#87342d]'
                                    : notice.type === 'info'
                                        ? 'border-[#9b8252]/35 bg-[#c9a85c]/[0.09] text-[#765e2d]'
                                        : 'border-[#2d6b62]/35 bg-[#2d6b62]/[0.07] text-[#245a52]'
                                }`}
                            >
                                {notice.type === 'error'
                                    ? <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                                    : <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />}
                                <span className="flex-1">{notice.message}</span>
                                <button type="button" onClick={() => setNotice(null)} aria-label="关闭提示" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d6b62]">
                                    <X className="size-3.5" aria-hidden="true" />
                                </button>
                            </div>
                        )}

                        <div className="space-y-3 px-4 py-4 sm:px-6">
                            <div className="relative">
                                <label htmlFor="archive-search" className="sr-only">搜索姓名、备注、日期或类型</label>
                                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#6b6258]" aria-hidden="true" />
                                <input
                                    id="archive-search"
                                    type="search"
                                    value={searchQuery}
                                    onChange={(event) => setSearchQuery(event.target.value)}
                                    placeholder="搜索姓名、备注、日期或类型"
                                    className="min-h-11 w-full rounded-xl border border-[#b9ad98] bg-[#fffaf0]/75 py-2 pl-10 pr-4 text-sm text-[#302a25] outline-none placeholder:text-[#6b6258] focus:border-[#2d6b62] focus:ring-2 focus:ring-[#2d6b62]/15"
                                />
                            </div>

                            <div className="-mx-1 overflow-x-auto px-1 pb-1">
                                <div className="flex w-max min-w-full gap-2" role="group" aria-label="档案分组筛选">
                                    {groupOptions.map((group) => {
                                        const Icon = group.icon;
                                        const isActive = resolvedActiveGroup === group.id;
                                        return (
                                            <button
                                                key={group.id}
                                                type="button"
                                                onClick={() => setActiveGroup(group.id)}
                                                aria-pressed={isActive}
                                                className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d6b62] ${isActive
                                                    ? 'border-[#2d6b62] bg-[#2d6b62] text-white'
                                                    : 'border-[#b9ad98] bg-[#fffaf0]/65 text-[#5f574f] hover:border-[#81735f]'
                                                }`}
                                            >
                                                <Icon className="size-3.5" aria-hidden="true" />
                                                {group.label}
                                                <span className={`tabular-nums ${isActive ? 'text-white/75' : 'text-[#6b6258]'}`}>{group.count}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <p className="text-[12px] text-[#6b6258]" aria-live="polite">
                                当前显示 {filteredRecords.length} 条{records.length !== filteredRecords.length ? `，档案库共 ${records.length} 条` : ''}
                            </p>
                        </div>
                    </section>

                    {filteredRecords.length === 0 ? (
                        <section className="rounded-[24px] border border-[#d0c4b2] bg-[#f2eadc] px-5 py-12 text-center text-[#302a25] shadow-xl shadow-black/20" aria-label="档案空状态">
                            <span className="mx-auto inline-flex size-14 items-center justify-center rounded-2xl border border-[#b9ad98] bg-[#fffaf0]/70 text-[#2d6b62]">
                                <Archive className="size-7" aria-hidden="true" />
                            </span>
                            <h2 className="mt-4 font-serif text-xl font-bold">
                                {records.length === 0 ? '档案里还没有命盘' : '没有找到符合条件的档案'}
                            </h2>
                            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[#5f574f]">
                                {records.length === 0
                                    ? (autoEnabled ? '排一次八字或紫微，命盘就会自动记在这里，只存在这台设备上。' : '自动记录已关闭。排盘后点「存入档案」，命盘才会留在这里。')
                                    : '可以更换分组或搜索词，再查看其他档案。'}
                            </p>
                            <button type="button" onClick={records.length === 0 ? onBack : clearFilters} className="mt-4 min-h-11 rounded-xl bg-[#2d6b62] px-4 text-sm font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#70b2a8]">
                                {records.length === 0 ? '返回首页开始排盘' : '清除筛选'}
                            </button>
                        </section>
                    ) : (
                        <div className="space-y-5">
                            {groupedRecords.map((group) => {
                                const GroupIcon = group.icon;
                                const groupHeadingId = `archive-group-${GROUP_ORDER.indexOf(group.id)}`;
                                return (
                                    <section key={group.id} aria-labelledby={groupHeadingId}>
                                        <div className="mb-2 flex items-center justify-between px-1">
                                            <h2 id={groupHeadingId} className="flex items-center gap-2 text-sm font-bold tracking-[0.1em] text-[#d8c9aa]">
                                                <GroupIcon className="size-4 text-[#64a69d]" aria-hidden="true" />
                                                {group.label}
                                            </h2>
                                            <span className="text-xs tabular-nums text-stone-400">{group.records.length} 条</span>
                                        </div>
                                        {group.id === AUTO_GROUP && (
                                            <div className="mb-2.5 rounded-xl border border-[#d8cbae]/15 bg-white/[0.03] px-3 py-2.5 text-[12px] leading-5 text-stone-400">
                                                <p>起盘时自动记下的，新的在前，最多留 {AUTO_RECORD_LIMIT} 条，满了先删最旧的。要长期留着的，打开命盘点「存入档案」归到分组。</p>
                                                {confirmingClearAuto ? (
                                                    <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label="确认清空自动记录">
                                                        <span className="text-[#e0aaa3]">确定清空这 {group.records.length} 条吗？清空后无法恢复。</span>
                                                        <button type="button" onClick={() => setConfirmingClearAuto(false)} className="min-h-11 rounded-lg border border-[#d8cbae]/25 px-3 text-xs font-bold text-stone-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#61a69c]">取消</button>
                                                        <button type="button" onClick={confirmClearAuto} className="min-h-11 rounded-lg bg-[#96372e] px-3 text-xs font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1847b]">确认清空</button>
                                                    </div>
                                                ) : (
                                                    <button type="button" onClick={() => setConfirmingClearAuto(true)} className="mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-xs font-bold text-[#d5b876] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#61a69c]">
                                                        <Trash2 className="size-3.5" aria-hidden="true" />清空自动记录
                                                    </button>
                                                )}
                                            </div>
                                        )}

                                        <div className="space-y-2.5">
                                            {group.records.map((record) => {
                                                const isConfirmingDelete = pendingDeleteId === record.id;
                                                const groupMeta = getGroupMeta(getGroupId(record));
                                                const recordName = toDisplayText(record.name, '未命名');
                                                const recordNote = toDisplayText(record.note);
                                                const isOpenable = canOpenRecord(record);
                                                const isLiuYao = record.type === 'liuyao';
                                                return (
                                                    <article key={record.id} className="overflow-hidden rounded-2xl border border-[#d0c4b2] bg-[#f2eadc] text-[#302a25] shadow-lg shadow-black/15">
                                                        <div className="flex items-stretch">
                                                            <button
                                                                type="button"
                                                                onClick={() => isOpenable && onLoadRecord?.(record)}
                                                                disabled={!isOpenable}
                                                                className="group min-h-[5.5rem] min-w-0 flex-1 px-4 py-3 text-left transition-colors hover:bg-[#fffaf0]/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2d6b62] disabled:cursor-not-allowed disabled:hover:bg-transparent"
                                                                aria-label={isOpenable ? (isLiuYao ? `查看卦例「${recordName}」` : `打开${recordName}的${getRecordType(record)}命盘`) : `${recordName}的${getRecordType(record)}暂不支持打开或资料不完整`}
                                                            >
                                                                <div className="flex items-start gap-3">
                                                                    <span className={`mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-xl border font-serif text-base font-bold ${isLiuYao
                                                                        ? 'border-[#9a7119]/40 bg-[#9a7119]/[0.08] text-[#7d5c14]'
                                                                        : record.gender === 'female'
                                                                            ? 'border-[#a33b30]/35 bg-[#a33b30]/[0.06] text-[#96372e]'
                                                                            : record.gender === 'male'
                                                                                ? 'border-[#2d6b62]/35 bg-[#2d6b62]/[0.07] text-[#2d6b62]'
                                                                                : 'border-[#b9ad98] bg-[#e9dfcd] text-[#5f574f]'
                                                                    }`} aria-hidden="true">
                                                                        {isLiuYao ? '卦' : recordName.slice(0, 1)}
                                                                    </span>
                                                                    <span className="min-w-0 flex-1">
                                                                        <span className="flex items-center gap-2">
                                                                            <strong className="truncate text-base font-bold text-[#302a25] sm:text-lg">{recordName}</strong>
                                                                            <span className="shrink-0 rounded-full border border-[#b9ad98] bg-[#fffaf0]/65 px-2 py-0.5 text-[12px] font-bold text-[#5f574f]">{groupMeta.label}</span>
                                                                        </span>
                                                                        <span className="mt-1 block text-[12px] leading-5 text-[#5f574f]">
                                                                            {getRecordSummaryParts(record).map((part, index) => (typeof part === 'string'
                                                                                ? <React.Fragment key={index}>{index > 0 && ' · '}<span className="whitespace-nowrap">{part}</span></React.Fragment>
                                                                                : <span key={index} className={`block ${PAST_TONE_CLASS[part.tone] ?? ''}`} data-testid="archive-past-standing" data-standing={part.standing}>{part.text}</span>
                                                                            ))}
                                                                        </span>
                                                                        {recordNote && <span className="mt-1 block truncate text-[12px] text-[#6b6258]">备注：{recordNote}</span>}
                                                                    </span>
                                                                    <span className="mt-3 inline-flex shrink-0 items-center gap-1 text-[12px] font-bold text-[#2d6b62]">
                                                                        {isOpenable ? (isLiuYao ? '查看' : '排盘') : '暂不可开'} {isOpenable && <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />}
                                                                    </span>
                                                                </div>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => setPendingDeleteId(isConfirmingDelete ? null : record.id)}
                                                                aria-expanded={isConfirmingDelete}
                                                                aria-controls={`delete-confirm-${record.id}`}
                                                                aria-label={isConfirmingDelete ? `取消删除${recordName}` : `删除${recordName}`}
                                                                className={`inline-flex min-h-11 w-12 shrink-0 items-center justify-center border-l border-[#d0c4b2] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#a33b30] ${isConfirmingDelete
                                                                    ? 'bg-[#a33b30]/10 text-[#96372e]'
                                                                    : 'text-[#6b6258] hover:bg-[#a33b30]/[0.06] hover:text-[#96372e]'
                                                                }`}
                                                            >
                                                                <Trash2 className="size-4" aria-hidden="true" />
                                                            </button>
                                                        </div>

                                                        {isConfirmingDelete && (
                                                            <div id={`delete-confirm-${record.id}`} className="flex flex-col gap-3 border-t border-[#a33b30]/20 bg-[#a33b30]/[0.055] px-4 py-3 sm:flex-row sm:items-center sm:justify-between" role="group" aria-label={`确认删除${recordName}`}>
                                                                <div>
                                                                    <p className="text-sm font-bold text-[#87342d]">确定删除“{recordName}”吗？</p>
                                                                    <p className="mt-0.5 text-[12px] text-[#8a655f]">删除后无法恢复，建议先下载备份。</p>
                                                                </div>
                                                                <div className="grid grid-cols-2 gap-2 sm:flex">
                                                                    <button type="button" onClick={() => setPendingDeleteId(null)} className="min-h-11 rounded-lg border border-[#b9ad98] bg-[#fffaf0]/65 px-4 text-xs font-bold text-[#655d54] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d6b62]">取消</button>
                                                                    <button type="button" onClick={() => confirmDelete(record)} className="min-h-11 rounded-lg bg-[#96372e] px-4 text-xs font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1847b]">确认删除</button>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </article>
                                                );
                                            })}
                                        </div>
                                    </section>
                                );
                            })}
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}

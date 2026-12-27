/** 现在该不该提醒备份：档案变了、备份过了、点了「过几天再说」，都重新看一遍。 */
import { useEffect, useState } from 'react';
import { archiveManager } from '../../utils/archiveManager';
import { BACKUP_EVENT, backupReminderOf, readBackupState } from '../../utils/backupReminder';

const current = () => backupReminderOf(archiveManager.getRecords(), readBackupState());

export const useBackupReminder = () => {
    const [reminder, setReminder] = useState(current);
    useEffect(() => {
        const refresh = () => setReminder(current());
        window.addEventListener('archive-updated', refresh);
        window.addEventListener(BACKUP_EVENT, refresh);
        return () => {
            window.removeEventListener('archive-updated', refresh);
            window.removeEventListener(BACKUP_EVENT, refresh);
        };
    }, []);
    return reminder;
};

// src/js/data/settings.js
// Pengaturan akun per pengguna (disimpan di perangkat ini lewat localStorage).
const DEFAULTS = { notifications: true, backup: false, currency: 'IDR' };
const settingsKey = (uid) => `fundflow_settings_${uid}`;
const backupKey = (uid) => `fundflow_backup_${uid}`;

const read = (key, fallback) => {
    try {
        const value = JSON.parse(localStorage.getItem(key));
        return value ?? fallback;
    } catch (e) {
        return fallback;
    }
};

export const Settings = {
    get: (uid) => ({ ...DEFAULTS, ...read(settingsKey(uid), {}) }),

    set: (uid, patch) => {
        const next = { ...Settings.get(uid), ...patch };
        try {
            localStorage.setItem(settingsKey(uid), JSON.stringify(next));
        } catch (e) {
            console.error('Gagal menyimpan pengaturan:', e);
        }
        return next;
    },

    getBackup: (uid) => read(backupKey(uid), null),

    // Salin riwayat simulasi ke penyimpanan cadangan di perangkat ini.
    runBackup: (uid, simulation, force = false) => {
        if (!simulation) return null;
        const snapshot = JSON.stringify(simulation);
        const current = Settings.getBackup(uid);
        if (!force && current && current.snapshot === snapshot) return current;

        const entry = { savedAt: new Date().toISOString(), snapshot };
        try {
            localStorage.setItem(backupKey(uid), JSON.stringify(entry));
        } catch (e) {
            console.error('Gagal membuat cadangan:', e);
            return null;
        }
        return entry;
    },

    // Hapus pengaturan, cadangan, dan status baca notifikasi milik satu pengguna
    clearAll: (uid) => {
        [settingsKey(uid), backupKey(uid), `fundflow_notif_read_${uid}`].forEach((k) => {
            try { localStorage.removeItem(k); } catch (e) { console.error(e); }
        });
    },

    // Dipanggil setiap halaman dibuka: hanya bekerja bila cadangan otomatis aktif.
    autoBackup: (uid, simulation) => {
        if (Settings.get(uid).backup) Settings.runBackup(uid, simulation);
    }
};
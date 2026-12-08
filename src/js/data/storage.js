// src/js/data/storage.js

const STORAGE_KEYS = {
    USERS: 'fundflow_users',
    CURRENT_USER: 'fundflow_current_user',
    // Key lama (dipakai bersama semua akun). Hanya dipakai untuk memindahkan data lama.
    LEGACY_SIMULATION: 'fundflow_simulation_data'
};

// Baca JSON dengan aman: data rusak tidak membuat seluruh halaman gagal dimuat
const readJSON = (key, fallback) => {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
        console.error(`Gagal membaca ${key}:`, e);
        return fallback;
    }
};

const normEmail = (email = '') => String(email).trim().toLowerCase();

// Simulasi disimpan per pengguna agar tidak tercampur antar akun
const simulationKey = () => {
    const user = readJSON(STORAGE_KEYS.CURRENT_USER, null);
    return user && user.id ? `fundflow_simulation_${user.id}` : null;
};

export const Storage = {
    // --- Manajemen User ---
    getUsers: () => readJSON(STORAGE_KEYS.USERS, []),

    saveUser: (user) => {
        const users = Storage.getUsers();
        users.push(user);
        localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    },

    // Perbarui data satu pengguna (berdasarkan id) di daftar pengguna
    updateUser: (user) => {
        const users = Storage.getUsers();
        const index = users.findIndex((u) => u.id === user.id);
        if (index === -1) return false;
        users[index] = user;
        localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
        return true;
    },

    // Cari user berdasarkan email (huruf besar/kecil diabaikan)
    findUserByEmail: (email) => {
        const target = normEmail(email);
        return Storage.getUsers().find((user) => normEmail(user.email) === target);
    },

    // --- Manajemen Sesi (Login) ---
    setCurrentUser: (user) => {
        localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
    },

    getCurrentUser: () => readJSON(STORAGE_KEYS.CURRENT_USER, null),

    // Logout: hapus sesi saja. Simulasi tetap ada, tetapi hanya terbaca oleh pemiliknya.
    logout: () => {
        localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    },

    // --- Data simulasi (per pengguna) ---
    saveSimulation: (data) => {
        const key = simulationKey();
        if (!key) return;

        // Rekam saldo harian untuk grafik Insight (satu catatan per bulan-hari, nilai terakhir yang dipakai)
        if (data && Number.isFinite(Number(data.currentDay))) {
            if (!Array.isArray(data.dailyBalances)) data.dailyBalances = [];
            const entry = {
                month: Number(data.currentMonth) || 1,
                day: Number(data.currentDay),
                balance: Number(data.currentBalance) || 0
            };
            const i = data.dailyBalances.findIndex((d) => d.month === entry.month && d.day === entry.day);
            if (i >= 0) data.dailyBalances[i] = entry;
            else data.dailyBalances.push(entry);
        }

        localStorage.setItem(key, JSON.stringify(data));
    },

    getSimulation: () => {
        const key = simulationKey();
        if (!key) return null;

        let data = readJSON(key, null);

        // Pindahkan data lama (key bersama) ke akun yang sedang login, sekali saja
        if (!data) {
            const legacy = readJSON(STORAGE_KEYS.LEGACY_SIMULATION, null);
            if (legacy) {
                localStorage.setItem(key, JSON.stringify(legacy));
                localStorage.removeItem(STORAGE_KEYS.LEGACY_SIMULATION);
                data = legacy;
            }
        }
        return data;
    },

    clearSimulation: () => {
        const key = simulationKey();
        if (key) localStorage.removeItem(key);
        localStorage.removeItem(STORAGE_KEYS.LEGACY_SIMULATION);
    }
};
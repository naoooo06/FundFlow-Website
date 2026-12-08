// src/js/logic/notifications.js
// Notifikasi dihitung dari data simulasi yang sudah ada (saldo, target, riwayat, lencana & status).
import { Storage } from '../data/storage.js';
import { Settings } from '../data/settings.js';
import { Utils } from '../ui/utils.js';
import { Icon } from '../ui/icons.js';

const rp = (n) => `Rp ${Math.round(n || 0).toLocaleString('id-ID')}`;
const PRIORITY = { danger: 0, warning: 1, reminder: 2, success: 3, info: 4 };
const TONE_LABEL = { danger: 'Penting', warning: 'Peringatan', reminder: 'Pengingat', success: 'Kabar baik', info: 'Info' };

const ACHIEVEMENTS = {
    first_income: { title: 'Pemasukan Pertama', tone: 'success', icon: 'trophy' },
    survive_month1: { title: 'Bertahan Hidup', tone: 'success', icon: 'trophy' },
    rich: { title: 'Sultan', tone: 'success', icon: 'trophy' },
    debt: { title: 'Terlilit Utang', tone: 'danger', icon: 'triangle-alert' }
};

const HISTORY = {
    event_income:    { tone: 'success', icon: 'wallet',        title: 'Pemasukan tambahan' },
    event_expense:   { tone: 'warning', icon: 'trending-down', title: 'Pengeluaran tak terduga' },
    event_neutral:   { tone: 'info',    icon: 'gift',          title: 'Pilihan kamu' },
    event_ignored:   { tone: 'info',    icon: 'info',          title: 'Kejadian dilewati' },
    emergency_fund:  { tone: 'warning', icon: 'shield-check',  title: 'Dana darurat terpakai' },
    monthly_income:  { tone: 'success', icon: 'wallet',        title: 'Pemasukan masuk' },
    monthly_expense: { tone: 'info',    icon: 'list-checks',   title: 'Beban wajib dipotong' },
    contribution:    { tone: 'success', icon: 'piggy-bank',    title: 'Berhasil menabung' }
};

const ICON_BY_TONE = { danger: 'triangle-alert', warning: 'triangle-alert', reminder: 'calendar', success: 'circle-check', info: 'info' };

export const Notifications = {
    filter: 'all',

    // Susun daftar notifikasi dari data simulasi
    build: (data) => {
        const list = [];

        if (!data) {
            list.push({
                id: 'start-simulation', tone: 'reminder', icon: 'target',
                title: 'Mulai simulasimu',
                desc: 'Kamu belum memulai simulasi. Mulai sekarang untuk melihat saldo, target, dan analisis keuanganmu.',
                meta: 'Pengingat', href: 'simulation.html', action: 'Mulai'
            });
            return list;
        }

        const { saldoAwal = 0, currentBalance = 0, currentDay = 1, maxDays = 30, currentMonth = 1 } = data;

        // Pengingat harian (id berganti tiap hari simulasi, jadi muncul lagi sebagai belum dibaca)
        list.push({
            id: `daily-${currentMonth}-${currentDay}`, tone: 'reminder', icon: 'calendar',
            title: `Pengingat harian: Hari ke-${currentDay}`,
            desc: `Sudah mencatat pengeluaranmu hari ini? Simulasi berada di hari ke-${currentDay} dari ${maxDays}. Majukan hari saat kamu siap.`,
            meta: `Bulan ke-${currentMonth}`, href: 'dashboard.html', action: 'Ke Dashboard'
        });

        // Peringatan saldo
        if (currentBalance < 0) {
            list.push({
                id: 'balance-negative', tone: 'danger', icon: 'triangle-alert',
                title: 'Saldo kamu minus!',
                desc: `Saldo saat ini ${rp(currentBalance)}. Kurangi pengeluaran atau gunakan dana darurat agar simulasi tidak gagal.`,
                meta: 'Peringatan transaksi', href: 'dashboard.html', action: 'Cek saldo'
            });
        } else if (saldoAwal > 0 && currentBalance < saldoAwal * 0.3) {
            list.push({
                id: 'balance-low', tone: 'warning', icon: 'triangle-alert',
                title: 'Dana menipis',
                desc: `Sisa saldo ${rp(currentBalance)}, sudah di bawah 30% dari pemasukan awal. Segera berhemat.`,
                meta: 'Peringatan transaksi', href: 'dashboard.html', action: 'Cek saldo'
            });
        }

        // Target keuangan
        (data.targets || []).forEach((t) => {
            const nominal = t.nominal || 0;
            const terkumpul = t.terkumpul || 0;
            if (nominal > 0 && terkumpul >= nominal) {
                list.push({
                    id: `goal-done-${t.nama}`, tone: 'success', icon: 'trophy',
                    title: `Target tercapai: ${t.nama}`,
                    desc: `Selamat! Dana ${rp(terkumpul)} sudah memenuhi target ${rp(nominal)}.`,
                    meta: 'Target', href: 'goals.html', action: 'Lihat target'
                });
                return;
            }
            if (!t.tanggalAkhir) return;
            const diffDays = Math.ceil((new Date(t.tanggalAkhir) - new Date()) / 86400000);
            const sisa = Math.max(nominal - terkumpul, 0);
            if (diffDays <= 0) {
                list.push({
                    id: `goal-overdue-${t.nama}`, tone: 'danger', icon: 'target',
                    title: `Tenggat lewat: ${t.nama}`,
                    desc: `Target belum tercapai, masih kurang ${rp(sisa)}. Atur ulang atau tabung lebih banyak.`,
                    meta: 'Target', href: 'goals.html', action: 'Nabung'
                });
            } else if (diffDays <= 7) {
                list.push({
                    id: `goal-soon-${t.nama}`, tone: 'warning', icon: 'target',
                    title: `Tenggat ${diffDays} hari lagi: ${t.nama}`,
                    desc: `Masih kurang ${rp(sisa)} untuk mencapai target ini.`,
                    meta: 'Target', href: 'goals.html', action: 'Nabung'
                });
            }
        });

        // Lencana & Status
        (data.achievements || []).forEach((id) => {
            const item = ACHIEVEMENTS[id] || { title: id, tone: 'info', icon: 'trophy' };
            list.push({
                id: `ach-${id}`,
                tone: item.tone,
                icon: item.icon,
                title: `Lencana & status terbuka: ${item.title}`,
                desc: 'Lihat penanda keberhasilan dan indikator kondisi keuanganmu di halaman Goals.',
                meta: 'Lencana & Status',
                href: 'goals.html',
                action: 'Lihat'
            });
        });

        // Transaksi terakhir (maks. 6)
        (data.history || []).map((h, i) => ({ h, i })).slice(-6).reverse().forEach(({ h, i }) => {
            const meta = HISTORY[h.type] || { tone: 'info', icon: 'info', title: 'Aktivitas' };
            const amount = h.amount ? ` (${rp(h.amount)})` : '';
            list.push({
                id: `hist-${i}-${h.type}`, tone: meta.tone, icon: meta.icon,
                title: meta.title,
                desc: `${h.description || ''}${amount}`.trim(),
                meta: `Hari ke-${h.day || 1} · Transaksi`
            });
        });

        return list.sort((a, b) => PRIORITY[a.tone] - PRIORITY[b.tone]);
    },

    readKey: (uid) => `fundflow_notif_read_${uid}`,
    getRead: (uid) => {
        try { return JSON.parse(localStorage.getItem(Notifications.readKey(uid))) || []; } catch (e) { return []; }
    },
    markRead: (uid, ids) => {
        const set = new Set(Notifications.getRead(uid));
        ids.forEach((id) => set.add(id));
        try { localStorage.setItem(Notifications.readKey(uid), JSON.stringify([...set])); } catch (e) { console.error(e); }
    },

    // Jumlah belum dibaca (0 bila notifikasi dimatikan di Profil)
    unreadCount: () => {
        const user = Storage.getCurrentUser();
        if (!user || !Settings.get(user.id).notifications) return 0;
        const read = new Set(Notifications.getRead(user.id));
        return Notifications.build(Storage.getSimulation()).filter((n) => !read.has(n.id)).length;
    },

    init: async () => {
        const user = Storage.getCurrentUser();
        if (!user) { window.location.href = 'login.html'; return; }

        document.getElementById('filterAll').addEventListener('click', () => { Notifications.filter = 'all'; Notifications.render(); });
        document.getElementById('filterUnread').addEventListener('click', () => { Notifications.filter = 'unread'; Notifications.render(); });

        document.getElementById('markAllBtn').addEventListener('click', () => {
            const ids = Notifications.build(Storage.getSimulation()).map((n) => n.id);
            Notifications.markRead(user.id, ids);
            Notifications.render();
            Notifications.refreshBadge();
            Utils.showToast('Semua notifikasi ditandai dibaca', 'success');
        });

        document.getElementById('enableNotifBtn').addEventListener('click', () => {
            Settings.set(user.id, { notifications: true });
            Notifications.render();
            Notifications.refreshBadge();
            Utils.showToast('Notifikasi diaktifkan', 'success');
        });

        document.getElementById('notifList').addEventListener('click', (e) => {
            if (e.target.closest('a')) return; // tombol aksi: biarkan berpindah halaman
            const item = e.target.closest('[data-id]');
            if (!item) return;
            Notifications.markRead(user.id, [item.dataset.id]);
            Notifications.render();
            Notifications.refreshBadge();
        });

        Notifications.render();
    },

    // Perbarui lencana di navbar (diisi oleh layout.js)
    refreshBadge: () => {
        const link = document.querySelector('a.ff-bell');
        if (!link) return;
        const n = Notifications.unreadCount();
        let badge = link.querySelector('[data-notif-badge]');
        if (n > 0) {
            if (!badge) {
                badge = document.createElement('span');
                badge.className = 'ff-badge';
                badge.setAttribute('data-notif-badge', '');
                link.appendChild(badge);
            }
            badge.textContent = n > 9 ? '9+' : String(n);
        } else if (badge) {
            badge.remove();
        }
    },

    render: () => {
        const user = Storage.getCurrentUser();
        const settings = Settings.get(user.id);
        const $ = (id) => document.getElementById(id);
        const show = (id, on) => $(id).classList.toggle('hidden', !on);

        if (!settings.notifications) {
            show('notifOff', true); show('notifContent', false);
            return;
        }
        show('notifOff', false); show('notifContent', true);

        const all = Notifications.build(Storage.getSimulation());
        const read = new Set(Notifications.getRead(user.id));
        const unread = all.filter((n) => !read.has(n.id));
        const items = Notifications.filter === 'unread' ? unread : all;

        $('notifCount').textContent = unread.length > 0 ? `${unread.length} belum dibaca` : 'Semua sudah dibaca';
        $('filterAll').classList.toggle('on', Notifications.filter === 'all');
        $('filterUnread').classList.toggle('on', Notifications.filter === 'unread');
        $('markAllBtn').disabled = unread.length === 0;

        const list = $('notifList');
        list.innerHTML = '';
        show('notifEmpty', items.length === 0);
        $('notifEmptyText').textContent = Notifications.filter === 'unread'
            ? 'Tidak ada notifikasi yang belum dibaca.'
            : 'Belum ada notifikasi.';

        items.forEach((n) => {
            const isUnread = !read.has(n.id);
            const li = document.createElement('li');
            li.dataset.id = n.id;
            li.className = `fx-notif ${isUnread ? 'unread' : ''}`;
            li.innerHTML = `
                <div class="fx-notif-ico tone-${n.tone}">${Icon(n.icon || ICON_BY_TONE[n.tone], 'ico-md')}</div>
                <div class="fx-notif-body">
                    <div class="fx-notif-top">
                        <p class="fx-notif-title">${Utils.escapeHTML(n.title)}</p>
                        ${isUnread ? '<span class="fx-dot" aria-label="Belum dibaca"></span>' : ''}
                    </div>
                    <p class="fx-notif-desc">${Utils.escapeHTML(n.desc)}</p>
                    <div class="fx-notif-foot">
                        <span class="fx-notif-meta">${Utils.escapeHTML(TONE_LABEL[n.tone])} · ${Utils.escapeHTML(n.meta || '')}</span>
                        ${n.href ? `<a href="${n.href}" class="fx-notif-action">${Utils.escapeHTML(n.action || 'Buka')} →</a>` : ''}
                    </div>
                </div>
            `;
            list.appendChild(li);
        });
    }
};
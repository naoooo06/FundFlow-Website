// src/js/ui/utils.js
import { Icon } from './icons.js';

const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTH_NAMES = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

// 'YYYY-MM-DD' -> Date (UTC, supaya tidak geser karena zona waktu)
const parseISO = (iso) => {
    const [y, m, d] = String(iso).split('-').map(Number);
    return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
};

export const Utils = {
    // 0. Escape teks sebelum disisipkan ke innerHTML
    escapeHTML: (value = '') => String(value).replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c])),

    // 1. Toast Notification (Pengganti alert)
    // position: 'top-right' (default) atau 'center' (popup tengah layar saat login berhasil)
    showToast: (message, type = 'success', position = 'top-right') => {
        // Hapus toast & backdrop lama jika ada
        const existingToast = document.getElementById('fundflow-toast');
        if (existingToast) existingToast.remove();
        const existingBackdrop = document.getElementById('fundflow-toast-backdrop');
        if (existingBackdrop) existingBackdrop.remove();

        const toastTone = ['success', 'error'].includes(type) ? type : 'info';
        const iconName = type === 'success' ? 'circle-check' : type === 'error' ? 'circle-x' : 'info';

        if (position === 'center') {
            const backdrop = document.createElement('div');
            backdrop.id = 'fundflow-toast-backdrop';
            backdrop.className = 'ff-pop-backdrop';
            backdrop.style.animation = 'fx-ach-fade 0.2s ease-out';

            const kicker = type === 'success' ? 'Berhasil' : type === 'error' ? 'Oops!' : 'Info';
            const coin = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#F2B84B" stroke="#FFE29A" stroke-width="3"/><circle cx="20" cy="20" r="12" fill="none" stroke="#D98E1F" stroke-width="2"/><text x="20" y="25" text-anchor="middle" font-size="13" font-weight="700" fill="#8A5A00" font-family="Montserrat,sans-serif">Rp</text></svg>';
            const spark = (fill) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1l2.6 8.4L23 12l-8.4 2.6L12 23l-2.6-8.4L1 12l8.4-2.6z" fill="${fill}"/></svg>`;

            const toast = document.createElement('div');
            toast.id = 'fundflow-toast';
            toast.setAttribute('role', 'status');
            toast.setAttribute('aria-live', 'polite');
            toast.className = `ff-pop ff-pop-${toastTone}`;
            toast.style.animation = 'fx-ach-pop 0.35s cubic-bezier(0.2, 1.3, 0.4, 1)';
            toast.innerHTML = `
                <div class="ff-pop-art" aria-hidden="true">
                    <span class="ff-pop-fl f1">${coin}</span>
                    <span class="ff-pop-fl f2">${coin}</span>
                    <span class="ff-pop-fl f3">${spark('#F2B84B')}</span>
                    <span class="ff-pop-fl f4">${spark('#8ED5F7')}</span>
                    <div class="ff-pop-circle"><img src="../assets/main_hero_web.png" alt=""></div>
                </div>
                <span class="ff-pop-kicker">${kicker}</span>
                <p class="ff-pop-msg">${Utils.escapeHTML(message)}</p>
                <div class="ff-pop-bar"><span></span></div>
            `;

            // Cadangan bila gambar maskot tidak bisa dimuat: tampilkan koin
            const img = toast.querySelector('.ff-pop-circle img');
            if (img) img.addEventListener('error', () => { img.parentElement.innerHTML = coin; });

            backdrop.appendChild(toast);
            document.body.appendChild(backdrop);

            setTimeout(() => {
                backdrop.style.opacity = '0';
                backdrop.style.transition = 'opacity 0.25s ease';
                setTimeout(() => backdrop.remove(), 260);
            }, 1400);
            return;
        }

        const toast = document.createElement('div');
        toast.id = 'fundflow-toast';
        const icon = Icon(iconName, 'ico-md');

        toast.className = `fixed top-20 right-4 z-[999] fx-toast fx-toast-${toastTone} text-white px-5 py-3.5 rounded-2xl flex items-center gap-3`;
        toast.innerHTML = `
            ${icon}
            <span class="font-medium">${Utils.escapeHTML(message)}</span>
        `;

        document.body.appendChild(toast);

        // Hilangkan otomatis setelah 3 detik
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transition = 'opacity 0.3s ease';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    },

    // 2. Format Angka ke Rupiah saat mengetik (Input Form)
    formatRupiahInput: (inputElement) => {
        if (!inputElement) return;
        inputElement.addEventListener('input', (e) => {
            let value = e.target.value.replace(/\D/g, ''); // Hapus semua karakter non-angka
            if (value) {
                value = parseInt(value, 10).toLocaleString('id-ID'); // Format dengan titik
            }
            e.target.value = value;
        });
    },

    // 3. Ambil Angka dari Input yang terformat Rupiah
    parseRupiah: (stringValue) => {
        if (!stringValue) return 0;
        // Hapus titik, ubah jadi integer
        return parseInt(stringValue.toString().replace(/\./g, ''), 10) || 0;
    },

    // 4. Tanggal hari ini (zona waktu perangkat) dalam format 'YYYY-MM-DD'
    todayISO: () => {
        const n = new Date();
        const pad = (v) => String(v).padStart(2, '0');
        return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`;
    },

    // 5. Cek apakah string berformat 'YYYY-MM-DD' dan tanggalnya valid
    isValidISO: (iso) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return false;
        const [y, m, d] = iso.split('-').map(Number);
        const dt = parseISO(iso);
        return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
    },

    // 6. Tambah (atau kurangi) hari pada tanggal 'YYYY-MM-DD'
    addDaysISO: (iso, days) => {
        const d = parseISO(iso);
        d.setUTCDate(d.getUTCDate() + (Number(days) || 0));
        return d.toISOString().slice(0, 10);
    },

    // 7. Format ke bahasa Indonesia, contoh: "Selasa, 8 Desember 2026"
    formatDateID: (iso, withDay = true) => {
        if (!Utils.isValidISO(iso)) return '';
        const d = parseISO(iso);
        const text = `${d.getUTCDate()} ${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
        return withDay ? `${DAY_NAMES[d.getUTCDay()]}, ${text}` : text;
    }
};
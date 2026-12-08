// src/js/ui/profile-edit.js
// 1) Informasi Profil & Informasi Akademik: kartu di halaman hanya menampilkan data,
//    tombol Edit membuka popup berisi form (form aslinya, jadi handler simpan profile.js tetap dipakai).
// 2) Semua popup di halaman Profil hanya bisa ditutup lewat tombol di dalamnya
//    (klik area kosong dan tombol Esc tidak menutup popup).
// Dijalankan SETELAH Profile.init().
import { Storage } from '../data/storage.js';

// id input -> properti user (dipakai untuk mengecek apakah simpan berhasil)
const FORMS = [
    {
        formId: 'profileForm', modalId: 'editProfileModal',
        fields: { inputName: 'fullName', inputEmail: 'email', inputTelepon: 'telepon' },
        editable: ['inputName', 'inputTelepon'],
        avatar: true
    },
    {
        formId: 'academicForm', modalId: 'editAcademicModal',
        fields: { inputInstitusi: 'institusi', inputTingkat: 'tingkat', inputTahunLulus: 'tahunLulus' },
        editable: ['inputInstitusi', 'inputTingkat', 'inputTahunLulus']
    }
];

// id input -> nama data-sum pada kartu ringkasan
const SUMMARY = {
    inputName: 'name', inputEmail: 'email', inputTelepon: 'telepon',
    inputInstitusi: 'institusi', inputTingkat: 'tingkat', inputTahunLulus: 'tahunLulus'
};

const $ = (id) => document.getElementById(id);

const openModal = (m) => { m.classList.remove('hidden'); m.classList.add('flex'); };
const closeModal = (m) => { m.classList.add('hidden'); m.classList.remove('flex'); };

function refreshSummary() {
    Object.entries(SUMMARY).forEach(([inputId, key]) => {
        const input = $(inputId);
        const out = document.querySelector(`[data-sum="${key}"]`);
        if (!input || !out) return;
        const value = String(input.value ?? '').trim();
        out.textContent = value || 'Belum diisi';
        out.classList.toggle('is-empty', !value);
    });

    const img = $('avatarImg');
    const sumImg = document.querySelector('[data-sum-avatar]');
    const sumEmpty = document.querySelector('[data-sum-avatar-empty]');
    if (img && sumImg && sumEmpty) {
        const src = img.getAttribute('src');
        const has = Boolean(src) && !img.classList.contains('hidden');
        if (has) sumImg.src = src;
        sumImg.classList.toggle('hidden', !has);
        sumEmpty.classList.toggle('hidden', has);
    }
}

// Apakah handler simpan milik profile.js berhasil?
function savedOk(cfg) {
    const toast = $('fundflow-toast');
    if (toast && toast.classList.contains('fx-toast-error')) return false;

    const user = Storage.getCurrentUser();
    const same = user && cfg.editable.every((id) =>
        String(user[cfg.fields[id]] ?? '').trim() === String($(id).value ?? '').trim()
    );
    return Boolean(same || (toast && toast.classList.contains('fx-toast-success')));
}

function setupEditModal(cfg) {
    const form = $(cfg.formId);
    const modal = $(cfg.modalId);
    const trigger = document.querySelector(`[data-edit-target="${cfg.modalId}"]`);
    const cancelBtn = form && form.querySelector('[data-cancel]');
    if (!form || !modal || !trigger || !cancelBtn) return;

    let snapshot = {};
    let avatarTouched = false;

    if (cfg.avatar && $('avatarInput')) {
        $('avatarInput').addEventListener('change', () => { avatarTouched = true; });
    }

    trigger.addEventListener('click', () => {
        snapshot = {};
        cfg.editable.forEach((id) => { snapshot[id] = $(id).value; });
        avatarTouched = false;
        openModal(modal);
        const first = $(cfg.editable[0]);
        if (first) first.focus();
    });

    cancelBtn.addEventListener('click', () => {
        // Foto yang sudah dipilih tidak bisa dikembalikan lewat DOM saja
        if (avatarTouched) { window.location.reload(); return; }
        cfg.editable.forEach((id) => { if (id in snapshot) $(id).value = snapshot[id]; });
        closeModal(modal);
        refreshSummary();
    });

    // Fase capture: berjalan sebelum handler submit milik profile.js
    form.addEventListener('submit', () => {
        const check = () => {
            if (modal.classList.contains('hidden')) return;
            if (savedOk(cfg)) {
                avatarTouched = false;
                closeModal(modal);
                refreshSummary();
            }
        };
        setTimeout(check, 0);
        setTimeout(check, 350);
    }, true);
}

// Popup hanya boleh ditutup lewat tombolnya sendiri
function lockModalDismiss() {
    const modals = Array.from(document.querySelectorAll('[id$="Modal"][role="dialog"]'));
    if (modals.length === 0) return;

    // Klik di area gelap (backdrop) tidak menutup apa pun
    ['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup'].forEach((type) => {
        document.addEventListener(type, (e) => {
            if (modals.includes(e.target)) {
                e.stopImmediatePropagation();
                if (type === 'click') e.preventDefault();
            }
        }, true);
    });

    // Tombol Esc tidak menutup popup yang sedang terbuka
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modals.some((m) => !m.classList.contains('hidden'))) {
            e.stopImmediatePropagation();
            e.preventDefault();
        }
    }, true);

    // Halaman di belakang popup tidak ikut tergulung
    const syncScroll = () => {
        const anyOpen = modals.some((m) => !m.classList.contains('hidden'));
        document.body.classList.toggle('fx-modal-open', anyOpen);
    };
    const observer = new MutationObserver(syncScroll);
    modals.forEach((m) => observer.observe(m, { attributes: true, attributeFilter: ['class'] }));
    syncScroll();
}

export const ProfileEdit = {
    init: () => {
        FORMS.forEach(setupEditModal);
        refreshSummary();
        lockModalDismiss();
    }
};
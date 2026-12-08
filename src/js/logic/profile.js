// src/js/logic/profile.js
import { Storage } from '../data/storage.js';
import { Settings } from '../data/settings.js';
import { Utils } from '../ui/utils.js';
import { Layout } from '../ui/layout.js';

// Potong gambar jadi persegi 256px agar ringan disimpan di localStorage
const toSquareDataUrl = (file, size = 256) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
            const side = Math.min(img.width, img.height);
            const sx = (img.width - side) / 2;
            const sy = (img.height - side) / 2;
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = size;
            canvas.getContext('2d').drawImage(img, sx, sy, side, side, 0, 0, size, size);
            resolve(canvas.toDataURL('image/jpeg', 0.85));
        };
        img.src = reader.result;
    };
    reader.readAsDataURL(file);
});

const $ = (id) => document.getElementById(id);

export const Profile = {
    user: null,
    pendingAvatar: null, // data URL gambar baru, disimpan saat klik "Simpan Perubahan"

    init: () => {
        const user = Storage.getCurrentUser();
        if (!user) {
            window.location.href = 'login.html';
            return;
        }
        Profile.user = user;

        Profile.fillForms();
        Profile.bindAvatar();
        Profile.bindProfileForm();
        Profile.bindAcademicForm();
        Profile.bindSettings();
        Profile.bindModals();
        Profile.bindLinked();
        Profile.bindCurrency();
        Profile.bindSecurity();
        Profile.bindPassword();
        Profile.bindDelete();
        Profile.bindLogout();
        Profile.renderLinked();
    },

    // Simpan user ke sesi login dan ke daftar user
    persist: () => {
        const user = Profile.user;
        Storage.setCurrentUser(user);
        const users = Storage.getUsers();
        const index = users.findIndex((u) => u.id === user.id);
        if (index !== -1) {
            users[index] = user;
            localStorage.setItem('fundflow_users', JSON.stringify(users));
        }
    },

    fillForms: () => {
        const u = Profile.user;
        $('inputName').value = u.fullName || '';
        $('inputEmail').value = u.email || '';
        $('inputTelepon').value = u.telepon || '';
        $('inputInstitusi').value = u.institusi || '';
        $('inputTingkat').value = u.tingkat || 'S1';
        $('inputTahunLulus').value = u.tahunLulus || '';
        Profile.showAvatar(u.avatar || null);
    },

    showAvatar: (src) => {
        const img = $('avatarImg');
        if (src) {
            img.src = src;
            img.classList.remove('hidden');
            $('avatarEmpty').classList.add('hidden');
        } else {
            img.classList.add('hidden');
            $('avatarEmpty').classList.remove('hidden');
        }
    },

    bindAvatar: () => {
        $('avatarBtn').addEventListener('click', () => $('avatarInput').click());
        $('avatarInput').addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            if (!file.type.startsWith('image/')) {
                Utils.showToast('File harus berupa gambar!', 'error');
                return;
            }
            if (file.size > 8 * 1024 * 1024) {
                Utils.showToast('Ukuran gambar maksimal 8 MB!', 'error');
                return;
            }
            try {
                Profile.pendingAvatar = await toSquareDataUrl(file);
                Profile.showAvatar(Profile.pendingAvatar);
                Utils.showToast('Gambar dipilih. Klik "Simpan Perubahan" untuk menyimpan.', 'info');
            } catch (err) {
                console.error(err);
                Utils.showToast('Gambar tidak bisa dibaca. Coba file lain.', 'error');
            }
        });
    },

    bindProfileForm: () => {
        $('profileForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const name = $('inputName').value.trim();
            const telepon = $('inputTelepon').value.trim();

            if (!name) {
                Utils.showToast('Nama tidak boleh kosong!', 'error');
                return;
            }
            if (!telepon) {
                Utils.showToast('Nomor telepon wajib diisi!', 'error');
                return;
            }

            Profile.user.fullName = name;
            Profile.user.telepon = telepon;
            if (Profile.pendingAvatar) Profile.user.avatar = Profile.pendingAvatar;

            try {
                Profile.persist();
            } catch (err) {
                console.error(err);
                Utils.showToast('Gagal menyimpan. Penyimpanan perangkat penuh?', 'error');
                return;
            }
            Profile.pendingAvatar = null;
            Utils.showToast('Profil berhasil diperbarui!', 'success');
            setTimeout(() => window.location.reload(), 900); // segarkan nama & foto di navbar
        });
    },

    bindAcademicForm: () => {
        $('academicForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const institusi = $('inputInstitusi').value.trim();
            const tahunLulus = $('inputTahunLulus').value;

            if (!institusi || !tahunLulus) {
                Utils.showToast('Institusi dan tahun lulus wajib diisi!', 'error');
                return;
            }

            Profile.user.institusi = institusi;
            Profile.user.tingkat = $('inputTingkat').value;
            Profile.user.tahunLulus = tahunLulus;
            Profile.persist();
            Utils.showToast('Data akademik berhasil disimpan!', 'success');
        });
    },

    setSwitch: (id, on) => $(id).setAttribute('aria-checked', on ? 'true' : 'false'),

    renderBackupStatus: () => {
        const settings = Settings.get(Profile.user.id);
        const el = $('backupStatus');
        const backup = Settings.getBackup(Profile.user.id);
        if (settings.backup && backup) {
            const when = new Date(backup.savedAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
            el.textContent = `Terakhir dicadangkan: ${when}`;
            el.classList.remove('hidden');
        } else if (settings.backup) {
            el.textContent = 'Belum ada data simulasi untuk dicadangkan.';
            el.classList.remove('hidden');
        } else {
            el.classList.add('hidden');
        }
    },

    bindSettings: () => {
        const uid = Profile.user.id;
        const settings = Settings.get(uid);
        Profile.setSwitch('toggleNotif', settings.notifications);
        Profile.setSwitch('toggleBackup', settings.backup);
        Profile.renderBackupStatus();

        $('toggleNotif').addEventListener('click', () => {
            const on = $('toggleNotif').getAttribute('aria-checked') !== 'true';
            Settings.set(uid, { notifications: on });
            Profile.setSwitch('toggleNotif', on);
            Layout.refreshBadge();
            Utils.showToast(on ? 'Notifikasi diaktifkan' : 'Notifikasi dimatikan', on ? 'success' : 'info');
        });

        $('toggleBackup').addEventListener('click', () => {
            const on = $('toggleBackup').getAttribute('aria-checked') !== 'true';
            Settings.set(uid, { backup: on });
            Profile.setSwitch('toggleBackup', on);
            if (on) Settings.runBackup(uid, Storage.getSimulation(), true);
            Profile.renderBackupStatus();
            Utils.showToast(on ? 'Cadangan otomatis diaktifkan' : 'Cadangan otomatis dimatikan', on ? 'success' : 'info');
        });

    },

    bindPassword: () => {
        const modal = $('passwordModal');
        const open = () => {
            $('passwordForm').reset();
            modal.classList.remove('hidden');
            modal.classList.add('flex');
            $('pwCurrent').focus();
        };
        const close = () => {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        };

        $('secPassword').addEventListener('click', () => { Profile.closeModal('securityModal'); open(); });
        $('pwCancel').addEventListener('click', close);
        modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

        $('passwordForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const current = $('pwCurrent').value;
            const next = $('pwNew').value;
            const confirm = $('pwConfirm').value;

            if (current !== Profile.user.password) {
                Utils.showToast('Kata sandi saat ini salah!', 'error');
                return;
            }
            if (next.length < 6) {
                Utils.showToast('Kata sandi baru minimal 6 karakter!', 'error');
                return;
            }
            if (next !== confirm) {
                Utils.showToast('Konfirmasi kata sandi tidak cocok!', 'error');
                return;
            }
            if (next === current) {
                Utils.showToast('Kata sandi baru harus berbeda dari yang lama!', 'error');
                return;
            }

            Profile.user.password = next;
            Profile.persist();
            close();
            Utils.showToast('Kata sandi berhasil diubah!', 'success');
        });
    },

    // ---------- Modal (Akun Tertaut, Mata Uang, Keamanan, Hapus Akun) ----------
    modalIds: ['linkedModal', 'currencyModal', 'securityModal', 'deleteModal'],

    openModal: (id) => {
        $(id).classList.remove('hidden');
        $(id).classList.add('flex');
    },

    closeModal: (id) => {
        $(id).classList.add('hidden');
        $(id).classList.remove('flex');
    },

    bindModals: () => {
        Profile.modalIds.forEach((id) => {
            const modal = $(id);
            modal.addEventListener('click', (e) => { if (e.target === modal) Profile.closeModal(id); });
            modal.querySelectorAll('[data-close]').forEach((btn) => {
                btn.addEventListener('click', () => Profile.closeModal(id));
            });
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') Profile.modalIds.forEach((id) => Profile.closeModal(id));
        });
    },

    // ---------- Akun Tertaut (Google) ----------
    renderLinked: () => {
        const google = Profile.user.linkedGoogle;
        const pill = $('linkedPill');
        $('linkedSub').textContent = google ? `Google · ${google.email}` : 'Google';
        pill.textContent = google ? 'Tertaut' : 'Belum tertaut';
        pill.classList.toggle('on', !!google);
        pill.classList.toggle('off', !google);

        const since = google
            ? new Date(google.linkedAt).toLocaleDateString('id-ID', { dateStyle: 'medium' })
            : '';
        $('linkedModalSub').textContent = google ? `${google.email} · sejak ${since}` : 'Belum tertaut';
        $('unlinkGoogleBtn').classList.toggle('hidden', !google);
        $('linkGoogleForm').classList.toggle('hidden', !!google);
    },

    bindLinked: () => {
        $('rowLinked').addEventListener('click', () => {
            Profile.renderLinked();
            Profile.openModal('linkedModal');
            if (!Profile.user.linkedGoogle) $('googleEmail').focus();
        });

        $('linkGoogleForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const email = $('googleEmail').value.trim().toLowerCase();
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                Utils.showToast('Masukkan email Google yang valid!', 'error');
                return;
            }
            Profile.user.linkedGoogle = { email, linkedAt: new Date().toISOString() };
            Profile.persist();
            $('googleEmail').value = '';
            Profile.renderLinked();
            Utils.showToast('Akun Google berhasil ditautkan', 'success');
        });

        $('unlinkGoogleBtn').addEventListener('click', () => {
            if (!confirm('Putuskan tautan akun Google?')) return;
            delete Profile.user.linkedGoogle;
            Profile.persist();
            Profile.renderLinked();
            Utils.showToast('Tautan akun Google diputuskan', 'info');
        });
    },

    // ---------- Mata Uang ----------
    bindCurrency: () => {
        $('rowCurrency').addEventListener('click', () => Profile.openModal('currencyModal'));
    },

    // ---------- Keamanan & Privasi ----------
    bindSecurity: () => {
        $('rowSecurity').addEventListener('click', () => Profile.openModal('securityModal'));
        $('secExport').addEventListener('click', Profile.exportData);

        $('secClearSim').addEventListener('click', () => {
            if (!Storage.getSimulation()) {
                Utils.showToast('Belum ada data simulasi.', 'info');
                return;
            }
            if (!confirm('Hapus semua data simulasi? Akun dan profilmu tidak ikut terhapus.')) return;
            Storage.clearSimulation();
            Layout.refreshBadge();
            Profile.renderBackupStatus();
            Utils.showToast('Data simulasi dihapus', 'success');
        });

        $('secDelete').addEventListener('click', () => {
            Profile.closeModal('securityModal');
            $('deleteForm').reset();
            Profile.openModal('deleteModal');
            $('deletePw').focus();
        });
    },

    // Unduh salinan data (tanpa kata sandi dan foto) sebagai file JSON
    exportData: () => {
        const { password, avatar, ...profile } = Profile.user;
        const payload = {
            aplikasi: 'FundFlow',
            diekspor: new Date().toISOString(),
            profil: profile,
            pengaturan: Settings.get(Profile.user.id),
            simulasi: Storage.getSimulation()
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const slug = (Profile.user.fullName || 'pengguna').toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const link = document.createElement('a');
        link.href = url;
        link.download = `fundflow-data-${slug}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        Utils.showToast('Data berhasil diunduh', 'success');
    },

    bindDelete: () => {
        $('deleteForm').addEventListener('submit', (e) => {
            e.preventDefault();
            if ($('deletePw').value !== Profile.user.password) {
                Utils.showToast('Kata sandi salah!', 'error');
                return;
            }
            const uid = Profile.user.id;
            const users = Storage.getUsers().filter((u) => u.id !== uid);
            localStorage.setItem('fundflow_users', JSON.stringify(users));
            Storage.clearSimulation();
            Settings.clearAll(uid);
            Storage.logout();
            Utils.showToast('Akun berhasil dihapus', 'success');
            setTimeout(() => { window.location.href = 'login.html'; }, 1200);
        });
    },

    bindLogout: () => {
        $('logoutBtn').addEventListener('click', () => {
            if (confirm('Apakah kamu yakin ingin keluar?')) {
                Storage.logout();
                window.location.href = 'login.html';
            }
        });
    }
};
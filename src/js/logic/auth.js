// src/js/logic/auth.js
import { Storage } from '../data/storage.js';
import { Utils } from '../ui/utils.js';

const openModal = (el) => {
    if (!el) return;
    el.classList.remove('hidden');
    el.classList.add('flex');
};

const closeModal = (el) => {
    if (!el) return;
    el.classList.add('hidden');
    el.classList.remove('flex');
};

document.addEventListener('DOMContentLoaded', () => {

    // ==========================================
    // REGISTER (register.html)
    // ==========================================
    const registerForm = document.getElementById('registerForm');

    if (registerForm) {
        registerForm.addEventListener('submit', (e) => {
            e.preventDefault();

            const fullName = document.getElementById('fullName').value.trim();
            const email = document.getElementById('email').value.trim().toLowerCase();
            const password = document.getElementById('password').value;
            const confirmPassword = document.getElementById('confirmPassword').value;

            if (!fullName) {
                Utils.showToast('Nama lengkap belum diisi.', 'error');
                return;
            }
            if (password.length < 6) {
                Utils.showToast('Kata sandi minimal 6 karakter.', 'error');
                return;
            }
            if (password !== confirmPassword) {
                Utils.showToast('Konfirmasi kata sandi belum sama.', 'error');
                return;
            }
            if (Storage.findUserByEmail(email)) {
                Utils.showToast('Email ini sudah terdaftar. Silakan masuk atau pakai email lain.', 'error');
                return;
            }

            const newUser = {
                id: Date.now().toString(),
                fullName,
                email,
                password,
                createdAt: new Date().toISOString()
            };

            Storage.saveUser(newUser);
            Storage.setCurrentUser(newUser); // langsung masuk setelah daftar

            Utils.showToast('Akun berhasil dibuat. Lengkapi profilmu dulu, ya.', 'success');
            setTimeout(() => { window.location.href = 'complete-profile.html'; }, 1000);
        });
    }

    // ==========================================
    // LOGIN (login.html)
    // ==========================================
    const loginForm = document.getElementById('loginForm');

    if (loginForm) {
        const finishLogin = (user) => {
            Storage.setCurrentUser(user);
            // Popup login berhasil muncul di tengah layar
            Utils.showToast(`Selamat datang kembali, ${user.fullName}!`, 'success', 'center');

            // Profil yang belum lengkap diarahkan dulu ke halaman lengkapi profil
            const tujuan = user.isProfileComplete ? 'dashboard.html' : 'complete-profile.html';
            setTimeout(() => { window.location.href = tujuan; }, 1100);
        };

        loginForm.addEventListener('submit', (e) => {
            e.preventDefault();

            const email = document.getElementById('email').value.trim();
            const password = document.getElementById('password').value;

            const user = Storage.findUserByEmail(email);

            if (!user) {
                Utils.showToast('Email belum terdaftar. Silakan daftar dulu.', 'error');
                return;
            }
            if (user.password !== password) {
                Utils.showToast('Kata sandi belum tepat. Coba lagi, ya.', 'error');
                return;
            }

            finishLogin(user);
        });

        // ==========================================
        // LUPA KATA SANDI (Hanya bisa ditutup lewat tombol Batal)
        // ==========================================
        const forgotBtn = document.getElementById('forgotPasswordBtn');
        const forgotModal = document.getElementById('forgotModal');
        const forgotForm = document.getElementById('forgotForm');
        const cancelForgotBtn = document.getElementById('cancelForgotBtn');

        if (forgotBtn && forgotModal && forgotForm) {
            forgotBtn.addEventListener('click', () => {
                forgotForm.reset();
                const typedEmail = document.getElementById('email').value.trim();
                if (typedEmail) document.getElementById('resetEmail').value = typedEmail;
                openModal(forgotModal);
                document.getElementById('resetEmail').focus();
            });

            cancelForgotBtn.addEventListener('click', () => closeModal(forgotModal));

            forgotForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const email = document.getElementById('resetEmail').value.trim().toLowerCase();
                const newPassword = document.getElementById('resetNewPassword').value;
                const confirmPassword = document.getElementById('resetConfirmPassword').value;

                const user = Storage.findUserByEmail(email);
                if (!user) {
                    Utils.showToast('Email tidak ditemukan. Pastikan email sudah terdaftar.', 'error');
                    return;
                }
                if (newPassword.length < 6) {
                    Utils.showToast('Kata sandi baru minimal 6 karakter.', 'error');
                    return;
                }
                if (newPassword !== confirmPassword) {
                    Utils.showToast('Konfirmasi kata sandi baru belum sama.', 'error');
                    return;
                }

                user.password = newPassword;
                Storage.updateUser(user);

                closeModal(forgotModal);
                document.getElementById('email').value = user.email;
                document.getElementById('password').value = '';
                document.getElementById('password').focus();
                Utils.showToast('Kata sandi berhasil diperbarui! Silakan masuk dengan kata sandi barumu.', 'success');
            });
        }

        // ==========================================
        // MASUK DENGAN GOOGLE (Hanya Email Google)
        // ==========================================
        const googleLoginBtn = document.getElementById('googleLoginBtn');
        const googleModal = document.getElementById('googleModal');
        const googleLoginForm = document.getElementById('googleLoginForm');
        const cancelGoogleBtn = document.getElementById('cancelGoogleBtn');

        if (googleLoginBtn && googleModal && googleLoginForm) {
            googleLoginBtn.addEventListener('click', () => {
                googleLoginForm.reset();
                openModal(googleModal);
                document.getElementById('googleAccountEmail').focus();
            });

            cancelGoogleBtn.addEventListener('click', () => closeModal(googleModal));

            googleLoginForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const email = document.getElementById('googleAccountEmail').value.trim().toLowerCase();

                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                    Utils.showToast('Masukkan alamat email Google yang valid.', 'error');
                    return;
                }

                const users = Storage.getUsers();
                let user = users.find((u) =>
                    String(u.email || '').trim().toLowerCase() === email ||
                    (u.linkedGoogle && String(u.linkedGoogle.email || '').trim().toLowerCase() === email)
                );

                const now = new Date().toISOString();

                if (user) {
                    if (!user.linkedGoogle) {
                        user.linkedGoogle = { email, linkedAt: now };
                        Storage.updateUser(user);
                    }
                } else {
                    const defaultName = email.split('@')[0]
                        .replace(/[._-]+/g, ' ')
                        .replace(/\b\w/g, (c) => c.toUpperCase());

                    user = {
                        id: Date.now().toString(),
                        fullName: defaultName,
                        email,
                        password: Math.random().toString(36).slice(2, 10),
                        createdAt: now,
                        linkedGoogle: {
                            email,
                            linkedAt: now
                        }
                    };
                    Storage.saveUser(user);
                }

                closeModal(googleModal);
                finishLogin(user);
            });
        }
    }
});
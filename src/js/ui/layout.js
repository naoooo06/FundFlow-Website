// src/js/ui/layout.js
import { Storage } from '../data/storage.js';
import { Settings } from '../data/settings.js';
import { Notifications } from '../logic/notifications.js';
import { Utils } from './utils.js';

export const Layout = {
    render: () => {
        const user = Storage.getCurrentUser();

        if (!user) {
            window.location.href = 'login.html';
            return;
        }

        // Font grafik mengikuti Montserrat
        if (window.Chart) {
            window.Chart.defaults.font.family = "'Montserrat', sans-serif";
            window.Chart.defaults.color = '#0E3B36';
        }

        // Cadangan otomatis (hanya jika diaktifkan di Profil)
        try { Settings.autoBackup(user.id, Storage.getSimulation()); } catch (e) { console.error(e); }

        // Jumlah notifikasi belum dibaca untuk lencana di navbar
        let unread = 0;
        try { unread = Notifications.unreadCount(); } catch (e) { console.error(e); }
        const badge = unread > 0
            ? `<span class="ff-badge" data-notif-badge>${unread > 9 ? '9+' : unread}</span>`
            : '';

        const esc = Utils.escapeHTML;
        const currentPath = window.location.pathname;
        const isSimulationSetup = currentPath.includes('simulation.html');

        const link = (page, label, extra = '') => {
            if (isSimulationSetup) {
                return `<span class="ff-link opacity-45 cursor-not-allowed select-none" aria-disabled="true" title="Selesaikan pengaturan simulasi atau klik Kembali ke Dashboard">${label}${extra}</span>`;
            }
            return `<a href="${page}" class="ff-link ${currentPath.includes(page) ? 'active' : ''}">${label}${extra}</a>`;
        };

        const initial = esc((user.fullName || '?').trim().charAt(0).toUpperCase());
        const avatar = user.avatar
            ? `<img src="${esc(user.avatar)}" alt="">`
            : initial;

        const brandHTML = isSimulationSetup
            ? `<div class="ff-brand cursor-default select-none">
                    <img src="../assets/logo.png" alt="">
                    <span>FundFlow</span>
               </div>`
            : `<a href="dashboard.html" class="ff-brand">
                    <img src="../assets/logo.png" alt="">
                    <span>FundFlow</span>
               </a>`;

        const rightControlsHTML = isSimulationSetup
            ? `<div class="ff-user cursor-default select-none">
                    <div class="ff-user-text">
                        <b>${esc(user.fullName)}</b>
                        <span>${esc(user.email)}</span>
                    </div>
                    <div class="ff-avatar">${avatar}</div>
               </div>`
            : `<a href="notifications.html" class="ff-bell ${currentPath.includes('notifications.html') ? 'active' : ''}" aria-label="Notifikasi${unread > 0 ? `, ${unread} belum dibaca` : ''}">
                    <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/></svg>
                    ${badge}
                </a>
                <a href="profile.html" class="ff-user" aria-label="Buka profil">
                    <div class="ff-user-text">
                        <b>${esc(user.fullName)}</b>
                        <span>${esc(user.email)}</span>
                    </div>
                    <div class="ff-avatar">${avatar}</div>
                </a>
                <button id="ffBurger" class="ff-burger" aria-label="Buka menu" aria-expanded="false"><span></span></button>`;

        const navbarHTML = `
            <nav class="ff-nav">
                <div class="ff-nav-inner">
                    ${brandHTML}

                    <div class="ff-links" id="ffLinks">
                        ${link('dashboard.html', 'Dashboard')}
                        ${link('goals.html', 'Goals')}
                        ${link('insight.html', 'Insight')}
                        ${link('profile.html', 'Profile')}
                    </div>

                    <div class="ff-right">
                        ${rightControlsHTML}
                    </div>
                </div>
            </nav>
        `;

        const footerHTML = isSimulationSetup
            ? `
                <footer class="ff-footer">
                    <div class="ff-footer-bar">&copy; ${new Date().getFullYear()} FundFlow. Solusi untuk mengelola keuangan.</div>
                </footer>
              `
            : `
                <footer class="ff-footer">
                    <div class="ff-footer-inner">
                        <div>
                            <a href="dashboard.html" class="ff-brand"><img src="../assets/logo.png" alt=""><span>FundFlow</span></a>
                            <p>Simulasi belajar mengatur keuangan, mencatat pengeluaran, dan mencapai target bagi mahasiswa tanpa risiko di dunia nyata.</p>
                        </div>
                        <div>
                            <h4>Menu</h4>
                            <ul>
                                <li><a href="dashboard.html">Dashboard</a></li>
                                <li><a href="notifications.html">Notifikasi</a></li>
                                <li><a href="goals.html">Goals</a></li>
                                <li><a href="insight.html">Insight</a></li>
                                <li><a href="profile.html">Profile</a></li>
                            </ul>
                        </div>
                        <div>
                            <h4>Mulai</h4>
                            <ul>
                                <li><a href="simulation.html">Mulai simulasi</a></li>
                            </ul>
                        </div>
                    </div>
                    <div class="ff-footer-bar">&copy; ${new Date().getFullYear()} FundFlow. Solusi untuk mengelola keuangan.</div>
                </footer>
              `;

        document.body.insertAdjacentHTML('afterbegin', navbarHTML);
        document.body.insertAdjacentHTML('beforeend', footerHTML);

        // Menu mobile (hanya aktif di luar mode fokus pengaturan simulasi)
        const burger = document.getElementById('ffBurger');
        const links = document.getElementById('ffLinks');
        if (burger && links) {
            burger.addEventListener('click', () => {
                const open = links.classList.toggle('open');
                burger.setAttribute('aria-expanded', open);
            });
        }
    },

    // Dipanggil setelah pengaturan notifikasi / status baca berubah
    refreshBadge: () => Notifications.refreshBadge()
};
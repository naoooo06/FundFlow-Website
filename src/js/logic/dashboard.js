// src/js/logic/dashboard.js
import { Storage } from '../data/storage.js';
import { Utils } from '../ui/utils.js';
import { Icon } from '../ui/icons.js';
import { Celebrate } from '../ui/celebrate.js';

export const Dashboard = {
    data: null,

    eventList: [
        // Tipe: Expense (Mengurangi Saldo)
        { id: 1, type: 'expense', title: 'Layar Hp Retak', desc: 'Handphone kamu tidak sengaja terjatuh dan butuh perbaikan.', cost: 50000, consequence: 80000 },
        { id: 2, type: 'expense', title: 'Sakit Demam', desc: 'Kamu demam tinggi dan harus membeli obat serta periksa ke dokter.', cost: 55000, consequence: 90000 },
        { id: 8, type: 'expense', title: 'Motor Mogok', desc: 'Motor kamu mogok di tengah jalan dan harus ditarik ke bengkel.', cost: 75000, consequence: 120000 },
        
        // Tipe: Income (Menambah Saldo)
        { id: 3, type: 'income', title: 'Dapat Beasiswa', desc: 'Selamat! Kamu mendapatkan beasiswa prestasi semester ini.', reward: 5000000, consequence: 0 },
        { id: 4, type: 'income', title: 'Proyek Freelance', desc: 'Kamu menyelesaikan proyek desain kecil dan mendapat bayaran.', reward: 200000, consequence: 0 },
        
        // Tipe: Neutral (Opsional)
        { id: 5, type: 'neutral', title: 'Diskon Belanja', desc: 'Ada diskon besar-besaran di toko online. Mau belanja?', cost: 50000, consequence: 0 },
        { id: 6, type: 'neutral', title: 'Nonton Bioskop', desc: 'Temanmu mengajak nonton film baru. Mau ikut?', cost: 50000, consequence: 0 },
        { id: 7, type: 'neutral', title: 'Kado Ulang Tahun', desc: 'Sahabatmu ulang tahun. Mau belikan kado?', cost: 50000, consequence: 0 }
    ],

    achievementList: [
        { id: 'first_income', title: 'Pemasukan Pertama', desc: 'Mendapatkan pemasukan tambahan dari event.', icon: 'wallet' },
        { id: 'goal_done', title: 'Target Tercapai', desc: 'Berhasil mengumpulkan dana hingga target penuh.', icon: 'target' },
        { id: 'survive_month1', title: 'Bertahan Hidup', desc: 'Berhasil menamatkan durasi simulasi keuanganmu.', icon: 'shield-check' },
        { id: 'rich', title: 'Sultan', desc: 'Saldo mencapai Rp 10.000.000.', icon: 'crown' },
        { id: 'debt', title: 'Terlilit Utang', desc: 'Saldo minus. Hati-hati!', icon: 'trending-down' }
    ],

    // Lama periode (hari) per pilihan di halaman Simulasi
    PERIOD_DAYS: { mingguan: 7, bulanan: 28, semester: 182, tahunan: 364 },

    // periodDays = lama satu periode, monthDays = panjang satu bulan simulasi.
    // Periode mingguan (7 hari): satu bulan = 4 periode (28 hari).
    getPeriodConfig: (data) => {
        const periodDays = Dashboard.PERIOD_DAYS[data.periode] || Number(data.periodDays) || Number(data.maxDays) || 30;
        const monthDays = periodDays <= 7 ? periodDays * 4 : periodDays; // mingguan: 4 minggu = 28 hari
        return { periodDays, monthDays };
    },

    // Hari terakhir dari periode yang sedang berjalan (contoh 7: 7 -> 14 -> 21 -> 28)
    getPeriodEnd: (day, cfg) => Math.min(Math.ceil(day / cfg.periodDays) * cfg.periodDays, cfg.monthDays),

    // Sinkronkan periodDays/monthDays/maxDays (juga untuk data simpanan lama)
    syncPeriod: (data) => {
        const cfg = Dashboard.getPeriodConfig(data);
        data.periodDays = cfg.periodDays;
        data.monthDays = cfg.monthDays;
        data.currentDay = Math.min(Number(data.currentDay) || 1, cfg.monthDays);
        data.maxDays = Dashboard.getPeriodEnd(data.currentDay, cfg);
        return cfg;
    },

    // Tanggal kalender untuk hari simulasi tertentu (default: hari yang sedang berjalan).
    // Hari ke-N dalam bulan ke-M = startDate + (M-1)*monthDays + (N-1) hari.
    getSimDate: (data, day = data.currentDay, month = data.currentMonth) => {
        const cfg = Dashboard.getPeriodConfig(data);
        const offset = ((Number(month) || 1) - 1) * cfg.monthDays + ((Number(day) || 1) - 1);
        return Utils.addDaysISO(data.startDate, offset);
    },

    // Data simulasi lama belum punya startDate: anggap hari yang sedang berjalan = hari ini,
    // lalu hitung mundur. Hanya dilakukan sekali, hasilnya disimpan.
    ensureStartDate: (data) => {
        if (Utils.isValidISO(data.startDate)) return false;
        const cfg = Dashboard.getPeriodConfig(data);
        const offset = ((Number(data.currentMonth) || 1) - 1) * cfg.monthDays + ((Number(data.currentDay) || 1) - 1);
        data.startDate = Utils.addDaysISO(Utils.todayISO(), -offset);
        return true;
    },

    // Tampilkan keterangan hari & tanggal, contoh: "Selasa, 8 Desember 2026".
    // Pakai elemen #currentDate kalau ada di dashboard.html; kalau tidak, dibuat otomatis di bawah "Hari ke-".
    renderDateLabel: () => {
        const data = Dashboard.data;
        if (!data || !Utils.isValidISO(data.startDate)) return;

        let el = document.getElementById('currentDate');
        if (!el) {
            const dayEl = document.getElementById('currentDay');
            if (!dayEl || !dayEl.parentElement) return;
            el = document.createElement('p');
            el.id = 'currentDate';
            el.className = 'text-sm font-semibold text-brand-deep mt-1';
            dayEl.parentElement.insertAdjacentElement('afterend', el);
        }
        el.textContent = Utils.formatDateID(Dashboard.getSimDate(data));
    },

    init: () => {
        Dashboard.data = Storage.getSimulation();
        if (Dashboard.data) {
            Dashboard.syncPeriod(Dashboard.data);
            if (Dashboard.ensureStartDate(Dashboard.data)) Storage.saveSimulation(Dashboard.data);
        }
        const user = Storage.getCurrentUser();

        if (Dashboard.data && !Dashboard.data.achievements) {
            Dashboard.data.achievements = [];
        }

        if (user) {
            const userNameEl = document.getElementById('userName');
            if (userNameEl) userNameEl.textContent = user.fullName;
        }

        if (!Dashboard.data) {
            document.getElementById('emptyState').classList.remove('hidden');
            document.getElementById('filledState').classList.add('hidden');
        } else {
            document.getElementById('emptyState').classList.add('hidden');
            document.getElementById('filledState').classList.remove('hidden');
            Dashboard.renderData();
            Dashboard.bindNextDayButton();
            Dashboard.bindNewSimulationButton();
            Dashboard.bindResetButton();
            Dashboard.bindWantButton();
            Dashboard.renderWants();
            Dashboard.updateSimulationControlState();
            
            Utils.formatRupiahInput(document.getElementById('jumlahWant'));
        }
    },

    renderData: () => {
        if (!Dashboard.data) return;

        try {
            const { saldoAwal, currentBalance, bebanWajib, targets, currentDay, maxDays, currentMonth } = Dashboard.data;

            // Total akumulasi: pemasukan (saldo awal + tiap periode + event) & pengeluaran (beban wajib + keinginan + event)
            const ledger = Dashboard.buildLedger();
            const saldoSaatIni = currentBalance;
            const totalPemasukan = saldoAwal; // patokan anggaran periode untuk peringatan saldo menipis

            document.getElementById('totalSaldo').textContent = `Rp ${saldoSaatIni.toLocaleString('id-ID')}`;
            document.getElementById('totalPemasukan').textContent = `Rp ${ledger.totalIn.toLocaleString('id-ID')}`;
            document.getElementById('totalPengeluaran').textContent = `Rp ${ledger.totalOut.toLocaleString('id-ID')}`;

            // Dana yang sudah dialokasikan ke semua target
            const totalAlokasi = (targets || []).reduce((sum, t) => sum + (Number(t.terkumpul) || 0), 0);
            const alokasiEl = document.getElementById('totalAlokasi');
            if (alokasiEl) alokasiEl.textContent = `Rp ${totalAlokasi.toLocaleString('id-ID')}`;

            const currentDayEl = document.getElementById('currentDay');
            const maxDaysEl = document.getElementById('maxDays');
            const currentMonthEl = document.getElementById('currentMonth');
            if (currentDayEl) currentDayEl.textContent = currentDay;
            if (maxDaysEl) maxDaysEl.textContent = maxDays;
            if (currentMonthEl) currentMonthEl.textContent = currentMonth || 1;
            Dashboard.renderDateLabel();

            Dashboard.renderLedger(ledger);

            Dashboard.checkLowBalance(saldoSaatIni, totalPemasukan);
            Dashboard.checkAchievements();
            Dashboard.renderCharts(bebanWajib, targets, saldoSaatIni);
            Dashboard.updateSimulationControlState();
        } catch (error) {
            console.error("Error di renderData:", error);
        }
    },

    // Susun semua catatan pemasukan & pengeluaran (periode, beban wajib, keinginan pribadi, random event)
    // menjadi daftar lengkap dengan keterangan, hari, dan tanggal.
    buildLedger: () => {
        const data = Dashboard.data;
        const history = Array.isArray(data.history) ? data.history : [];
        const beban = Array.isArray(data.bebanWajib) ? data.bebanWajib : [];
        const bebanTotal = beban.reduce((sum, b) => sum + (Number(b.jumlah) || 0), 0);
        const num = (v) => Math.abs(Number(v) || 0);

        const dateOf = (month, day, date) => {
            if (Utils.isValidISO(date)) return date;
            if (Utils.isValidISO(data.startDate) && day) return Dashboard.getSimDate(data, day, month || 1);
            return '';
        };
        const make = (group, title, note, month, day, date, amount, tag = '') => ({
            group, title, note, tag,
            month: Number(month) || 0,
            day: Number(day) || 0,
            date: dateOf(Number(month) || 1, Number(day) || 0, date),
            amount: num(amount)
        });

        const income = [];
        const expense = [];

        // --- PEMASUKAN ---
        if (num(data.saldoAwal) > 0) {
            income.push(make('periode', 'Saldo awal simulasi', 'Modal awal sebelum simulasi berjalan', 1, 1, data.startDate, data.saldoAwal));
        }
        history.forEach((h) => {
            if (h.type === 'monthly_income') {
                income.push(make('periode', 'Pemasukan periode baru', 'Pemasukan rutin yang masuk di awal periode', h.month, h.day, h.date, h.amount));
            } else if (h.type === 'event_income') {
                income.push(make('event', h.description || 'Pemasukan event', h.detail || 'Pemasukan tak terduga dari random event', h.month, h.day, h.date, h.amount));
            }
        });

        // --- PENGELUARAN ---
        history.forEach((h) => {
            const isFirst = Number(h.month) === 1 && Number(h.day) === 1;
            if (h.type === 'monthly_expense') {
                const detailOk = beban.length > 0 && num(h.amount) === bebanTotal;
                const note = detailOk
                    ? beban.map((b) => `${b.nama} Rp ${(Number(b.jumlah) || 0).toLocaleString('id-ID')}`).join(' · ')
                    : 'Beban wajib yang dipotong di awal periode';
                expense.push(make('beban', isFirst ? 'Beban wajib awal simulasi' : 'Beban wajib periode baru', note, h.month, h.day, h.date, h.amount));
            } else if (h.type === 'event_expense') {
                expense.push(make('event', h.description || 'Pengeluaran event', (h.detail ? `${h.detail} ` : '') + 'Dibayar penuh.', h.month, h.day, h.date, h.amount));
            } else if (h.type === 'event_neutral') {
                expense.push(make('event', h.description || 'Pengeluaran opsional', (h.detail ? `${h.detail} ` : '') + 'Kamu memilih menerima (biaya opsional).', h.month, h.day, h.date, h.amount));
            } else if (h.type === 'event_ignored' && num(h.amount) > 0) {
                expense.push(make('event', h.description || 'Event diabaikan', (h.detail ? `${h.detail} ` : '') + 'Diabaikan, tetap kena denda 50%.', h.month, h.day, h.date, h.amount));
            } else if (h.type === 'emergency_fund') {
                expense.push(make('event', h.description || 'Dana Darurat terpakai', 'Dibayar dari saldo target Dana Darurat.', h.month, h.day, h.date, h.amount, 'Dana Darurat'));
            }
        });
        (data.wants || []).forEach((w) => {
            expense.push(make('want', w.nama || 'Keinginan pribadi', 'Keinginan pribadi', w.month, w.day, w.date, w.jumlah));
        });

                // Terbaru di atas; catatan tanpa tanggal (data lama) ditaruh paling bawah
        const sorter = (a, b) => (b.month || -1) - (a.month || -1) || (b.day || -1) - (a.day || -1);
        income.reverse().sort(sorter);
        expense.reverse().sort(sorter);

        const sum = (list) => list.reduce((t, e) => t + e.amount, 0);
        return { income, expense, totalIn: sum(income), totalOut: sum(expense) };
    },

    // Berapa catatan yang tampil sebelum tombol "Lihat Semua"
    LEDGER_PREVIEW: 3,
    ledgerOpen: { Income: false, Expense: false },

    // Tampilkan rincian pemasukan & pengeluaran: 3 catatan terbaru + tombol "Lihat Semua"
    renderLedger: (ledger) => {
        const esc = Utils.escapeHTML;
        const rp = (n) => `Rp ${Number(n).toLocaleString('id-ID')}`;

        const whenText = (e) => {
            const parts = [];
            if (e.month && e.day) parts.push(`Bulan ke-${e.month}, Hari ke-${e.day}`);
            if (e.date) parts.push(Utils.formatDateID(e.date, false));
            return parts.join(' · ');
        };

        const sections = [
            {
                key: 'Income', kind: 'in', list: ledger.income, total: ledger.totalIn,
                empty: 'Belum ada pemasukan yang tercatat.',
                meta: {
                    periode: { label: 'Pemasukan Periode', icon: 'wallet' },
                    event: { label: 'Random Event', icon: 'trophy' }
                }
            },
            {
                key: 'Expense', kind: 'out', list: ledger.expense, total: ledger.totalOut,
                empty: 'Belum ada pengeluaran yang tercatat.',
                meta: {
                    beban: { label: 'Beban Wajib', icon: 'trending-down' },
                    want: { label: 'Keinginan Pribadi', icon: 'gift' },
                    event: { label: 'Random Event', icon: 'triangle-alert' }
                }
            }
        ];

        sections.forEach((sec) => {
            const listEl = document.getElementById(`ledger${sec.key}Body`);
            if (!listEl) return;
            const totalEl = document.getElementById(`ledger${sec.key}Total`);
            const chipsEl = document.getElementById(`ledger${sec.key}Chips`);
            const moreEl = document.getElementById(`ledger${sec.key}More`);
            const open = Dashboard.ledgerOpen[sec.key];

            if (totalEl) totalEl.textContent = rp(sec.total);

            // Subtotal per kategori (hanya yang ada isinya)
            if (chipsEl) {
                chipsEl.innerHTML = Object.keys(sec.meta).map((g) => {
                    const items = sec.list.filter((e) => e.group === g);
                    if (items.length === 0) return '';
                    const sub = items.reduce((t, e) => t + e.amount, 0);
                    return `<span class="ff-ledger-chip">${esc(sec.meta[g].label)} <b>${rp(sub)}</b></span>`;
                }).join('');
            }

            if (sec.list.length === 0) {
                listEl.innerHTML = `<li class="ff-ledger-empty">${sec.empty}</li>`;
                listEl.classList.remove('expanded');
                if (moreEl) moreEl.innerHTML = '';
                return;
            }

            const shown = open ? sec.list : sec.list.slice(0, Dashboard.LEDGER_PREVIEW);
            listEl.classList.toggle('expanded', open);
            listEl.innerHTML = shown.map((e) => {
                const m = sec.meta[e.group] || { label: '', icon: 'wallet' };
                const icon = e.tag ? 'shield-check' : m.icon;
                const when = whenText(e);
                return `
                    <li class="ff-ledger-row ${sec.kind}">
                        <span class="ff-ledger-ico">${Icon(icon)}</span>
                        <div class="ff-ledger-main">
                            <div class="ff-ledger-line">
                                <span class="ff-ledger-title">${esc(e.title)}</span>
                                <span class="ff-ledger-cat">${esc(e.tag || m.label)}</span>
                            </div>
                            <span class="ff-ledger-note">${esc(e.note)}</span>
                            ${when ? `<span class="ff-ledger-when">${esc(when)}</span>` : ''}
                        </div>
                        <span class="ff-ledger-amt ${sec.kind}">${sec.kind === 'in' ? '+' : '-'} ${rp(e.amount)}</span>
                    </li>`;
            }).join('');

            // Tombol "Lihat Semua" hanya muncul bila catatan lebih dari batas tampil
            if (moreEl) {
                if (sec.list.length > Dashboard.LEDGER_PREVIEW) {
                    moreEl.innerHTML = `<button type="button" class="ff-ledger-more-btn ${sec.kind}">
                        ${open ? 'Tampilkan Lebih Sedikit' : `Lihat Semua (${sec.list.length})`}
                    </button>`;
                    moreEl.querySelector('button').addEventListener('click', () => {
                        Dashboard.ledgerOpen[sec.key] = !Dashboard.ledgerOpen[sec.key];
                        Dashboard.renderLedger(ledger);
                    });
                } else {
                    moreEl.innerHTML = '';
                }
            }
        });
    },

    // Mengatur tampilan tombol "Majukan Hari" vs "Mulai Simulasi Baru" saat simulasi selesai
    updateSimulationControlState: () => {
        const data = Dashboard.data;
        if (!data) return;

        const nextDayBtn = document.getElementById('nextDayBtn');
        const newSimBtn = document.getElementById('startNewSimBtn');
        const timeTitleEl = document.getElementById('simTimeTitle');
        const completedBadge = document.getElementById('simCompletedBadge');

        if (data.isCompleted) {
            if (nextDayBtn) {
                nextDayBtn.disabled = true; // tetap tampil (nonaktif) di samping tombol Mulai Simulasi Baru
            }
            if (newSimBtn) {
                newSimBtn.classList.remove('hidden');
            }
            if (timeTitleEl) {
                timeTitleEl.textContent = 'Simulasi Telah Selesai';
            }
            if (completedBadge) {
                completedBadge.classList.remove('hidden');
            }
        } else {
            if (nextDayBtn) {
                nextDayBtn.disabled = false;
                nextDayBtn.classList.remove('hidden');
            }
            if (newSimBtn) {
                newSimBtn.classList.add('hidden');
            }
            if (timeTitleEl) {
                timeTitleEl.textContent = 'Majukan Waktu Simulasi';
            }
            if (completedBadge) {
                completedBadge.classList.add('hidden');
            }
        }
    },

    // Menghitung ringkasan lengkap selama simulasi berjalan untuk ditampilkan pada pop-up akhir
    buildSimulationRecap: () => {
        const data = Dashboard.data;
        const history = data.history || [];

        // 1. Pemasukan: Saldo Awal + seluruh pemasukan periode baru + pemasukan dari event
        const pemasukanPeriode = history
            .filter(h => h.type === 'monthly_income')
            .reduce((sum, h) => sum + (Number(h.amount) || 0), 0);
        const pemasukanEvent = history
            .filter(h => h.type === 'event_income')
            .reduce((sum, h) => sum + (Number(h.amount) || 0), 0);
        const totalPemasukan = (Number(data.saldoAwal) || 0) + pemasukanPeriode + pemasukanEvent;

        // 2. Pengeluaran: Beban wajib + keinginan pribadi + pengeluaran/denda event + dana darurat terpakai
        const pengeluaranBeban = history
            .filter(h => h.type === 'monthly_expense')
            .reduce((sum, h) => sum + Math.abs(Number(h.amount) || 0), 0);
        const totalBebanFallback = pengeluaranBeban > 0
            ? pengeluaranBeban
            : (data.bebanWajib || []).reduce((sum, b) => sum + (Number(b.jumlah) || 0), 0);
        const pengeluaranWants = (data.wants || [])
            .reduce((sum, w) => sum + (Number(w.jumlah) || 0), 0);
        const pengeluaranEvent = history
            .filter(h => ['event_expense', 'event_neutral', 'event_ignored', 'emergency_fund'].includes(h.type))
            .reduce((sum, h) => sum + Math.abs(Number(h.amount) || 0), 0);
        const totalPengeluaran = totalBebanFallback + pengeluaranWants + pengeluaranEvent;

        // 3. Target yang telah dicapai (terkumpul >= nominal)
        const allTargets = data.targets || [];
        const achievedTargets = allTargets.filter(t => (Number(t.terkumpul) || 0) >= (Number(t.nominal) || 0) && (Number(t.nominal) || 0) > 0);

        // 4. Lencana & Status yang didapat selama simulasi
        const unlockedIds = data.achievements || [];
        const unlockedBadges = unlockedIds
            .map(id => Dashboard.achievementList.find(a => a.id === id))
            .filter(Boolean);

        return {
            totalPemasukan,
            pemasukanEvent,
            totalPengeluaran,
            totalBebanFallback,
            pengeluaranWants,
            pengeluaranEvent,
            allTargets,
            achievedTargets,
            unlockedBadges,
            saldoAkhir: Number(data.currentBalance) || 0
        };
    },

    // Pop-up perayaan dengan animasi bling-bling bersinar + rekap perjalanan simulasi
    // Tidak bisa ditutup lewat klik area kosong di luar kartu; harus memakai tombol aksi
    showSimulationCompleteModal: () => {
        const existing = document.getElementById('simCompleteModal');
        if (existing) existing.remove();

        const data = Dashboard.data;
        const cfg = Dashboard.getPeriodConfig(data);
        const totalHari = cfg.periodDays;
        const recap = Dashboard.buildSimulationRecap();

        // Susun HTML Target yang Tercapai
        const targetsHTML = recap.achievedTargets.length > 0
            ? `<ul class="fx-recap-pills">
                ${recap.achievedTargets.map(t => `
                    <li class="fx-recap-pill success">
                        ${Icon('check-circle-2')}
                        <span>${Utils.escapeHTML(t.nama)} (Rp ${Number(t.nominal).toLocaleString('id-ID')})</span>
                    </li>
                `).join('')}
               </ul>`
            : `<p class="fx-recap-empty">Belum ada target yang tercapai selama ${totalHari} hari ini (${recap.allTargets.length} target sedang berjalan).</p>`;

        // Susun HTML Lencana & Status yang Didapat
        const badgesHTML = recap.unlockedBadges.length > 0
            ? `<ul class="fx-recap-pills">
                ${recap.unlockedBadges.map(b => {
                    const isWarning = b.id === 'debt';
                    return `
                        <li class="fx-recap-pill ${isWarning ? 'warn' : 'badge'}">
                            ${Icon(isWarning ? 'triangle-alert' : (b.icon || 'award'))}
                            <span>${Utils.escapeHTML(b.title)} <em>(${isWarning ? 'Status Peringatan' : 'Lencana'})</em></span>
                        </li>
                    `;
                }).join('')}
               </ul>`
            : `<p class="fx-recap-empty">Belum ada lencana atau status khusus yang terbuka pada simulasi ini.</p>`;

        const overlay = document.createElement('div');
        overlay.id = 'simCompleteModal';
        overlay.className = 'fx-ach-overlay fx-complete-overlay';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-labelledby', 'fxCompleteTitle');

        const blingSvg = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1l2.6 8.4L23 12l-8.4 2.6L12 23l-2.6-8.4L1 12l8.4-2.6z" fill="currentColor"/></svg>`;

        overlay.innerHTML = `
            <div class="fx-ach-card fx-complete-card">
                <div class="fx-bling-stage" aria-hidden="true">
                    <span class="fx-bling-star s1">${blingSvg}</span>
                    <span class="fx-bling-star s2">${blingSvg}</span>
                    <span class="fx-bling-star s3">${blingSvg}</span>
                    <span class="fx-bling-star s4">${blingSvg}</span>
                    <span class="fx-bling-star s5">${blingSvg}</span>
                    <span class="fx-bling-star s6">${blingSvg}</span>
                    <div class="fx-ach-medal fx-complete-medal">
                        ${Icon('trophy', 'ico-xl')}
                    </div>
                </div>

                <p class="fx-ach-kicker">Simulasi Selesai!</p>
                <h2 id="fxCompleteTitle" class="fx-ach-title">Durasi ${totalHari} Hari Telah Dilewati!</h2>
                <p class="fx-ach-desc fx-complete-sub">
                    Berikut rekap perjalanan keuanganmu selama <strong>${totalHari} hari</strong> simulasi:
                </p>

                <!-- REKAP PERJALANAN SIMULASI -->
                <div class="fx-recap-box text-left">
                    <!-- 1. Pemasukan & 2. Pengeluaran -->
                    <div class="fx-recap-grid">
                        <div class="fx-recap-stat income">
                            <span class="fx-recap-label">1. Total Pemasukan</span>
                            <strong class="fx-recap-val">+ Rp ${recap.totalPemasukan.toLocaleString('id-ID')}</strong>
                            <small class="fx-recap-hint">
                                Saldo awal${recap.pemasukanEvent > 0 ? ` + Rp ${recap.pemasukanEvent.toLocaleString('id-ID')} event` : ''}
                            </small>
                        </div>
                        <div class="fx-recap-stat expense">
                            <span class="fx-recap-label">2. Total Pengeluaran</span>
                            <strong class="fx-recap-val">- Rp ${recap.totalPengeluaran.toLocaleString('id-ID')}</strong>
                            <small class="fx-recap-hint">
                                Beban, keinginan &amp; event
                            </small>
                        </div>
                    </div>

                    <div class="fx-recap-balance-row">
                        <span>Sisa Saldo Akhir</span>
                        <strong class="${recap.saldoAkhir < 0 ? 'text-danger-red' : 'text-brand-deep'}">
                            Rp ${recap.saldoAkhir.toLocaleString('id-ID')}
                        </strong>
                    </div>

                    <!-- 3. Target yang Tercapai -->
                    <div class="fx-recap-section">
                        <p class="fx-recap-sec-title">3. Target yang Tercapai</p>
                        ${targetsHTML}
                    </div>

                    <!-- 4. Lencana & Status -->
                    <div class="fx-recap-section">
                        <p class="fx-recap-sec-title">4. Lencana &amp; Status yang Didapat</p>
                        ${badgesHTML}
                    </div>
                </div>

                <div class="fx-complete-actions">
                    <button type="button" id="completeNewSimBtn" class="fx-btn-primary fx-ach-btn">
                        Mulai Simulasi Baru
                    </button>
                    <button type="button" id="completeCloseBtn" class="fx-btn-ghost fx-complete-secondary">
                        Lihat Ringkasan Dashboard
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);

        const closeModal = () => {
            if (overlay.dataset.closing) return;
            overlay.dataset.closing = '1';
            overlay.classList.add('is-leaving');
            setTimeout(() => overlay.remove(), 180);
        };

        const card = overlay.querySelector('.fx-complete-card');
        const newSimModalBtn = overlay.querySelector('#completeNewSimBtn');
        const closeModalBtn = overlay.querySelector('#completeCloseBtn');

        newSimModalBtn.addEventListener('click', () => {
            closeModal();
            Dashboard.startNewSimulation();
        });

        closeModalBtn.addEventListener('click', closeModal);

        // Pastikan pop-up selalu terbuka dari posisi paling atas (ikon piala & judul terlihat)
        card.setAttribute('tabindex', '-1');
        card.scrollTop = 0;
        card.focus({ preventScroll: true });
        requestAnimationFrame(() => {
            card.scrollTop = 0;
        });
    },

    startNewSimulation: () => {
        Storage.clearSimulation();
        window.location.href = 'simulation.html';
    },

    bindNewSimulationButton: () => {
        const newSimBtn = document.getElementById('startNewSimBtn');
        if (!newSimBtn) return;

        const cloned = newSimBtn.cloneNode(true);
        newSimBtn.parentNode.replaceChild(cloned, newSimBtn);

        cloned.addEventListener('click', () => {
            Dashboard.startNewSimulation();
        });
    },

    checkLowBalance: (saldoSaatIni, totalPemasukan) => {
        const warningBanner = document.getElementById('warningBanner');
        if (!warningBanner) return;
        const threshold = totalPemasukan * 0.3;
        if (saldoSaatIni < threshold && saldoSaatIni >= 0) {
            warningBanner.classList.remove('hidden');
        } else {
            warningBanner.classList.add('hidden');
        }
    },

    checkAchievements: () => {
        const data = Dashboard.data;
        if (!data.achievements) data.achievements = [];
        const unlockedNow = [];
        const cfg = Dashboard.getPeriodConfig(data);

        const unlock = (id, customDesc) => {
            if (data.achievements.includes(id)) return;
            data.achievements.push(id);
            const ach = Dashboard.achievementList.find(a => a.id === id);
            if (ach) {
                unlockedNow.push(customDesc ? { ...ach, desc: customDesc } : ach);
            }
        };

        // 1. Pemasukan Pertama (dari event)
        if ((data.history || []).some(h => h.type === 'event_income')) {
            unlock('first_income');
        }

        // 2. Target Tercapai (jika ada target yang terkumpul penuh)
        if ((data.targets || []).some(t => Number(t.nominal) > 0 && Number(t.terkumpul) >= Number(t.nominal))) {
            unlock('goal_done');
        }

        // 3. Bertahan Hidup (berhasil menamatkan periode simulasi 7/28/182/364 hari atau melewati Bulan ke-1)
        if (data.isCompleted || data.currentMonth > 1) {
            const desc = data.isCompleted
                ? `Berhasil menamatkan simulasi durasi ${cfg.periodDays} hari!`
                : 'Berhasil melewati Bulan ke-1.';
            unlock('survive_month1', desc);
        }

        // 4. Sultan (saldo >= Rp 10.000.000)
        if (data.currentBalance >= 10000000) {
            unlock('rich');
        }

        // 5. Status Peringatan: Terlilit Utang (saldo minus)
        if (data.currentBalance < 0) {
            unlock('debt');
        }

        if (unlockedNow.length > 0) {
            Storage.saveSimulation(data);
            Celebrate.show(unlockedNow); // popup berurutan satu per satu + confetti
        }
    },

    renderWants: () => {
        const list = document.getElementById('listWants');
        if (!list) return;

        list.innerHTML = '';
        const wants = Dashboard.data.wants || [];

        if (wants.length === 0) {
            list.innerHTML = `<li class="text-sm text-dark-slate/50 italic py-2">Belum ada keinginan pribadi yang dicatat.</li>`;
            return;
        }

        wants.forEach((item, index) => {
            const li = document.createElement('li');
            li.className = 'fx-item flex justify-between items-center p-3.5 rounded-2xl animate-fade-in';
            li.innerHTML = `
                <span class="font-medium text-dark-slate">${Utils.escapeHTML(item.nama)}</span>
                <div class="flex items-center gap-3">
                    <span class="text-danger-red font-semibold">Rp ${item.jumlah.toLocaleString('id-ID')}</span>
                    <button type="button" onclick="window.removeWant(${index})" class="text-danger-red hover:bg-red-100 p-1.5 rounded-lg transition" aria-label="Hapus">${Icon('x')}</button>
                </div>
            `;
            list.appendChild(li);
        });
    },

    bindWantButton: () => {
        const addBtn = document.getElementById('addWantBtn');
        if (!addBtn) return;

        const newAddBtn = addBtn.cloneNode(true);
        addBtn.parentNode.replaceChild(newAddBtn, addBtn);

        newAddBtn.addEventListener('click', () => {
            if (Dashboard.data.isCompleted) {
                Utils.showToast('Simulasi sudah selesai. Mulai simulasi baru untuk mencatat keinginan.', 'info');
                return;
            }

            const nama = document.getElementById('namaWant').value.trim();
            const jumlah = Utils.parseRupiah(document.getElementById('jumlahWant').value);

            if (!nama || jumlah <= 0) {
                Utils.showToast('Isi nama dan jumlah keinginan dengan benar!', 'error');
                return;
            }

            if (jumlah > Dashboard.data.currentBalance) {
                Utils.showToast('Saldo tidak cukup untuk memenuhi keinginan ini!', 'error');
                return;
            }

            Dashboard.data.currentBalance -= jumlah;
            
            if (!Dashboard.data.wants) Dashboard.data.wants = [];
            Dashboard.data.wants.push({
                nama,
                jumlah,
                month: Dashboard.data.currentMonth || 1,
                day: Dashboard.data.currentDay,
                date: Dashboard.getSimDate(Dashboard.data)
            });

            Storage.saveSimulation(Dashboard.data);

            document.getElementById('namaWant').value = '';
            document.getElementById('jumlahWant').value = '';

            Dashboard.renderWants();
            Dashboard.renderData();
            Utils.showToast('Keinginan berhasil dicatat!', 'success');
        });
    },

    bindNextDayButton: () => {
        const nextDayBtn = document.getElementById('nextDayBtn');
        if (nextDayBtn) {
            const newBtn = nextDayBtn.cloneNode(true);
            nextDayBtn.parentNode.replaceChild(newBtn, nextDayBtn);
            
            newBtn.addEventListener('click', () => {
                Dashboard.advanceDay();
            });
        }
    },

    advanceDay: () => {
        const data = Dashboard.data;
        if (!data || data.isCompleted) return;

        const cfg = Dashboard.getPeriodConfig(data);

        // Jika sudah berada di hari terakhir periode (misal Hari ke-7 untuk durasi 7 hari),
        // tandai simulasi selesai -> evaluasi lencana & status terlebih dahulu ->
        // tunggu semua pop-up Celebrate selesai diklik Lanjutkan -> baru munculkan pop-up Selesai Simulasi.
        if (data.currentDay >= cfg.periodDays) {
            data.isCompleted = true;
            Storage.saveSimulation(data);
            Dashboard.updateDayUI();
            Celebrate.onIdle(() => {
                Dashboard.showSimulationCompleteModal();
            });
            return;
        }

        const prevEnd = Dashboard.getPeriodEnd(data.currentDay, cfg);
        data.currentDay++;

        const newMonth = data.currentDay > cfg.monthDays;
        const newPeriod = data.currentDay > prevEnd; // periode lama selesai, periode baru dimulai

        if (newMonth) {
            data.currentMonth = (data.currentMonth || 1) + 1;
            data.currentDay = 1;
        }

        // Pemasukan dan beban wajib diproses di awal setiap periode (7 / 28 / 182 / 364 hari)
        if (newPeriod) {
            const totalBeban = data.bebanWajib.reduce((sum, item) => sum + item.jumlah, 0);
            data.currentBalance = (data.currentBalance + data.saldoAwal) - totalBeban;

            const date = Dashboard.getSimDate(data);
            const label = `Bulan ke-${data.currentMonth}, Hari ke-${data.currentDay}, ${Utils.formatDateID(date)}`;
            data.history.push({ day: data.currentDay, month: data.currentMonth, date, type: 'monthly_income', amount: data.saldoAwal, description: `Pemasukan periode baru (${label})` });
            data.history.push({ day: data.currentDay, month: data.currentMonth, date, type: 'monthly_expense', amount: totalBeban, description: `Beban wajib periode baru (${label})` });

            Utils.showToast(
                newMonth ? `Bulan ke-${data.currentMonth} dimulai! Pemasukan dan beban wajib diproses.`
                         : `Periode baru dimulai! Pemasukan dan beban wajib diproses.`,
                'info'
            );
        }

        // Hitung ulang "dari X hari" untuk periode yang sedang berjalan
        Dashboard.syncPeriod(data);

        // Saldo harian untuk grafik direkam otomatis oleh Storage.saveSimulation
        Storage.saveSimulation(data);
        Dashboard.triggerRandomEvent();
        Dashboard.updateDayUI();
    },

    updateDayUI: () => {
        const currentDayEl = document.getElementById('currentDay');
        const currentMonthEl = document.getElementById('currentMonth');
        const maxDaysEl = document.getElementById('maxDays');
        
        if (currentDayEl) currentDayEl.textContent = Dashboard.data.currentDay;
        if (currentMonthEl) currentMonthEl.textContent = Dashboard.data.currentMonth || 1;
        if (maxDaysEl) maxDaysEl.textContent = Dashboard.data.maxDays;
        
        Dashboard.renderData();
    },

    renderCharts: (bebanWajib, targets, saldoSaatIni) => {
        const expenseCanvas = document.getElementById("expenseChart");
        const goalCanvas = document.getElementById("goalChart");

        if (!expenseCanvas || !goalCanvas) return;

        const existingExpenseChart = Chart.getChart("expenseChart");
        if (existingExpenseChart) existingExpenseChart.destroy();
        
        const existingGoalChart = Chart.getChart("goalChart");
        if (existingGoalChart) existingGoalChart.destroy();

        const ctxExpense = expenseCanvas.getContext('2d');
        new Chart(ctxExpense, {
            type: 'doughnut',
            data: {
                labels: bebanWajib.map(item => item.nama),
                datasets: [{
                    data: bebanWajib.map(item => item.jumlah),
                    backgroundColor: ['#20B493', '#8ED5F7', '#087F69', '#F2B84B', '#5FA8D3', '#BDEFD9', '#E9806E', '#7C6FD6'],
                    borderWidth: 3,
                    borderColor: '#F5FBF9',
                    hoverOffset: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '62%',
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { usePointStyle: true, boxWidth: 8, padding: 16, color: '#0E3B36' }
                    }
                }
            }
        });

        const totalNominal = targets.reduce((sum, t) => sum + t.nominal, 0);
        const totalTerkumpul = targets.reduce((sum, t) => sum + t.terkumpul, 0);
        
        let progress = 0;
        if (totalNominal > 0) {
            progress = Math.min((totalTerkumpul / totalNominal) * 100, 100);
        }
        if (progress < 0) progress = 0;

        const ctxGoal = goalCanvas.getContext('2d');
        new Chart(ctxGoal, {
            type: 'doughnut',
            data: {
                labels: ['Tercapai', 'Sisa'],
                datasets: [{
                    data: [progress, 100 - progress],
                    backgroundColor: ['#20B493', '#DDF3FC'],
                    borderWidth: 0,
                    cutout: '75%'
                }]
            },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { enabled: false } } }
        });

        const goalPercentageEl = document.getElementById('goalPercentage');
        const goalNameEl = document.getElementById('goalName');
        if (goalPercentageEl) goalPercentageEl.textContent = `${Math.round(progress)}%`;
        if (goalNameEl) goalNameEl.textContent = `Total ${targets.length} Target`;
    },

    // --- LOGIKA GACHA EVENT ---
    triggerRandomEvent: () => {
        const chance = Math.random();
        if (chance > 0.5) return; // 50% peluang event muncul setiap hari

        // Sistem Gacha (Bobot)
        const roll = Math.random() * 100; 
        let selectedType = 'expense';

        if (roll < 50) {
            selectedType = 'expense'; // 50% peluang (Sering)
        } else if (roll < 80) {
            selectedType = 'neutral'; // 30% peluang (Sedang)
        } else {
            selectedType = 'income';  // 20% peluang (Langka)
        }

        const filteredEvents = Dashboard.eventList.filter(e => e.type === selectedType);
        
        if (filteredEvents.length > 0) {
            const randomEvent = filteredEvents[Math.floor(Math.random() * filteredEvents.length)];
            Dashboard.showEventModal(randomEvent);
        }
    },

    showEventModal: (event) => {
        const modal = document.getElementById('eventModal');
        if (!modal) return;

        const iconContainer = document.getElementById('eventIconContainer');
        const icon = document.getElementById('eventIcon');
        
        document.getElementById('eventTitle').textContent = event.title;
        document.getElementById('eventDescription').textContent = event.desc;
        
        let displayAmount = 0;
        let amountLabel = '';

        iconContainer.className = 'w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4';
        const costEl = document.getElementById('eventCost');
        
        if (event.type === 'income') {
            displayAmount = event.reward;
            amountLabel = 'Potensi Pemasukan';
            iconContainer.classList.add('bg-brand/15');
            icon.innerHTML = Icon('wallet', 'ico-xl'); icon.className = 'text-brand-deep';
            costEl.className = 'text-lg font-bold text-brand-deep';
        } else if (event.type === 'neutral') {
            displayAmount = event.cost;
            amountLabel = 'Biaya Opsional';
            iconContainer.classList.add('bg-yellow-100');
            icon.innerHTML = Icon('gift', 'ico-xl'); icon.className = 'text-yellow-600';
            costEl.className = 'text-lg font-bold text-yellow-600';
        } else {
            displayAmount = event.cost;
            amountLabel = 'Total Pengeluaran';
            iconContainer.classList.add('bg-danger-red/10');
            icon.innerHTML = Icon('triangle-alert', 'ico-xl'); icon.className = 'text-danger-red';
            costEl.className = 'text-lg font-bold text-danger-red';
        }

        costEl.textContent = `Rp ${displayAmount.toLocaleString('id-ID')}`;
        document.getElementById('eventCostLabel').textContent = amountLabel;
        
        // --- LOGIKA DANA DARURAT ---
        const emergencyBtn = document.getElementById('useEmergencyFundBtn');
        const emergencyTarget = Dashboard.data.targets.find(t => t.nama.toLowerCase().includes('darurat'));
        
        if (event.type === 'expense' && emergencyTarget && emergencyTarget.terkumpul >= event.cost) {
            emergencyBtn.classList.remove('hidden');
            emergencyBtn.innerHTML = `${Icon('shield-check')} Gunakan Dana Darurat (Sisa: Rp ${emergencyTarget.terkumpul.toLocaleString('id-ID')})`;
            
            const newEmergencyBtn = emergencyBtn.cloneNode(true);
            emergencyBtn.parentNode.replaceChild(newEmergencyBtn, emergencyBtn);
            
            newEmergencyBtn.addEventListener('click', () => {
                Dashboard.useEmergencyFund(event, emergencyTarget);
            });
        } else {
            emergencyBtn.classList.add('hidden');
        }
        // ---------------------------

        modal.classList.remove('hidden');
        modal.classList.add('flex');

        const payBtn = document.getElementById('payEventBtn');
        const ignoreBtn = document.getElementById('ignoreEventBtn');
        
        if (event.type === 'income') {
            payBtn.textContent = 'Ambil Hadiah';
            payBtn.className = 'flex-1 fx-btn-primary font-semibold py-3 rounded-xl transition';
            ignoreBtn.classList.add('hidden');
        } else if (event.type === 'neutral') {
            payBtn.textContent = 'Terima';
            payBtn.className = 'flex-1 bg-amber-400 hover:bg-amber-500 text-dark-slate font-semibold py-3 rounded-xl transition shadow-md';
            ignoreBtn.classList.remove('hidden');
            ignoreBtn.textContent = 'Tolak';
        } else {
            payBtn.textContent = 'Bayar Sekarang';
            payBtn.className = 'flex-1 bg-danger-red hover:bg-red-600 text-white font-semibold py-3 rounded-xl transition shadow-md';
            ignoreBtn.classList.remove('hidden');
            ignoreBtn.textContent = 'Abaikan (-50%)';
        }

        const newPayBtn = payBtn.cloneNode(true);
        const newIgnoreBtn = ignoreBtn.cloneNode(true);
        payBtn.parentNode.replaceChild(newPayBtn, payBtn);
        ignoreBtn.parentNode.replaceChild(newIgnoreBtn, ignoreBtn);

        newPayBtn.addEventListener('click', () => Dashboard.processEvent(event, 'accept'));
        newIgnoreBtn.addEventListener('click', () => Dashboard.processEvent(event, 'ignore'));
    },

    processEvent: (event, action) => {
        let amountChange = 0;
        let message = '';
        let toastType = 'info';

        if (action === 'accept') {
            if (event.type === 'income') {
                amountChange = event.reward;
                message = `Kamu mendapatkan Rp ${amountChange.toLocaleString('id-ID')} dari ${event.title}.`;
                toastType = 'success';
            } else {
                amountChange = -event.cost;
                message = `Kamu membayar Rp ${Math.abs(amountChange).toLocaleString('id-ID')} untuk ${event.title}.`;
                toastType = 'error';
            }
        } else {
            if (event.type === 'income') return;
            if (event.type === 'neutral') {
                message = `Kamu memilih untuk tidak melakukan apa-apa. Saldo aman.`;
            } else {
                const penalty = event.cost * 0.5;
                amountChange = -penalty;
                message = `Kamu mengabaikan ${event.title}. Konsekuensinya, kamu tetap harus membayar denda 50% sebesar Rp ${penalty.toLocaleString('id-ID')}.`;
                toastType = 'error';
            }
        }

        Dashboard.data.currentBalance += amountChange;
        Dashboard.data.history.push({
            day: Dashboard.data.currentDay,
            month: Dashboard.data.currentMonth || 1,
            date: Dashboard.getSimDate(Dashboard.data),
            type: action === 'accept' ? `event_${event.type}` : `event_ignored`,
            amount: amountChange,
            description: event.title,
            detail: event.desc
        });

        Storage.saveSimulation(Dashboard.data);
        const modal = document.getElementById('eventModal');
        modal.classList.add('hidden');
        modal.classList.remove('flex');
        Utils.showToast(message, toastType);
        Dashboard.renderData();
    },

    useEmergencyFund: (event, target) => {
        target.terkumpul -= event.cost;
        
        Dashboard.data.history.push({
            day: Dashboard.data.currentDay,
            month: Dashboard.data.currentMonth || 1,
            date: Dashboard.getSimDate(Dashboard.data),
            type: 'emergency_fund',
            amount: -event.cost,
            description: `Gunakan Dana Darurat untuk ${event.title}`
        });

        Storage.saveSimulation(Dashboard.data);

        const modal = document.getElementById('eventModal');
        modal.classList.add('hidden');
        modal.classList.remove('flex');

        Utils.showToast(`Berhasil menggunakan Dana Darurat untuk ${event.title}!`, 'success');
        Dashboard.renderData();
    },

    bindResetButton: () => {
        const resetBtn = document.getElementById('resetSimulationBtn');
        if (resetBtn) {
            const newBtn = resetBtn.cloneNode(true);
            resetBtn.parentNode.replaceChild(newBtn, resetBtn);
            newBtn.addEventListener('click', () => {
                if (confirm('Apakah kamu yakin ingin menghapus semua data simulasi?') && confirm('Data tidak bisa dikembalikan. Lanjutkan?')) {
                    Storage.clearSimulation();
                    window.location.reload();
                }
            });
        }
    }
};

window.removeWant = (index) => {
    const want = Dashboard.data.wants[index];
    if (!want) return;
    if (confirm(`Hapus keinginan "${want.nama}" dan kembalikan saldo Rp ${want.jumlah.toLocaleString('id-ID')}?`)) {
        Dashboard.data.currentBalance += want.jumlah;
        Dashboard.data.wants.splice(index, 1);
        Storage.saveSimulation(Dashboard.data);
        Dashboard.renderWants();
        Dashboard.renderData();
        Utils.showToast('Keinginan dibatalkan, saldo dikembalikan.', 'info');
    }
};
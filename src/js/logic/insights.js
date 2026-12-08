// src/js/logic/insights.js
// Mengisi halaman Insight (insight.html): 4 kartu analisis, tren saldo harian,
// proporsi pengeluaran, dan rincian per kategori.
import { Storage } from '../data/storage.js';
import { Utils } from '../ui/utils.js';

const $ = (id) => document.getElementById(id);
const esc = Utils.escapeHTML;
const num = (v) => Number(v) || 0;
const rp = (n) => `${num(n) < 0 ? '-' : ''}Rp ${Math.abs(Math.round(num(n))).toLocaleString('id-ID')}`;
const rpShort = (v) => {
    const a = Math.abs(v), s = v < 0 ? '-' : '';
    if (a >= 1000000) return `${s}Rp ${(a / 1000000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`;
    if (a >= 1000) return `${s}Rp ${Math.round(a / 1000).toLocaleString('id-ID')} rb`;
    return `${s}Rp ${a}`;
};

const EVENT_EXPENSE_TYPES = ['event_expense', 'event_neutral', 'event_ignored', 'emergency_fund'];

// Gabungkan beban wajib + keinginan pribadi + pengeluaran mendadak dari random event
const collectSpending = (data) => {
    const items = (data.bebanWajib || []).map((b) => ({ nama: b.nama, jumlah: num(b.jumlah), type: 'beban' }));

    const groupedWants = {};
    (data.wants || []).forEach((w) => {
        groupedWants[w.nama] = (groupedWants[w.nama] || 0) + num(w.jumlah);
    });
    Object.keys(groupedWants).forEach((nama) => items.push({ nama, jumlah: groupedWants[nama], type: 'want' }));

    const groupedEvents = {};
    (data.history || []).forEach((h) => {
        if (!EVENT_EXPENSE_TYPES.includes(h.type)) return;
        const amt = Math.abs(num(h.amount));
        if (amt <= 0) return;
        const label = h.description || 'Pengeluaran Mendadak';
        groupedEvents[label] = (groupedEvents[label] || 0) + amt;
    });
    Object.keys(groupedEvents).forEach((nama) => items.push({ nama, jumlah: groupedEvents[nama], type: 'event' }));

    return items.filter((i) => i.jumlah > 0).sort((a, b) => b.jumlah - a.jumlah);
};

// Panjang satu bulan simulasi: periode mingguan = 4 periode (28 hari), lainnya = lama periode
const PERIOD_DAYS = { mingguan: 7, bulanan: 28, semester: 182, tahunan: 364 };
const periodInfo = (data) => {
    const periodDays = PERIOD_DAYS[data.periode] || num(data.periodDays) || num(data.maxDays) || 30;
    return { periodDays, monthDays: periodDays <= 7 ? periodDays * 4 : periodDays };
};

export const Insights = {
    init: () => {
        const empty = $('insightEmptyState');
        const filled = $('insightFilledState');
        const data = Storage.getSimulation();

        if (!data) {
            if (empty) empty.classList.remove('hidden');
            if (filled) filled.classList.add('hidden');
            return;
        }

        if (empty) empty.classList.add('hidden');
        if (filled) filled.classList.remove('hidden');

        const items = collectSpending(data);

        // Dibungkus try/catch supaya satu bagian error tidak mematikan bagian lain
        [
            ['kartu analisis', () => Insights.renderCards(data, items)],
            ['tren saldo', () => Insights.renderTrend(data)],
            ['proporsi', () => Insights.renderSplit(items)],
            ['rincian', () => Insights.renderList(items)]
        ].forEach(([name, fn]) => {
            try { fn(); } catch (e) { console.error(`Insight (${name}):`, e); }
        });
    },

    // ---------- 4 kartu analisis ----------
    renderCards: (data, items) => {
        const total = items.reduce((s, i) => s + i.jumlah, 0);
        const totalWant = items.filter((i) => i.type === 'want').reduce((s, i) => s + i.jumlah, 0);
        const totalEvent = items.filter((i) => i.type === 'event').reduce((s, i) => s + i.jumlah, 0);
        const set = (id, html) => { const el = $(id); if (el) el.innerHTML = html; };

        // 1. Kebiasaan pengeluaran
        if (items.length === 0) {
            set('insightHabitText', 'Belum ada pengeluaran tercatat.');
        } else {
            const top = items[0];
            set('insightHabitText',
                `Terbesar: <strong>${esc(top.nama)}</strong> (${Math.round((top.jumlah / total) * 100)}% dari total pengeluaran).`);
        }

        // 2. Potensi penghematan
        if (totalWant > 0) {
            set('insightSavingText',
                `Keinginan pribadi: ${rp(totalWant)}. Kurangi setengahnya, hemat <strong>${rp(totalWant / 2)}</strong>.`);
        } else {
            set('insightSavingText', 'Bagus! Belum ada pengeluaran untuk keinginan pribadi.');
        }

        // 3. Faktor risiko
        const saldo = num(data.currentBalance);
        const sisaHari = Math.max(num(data.maxDays) - num(data.currentDay), 0);
        if (saldo < 0) {
            set('insightRiskText', '<strong>Awas!</strong> Saldo minus. Utamakan beban wajib dulu.');
        } else if (saldo < num(data.saldoAwal) * 0.3) {
            set('insightRiskText', `Saldo tinggal <strong>${rp(saldo)}</strong> (di bawah 30% saldo awal). Hemat dulu ${sisaHari} hari ke depan.`);
        } else if (totalEvent > 0) {
            set('insightRiskText', `Ada pengeluaran mendadak <strong>${rp(totalEvent)}</strong>. Siapkan dana darurat.`);
        } else {
            set('insightRiskText', 'Kondisi aman. Terus pantau pengeluaranmu.');
        }

        // 4. Penyesuaian tujuan
        const targets = data.targets || [];
        if (targets.length === 0) {
            set('insightGoalText', 'Belum ada target. Tambahkan di menu Goals.');
        } else {
            const totalTarget = targets.reduce((s, t) => s + num(t.nominal), 0);
            const totalTerkumpul = targets.reduce((s, t) => s + num(t.terkumpul), 0);
            const progress = totalTarget > 0 ? Math.min(Math.round((totalTerkumpul / totalTarget) * 100), 100) : 0;
            const belumSelesai = targets.filter((t) => num(t.terkumpul) < num(t.nominal));

            if (belumSelesai.length === 0) {
                set('insightGoalText', 'Semua target tercapai. Hebat! Yuk tambah target baru.');
            } else {
                const dekat = belumSelesai.reduce((a, b) => (num(a.nominal) - num(a.terkumpul) <= num(b.nominal) - num(b.terkumpul) ? a : b));
                set('insightGoalText',
                    `Terkumpul <strong>${progress}%</strong> dari ${rp(totalTarget)}. Paling dekat: <strong>${esc(dekat.nama)}</strong> (kurang ${rp(num(dekat.nominal) - num(dekat.terkumpul))}).`);
            }
        }
    },

    // ---------- Tren saldo harian ----------
    // Sumbu X = hari ke-N sepanjang periode simulasi (7 / 30 / 180 / 365 hari), bertambah tiap periode baru.
    renderTrend: (data) => {
        const canvas = $('trendChart');
        const sub = $('insightTrendSub');
        if (!canvas) return;

        if (typeof Chart === 'undefined') {
            if (sub) sub.textContent = 'Grafik belum bisa dimuat. Periksa koneksi internetmu, lalu muat ulang halaman.';
            return;
        }

        const existing = Chart.getChart('trendChart');
        if (existing) existing.destroy();

        const { periodDays, monthDays: maxDays } = periodInfo(data);
        const month = Math.max(num(data.currentMonth) || 1, 1);
        const day = Math.min(Math.max(num(data.currentDay) || 1, 1), maxDays);
        const toAbs = (m, d) => (m - 1) * maxDays + d;
        const absNow = toAbs(month, day);
        const span = maxDays * month;

        if (sub) {
            sub.textContent = month > 1
                ? `Periode simulasi ${periodDays} hari. Saat ini kamu berada di hari ke-${day} pada bulan ke-${month}.`
                : `Periode simulasi ${periodDays} hari. Saat ini kamu berada di hari ke-${day}.`;
        }

        const byDay = new Map();
        (data.dailyBalances || []).forEach((item) => {
            const abs = toAbs(Math.max(num(item.month) || 1, 1), num(item.day));
            if (abs >= 1 && abs <= absNow && Number.isFinite(Number(item.balance))) byDay.set(abs, Number(item.balance));
        });
        byDay.set(absNow, num(data.currentBalance)); // titik terakhir = saldo saat ini (sama dengan Dashboard)

        const labels = Array.from({ length: span }, (_, i) => String(i + 1));
        const values = labels.map((_, i) => (byDay.has(i + 1) ? byDay.get(i + 1) : null));
        const filled = values.filter((v) => v !== null);

        const ctx = canvas.getContext('2d');
        const gradient = ctx.createLinearGradient(0, 0, 0, canvas.clientHeight || 260);
        gradient.addColorStop(0, 'rgba(32, 180, 147, 0.35)');
        gradient.addColorStop(1, 'rgba(142, 213, 247, 0.05)');

        const showDots = span <= 31;

        new Chart(ctx, {
            type: 'line',
            data: {
                labels,
                datasets: [{
                    label: 'Saldo',
                    data: values,
                    spanGaps: true,
                    borderColor: '#20B493',
                    backgroundColor: gradient,
                    pointBackgroundColor: '#087F69',
                    pointBorderColor: '#F5FBF9',
                    pointBorderWidth: 2,
                    borderWidth: 3,
                    fill: true,
                    tension: 0.3,
                    pointRadius: (c) => (c.dataIndex === absNow - 1 ? 5 : (showDots ? 3 : 0)),
                    pointHoverRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            title: (items) => {
                                const abs = Number(items[0].label);
                                const m = Math.ceil(abs / maxDays);
                                const d = abs - (m - 1) * maxDays;
                                return month > 1 ? `Bulan ke-${m}, hari ke-${d}` : `Hari ke-${d}`;
                            },
                            label: (c) => `Saldo: ${rp(c.parsed.y)}`
                        }
                    }
                },
                scales: {
                    y: {
                        suggestedMin: Math.min(0, ...filled),
                        suggestedMax: Math.max(0, ...filled) === 0 ? 100000 : undefined,
                        grace: '10%',
                        grid: { color: '#DDF3FC' },
                        border: { dash: [5, 5] },
                        ticks: {
                            padding: 12,
                            callback: (v) => rpShort(v)
                        }
                    },
                    x: {
                        offset: true,
                        grid: { display: false },
                        title: { display: true, text: 'Hari ke-', color: '#0E3B36', font: { weight: '600' } },
                        ticks: {
                            padding: 8,
                            autoSkip: true,
                            maxTicksLimit: span <= 10 ? span : 10,
                            maxRotation: 0
                        }
                    }
                }
            }
        });
    },

    // ---------- Proporsi beban wajib vs keinginan vs pengeluaran mendadak ----------
    renderSplit: (items) => {
        const total = items.reduce((s, i) => s + i.jumlah, 0);
        const beban = items.filter((i) => i.type === 'beban').reduce((s, i) => s + i.jumlah, 0);
        const want = items.filter((i) => i.type === 'want').reduce((s, i) => s + i.jumlah, 0);
        const eventExp = items.filter((i) => i.type === 'event').reduce((s, i) => s + i.jumlah, 0);
        const pct = (v) => (total > 0 ? (v / total) * 100 : 0);
        const pctText = (v) => {
            const p = pct(v);
            return p > 0 && p < 1 ? '<1%' : `${Math.round(p)}%`;
        };

        $('insightTotalSpend').textContent = rp(total);
        $('barBeban').style.width = `${pct(beban)}%`;
        $('barWant').style.width = `${pct(want)}%`;
        if ($('barEvent')) $('barEvent').style.width = `${pct(eventExp)}%`;
        $('legendBeban').textContent = `${rp(beban)} (${total > 0 ? pctText(beban) : '0%'})`;
        $('legendWant').textContent = `${rp(want)} (${want > 0 ? pctText(want) : '0%'})`;
        if ($('legendEvent')) $('legendEvent').textContent = `${rp(eventExp)} (${eventExp > 0 ? pctText(eventExp) : '0%'})`;

        const note = $('insightSplitNote');
        note.classList.remove('warn');
        if (total === 0) {
            note.textContent = 'Belum ada pengeluaran yang tercatat.';
        } else if (pct(want) > 30) {
            note.textContent = `Keinginan pribadi memakai ${Math.round(pct(want))}% dari total pengeluaranmu. Coba kurangi sedikit supaya dana untuk targetmu lebih aman.`;
            note.classList.add('warn');
        } else if (eventExp > 0) {
            note.textContent = `Ada pengeluaran mendadak sebesar ${rp(eventExp)} (${pctText(eventExp)}) dari kejadian tak terduga. Siapkan dana darurat agar keuangan tetap aman.`;
            note.classList.add('warn');
        } else if (want === 0) {
            note.textContent = 'Kamu belum mengeluarkan uang untuk keinginan pribadi. Pertahankan, ya!';
        } else {
            note.textContent = `Keinginan pribadi baru ${Math.round(pct(want))}% dari total pengeluaranmu. Masih terkendali.`;
        }
    },

    // ---------- Rincian per kategori ----------
    renderList: (items) => {
        const list = $('insightSpendList');
        if (!list) return;

        const total = items.reduce((s, i) => s + i.jumlah, 0);
        if (items.length === 0 || total <= 0) {
            list.innerHTML = '<li class="text-sm text-dark-slate/60 py-4 text-center">Belum ada pengeluaran yang tercatat.</li>';
            return;
        }

        const palette = ['#20B493', '#087F69', '#2F80B5', '#5CCFB4', '#8ED5F7'];
        let n = 0;
        list.innerHTML = items.map((item) => {
            const p = (item.jumlah / total) * 100;
            const color = item.type === 'want'
                ? '#F2B84B'
                : (item.type === 'event' ? '#E95252' : palette[n++ % palette.length]);
            const tag = item.type === 'want'
                ? '<span class="fx-spend-tag want">Keinginan</span>'
                : (item.type === 'event'
                    ? '<span class="fx-spend-tag event">Pengeluaran Mendadak</span>'
                    : '<span class="fx-spend-tag">Beban wajib</span>');
            return `
                <li>
                    <div class="fx-spend-top">
                        <div class="fx-spend-name"><b>${esc(item.nama)}</b>${tag}</div>
                        <div class="fx-spend-amt"><b>${rp(item.jumlah)}</b><span>${p > 0 && p < 1 ? '<1%' : Math.round(p) + '%'}</span></div>
                    </div>
                    <div class="fx-spend-track"><span style="width:${p}%;background:${color}"></span></div>
                </li>`;
        }).join('');
    }
};
// src/js/ui/expense-chart.js
// Plugin Chart.js untuk kanvas #expenseChart di dashboard:
//  1) menambahkan irisan "Keinginan Pribadi" (kuning) dan "Pengeluaran Mendadak" (merah) ke diagram,
//  2) menampilkan persentase di dalam tiap irisan.
// Dipasang sekali sebelum Dashboard.init(); tidak mengubah cara dashboard.js membuat grafik.
import { Storage } from '../data/storage.js';

const CANVAS_ID = 'expenseChart';
const WANT_LABEL = 'Keinginan Pribadi';
const WANT_COLOR = '#F2B84B';
const EVENT_LABEL = 'Pengeluaran Mendadak';
const EVENT_COLOR = '#E95252';
const BEBAN_COLORS = ['#20B493', '#087F69', '#2F80B5', '#8ED5F7', '#5CCFB4', '#066553'];

const isWant = (label) => /keinginan/i.test(String(label));
const isEvent = (label) => /pengeluaran mendadak/i.test(String(label));

// Warna terang butuh teks gelap supaya persentasenya terbaca
const isLight = (hex) => {
    const h = String(hex).replace('#', '');
    if (h.length !== 6) return false;
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
    return (0.299 * r + 0.587 * g + 0.114 * b) > 150;
};

const totalWants = () => {
    const sim = Storage.getSimulation();
    if (!sim || !Array.isArray(sim.wants)) return 0;
    return sim.wants.reduce((sum, w) => sum + (Number(w.jumlah) || 0), 0);
};

const totalEventExpenses = () => {
    const sim = Storage.getSimulation();
    if (!sim || !Array.isArray(sim.history)) return 0;
    const types = ['event_expense', 'event_neutral', 'event_ignored', 'emergency_fund'];
    return sim.history
        .filter((h) => types.includes(h.type))
        .reduce((sum, h) => sum + Math.abs(Number(h.amount) || 0), 0);
};

const upsertSlice = (labels, values, predicate, label, amount) => {
    const idx = labels.findIndex(predicate);
    if (idx === -1 && amount > 0) {
        labels.push(label);
        values.push(amount);
    } else if (idx !== -1 && amount > 0) {
        values[idx] = amount;
    } else if (idx !== -1) {
        labels.splice(idx, 1);
        values.splice(idx, 1);
    }
};

const plugin = {
    id: 'ffExpensePlugin',

    beforeUpdate(chart) {
        if (!chart.canvas || chart.canvas.id !== CANVAS_ID) return;
        const ds = chart.data.datasets && chart.data.datasets[0];
        if (!ds) return;

        const labels = [...(chart.data.labels || [])];
        const values = [...(ds.data || [])];

        upsertSlice(labels, values, isWant, WANT_LABEL, totalWants());
        upsertSlice(labels, values, isEvent, EVENT_LABEL, totalEventExpenses());

        let n = 0;
        chart.data.labels = labels;
        ds.data = values;
        ds.backgroundColor = labels.map((l) => {
            if (isWant(l)) return WANT_COLOR;
            if (isEvent(l)) return EVENT_COLOR;
            return BEBAN_COLORS[n++ % BEBAN_COLORS.length];
        });
        ds.borderColor = '#FFFFFF';
        ds.borderWidth = 2;

        // Tooltip: "Makan: Rp 500.000 (83%)"
        try {
            const tip = chart.options.plugins.tooltip;
            tip.callbacks = tip.callbacks || {};
            tip.callbacks.label = (ctx) => {
                const all = ctx.dataset.data.reduce((s, v) => s + (Number(v) || 0), 0);
                const pct = all ? Math.round((ctx.parsed / all) * 100) : 0;
                return `${ctx.label}: Rp ${Number(ctx.parsed).toLocaleString('id-ID')} (${pct}%)`;
            };
        } catch (e) { /* tooltip bawaan tetap dipakai */ }
    },

    afterDatasetsDraw(chart) {
        if (!chart.canvas || chart.canvas.id !== CANVAS_ID) return;
        const ds = chart.data.datasets[0];
        const meta = chart.getDatasetMeta(0);
        if (!ds || !meta) return;

        const vals = ds.data.map((v, i) => (chart.getDataVisibility(i) ? Number(v) || 0 : 0));
        const total = vals.reduce((s, v) => s + v, 0);
        if (!total) return;

        const ctx = chart.ctx;
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = "700 12px 'Montserrat', sans-serif";

        meta.data.forEach((arc, i) => {
            const pct = (vals[i] / total) * 100;
            if (pct < 4) return; // irisan terlalu kecil: persentase ada di tooltip
            const { x, y } = arc.getCenterPoint();
            const bg = Array.isArray(ds.backgroundColor) ? ds.backgroundColor[i] : ds.backgroundColor;
            ctx.fillStyle = isLight(bg) ? '#0E3B36' : '#FFFFFF';
            ctx.fillText(`${Math.round(pct)}%`, x, y);
        });
        ctx.restore();
    }
};

let registered = false;

export const ExpenseChart = {
    register: () => {
        if (registered || !window.Chart) return;
        window.Chart.register(plugin);
        registered = true;
    }
};
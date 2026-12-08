// src/js/ui/celebrate.js
// Popup pencapaian + confetti (canvas sendiri, tanpa library).
// Pakai: Celebrate.show([{ id, title, desc, icon }, ...])
import { Icon } from './icons.js';
import { Utils } from './utils.js';

const COLORS = ['#20B493', '#087F69', '#8ED5F7', '#BDEFD9', '#F2B84B', '#FFD27A', '#2F80B5'];
const NEGATIVE = ['debt']; // pencapaian "buruk": tampil sebagai peringatan, tanpa confetti
const BAD_TIPS = {
    debt: 'Utamakan beban wajibmu dan tunda dulu pengeluaran keinginan sampai saldomu kembali aman.',
    default: 'Tenang, ini masih simulasi. Coba atur ulang pengeluaranmu agar lebih seimbang.'
};

const queue = [];
const idleCallbacks = [];
let showing = false;
let pendingTimer = null;

function flushIdle() {
    if (showing || pendingTimer !== null || queue.length > 0) return;
    while (idleCallbacks.length > 0) {
        const cb = idleCallbacks.shift();
        if (typeof cb === 'function') cb();
    }
}

function confetti(duration = 3800) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const canvas = document.createElement('canvas');
    canvas.className = 'fx-confetti';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);

    const dpr = window.devicePixelRatio || 1;
    const W = window.innerWidth, H = window.innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const count = W < 640 ? 110 : 190;
    const parts = Array.from({ length: count }, (_, i) => {
        // dua semburan dari sudut bawah + hujan dari atas
        const side = i % 3;
        const fromTop = side === 2;
        const angle = fromTop ? Math.PI / 2 + (Math.random() - .5) * .8
                              : (side === 0 ? -Math.PI / 3 : -2 * Math.PI / 3) + (Math.random() - .5) * .7;
        const speed = fromTop ? 2 + Math.random() * 3 : 11 + Math.random() * 9;
        return {
            x: fromTop ? Math.random() * W : (side === 0 ? 0 : W),
            y: fromTop ? -20 - Math.random() * H * .4 : H + 10,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: 6 + Math.random() * 6,
            rot: Math.random() * Math.PI * 2,
            vr: (Math.random() - .5) * .35,
            wobble: Math.random() * Math.PI * 2,
            round: Math.random() < .3,
            color: COLORS[(Math.random() * COLORS.length) | 0]
        };
    });

    const start = performance.now();
    const frame = (now) => {
        const t = now - start;
        ctx.clearRect(0, 0, W, H);
        const fade = t > duration - 700 ? Math.max(0, (duration - t) / 700) : 1;
        ctx.globalAlpha = fade;

        parts.forEach((p) => {
            p.vy += .22;            // gravitasi
            p.vx *= .985;           // hambatan udara
            p.vy *= .985;
            p.wobble += .12;
            p.x += p.vx + Math.sin(p.wobble) * .8;
            p.y += p.vy;
            p.rot += p.vr;

            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.fillStyle = p.color;
            if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2); ctx.fill(); }
            else ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * .6);
            ctx.restore();
        });

        if (t < duration) requestAnimationFrame(frame);
        else canvas.remove();
    };
    requestAnimationFrame(frame);
}

function close(overlay, onKey) {
    if (overlay.dataset.closing) return; // cegah tertutup dua kali (Enter memicu keydown + click)
    overlay.dataset.closing = '1';
    document.removeEventListener('keydown', onKey);
    overlay.classList.add('is-leaving');
    setTimeout(() => {
        overlay.remove();
        showing = false;
        if (queue.length > 0) {
            next();
        } else {
            flushIdle();
        }
    }, 180);
}

function render(ach) {
    showing = true;
    const bad = NEGATIVE.includes(ach.id);
    const remaining = queue.length;

    const overlay = document.createElement('div');
    overlay.className = 'fx-ach-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'fxAchTitle');
    const iconName = bad ? 'triangle-alert' : (ach.icon || 'trophy');
    const kicker = bad ? 'Status Peringatan Keuangan' : 'Lencana Baru Terbuka!';
    const tip = bad ? `<p class="fx-ach-tip">${Utils.escapeHTML(BAD_TIPS[ach.id] || BAD_TIPS.default)}</p>` : '';
    const label = remaining > 0 ? `Lanjutkan (${remaining} lagi)` : 'Lanjutkan';

    if (bad) {
        overlay.classList.add('is-bad');
        overlay.setAttribute('role', 'alertdialog');
    }
    overlay.innerHTML = `
        <div class="fx-ach-card ${bad ? 'is-bad' : ''}">
            <p class="fx-ach-kicker">${kicker}</p>
            <div class="fx-ach-medal">${Icon(iconName, 'ico-xl')}</div>
            <h2 id="fxAchTitle" class="fx-ach-title">${Utils.escapeHTML(ach.title)}</h2>
            <p class="fx-ach-desc">${Utils.escapeHTML(ach.desc || '')}</p>
            ${tip}
            <button type="button" class="fx-btn-primary fx-ach-btn">${label}</button>
        </div>
    `;
    document.body.appendChild(overlay);

    const btn = overlay.querySelector('.fx-ach-btn');
    const onKey = (e) => { if (e.key === 'Enter') close(overlay, onKey); };
    btn.addEventListener('click', () => close(overlay, onKey));
    document.addEventListener('keydown', onKey);
    btn.focus();

    if (!bad) confetti();
}

function next() {
    pendingTimer = null;
    if (showing) return;
    if (queue.length === 0) {
        flushIdle();
        return;
    }
    render(queue.shift());
}

export const Celebrate = {
    show: (list) => {
        const items = (Array.isArray(list) ? list : [list]).filter(Boolean);
        if (items.length === 0) return;
        items.forEach((a) => queue.push(a));
        if (!showing && pendingTimer === null) {
            // jeda singkat agar modal lain (mis. modal event) selesai menutup
            pendingTimer = setTimeout(next, 350);
        }
    },
    onIdle: (cb) => {
        if (typeof cb !== 'function') return;
        if (!showing && pendingTimer === null && queue.length === 0) {
            cb();
        } else {
            idleCallbacks.push(cb);
        }
    }
};
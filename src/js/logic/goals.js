// src/js/logic/goals.js
import { Storage } from '../data/storage.js';
import { Utils } from '../ui/utils.js';
import { Icon } from '../ui/icons.js';
import { Celebrate } from '../ui/celebrate.js';

const PERIOD_DAYS = { mingguan: 7, bulanan: 28, semester: 182, tahunan: 364 };

export const Goals = {
    data: null,
    selectedTargetIndex: null,

    achievementList: [
        { id: 'first_income', title: 'Pemasukan Pertama', desc: 'Mendapatkan pemasukan tambahan dari event.', icon: 'wallet' },
        { id: 'goal_done', title: 'Target Tercapai', desc: 'Berhasil mengumpulkan dana hingga target penuh.', icon: 'target' },
        { id: 'survive_month1', title: 'Bertahan Hidup', desc: 'Berhasil menamatkan durasi simulasi keuanganmu.', icon: 'shield-check' },
        { id: 'rich', title: 'Sultan', desc: 'Saldo mencapai Rp 10.000.000.', icon: 'crown' },
        { id: 'debt', title: 'Terlilit Utang', desc: 'Saldo minus. Hati-hati!', icon: 'trending-down' }
    ],

    getPeriodDays: () => {
        const data = Goals.data;
        if (!data) return 28;
        return PERIOD_DAYS[data.periode] || Number(data.periodDays) || Number(data.maxDays) || 28;
    },

    // Durasi target dalam hari (hari mulai ikut dihitung, sama seperti simulation.js)
    diffDays: (mulai, akhir) => Math.round((new Date(akhir) - new Date(mulai)) / 86400000) + 1,

    // Tanggal simulasi yang sedang berjalan ('YYYY-MM-DD')
    getCurrentSimISO: () => {
        const data = Goals.data;
        if (!data || !Utils.isValidISO(data.startDate)) return Utils.todayISO();
        const periodDays = Goals.getPeriodDays();
        const monthDays = periodDays <= 7 ? periodDays * 4 : periodDays;
        const offset = ((Number(data.currentMonth) || 1) - 1) * monthDays + ((Number(data.currentDay) || 1) - 1);
        return Utils.addDaysISO(data.startDate, offset);
    },

    // Batasi kalender "Tanggal Akhir" sesuai periode simulasi (sama seperti simulation.js)
    updateDateLimits: () => {
        const mulaiEl = document.getElementById('newGoalStart');
        const akhirEl = document.getElementById('newGoalEnd');
        const infoEl = document.getElementById('goalRentangInfo');
        if (!mulaiEl || !akhirEl) return;

        const batas = Goals.getPeriodDays();
        if (infoEl) {
            infoEl.textContent = `Durasi target maksimal ${batas} hari (termasuk hari mulai), sesuai periode simulasi yang dipilih.`;
        }

        if (!mulaiEl.value) {
            akhirEl.value = '';
            akhirEl.disabled = true;
            akhirEl.removeAttribute('min');
            akhirEl.removeAttribute('max');
            return;
        }

        const min = Utils.addDaysISO(mulaiEl.value, 1);
        const max = Utils.addDaysISO(mulaiEl.value, batas - 1);
        akhirEl.disabled = false;
        akhirEl.min = min;
        akhirEl.max = max;
        if (akhirEl.value && (akhirEl.value < min || akhirEl.value > max)) {
            akhirEl.value = '';
        }
    },

    resetAddGoalForm: () => {
        const nameEl = document.getElementById('newGoalName');
        const nomEl = document.getElementById('newGoalNominal');
        const startEl = document.getElementById('newGoalStart');
        const endEl = document.getElementById('newGoalEnd');
        if (!nameEl || !nomEl || !startEl || !endEl) return;

        nameEl.value = '';
        nomEl.value = '';
        startEl.value = Goals.getCurrentSimISO();
        endEl.value = '';
        Goals.updateDateLimits();
    },

    init: () => {
        Goals.data = Storage.getSimulation();

        const emptyEl = document.getElementById('goalsEmpty');
        const filledEl = document.getElementById('goalsFilled');
        const triggerWrap = document.getElementById('addGoalTriggerWrap');
        const achCard = document.getElementById('achievementCard');

        // Belum ada simulasi sama sekali -> tampilkan empty state awal
        if (!Goals.data) {
            if (emptyEl) emptyEl.classList.remove('hidden');
            if (filledEl) filledEl.classList.add('hidden');
            if (triggerWrap) triggerWrap.classList.add('hidden');
            if (achCard) achCard.classList.remove('hidden');
            Goals.renderAchievements();
            return;
        }

        if (!Goals.data.targets) Goals.data.targets = [];
        if (!Goals.data.achievements) Goals.data.achievements = [];

        // Sinkronkan lencana Target Tercapai bila ada target yang sudah penuh
        const hasCompletedGoal = Goals.data.targets.some(
            (t) => Number(t.nominal) > 0 && Number(t.terkumpul) >= Number(t.nominal)
        );
        if (hasCompletedGoal && !Goals.data.achievements.includes('goal_done')) {
            Goals.data.achievements.push('goal_done');
            Storage.saveSimulation(Goals.data);
        }

        if (emptyEl) emptyEl.classList.add('hidden');
        if (filledEl) filledEl.classList.remove('hidden');
        if (achCard) achCard.classList.remove('hidden');

        // Tombol "+ Tambah Target Baru" di luar bubble & di bawah daftar target aktif tampil selama simulasi berjalan
        if (triggerWrap) {
            triggerWrap.classList.toggle('hidden', Boolean(Goals.data.isCompleted));
        }

        Goals.renderTargets();
        Goals.bindAddGoalModal();
        Goals.bindModal();
        Goals.renderAchievements();
    },

    renderTargets: () => {
        const container = document.getElementById('goalsFilled');
        if (!container) return;
        container.innerHTML = '';

        const isSimCompleted = Boolean(Goals.data && Goals.data.isCompleted);

        if (Goals.data.targets.length === 0) {
            container.innerHTML = `<p class="text-sm text-dark-slate/60 italic py-2">Belum ada target yang ditambahkan pada simulasi ini.</p>`;
            return;
        }

        Goals.data.targets.forEach((target, index) => {
            const nominal = Number(target.nominal) || 0;
            const terkumpul = Number(target.terkumpul) || 0;
            const progress = nominal > 0 ? Math.min((terkumpul / nominal) * 100, 100) : 0;
            const isTargetDone = nominal > 0 && terkumpul >= nominal;

            // Hitung sisa hari terhadap tanggal simulasi berjalan
            const [ey, em, ed] = String(target.tanggalAkhir).split('-').map(Number);
            const endDate = new Date(ey, em - 1, ed);
            const [ry, rm, rd] = String(Goals.getCurrentSimISO()).split('-').map(Number);
            const refDate = new Date(ry, rm - 1, rd);
            const diffDays = Math.round((endDate - refDate) / (1000 * 60 * 60 * 24)) + 1;

            const sisaHariText = isTargetDone
                ? 'Tercapai'
                : (diffDays > 0 ? `${diffDays} hari lagi` : 'Tenggat Lewat');
            const badgeClass = isTargetDone
                ? 'bg-brand/15 text-brand-deep'
                : (diffDays > 0 ? 'bg-brand-deep text-white' : 'bg-danger-red/10 text-danger-red');

            // Format Tanggal
            const formatDate = (dateStr) => {
                if (!dateStr) return '-';
                const [y, m, d] = String(dateStr).split('-').map(Number);
                const dt = new Date(y, m - 1, d);
                return dt.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
            };

            // Ikon & Warna
            let icon = 'target';
            let iconColor = 'text-brand-deep';
            let iconBg = 'bg-brand/15';
            const lowerName = target.nama.toLowerCase();
            
            if (lowerName.includes('darurat')) { icon = 'shield-check'; iconBg = 'bg-danger-red/10'; iconColor = 'text-danger-red'; }
            else if (lowerName.includes('pendidikan') || lowerName.includes('ukt') || lowerName.includes('kuliah')) { icon = 'graduation-cap'; iconBg = 'bg-sky/40'; iconColor = 'text-brand-deep'; }
            else if (lowerName.includes('laptop') || lowerName.includes('komputer') || lowerName.includes('hp')) { icon = 'laptop'; iconBg = 'bg-ice'; iconColor = 'text-[#2F80B5]'; }
            else if (lowerName.includes('liburan') || lowerName.includes('travel')) { icon = 'plane'; iconBg = 'bg-brand/15'; iconColor = 'text-brand-deep'; }

            // Tombol aksi di bawah kartu target
            let actionButtonHTML = '';
            if (isTargetDone) {
                actionButtonHTML = `
                    <button type="button" disabled class="w-full bg-brand/15 text-brand-deep font-semibold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2 cursor-default">
                        ${Icon('check-circle-2')}
                        <span>Target Tercapai</span>
                    </button>
                `;
            } else if (isSimCompleted) {
                actionButtonHTML = `
                    <button type="button" disabled class="w-full bg-gray-100 text-dark-slate/45 font-semibold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2 cursor-not-allowed">
                        <span>Simulasi Telah Selesai</span>
                    </button>
                `;
            } else {
                actionButtonHTML = `
                    <button type="button" onclick="window.openContribution(${index})" class="fx-btn-primary w-full font-semibold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2">
                        <span class="text-lg leading-none">+</span> Nabung
                    </button>
                `;
            }

            const card = document.createElement('div');
            card.className = 'fx-card fx-lift p-5 sm:p-6';
            card.innerHTML = `
                <!-- Header: Ikon, Judul, dan Sisa Hari -->
                <div class="flex justify-between items-start mb-4">
                    <div class="flex gap-4 items-center">
                        <div class="w-14 h-14 ${iconBg} ${iconColor} rounded-2xl shadow-sm flex items-center justify-center flex-shrink-0">
                            ${Icon(icon, 'ico-lg')}
                        </div>
                        <div>
                            <h3 class="font-bold text-lg text-dark-slate mb-1">${Utils.escapeHTML(target.nama)}</h3>
                            <p class="text-sm text-dark-slate/60 font-medium">Rp ${terkumpul.toLocaleString('id-ID')} <span class="text-dark-slate/40">/</span> Rp ${nominal.toLocaleString('id-ID')}</p>
                        </div>
                    </div>
                    <span class="fx-chip ${badgeClass} whitespace-nowrap">${sisaHariText}</span>
                </div>
                
                <!-- Info Tanggal -->
                <div class="flex items-center gap-2 text-sm text-dark-slate/60 mb-5 ml-1">
                    ${Icon('calendar')}
                    <span>${formatDate(target.tanggalMulai)} - ${formatDate(target.tanggalAkhir)}</span>
                </div>

                <!-- Progress Bar -->
                <div class="flex justify-between items-center text-xs font-semibold text-dark-slate/60 mb-1.5">
                    <span>Progres</span><span class="text-brand-deep">${Math.round(progress)}%</span>
                </div>
                <div class="w-full bg-white/70 rounded-full h-3 mb-5 overflow-hidden border border-brand/10">
                    <div class="fx-progress-fill h-full rounded-full transition-all duration-700" style="width: ${progress}%"></div>
                </div>

                <!-- Tombol Nabung / Status -->
                ${actionButtonHTML}
            `;
            container.appendChild(card);
        });
    },

    renderAchievements: () => {
        const list = document.getElementById('listAchievements');
        const countEl = document.getElementById('achievementCount');
        if (!list) return;

        list.innerHTML = '';
        const unlocked = (Goals.data && Goals.data.achievements) || [];
        
        if (countEl) {
            const total = Goals.achievementList.length;
            const unlockedCount = Goals.achievementList.filter(a => unlocked.includes(a.id)).length;
            countEl.textContent = `${unlockedCount} / ${total}`;
        }

        Goals.achievementList.forEach(ach => {
            const isUnlocked = unlocked.includes(ach.id);
            
            const li = document.createElement('li');
            li.className = `fx-item flex items-center gap-4 p-4 rounded-2xl ${isUnlocked ? 'border-brand/40 shadow-md' : 'opacity-60 grayscale'}`;
            
            li.innerHTML = `
                <div class="w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 ${isUnlocked ? 'bg-gradient-to-br from-brand to-brand-deep text-white shadow' : 'bg-ice text-dark-slate/40'}">
                    ${Icon(ach.icon, 'ico-md')}
                </div>
                <div>
                    <p class="font-bold text-sm text-dark-slate mb-0.5">${ach.title}</p>
                    <p class="text-xs text-dark-slate/60">${ach.desc}</p>
                </div>
            `;
            list.appendChild(li);
        });
    },

    bindAddGoalModal: () => {
        const openBtn = document.getElementById('openAddGoalModalBtn');
        const modal = document.getElementById('addGoalModal');
        const startInput = document.getElementById('newGoalStart');
        const cancelBtn = document.getElementById('cancelAddGoalBtn');
        const saveBtn = document.getElementById('saveNewGoalBtn');
        if (!openBtn || !modal || !cancelBtn || !saveBtn) return;

        if (startInput) {
            startInput.removeEventListener('change', Goals.updateDateLimits);
            startInput.addEventListener('change', Goals.updateDateLimits);
        }

        const closeAddGoalModal = () => {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        };

        const openAddGoalModal = () => {
            if (!Goals.data || Goals.data.isCompleted) {
                Utils.showToast('Simulasi sudah selesai. Mulai simulasi baru untuk menambah target.', 'info');
                return;
            }
            Goals.resetAddGoalForm();
            modal.classList.remove('hidden');
            modal.classList.add('flex');
            const nameInput = document.getElementById('newGoalName');
            if (nameInput) nameInput.focus();
        };

        const clonedOpenBtn = openBtn.cloneNode(true);
        openBtn.parentNode.replaceChild(clonedOpenBtn, openBtn);
        clonedOpenBtn.addEventListener('click', openAddGoalModal);

        const clonedCancelBtn = cancelBtn.cloneNode(true);
        const clonedSaveBtn = saveBtn.cloneNode(true);
        cancelBtn.parentNode.replaceChild(clonedCancelBtn, cancelBtn);
        saveBtn.parentNode.replaceChild(clonedSaveBtn, saveBtn);

        clonedCancelBtn.addEventListener('click', closeAddGoalModal);

        // Modal hanya ditutup lewat tombol Simpan Target (atau Batal), tidak via klik backdrop kosong
        clonedSaveBtn.addEventListener('click', () => {
            if (!Goals.data || Goals.data.isCompleted) return;

            const nama = document.getElementById('newGoalName').value.trim();
            const nominal = Utils.parseRupiah(document.getElementById('newGoalNominal').value);
            const tanggalMulai = document.getElementById('newGoalStart').value;
            const tanggalAkhir = document.getElementById('newGoalEnd').value;

            if (!nama || nominal <= 0) {
                Utils.showToast('Isi nama dan nominal target dengan benar!', 'error');
                return;
            }
            if (!tanggalMulai || !tanggalAkhir) {
                Utils.showToast('Isi tanggal mulai dan tanggal akhir!', 'error');
                return;
            }
            if (new Date(tanggalAkhir) <= new Date(tanggalMulai)) {
                Utils.showToast('Tanggal akhir harus lebih besar dari tanggal mulai!', 'error');
                return;
            }

            const batasHari = Goals.getPeriodDays();
            if (Goals.diffDays(tanggalMulai, tanggalAkhir) > batasHari) {
                Utils.showToast(`Durasi target maksimal ${batasHari} hari sesuai periode simulasi.`, 'error');
                return;
            }

            if (!Goals.data.targets) Goals.data.targets = [];
            Goals.data.targets.push({
                nama,
                nominal,
                terkumpul: 0,
                tanggalMulai,
                tanggalAkhir
            });

            if (!Goals.data.history) Goals.data.history = [];
            Goals.data.history.push({
                day: Goals.data.currentDay,
                month: Goals.data.currentMonth || 1,
                type: 'new_goal',
                amount: nominal,
                description: `Menambahkan target baru: ${nama}`
            });

            Storage.saveSimulation(Goals.data);
            closeAddGoalModal();
            Goals.renderTargets();
            Goals.renderAchievements();
            Utils.showToast('Target berhasil ditambahkan!', 'success');
        });
    },

    bindModal: () => {
        window.openContribution = (index) => {
            if (!Goals.data || Goals.data.isCompleted) {
                Utils.showToast('Simulasi sudah selesai. Mulai simulasi baru untuk menabung.', 'info');
                return;
            }
            Goals.selectedTargetIndex = index;
            const target = Goals.data.targets[index];
            document.getElementById('modalTargetName').textContent = target.nama;
            document.getElementById('modalSaldoBebas').textContent = `Rp ${Goals.data.currentBalance.toLocaleString('id-ID')}`;
            document.getElementById('contributionAmount').value = '';
            
            const modal = document.getElementById('contributionModal');
            modal.classList.remove('hidden');
            modal.classList.add('flex');
        };

        const cancelBtn = document.getElementById('cancelContributionBtn');
        const confirmBtn = document.getElementById('confirmContributionBtn');

        const newCancelBtn = cancelBtn.cloneNode(true);
        const newConfirmBtn = confirmBtn.cloneNode(true);
        cancelBtn.parentNode.replaceChild(newCancelBtn, cancelBtn);
        confirmBtn.parentNode.replaceChild(newConfirmBtn, confirmBtn);

        newCancelBtn.addEventListener('click', () => {
            const modal = document.getElementById('contributionModal');
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        });

        newConfirmBtn.addEventListener('click', () => {
            const amount = Utils.parseRupiah(document.getElementById('contributionAmount').value);
            if (!amount || amount <= 0) {
                Utils.showToast('Masukkan jumlah yang valid!', 'error');
                return;
            }
            if (amount > Goals.data.currentBalance) {
                Utils.showToast('Saldo bebas tidak cukup!', 'error');
                return;
            }

            const target = Goals.data.targets[Goals.selectedTargetIndex];
            const sisa = target.nominal - target.terkumpul;
            if (sisa <= 0) {
                Utils.showToast('Target ini sudah tercapai.', 'info');
                return;
            }
            if (amount > sisa) {
                Utils.showToast(`Jumlahnya melebihi kebutuhan. Sisa yang dibutuhkan Rp ${sisa.toLocaleString('id-ID')}.`, 'error');
                return;
            }

            Goals.data.currentBalance -= amount;
            Goals.data.targets[Goals.selectedTargetIndex].terkumpul += amount;
            
            Goals.data.history.push({
                day: Goals.data.currentDay,
                month: Goals.data.currentMonth,
                type: 'contribution',
                amount: amount,
                description: `Kontribusi ke ${Goals.data.targets[Goals.selectedTargetIndex].nama}`
            });

            if (target.terkumpul >= target.nominal) {
                if (!Goals.data.achievements) Goals.data.achievements = [];
                if (!Goals.data.achievements.includes('goal_done')) {
                    Goals.data.achievements.push('goal_done');
                }
            }

            Storage.saveSimulation(Goals.data);

            const modal = document.getElementById('contributionModal');
            modal.classList.add('hidden');
            modal.classList.remove('flex');

            Utils.showToast('Berhasil menabung!', 'success');

            Goals.renderTargets();
            Goals.renderAchievements();

            if (target.terkumpul >= target.nominal) {
                Celebrate.show({
                    id: 'goal_done',
                    title: 'Target Tercapai!',
                    desc: `Dana untuk ${target.nama} sudah terkumpul penuh. Kerja bagus!`,
                    icon: 'target'
                });
            }
        });
    }
};

window.fillGoalTarget = (nama) => {
    const inputNama = document.getElementById('newGoalName');
    if (inputNama) {
        inputNama.value = nama;
        inputNama.focus();
    }
};
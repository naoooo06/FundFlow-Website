// src/js/logic/simulation.js
import { Storage } from '../data/storage.js';
import { Utils } from '../ui/utils.js';
import { Icon } from '../ui/icons.js';

export const Simulation = {
    currentStep: 1,
    totalSteps: 4,
    data: {
        periode: '',
        saldoAwal: 0,
        currentBalance: 0,
        currentDay: 1,
        currentMonth: 1,
        startDate: '', // tanggal mulai simulasi 'YYYY-MM-DD' (hari ke-1 bulan ke-1)
        maxDays: 30,
        bebanWajib: [],
        targets: [],
        wants: [],
        history: []
    },

    // Lama periode (hari) untuk tiap pilihan. Dipakai juga sebagai batas durasi target.
    PERIOD_DAYS: { mingguan: 7, bulanan: 28, semester: 182, tahunan: 364 },

    getPeriodDays: (periode) => Simulation.PERIOD_DAYS[periode] || 28,

    // Durasi target dalam hari, hari mulai ikut dihitung (8 Des - 14 Des = 7 hari)
    diffDays: (mulai, akhir) => Math.round((new Date(akhir) - new Date(mulai)) / 86400000) + 1,

    // Tambah hari ke tanggal 'YYYY-MM-DD' (dihitung di UTC agar tidak geser karena zona waktu)
    addDays: (dateStr, days) => {
        const d = new Date(dateStr);
        d.setUTCDate(d.getUTCDate() + days);
        return d.toISOString().slice(0, 10);
    },

    // Batasi kalender "Tanggal Akhir" sesuai periode yang dipilih di Langkah 1
    updateDateLimits: () => {
        const mulaiEl = document.getElementById('tanggalMulai');
        const akhirEl = document.getElementById('tanggalAkhir');
        const infoEl = document.getElementById('rentangInfo');
        if (!mulaiEl || !akhirEl) return;

        const periode = document.getElementById('periode').value;
        const batas = Simulation.getPeriodDays(periode);
        if (infoEl) infoEl.textContent = `Durasi target maksimal ${batas} hari (termasuk hari mulai), sesuai periode simulasi yang dipilih.`;

        if (!mulaiEl.value) {
            akhirEl.value = '';
            akhirEl.disabled = true;
            akhirEl.removeAttribute('min');
            akhirEl.removeAttribute('max');
            return;
        }

        const min = Simulation.addDays(mulaiEl.value, 1);
        const max = Simulation.addDays(mulaiEl.value, batas - 1);
        akhirEl.disabled = false;
        akhirEl.min = min;
        akhirEl.max = max;
        if (akhirEl.value && (akhirEl.value < min || akhirEl.value > max)) akhirEl.value = '';
    },

    // Keterangan di bawah pilihan periode: durasi dihitung dalam minggu (kelipatan 7 hari)
    updatePeriodInfo: () => {
        const el = document.getElementById('periodeInfo');
        const select = document.getElementById('periode');
        if (!el || !select) return;
        const hari = Simulation.getPeriodDays(select.value);
        const minggu = hari / 7;
        el.textContent = `Setiap ${hari} hari (${minggu} minggu), kamu menerima saldo awal dan membayar beban wajib.`;
    },

    // Keterangan di bawah input tanggal mulai simulasi
    updateStartDateInfo: () => {
        const el = document.getElementById('tanggalMulaiSimulasiInfo');
        const input = document.getElementById('tanggalMulaiSimulasi');
        if (!el || !input) return;
        el.textContent = Utils.isValidISO(input.value)
            ? `Hari ke-1 simulasi jatuh pada ${Utils.formatDateID(input.value)}.`
            : 'Pilih tanggal hari pertama simulasi.';
    },

    init: () => {
        const startInput = document.getElementById('tanggalMulaiSimulasi');
        if (startInput) {
            if (!startInput.value) startInput.value = Utils.todayISO(); // default: hari ini
            startInput.addEventListener('change', Simulation.updateStartDateInfo);
        }
        Simulation.updateStartDateInfo();
        Simulation.updatePeriodInfo();
        const periodeEl = document.getElementById('periode');
        if (periodeEl) periodeEl.addEventListener('change', Simulation.updatePeriodInfo);
        Simulation.bindEvents();
        Simulation.updateUI();
        Simulation.updateDateLimits();
        Simulation.renderTargetList();
        
        Utils.formatRupiahInput(document.getElementById('saldoAwal'));
        Utils.formatRupiahInput(document.getElementById('jumlahBeban'));
        Utils.formatRupiahInput(document.getElementById('nominalTarget'));
        Utils.formatRupiahInput(document.getElementById('jumlahAwalTarget'));
    },

    bindEvents: () => {
        const nextBtn = document.getElementById('nextBtn');
        const prevBtn = document.getElementById('prevBtn');
        const backToDashBtn = document.getElementById('backToDashboardBtn');
        const addBebanBtn = document.getElementById('addBebanBtn');
        const addTargetBtn = document.getElementById('addTargetBtn');

        if (!nextBtn) return;

        if (backToDashBtn) {
            backToDashBtn.addEventListener('click', (e) => {
                const hasDraft = Utils.parseRupiah(document.getElementById('saldoAwal')?.value) > 0
                    || Simulation.data.bebanWajib.length > 0
                    || Simulation.data.targets.length > 0;
                if (hasDraft && !window.confirm('Pengaturan simulasi belum disimpan. Yakin ingin kembali ke Dashboard?')) {
                    e.preventDefault();
                }
            });
        }

        nextBtn.addEventListener('click', () => {
            if (Simulation.validateStep()) {
                if (Simulation.currentStep < Simulation.totalSteps) {
                    Simulation.currentStep++;
                    Simulation.updateUI();
                } else {
                    Simulation.finish();
                }
            }
        });

        prevBtn.addEventListener('click', () => {
            if (Simulation.currentStep > 1) {
                Simulation.currentStep--;
                Simulation.updateUI();
            }
        });

        if (addBebanBtn) {
            addBebanBtn.addEventListener('click', () => {
                const nama = document.getElementById('namaBeban').value.trim();
                const jumlah = Utils.parseRupiah(document.getElementById('jumlahBeban').value);

                if (!nama || jumlah <= 0) {
                    Utils.showToast('Isi nama dan jumlah beban dengan benar!', 'error');
                    return;
                }

                Simulation.data.bebanWajib.push({ nama, jumlah });
                document.getElementById('namaBeban').value = '';
                document.getElementById('jumlahBeban').value = '';
                Simulation.renderBebanList();
            });
        }

        const mulaiInput = document.getElementById('tanggalMulai');
        if (mulaiInput) mulaiInput.addEventListener('change', Simulation.updateDateLimits);

        if (addTargetBtn) {
            addTargetBtn.addEventListener('click', () => {
                const nama = document.getElementById('namaTarget').value.trim();
                const nominal = Utils.parseRupiah(document.getElementById('nominalTarget').value);
                const jumlahAwal = Utils.parseRupiah(document.getElementById('jumlahAwalTarget').value);
                const tanggalMulai = document.getElementById('tanggalMulai').value;
                const tanggalAkhir = document.getElementById('tanggalAkhir').value;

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

                const batasHari = Simulation.getPeriodDays(document.getElementById('periode').value);
                if (Simulation.diffDays(tanggalMulai, tanggalAkhir) > batasHari) {
                    Utils.showToast(`Durasi target maksimal ${batasHari} hari sesuai periode simulasi.`, 'error');
                    return;
                }

                const totalAlokasiSaatIni = Simulation.data.targets.reduce((sum, t) => sum + t.terkumpul, 0);
                const bebanSaatIni = Simulation.data.bebanWajib.reduce((sum, b) => sum + b.jumlah, 0);
                if (totalAlokasiSaatIni + jumlahAwal + bebanSaatIni > Simulation.data.saldoAwal) {
                    Utils.showToast('Total beban wajib dan alokasi target melebihi saldo awal. Kurangi jumlah awal.', 'error');
                    return;
                }

                Simulation.data.targets.push({
                    nama,
                    nominal,
                    terkumpul: jumlahAwal,
                    tanggalMulai,
                    tanggalAkhir
                });

                document.getElementById('namaTarget').value = '';
                document.getElementById('nominalTarget').value = '';
                document.getElementById('jumlahAwalTarget').value = '';
                document.getElementById('tanggalMulai').value = '';
                document.getElementById('tanggalAkhir').value = '';
                Simulation.updateDateLimits();

                Simulation.renderTargetList();
                Utils.showToast('Target berhasil ditambahkan!', 'success');
            });
        }
    },

    validateStep: () => {
        if (Simulation.currentStep === 1) {
            const periode = document.getElementById('periode').value;
            const saldo = Utils.parseRupiah(document.getElementById('saldoAwal').value);
            if (saldo <= 0) {
                Utils.showToast('Saldo awal harus diisi dan lebih dari 0!', 'error');
                return false;
            }
            const startDate = document.getElementById('tanggalMulaiSimulasi').value;
            if (!Utils.isValidISO(startDate)) {
                Utils.showToast('Pilih tanggal mulai simulasi!', 'error');
                return false;
            }
            Simulation.data.periode = periode;
            Simulation.data.saldoAwal = saldo;
            Simulation.data.startDate = startDate;

            // Jika periode diganti, target lama yang durasinya melebihi periode baru dihapus
            const batas = Simulation.getPeriodDays(periode);
            const sebelum = Simulation.data.targets.length;
            Simulation.data.targets = Simulation.data.targets.filter(
                (t) => Simulation.diffDays(t.tanggalMulai, t.tanggalAkhir) <= batas
            );
            const dihapus = sebelum - Simulation.data.targets.length;
            if (dihapus > 0) {
                Utils.showToast(`${dihapus} target dihapus karena durasinya melebihi ${batas} hari.`, 'info');
                Simulation.renderTargetList();
            }
        } 
        else if (Simulation.currentStep === 2) {
            if (Simulation.data.bebanWajib.length === 0) {
                Utils.showToast('Minimal masukkan 1 beban wajib!', 'error');
                return false;
            }
            const totalBebanLangkah2 = Simulation.data.bebanWajib.reduce((sum, b) => sum + b.jumlah, 0);
            if (totalBebanLangkah2 > Simulation.data.saldoAwal) {
                Utils.showToast('Total beban wajib melebihi saldo awal. Periksa lagi saldo atau bebanmu.', 'error');
                return false;
            }
        } 
        else if (Simulation.currentStep === 3) {
            if (Simulation.data.targets.length === 0) {
                Utils.showToast('Minimal masukkan 1 target!', 'error');
                return false;
            }
            const totalAlokasi = Simulation.data.targets.reduce((sum, t) => sum + t.terkumpul, 0);
            const totalBebanWajib = Simulation.data.bebanWajib.reduce((sum, b) => sum + b.jumlah, 0);
            if (totalAlokasi + totalBebanWajib > Simulation.data.saldoAwal) {
                Utils.showToast('Total beban wajib dan alokasi target melebihi saldo awal. Kurangi jumlah awal.', 'error');
                return false;
            }
        }
        return true;
    },

    updateUI: () => {
        document.querySelectorAll('.step-content').forEach(el => el.classList.add('hidden'));
        document.getElementById(`step-${Simulation.currentStep}`).classList.remove('hidden');

        if (Simulation.currentStep === 3) Simulation.updateDateLimits();

        const progress = (Simulation.currentStep / Simulation.totalSteps) * 100;
        document.getElementById('progressBar').style.width = `${progress}%`;

        const prevBtn = document.getElementById('prevBtn');
        const nextBtn = document.getElementById('nextBtn');
        const backToDashBtn = document.getElementById('backToDashboardBtn');

        // Tombol "Kembali ke Dashboard" hanya tampil di Langkah 1; Langkah 2-4 memakai tombol "Kembali"
        if (Simulation.currentStep === 1) {
            if (backToDashBtn) backToDashBtn.style.display = 'inline-flex';
            prevBtn.classList.add('hidden');
        } else {
            if (backToDashBtn) backToDashBtn.style.display = 'none';
            prevBtn.classList.remove('hidden');
        }

        if (Simulation.currentStep === Simulation.totalSteps) {
            nextBtn.textContent = 'Selesai & Simpan';
            nextBtn.classList.remove('fx-btn-primary', 'bg-primary-blue', 'hover:bg-primary-blue-dark');
            nextBtn.classList.add('fx-btn-finish');
            Simulation.renderSummary();
        } else {
            nextBtn.textContent = 'Selanjutnya';
            nextBtn.classList.remove('fx-btn-finish', 'bg-primary-green', 'hover:bg-green-600', 'bg-primary-blue', 'hover:bg-primary-blue-dark');
            nextBtn.classList.add('fx-btn-primary');
        }
    },

    renderBebanList: () => {
        const list = document.getElementById('listBeban');
        list.innerHTML = '';
        Simulation.data.bebanWajib.forEach((item, index) => {
            const li = document.createElement('li');
            li.className = 'fx-item flex justify-between items-center p-3.5 rounded-2xl animate-fade-in';
            li.innerHTML = `
                <span class="font-medium">${Utils.escapeHTML(item.nama)}</span>
                <div class="flex items-center gap-3">
                    <span class="text-danger-red font-semibold">Rp ${item.jumlah.toLocaleString('id-ID')}</span>
                    <button type="button" onclick="window.removeBeban(${index})" class="text-danger-red hover:bg-red-100 p-1.5 rounded-lg transition" aria-label="Hapus">${Icon('x')}</button>
                </div>
            `;
            list.appendChild(li);
        });
    },

    renderTargetList: () => {
        const list = document.getElementById('listTarget');
        if (!list) return;
        
        list.innerHTML = '';
        Simulation.data.targets.forEach((item, index) => {
            const li = document.createElement('li');
            li.className = 'fx-item flex justify-between items-center p-3.5 rounded-2xl animate-fade-in';
            li.innerHTML = `
                <div>
                    <p class="font-semibold text-dark-slate">${Utils.escapeHTML(item.nama)}</p>
                    <p class="text-xs text-dark-slate/60">Terkumpul: Rp ${item.terkumpul.toLocaleString('id-ID')} / Rp ${item.nominal.toLocaleString('id-ID')}</p>
                </div>
                <button type="button" onclick="window.removeTarget(${index})" class="text-danger-red hover:bg-red-50 p-2 rounded-lg transition" aria-label="Hapus">${Icon('x')}</button>
            `;
            list.appendChild(li);
        });

        const totalAlokasi = Simulation.data.targets.reduce((sum, t) => sum + t.terkumpul, 0);
        const saldoTersisa = Simulation.data.saldoAwal - totalAlokasi - Simulation.data.bebanWajib.reduce((s, b) => s + b.jumlah, 0);
        const infoEl = document.getElementById('saldoTersisaInfo');
        if (infoEl) {
            infoEl.textContent = `Rp ${saldoTersisa.toLocaleString('id-ID')}`;
            if (saldoTersisa < 0) {
                infoEl.classList.remove('text-primary-blue', 'text-brand-deep');
                infoEl.classList.add('text-danger-red');
            } else {
                infoEl.classList.remove('text-danger-red');
                infoEl.classList.add('text-brand-deep');
            }
        }
    },

    renderSummary: () => {
        const summary = document.getElementById('summary');
        const totalBeban = Simulation.data.bebanWajib.reduce((sum, item) => sum + item.jumlah, 0);
        const totalAlokasi = Simulation.data.targets.reduce((sum, t) => sum + t.terkumpul, 0);
        
        let targetHTML = Simulation.data.targets.map(t => 
            `<div class="flex justify-between pl-4">
                <span class="text-dark-slate/60">- ${Utils.escapeHTML(t.nama)}</span>
                <span class="font-semibold text-brand-deep">Rp ${t.terkumpul.toLocaleString('id-ID')}</span>
            </div>`
        ).join('');

        summary.innerHTML = `
            <div class="flex justify-between border-b border-border-gray pb-2">
                <span class="text-dark-slate/60">Periode:</span>
                <span class="font-semibold capitalize">${Simulation.data.periode}</span>
            </div>
            <div class="flex justify-between border-b border-border-gray pb-2">
                <span class="text-dark-slate/60">Mulai Simulasi:</span>
                <span class="font-semibold">${Utils.escapeHTML(Utils.formatDateID(Simulation.data.startDate))}</span>
            </div>
            <div class="flex justify-between border-b border-border-gray pb-2">
                <span class="text-dark-slate/60">Saldo Awal:</span>
                <span class="font-semibold">Rp ${Simulation.data.saldoAwal.toLocaleString('id-ID')}</span>
            </div>
            <div class="flex justify-between border-b border-border-gray pb-2">
                <span class="text-dark-slate/60">Total Beban Wajib:</span>
                <span class="font-semibold text-danger-red">Rp ${totalBeban.toLocaleString('id-ID')}</span>
            </div>
            <div class="border-b border-border-gray pb-2">
                <div class="flex justify-between">
                    <span class="text-dark-slate/60">Alokasi Target:</span>
                    <span class="font-semibold text-brand-deep">Rp ${totalAlokasi.toLocaleString('id-ID')}</span>
                </div>
                ${targetHTML}
            </div>
            <div class="flex justify-between pt-2">
                <span class="text-dark-slate/60 font-bold">Sisa Saldo Bebas (Setelah Beban):</span>
                <span class="font-bold text-brand-deep">Rp ${(Simulation.data.saldoAwal - totalAlokasi - totalBeban).toLocaleString('id-ID')}</span>
            </div>
        `;
    },

    finish: () => {
        if (Storage.getSimulation() && !window.confirm('Kamu sudah punya simulasi. Simulasi lama akan diganti dengan yang baru. Lanjutkan?')) return;

        const totalAlokasi = Simulation.data.targets.reduce((sum, t) => sum + t.terkumpul, 0);
        const totalBeban = Simulation.data.bebanWajib.reduce((sum, item) => sum + item.jumlah, 0);
        
        // Saldo berjalan = saldo awal - alokasi target - beban wajib (potong di awal bulan)
        Simulation.data.currentBalance = Simulation.data.saldoAwal - totalAlokasi - totalBeban;
        
        // periodDays = lama satu periode; monthDays = panjang satu "bulan" simulasi
        // (periode mingguan = 4 periode per bulan, yaitu 28 hari); maxDays = batas hari yang ditampilkan.
        const periodDays = Simulation.getPeriodDays(Simulation.data.periode);
        Simulation.data.periodDays = periodDays;
        Simulation.data.monthDays = periodDays <= 7 ? periodDays * 4 : periodDays;
        Simulation.data.maxDays = periodDays;

        // Catat history pemotongan beban awal
        Simulation.data.history.push({
            day: 1,
            month: 1,
            date: Simulation.data.startDate,
            type: 'monthly_expense',
            amount: totalBeban,
            description: `Beban Wajib Bulan ke-1`
        });

        Storage.saveSimulation(Simulation.data);
        Utils.showToast('Simulasi berhasil disimpan!', 'success');
        
        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 1000);
    }
};

window.removeBeban = (index) => {
    Simulation.data.bebanWajib.splice(index, 1);
    Simulation.renderBebanList();
};

window.removeTarget = (index) => {
    Simulation.data.targets.splice(index, 1);
    Simulation.renderTargetList();
};

// Fungsi global untuk mengisi form target dari rekomendasi
window.fillTarget = (nama) => {
    const inputNama = document.getElementById('namaTarget');
    if (inputNama) {
        inputNama.value = nama;
        inputNama.focus(); // Fokuskan kursor ke input
    }
};
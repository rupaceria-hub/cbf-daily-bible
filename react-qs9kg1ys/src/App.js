import React, { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  BookOpen,
  CheckCircle2,
  Award,
  HeartHandshake,
  Phone,
  LogOut,
  Send,
  Calendar,
  Sparkles,
  Trash2,
} from 'lucide-react';

// GANTI 2 NILAI DI BAWAH INI DENGAN DATA DARI SUPABASE ANDA:
// 1. Project URL (dari menu Data API)
// 2. Publishable key (dari menu Settings -> API Keys)
const SUPABASE_URL = 'https://felvewlmdeysxyhnwyvx.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_-NgySRXLjUL40eUraVjXRg_Rf36SuOQ';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const BIBLE_BOOKS = [
  ['Kejadian', 50],
  ['Keluaran', 40],
  ['Imamat', 27],
  ['Bilangan', 36],
  ['Ulangan', 34],
  ['Yosua', 24],
  ['Hakim-hakim', 21],
  ['Rut', 4],
  ['1 Samuel', 31],
  ['2 Samuel', 24],
  ['1 Raja-raja', 22],
  ['2 Raja-raja', 25],
  ['1 Tawarikh', 29],
  ['2 Tawarikh', 36],
  ['Ezra', 10],
  ['Nehemia', 13],
  ['Ester', 10],
  ['Ayub', 42],
  ['Mazmur', 150],
  ['Amsal', 31],
  ['Pengkhotbah', 12],
  ['Kidung Agung', 8],
  ['Yesaya', 66],
  ['Yeremia', 52],
  ['Ratapan', 5],
  ['Yehezkiel', 48],
  ['Daniel', 12],
  ['Hosea', 14],
  ['Yoel', 3],
  ['Amos', 9],
  ['Obaja', 1],
  ['Yunus', 4],
  ['Mikha', 7],
  ['Nahum', 3],
  ['Habakuk', 3],
  ['Zefanya', 3],
  ['Hagai', 2],
  ['Zakharia', 14],
  ['Maleakhi', 4],
  ['Matius', 28],
  ['Markus', 16],
  ['Lukas', 24],
  ['Yohanes', 21],
  ['Kisah Para Rasul', 28],
  ['Roma', 16],
  ['1 Korintus', 16],
  ['2 Korintus', 13],
  ['Galatia', 6],
  ['Efesus', 6],
  ['Filipi', 4],
  ['Kolose', 4],
  ['1 Tesalonika', 5],
  ['2 Tesalonika', 3],
  ['1 Timotius', 6],
  ['2 Timotius', 4],
  ['Titus', 3],
  ['Filemon', 1],
  ['Ibrani', 13],
  ['Yakobus', 5],
  ['1 Petrus', 5],
  ['2 Petrus', 3],
  ['1 Yohanes', 5],
  ['2 Yohanes', 1],
  ['3 Yohanes', 1],
  ['Yudas', 1],
  ['Wahyu', 22],
];

function build365Plan() {
  const chapters = [];
  for (const [book, count] of BIBLE_BOOKS) {
    for (let ch = 1; ch <= count; ch++) {
      chapters.push(`${book} ${ch}`);
    }
  }
  const totalDays = 365;
  const plan = [];
  const start = new Date(2027, 0, 1);

  let cursor = 0;
  for (let day = 1; day <= totalDays; day++) {
    const remainingDays = totalDays - day + 1;
    const remainingChapters = chapters.length - cursor;
    const take = Math.max(1, Math.ceil(remainingChapters / remainingDays));
    const slice = chapters.slice(cursor, cursor + take);
    cursor += take;

    const d = new Date(start);
    d.setDate(start.getDate() + (day - 1));
    const dateLabel = d.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    const reading =
      slice.length <= 2
        ? slice.join(', ')
        : `${slice[0]} – ${slice[slice.length - 1]} (${slice.length} pasal)`;

    plan.push({ day, dateLabel, reading });
  }
  return plan;
}

const PLAN_365 = build365Plan();

export function App() {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [isRegistered, setIsRegistered] = useState(false);

  const [tab, setTab] = useState('plan');
  const [completedDays, setCompletedDays] = useState([]);
  const [search, setSearch] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [prayers, setPrayers] = useState([]);
  const [prayerText, setPrayerText] = useState('');
  const [loadingSync, setLoadingSync] = useState(false);

  const isSupabaseReady =
    !SUPABASE_ANON_KEY.startsWith('PASTE_') &&
    SUPABASE_URL.startsWith('https://');

  useEffect(() => {
    const saved = localStorage.getItem('cbf_member');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.name && parsed.phone) {
          setName(parsed.name);
          setPhone(parsed.phone);
          setIsRegistered(true);
        }
      } catch {
        // abaikan
      }
    }
  }, []);

  useEffect(() => {
    if (!isRegistered || !phone) return;
    const localKey = `cbf_days_${phone}`;
    const savedDays = localStorage.getItem(localKey);
    if (savedDays) {
      try {
        setCompletedDays(JSON.parse(savedDays));
      } catch {
        // abaikan
      }
    }

    if (isSupabaseReady) {
      loadProgressFromSupabase(phone);
    }
  }, [isRegistered, phone, isSupabaseReady]);

  useEffect(() => {
    if (!isSupabaseReady) return;
    loadPrayers();

    const channel = supabase
      .channel('cbf-prayers-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'prayer_requests' },
        () => {
          loadPrayers();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [isSupabaseReady]);

  async function loadProgressFromSupabase(cleanPhone) {
    setLoadingSync(true);
    const { data, error } = await supabase
      .from('reading_progress')
      .select('day_number')
      .eq('user_phone', cleanPhone);

    if (!error && data) {
      const days = data.map((r) => r.day_number);
      setCompletedDays(days);
      localStorage.setItem(`cbf_days_${cleanPhone}`, JSON.stringify(days));
    }
    setLoadingSync(false);
  }

  async function loadPrayers() {
    const { data, error } = await supabase
      .from('prayer_requests')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);

    if (!error && data) {
      setPrayers(data);
    }
  }

  function normalizePhone(raw) {
    return raw.replace(/\D/g, '');
  }

  async function handleRegister(e) {
    e.preventDefault();
    const cleanPhone = normalizePhone(phone);
    if (!name.trim() || cleanPhone.length < 8) {
      setStatusMsg('Masukkan nama lengkap dan nomor WhatsApp yang valid.');
      return;
    }

    const member = { name: name.trim(), phone: cleanPhone };
    localStorage.setItem('cbf_member', JSON.stringify(member));
    setPhone(cleanPhone);
    setIsRegistered(true);
    setStatusMsg('');

    if (isSupabaseReady) {
      await supabase.from('members').upsert(
        {
          phone: cleanPhone,
          full_name: member.name,
          church: 'GBI Cilegon',
        },
        { onConflict: 'phone' }
      );
    }
  }

  function handleLogout() {
    localStorage.removeItem('cbf_member');
    setIsRegistered(false);
    setCompletedDays([]);
  }

  async function toggleDay(dayNumber) {
    const exists = completedDays.includes(dayNumber);
    const next = exists
      ? completedDays.filter((d) => d !== dayNumber)
      : [...completedDays, dayNumber].sort((a, b) => a - b);

    setCompletedDays(next);
    localStorage.setItem(`cbf_days_${phone}`, JSON.stringify(next));

    if (!isSupabaseReady) return;

    if (exists) {
      await supabase
        .from('reading_progress')
        .delete()
        .eq('user_phone', phone)
        .eq('day_number', dayNumber);
    } else {
      await supabase.from('reading_progress').upsert({
        user_phone: phone,
        day_number: dayNumber,
        completed_at: new Date().toISOString(),
      });
    }
  }

  async function handleAddPrayer(e) {
    e.preventDefault();
    if (!prayerText.trim()) return;

    if (!isSupabaseReady) {
      setStatusMsg(
        'Isi Publishable key Supabase dulu agar Ruang Doa real-time aktif.'
      );
      return;
    }

    const { error } = await supabase.from('prayer_requests').insert({
      user_phone: phone,
      user_name: name,
      content: prayerText.trim(),
    });

    if (error) {
      setStatusMsg(`Gagal mengirim doa: ${error.message}`);
    } else {
      setPrayerText('');
      setStatusMsg('');
      loadPrayers();
    }
  }

  async function handleDeletePrayer(id) {
    if (!isSupabaseReady) return;
    await supabase
      .from('prayer_requests')
      .delete()
      .eq('id', id)
      .eq('user_phone', phone);
    loadPrayers();
  }

  const progressPct = Math.round((completedDays.length / 365) * 100);

  const badgeLabel = useMemo(() => {
    if (completedDays.length >= 365) return 'Penuntas 365 Hari';
    if (completedDays.length >= 180) return 'Peziarah Paruh Tahun';
    if (completedDays.length >= 30) return 'Pembaca Konsisten';
    if (completedDays.length >= 1) return 'Langkah Pertama';
    return 'Belum Mulai';
  }, [completedDays.length]);

  const filteredPlan = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return PLAN_365;
    return PLAN_365.filter(
      (item) =>
        `hari ${item.day}`.includes(q) ||
        item.reading.toLowerCase().includes(q) ||
        item.dateLabel.toLowerCase().includes(q)
    );
  }, [search]);

  if (!isRegistered) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-400">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">
                CBF DAILY BIBLE
              </h1>
              <p className="text-xs text-slate-400">
                GBI Cilegon • Jadwal 1 Jan – 31 Des 2027
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-300 mb-5">
            Daftarkan nama dan nomor WhatsApp Anda untuk menyimpan progres
            bacaan 365 hari, lencana, dan Ruang Doa.
          </p>

          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Nama Lengkap
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Budi Santoso"
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Nomor WhatsApp
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 pl-9 pr-3.5 py-2.5 text-sm outline-none focus:border-amber-400"
                />
              </div>
            </div>

            {statusMsg && <p className="text-xs text-rose-400">{statusMsg}</p>}

            <button
              type="submit"
              className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold py-2.5 text-sm transition"
            >
              Masuk & Mulai Membaca
            </button>
          </form>

          {!isSupabaseReady && (
            <div className="mt-4 rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-200">
              Catatan: Anda masih bisa mencoba tampilan lokal, namun ganti{' '}
              <code className="text-amber-300">SUPABASE_ANON_KEY</code> di{' '}
              <code className="text-amber-300">src/App.js</code> untuk
              sinkronisasi database.
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-10 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
        <div className="max-w-5xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BookOpen className="w-6 h-6 text-amber-400" />
            <div>
              <h1 className="font-bold text-base leading-tight">
                CBF DAILY BIBLE
              </h1>
              <p className="text-xs text-slate-400">
                {name} ({phone}) • GBI Cilegon
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 px-3 py-1 text-xs text-amber-300">
              <Sparkles className="w-3.5 h-3.5" />
              {badgeLabel}
            </span>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
            >
              <LogOut className="w-3.5 h-3.5" />
              Keluar
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="text-sm font-medium text-slate-200">
              Progres 365 Hari (Kejadian – Wahyu)
            </span>
            <span className="text-sm font-semibold text-amber-400">
              {completedDays.length} / 365 hari ({progressPct}%)
              {loadingSync ? ' • sinkron...' : ''}
            </span>
          </div>
          <div className="w-full h-3 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-amber-400 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </section>

        <div className="flex gap-2 border-b border-slate-800 pb-3">
          <button
            onClick={() => setTab('plan')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium ${
              tab === 'plan'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Calendar className="w-4 h-4" />
            Jadwal 365 Hari
          </button>
          <button
            onClick={() => setTab('prayers')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium ${
              tab === 'prayers'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <HeartHandshake className="w-4 h-4" />
            Ruang Doa ({prayers.length})
          </button>
          <button
            onClick={() => setTab('certificate')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium ${
              tab === 'certificate'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Award className="w-4 h-4" />
            Sertifikat
          </button>
        </div>

        {statusMsg && <p className="text-sm text-amber-300">{statusMsg}</p>}

        {tab === 'plan' && (
          <section className="space-y-4">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari hari atau kitab (misal: Kejadian, Mazmur, Wahyu, hari 10)..."
              className="w-full rounded-xl bg-slate-900 border border-slate-800 px-4 py-2.5 text-sm outline-none focus:border-amber-400"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredPlan.map((item) => {
                const done = completedDays.includes(item.day);
                return (
                  <button
                    key={item.day}
                    onClick={() => toggleDay(item.day)}
                    className={`text-left rounded-xl border p-4 transition ${
                      done
                        ? 'border-emerald-500/50 bg-emerald-950/30'
                        : 'border-slate-800 bg-slate-900 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-semibold text-amber-400">
                        Hari {item.day} • {item.dateLabel}
                      </span>
                      <CheckCircle2
                        className={`w-4 h-4 ${
                          done ? 'text-emerald-400' : 'text-slate-600'
                        }`}
                      />
                    </div>
                    <p className="text-sm font-medium text-slate-100">
                      {item.reading}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {tab === 'prayers' && (
          <section className="space-y-4">
            <form
              onSubmit={handleAddPrayer}
              className="rounded-2xl border border-slate-800 bg-slate-900 p-4 flex flex-col sm:flex-row gap-3"
            >
              <input
                type="text"
                value={prayerText}
                onChange={(e) => setPrayerText(e.target.value)}
                placeholder="Tulis pokok doa untuk jemaat GBI Cilegon..."
                className="flex-1 rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold px-5 py-2.5 text-sm"
              >
                <Send className="w-4 h-4" />
                Kirim Doa
              </button>
            </form>

            <div className="space-y-3">
              {prayers.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-slate-800 bg-slate-900 p-4 flex items-start justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-semibold text-amber-400">
                      {p.user_name}
                    </p>
                    <p className="text-sm text-slate-200 mt-1">{p.content}</p>
                  </div>
                  {p.user_phone === phone && (
                    <button
                      onClick={() => handleDeletePrayer(p.id)}
                      className="text-slate-500 hover:text-rose-400 p-1"
                      title="Hapus doa"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
              {prayers.length === 0 && (
                <p className="text-sm text-slate-400">
                  Belum ada pokok doa yang tampil.
                </p>
              )}
            </div>
          </section>
        )}

        {tab === 'certificate' && (
          <section className="rounded-2xl border-2 border-amber-500/40 bg-slate-900 p-8 text-center space-y-4">
            <Award className="w-12 h-12 text-amber-400 mx-auto" />
            <p className="text-xs uppercase tracking-widest text-amber-300">
              Sertifikat Penghargaan • GBI Cilegon
            </p>
            <h2 className="text-2xl font-bold">{name}</h2>
            <p className="text-sm text-slate-300 max-w-lg mx-auto">
              Telah menyelesaikan{' '}
              <strong>{completedDays.length} dari 365 hari</strong> program
              pembacaan Alkitab <strong>CBF DAILY BIBLE</strong> (Kejadian –
              Wahyu, 2027).
            </p>
            {completedDays.length >= 365 ? (
              <button
                onClick={() => window.print()}
                className="rounded-xl bg-amber-500 text-slate-950 font-semibold px-6 py-2.5 text-sm"
              >
                Cetak / Simpan PDF Sertifikat
              </button>
            ) : (
              <p className="text-xs text-slate-400">
                Tombol cetak aktif otomatis setelah 365/365 hari tercapai.
              </p>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

export default App;

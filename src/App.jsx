import { useEffect, useMemo, useState } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  LayoutDashboard,
  Plus,
  ReceiptText,
  Search,
  Settings,
  Target,
  Trash2,
  WalletCards,
  X,
  Utensils,
  Car,
  ShoppingBag,
  House,
  HeartPulse,
  GraduationCap,
  BriefcaseBusiness,
  Landmark,
  Ellipsis,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth'
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore'
import { auth, db, isFirebaseConfigured } from './firebase'
import './App.css'

const getLocalDateValue = () => {
  const date = new Date()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

const rupiah = (value) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value)

const iconMap = {
  Makanan: Utensils,
  Transportasi: Car,
  Belanja: ShoppingBag,
  Rumah: House,
  Kesehatan: HeartPulse,
  Pendidikan: GraduationCap,
  Gaji: BriefcaseBusiness,
  Freelance: Landmark,
  Lainnya: Ellipsis,
}

function App() {
  const [currentDate, setCurrentDate] = useState(() => new Date())
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [transactions, setTransactions] = useState([])
  const [activePage, setActivePage] = useState('Ringkasan')
  const [showModal, setShowModal] = useState(false)
  const [toast, setToast] = useState('')
  const [period, setPeriod] = useState('Bulan ini')

  useEffect(() => {
    const timer = setInterval(() => setCurrentDate(new Date()), 60_000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      return
    }
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser)
      setAuthLoading(false)
    })
  }, [])

  useEffect(() => {
    if (!user || !db) return
    const transactionsQuery = query(
      collection(db, 'transactions'),
      where('userId', '==', user.uid),
    )
    return onSnapshot(transactionsQuery, (snapshot) => {
      const items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
      items.sort((a, b) => b.date.localeCompare(a.date))
      setTransactions(items)
    }, (error) => {
      console.error('Failed to load transactions:', error)
      setToast(`Gagal memuat transaksi: ${error.message}`)
    })
  }, [user])

  async function logout() {
    await signOut(auth)
    setUser(null)
  }

  async function saveTransaction(form) {
    try {
      await addDoc(collection(db, 'transactions'), {
        ...form,
        amount: Number(form.amount),
        userId: user.uid,
        createdAt: new Date(),
      })
      setShowModal(false)
      setToast('Transaksi berhasil ditambahkan')
      setTimeout(() => setToast(''), 2500)
    } catch (error) {
      console.error('Failed to save transaction:', error)
      setToast(`Transaksi gagal disimpan: ${error.message}`)
    }
  }

  async function deleteTransaction(transaction) {
    const confirmed = window.confirm(
      `Hapus transaksi "${transaction.title}" sebesar ${rupiah(transaction.amount)}?`,
    )
    if (!confirmed) return

    try {
      await deleteDoc(doc(db, 'transactions', transaction.id))
      setToast('Transaksi berhasil dihapus')
      setTimeout(() => setToast(''), 2500)
    } catch (error) {
      console.error('Failed to delete transaction:', error)
      setToast(`Transaksi gagal dihapus: ${error.message}`)
    }
  }

  const summary = useMemo(() => {
    const income = transactions
      .filter((item) => item.type === 'income')
      .reduce((sum, item) => sum + item.amount, 0)
    const expense = transactions
      .filter((item) => item.type === 'expense')
      .reduce((sum, item) => sum + item.amount, 0)
    return { income, expense, balance: income - expense }
  }, [transactions])

  const chartData = useMemo(() => {
    const year = currentDate.getFullYear()
    const currentMonth = currentDate.getMonth()
    const buckets = period === 'Bulan ini'
      ? (() => {
          const monthEnd = new Date(year, currentMonth + 1, 0).getDate()
          const days = [...new Set([1, 5, 10, 15, 20, 25, monthEnd, currentDate.getDate()])]
            .filter((day) => day <= currentDate.getDate())
            .sort((a, b) => a - b)
          return days.map((day) => ({
            name: new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(
              new Date(year, currentMonth, day),
            ),
            through: `${year}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
          }))
        })()
      : Array.from({ length: currentMonth + 1 }, (_, month) => {
          const lastDay = month === currentMonth
            ? currentDate.getDate()
            : new Date(year, month + 1, 0).getDate()
          return {
            name: new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(new Date(year, month, 1)),
            through: `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
          }
        })

    const start = period === 'Bulan ini'
      ? `${year}-${String(currentMonth + 1).padStart(2, '0')}-01`
      : `${year}-01-01`
    return buckets.map((bucket) => {
      const totals = transactions.reduce((sum, transaction) => {
        if (transaction.date < start || transaction.date > bucket.through) return sum
        if (transaction.type === 'income') sum.income += transaction.amount
        if (transaction.type === 'expense') sum.expense += transaction.amount
        return sum
      }, { income: 0, expense: 0 })
      return { name: bucket.name, ...totals }
    })
  }, [currentDate, period, transactions])

  const monthlyExpenses = useMemo(() => {
    const monthPrefix = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-`
    const totals = new Map()
    transactions.forEach((transaction) => {
      if (transaction.type !== 'expense' || !transaction.date.startsWith(monthPrefix)) return
      const category = transaction.category || 'Lainnya'
      totals.set(category, (totals.get(category) || 0) + transaction.amount)
    })
    const total = [...totals.values()].reduce((sum, amount) => sum + amount, 0)
    return {
      total,
      categories: [...totals.entries()]
        .map(([category, amount]) => ({ category, amount, share: total ? (amount / total) * 100 : 0 }))
        .sort((a, b) => b.amount - a.amount),
    }
  }, [currentDate, transactions])

  if (!isFirebaseConfigured) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <p className="panel-kicker">Konfigurasi diperlukan</p>
          <h1>Firebase belum dikonfigurasi</h1>
          <p>Tambahkan Firebase environment variables dan aktifkan Authentication serta Cloud Firestore.</p>
        </div>
      </div>
    )
  }

  if (authLoading) {
    return <div className="auth-page"><div className="auth-card">Memuat...</div></div>
  }

  if (!user) return <AuthScreen />

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><WalletCards size={21} /></div>
          <span>Uangku</span>
        </div>
        <nav>
          {[
            ['Ringkasan', LayoutDashboard],
            ['Transaksi', ReceiptText],
            ['Anggaran', Target],
            ['Pengaturan', Settings],
          ].map(([label, Icon]) => (
            <button
              key={label}
              className={activePage === label ? 'nav-item active' : 'nav-item'}
              onClick={() => setActivePage(label)}
            >
              <Icon size={19} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="profile-avatar">{user?.displayName?.[0] || user?.email?.[0]?.toUpperCase() || 'A'}</div>
          <div className="profile-copy">
            <strong>{user?.displayName || 'Pengguna'}</strong>
            <span>{user?.email || ''}</span>
          </div>
          <button className="icon-button" onClick={logout} title="Keluar">
            <ChevronDown size={17} />
          </button>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <p className="eyebrow">{new Intl.DateTimeFormat('id-ID', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            }).format(currentDate)}</p>
            <h1>{activePage === 'Ringkasan' ? 'Ringkasan keuangan' : activePage}</h1>
          </div>
          <div className="top-actions">
            <button className="search-button"><Search size={18} /><span>Cari transaksi</span></button>
            <button className="add-button" onClick={() => setShowModal(true)}>
              <Plus size={18} /> Tambah transaksi
            </button>
          </div>
        </header>

        {activePage === 'Transaksi' ? (
          <section className="panel transactions-panel full-transactions">
            <div className="panel-header">
              <div>
                <p className="panel-kicker">Semua catatan</p>
                <h2>Transaksi</h2>
              </div>
              <span className="transaction-count">{transactions.length} transaksi</span>
            </div>
            <TransactionList
              transactions={transactions}
              showAll
              onDelete={deleteTransaction}
            />
          </section>
        ) : activePage !== 'Ringkasan' ? (
          <ComingSoon page={activePage} />
        ) : (
          <>
            <section className="stats-grid">
              <StatCard label="Saldo total" value={rupiah(summary.balance)} tone="dark" icon={WalletCards} />
              <StatCard label="Pemasukan" value={rupiah(summary.income)} tone="green" icon={ArrowDownLeft} />
              <StatCard label="Pengeluaran" value={rupiah(summary.expense)} tone="orange" icon={ArrowUpRight} />
            </section>

            <section className="content-grid">
              <div className="panel chart-panel">
                <div className="panel-header">
                  <div>
                    <p className="panel-kicker">Arus kas</p>
                    <h2>Pemasukan & pengeluaran</h2>
                  </div>
                  <button className="period-button" onClick={() => setPeriod(period === 'Bulan ini' ? 'Tahun ini' : 'Bulan ini')}>
                    {period} <ChevronDown size={15} />
                  </button>
                </div>
                <div className="chart-wrap">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 10, right: 5, left: -12, bottom: 0 }}>
                      <defs>
                        <linearGradient id="income" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6d5dfc" stopOpacity={0.18} />
                          <stop offset="95%" stopColor="#6d5dfc" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eceef3" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#9a9dab', fontSize: 12 }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fill: '#9a9dab', fontSize: 12 }} tickFormatter={(v) => `${v / 1000000} jt`} />
                      <Tooltip formatter={(v) => rupiah(v)} />
                      <Area type="monotone" dataKey="income" stroke="#6d5dfc" strokeWidth={3} fill="url(#income)" name="Pemasukan" />
                      <Area type="monotone" dataKey="expense" stroke="#f2a65a" strokeWidth={3} fill="transparent" name="Pengeluaran" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="panel budget-panel">
                <div className="panel-header">
                  <div>
                    <p className="panel-kicker">Bulan ini · {rupiah(monthlyExpenses.total)}</p>
                    <h2>Pengeluaran per kategori</h2>
                  </div>
                  <button className="ghost-button" onClick={() => setActivePage('Transaksi')}>Transaksi</button>
                </div>
                {monthlyExpenses.categories.length ? (
                  <div className="budget-list">
                  {monthlyExpenses.categories.map(({ category, amount, share }, index) => {
                    const Icon = iconMap[category] || Ellipsis
                    const color = ['#6d5dfc', '#f2a65a', '#50bca3', '#e87991', '#4b9ed8'][index % 5]
                    return (
                    <div className="budget-item" key={category}>
                      <div className="category-icon" style={{ background: `${color}18`, color }}>
                        <Icon size={18} />
                      </div>
                      <div className="budget-copy">
                        <div><strong>{category}</strong><span>{rupiah(amount)} <em>· {Math.round(share)}%</em></span></div>
                        <div className="progress"><span style={{ width: `${share}%`, background: color }} /></div>
                      </div>
                    </div>
                    )
                  })}
                  </div>
                ) : <div className="empty-state">Belum ada pengeluaran bulan ini.</div>}
              </div>
            </section>

            <section className="panel transactions-panel">
              <div className="panel-header">
                <div>
                  <p className="panel-kicker">Aktivitas terbaru</p>
                  <h2>Transaksi</h2>
                </div>
                <button className="ghost-button" onClick={() => setActivePage('Transaksi')}>Lihat semua</button>
              </div>
              <TransactionList transactions={transactions} />
            </section>
          </>
        )}
      </main>

      {showModal && <TransactionModal onClose={() => setShowModal(false)} onSave={saveTransaction} />}
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}

function StatCard({ label, value, tone, icon: Icon }) {
  return (
    <article className={`stat-card ${tone}`}>
      <div className="stat-top">
        <span>{label}</span>
        <div className="stat-icon"><Icon size={18} /></div>
      </div>
      <strong>{value}</strong>
    </article>
  )
}

function TransactionList({ transactions, showAll = false, onDelete }) {
  if (!transactions.length) {
    return <div className="empty-state">Belum ada transaksi.</div>
  }
  return (
    <div className="transaction-list">
      {(showAll ? transactions : transactions.slice(0, 5)).map((item) => {
        const Icon = iconMap[item.category] || Ellipsis
        return (
          <div className={onDelete ? 'transaction-row has-actions' : 'transaction-row'} key={item.id}>
            <div className={`category-icon ${item.type}`}>
              <Icon size={18} />
            </div>
            <div className="transaction-name">
              <strong>{item.title}</strong>
              <span>{item.category}</span>
            </div>
            <span className="transaction-date">{new Date(item.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}</span>
            <strong className={item.type === 'income' ? 'amount income' : 'amount'}>
              {item.type === 'income' ? '+' : '-'}{rupiah(item.amount)}
            </strong>
            {onDelete && (
              <button
                className="transaction-action"
                type="button"
                aria-label={`Hapus transaksi ${item.title}`}
                title="Hapus transaksi"
                onClick={() => onDelete(item)}
              >
                <Trash2 size={17} />
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}

function TransactionModal({ onClose, onSave }) {
  const [form, setForm] = useState({
    type: 'expense',
    title: '',
    amount: '',
    category: 'Makanan',
    date: getLocalDateValue(),
  })
  function submit(event) {
    event.preventDefault()
    onSave({ ...form, amount: Number(form.amount) })
  }
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <form className="modal" onSubmit={submit}>
        <div className="modal-header">
          <div><p className="panel-kicker">Catatan baru</p><h2>Tambah transaksi</h2></div>
          <button type="button" className="icon-button" onClick={onClose}><X size={19} /></button>
        </div>
        <div className="type-toggle">
          <button type="button" className={form.type === 'expense' ? 'selected' : ''} onClick={() => setForm({ ...form, type: 'expense' })}>Pengeluaran</button>
          <button type="button" className={form.type === 'income' ? 'selected income' : ''} onClick={() => setForm({ ...form, type: 'income' })}>Pemasukan</button>
        </div>
        <label>Nama transaksi<input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Contoh: Belanja bulanan" /></label>
        <div className="form-row">
          <label>Jumlah<input required min="1" type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="0" /></label>
          <label>Tanggal<input required type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
        </div>
        <label>Kategori<select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
          {(form.type === 'income' ? ['Gaji', 'Freelance', 'Lainnya'] : ['Makanan', 'Transportasi', 'Belanja', 'Rumah', 'Kesehatan', 'Pendidikan']).map((name) => <option key={name}>{name}</option>)}
        </select></label>
        <button className="save-button" type="submit">Simpan transaksi</button>
      </form>
    </div>
  )
}

function ComingSoon({ page }) {
  return (
    <div className="coming-soon panel">
      <div className="coming-icon"><Settings size={28} /></div>
      <h2>{page}</h2>
      <p>Fitur ini sudah disiapkan untuk pengembangan berikutnya.</p>
    </div>
  )
}

function AuthScreen() {
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setError('')
    try {
      if (mode === 'register') {
        const credential = await createUserWithEmailAndPassword(auth, email, password)
        await updateProfile(credential.user, { displayName: name })
      } else {
        await signInWithEmailAndPassword(auth, email, password)
      }
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-brand"><div className="brand-mark"><WalletCards size={21} /></div><span>Uangku</span></div>
      <form className="auth-card" onSubmit={submit}>
        <div className="auth-heading">
          <p className="panel-kicker">Kelola keuanganmu</p>
          <h1>{mode === 'login' ? 'Selamat datang kembali' : 'Buat akun baru'}</h1>
        </div>
        {mode === 'register' && <label>Nama lengkap<input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama kamu" /></label>}
        <label>Email<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" /></label>
        <label>Kata sandi<input required type="password" minLength="6" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Minimal 6 karakter" /></label>
        {error && <p className="auth-error">{error}</p>}
        <button className="save-button" type="submit">{mode === 'login' ? 'Masuk' : 'Daftar'}</button>
        <p className="auth-switch">
          {mode === 'login' ? 'Belum punya akun?' : 'Sudah punya akun?'}
          <button type="button" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
            {mode === 'login' ? 'Daftar sekarang' : 'Masuk'}
          </button>
        </p>
      </form>
    </div>
  )
}

export default App

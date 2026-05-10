import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, onAuthStateChanged, 
  signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut 
} from 'firebase/auth';
import { getFirestore, collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import { 
  ArrowDownCircle, ArrowUpCircle, Plus, Trash2, Edit, X, Wallet, 
  FileText, AlertCircle, Home, PieChart, CreditCard, List, 
  Tags, Landmark, Activity, ArrowRightLeft, CalendarSearch,
  TrendingDown, TrendingUp, Bell, User, ChevronRight, LogOut, Mail, Lock
} from 'lucide-react';

// ============================================================================
// KONFIGURASI DATABASE (FIREBASE)
// ============================================================================
// 👇 GANTI BAGIAN INI DENGAN CONFIG FIREBASE MILIK ANDA SAAT HOSTING 👇
const customFirebaseConfig = {
  apiKey: "AIzaSyD_FtKo3txreEAHaZovmAKjlcM4KjkCPME",
  authDomain: "finansialku-app-c4996.firebaseapp.com",
  projectId: "finansialku-app-c4996",
  storageBucket: "finansialku-app-c4996.firebasestorage.app",
  messagingSenderId: "685017882744",
  appId: "1:685017882744:web:73b7ce76382235b660cd8d",
  measurementId: "G-27DEDQF6CV"
};

// Logika: Gunakan config canvas jika sedang di preview, jika tidak gunakan config custom Anda
const firebaseConfig = typeof __firebase_config !== 'undefined' 
  ? JSON.parse(__firebase_config) 
  : customFirebaseConfig;

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Prefix ID (Biarkan default-app-id jika hosting sendiri)
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';

// ============================================================================
// KATEGORI BAWAAN
// ============================================================================
const defaultIncomeCategories = ['Gaji', 'Bonus', 'Hasil Usaha', 'Investasi', 'Lainnya'];
const defaultExpenseCategories = ['Makanan', 'Transportasi', 'Tagihan & Utilitas', 'Belanja', 'Hiburan', 'Kesehatan', 'Edukasi', 'Lainnya'];

const getLocalYYYYMMDD = (dateObj = new Date()) => {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export default function App() {
  // ---------------------------------------------------------
  // STATE: OTENTIKASI & DATABASE
  // ---------------------------------------------------------
  const [user, setUser] = useState(null);
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  
  // State Form Autentikasi
  const [authMode, setAuthMode] = useState('login'); 
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [isAuthLoading, setIsAuthLoading] = useState(false);

  const [transactions, setTransactions] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [customCategories, setCustomCategories] = useState([]);

  // ---------------------------------------------------------
  // STATE: UI & NAVIGASI
  // ---------------------------------------------------------
  const [activeTab, setActiveTab] = useState('dashboard');
  const [filterRange, setFilterRange] = useState({ start: '', end: '' });
  const [globalToast, setGlobalToast] = useState(''); 
  
  // Modals
  const [isTxFormOpen, setIsTxFormOpen] = useState(false);
  const [isAccountFormOpen, setIsAccountFormOpen] = useState(false);
  const [isCategoryFormOpen, setIsCategoryFormOpen] = useState(false);
  const [isTransferFormOpen, setIsTransferFormOpen] = useState(false);
  
  // Status Edit
  const [isEditingTx, setIsEditingTx] = useState(false);
  const [editTxId, setEditTxId] = useState(null);
  const [isEditingAccount, setIsEditingAccount] = useState(false);
  const [editAccountId, setEditAccountId] = useState(null);
  const [isEditingTransfer, setIsEditingTransfer] = useState(false);
  const [editTransferId, setEditTransferId] = useState(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState({ isOpen: false, id: null, collection: '' });

  // ---------------------------------------------------------
  // STATE: FORM DATA
  // ---------------------------------------------------------
  const [txFormData, setTxFormData] = useState({ type: 'pengeluaran', amount: '', category: defaultExpenseCategories[0], date: getLocalYYYYMMDD(), note: '', accountId: '' });
  const [accountFormData, setAccountFormData] = useState({ name: '', initialBalance: '' });
  const [categoryFormData, setCategoryFormData] = useState({ name: '', type: 'pengeluaran' });
  const [transferFormData, setTransferFormData] = useState({ fromAccountId: '', toAccountId: '', amount: '', date: getLocalYYYYMMDD(), note: 'Transfer Dana' });

  // ============================================================================
  // EFEK & LISTENER DATABASE
  // ============================================================================
  
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
       setUser(currentUser);
       setIsAuthChecking(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (globalToast) {
      const timer = setTimeout(() => setGlobalToast(''), 4000);
      return () => clearTimeout(timer);
    }
  }, [globalToast]);

  useEffect(() => {
    if (!user) return;

    const txRef = collection(db, 'artifacts', appId, 'users', user.uid, 'transactions');
    const accRef = collection(db, 'artifacts', appId, 'users', user.uid, 'accounts');
    const catRef = collection(db, 'artifacts', appId, 'users', user.uid, 'categories');
    
    const unsubTx = onSnapshot(txRef, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      data.sort((a, b) => {
        if (a.date === b.date) return (b.createdAt || 0) - (a.createdAt || 0);
        return new Date(b.date) - new Date(a.date);
      });
      setTransactions(data);
    }, (error) => console.error("Error TX:", error));

    const unsubAcc = onSnapshot(accRef, (snapshot) => setAccounts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))));
    const unsubCat = onSnapshot(catRef, (snapshot) => setCustomCategories(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))));

    return () => { unsubTx(); unsubAcc(); unsubCat(); };
  }, [user]);

  // ============================================================================
  // LOGIKA AUTENTIKASI (LOGIN & DAFTAR)
  // ============================================================================
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    setIsAuthLoading(true);
    try {
      if (authMode === 'login') {
        await signInWithEmailAndPassword(auth, authEmail, authPassword);
      } else {
        await createUserWithEmailAndPassword(auth, authEmail, authPassword);
      }
      setAuthEmail('');
      setAuthPassword('');
    } catch (error) {
      if (error.code === 'auth/email-already-in-use') setAuthError('Email ini sudah terdaftar.');
      else if (error.code === 'auth/invalid-credential') setAuthError('Email atau kata sandi salah.');
      else if (error.code === 'auth/weak-password') setAuthError('Kata sandi terlalu lemah (minimal 6 karakter).');
      else if (error.code === 'auth/operation-not-allowed') setAuthError('Fitur Email/Password belum diaktifkan di Firebase Console Anda.');
      else setAuthError(error.message);
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try { await signOut(auth); setActiveTab('dashboard'); } catch (error) { console.error("Gagal Keluar:", error); }
  };

  // ============================================================================
  // LOGIKA KALKULASI & HELPER
  // ============================================================================

  const formatIDR = (value) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(value);
  const formatDate = (dateStr) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(dateStr));

  const allIncomeCats = [...defaultIncomeCategories, ...customCategories.filter(c => c.type === 'pemasukan').map(c => c.name)];
  const allExpenseCats = [...defaultExpenseCategories, ...customCategories.filter(c => c.type === 'pengeluaran').map(c => c.name)];

  const computedAccounts = useMemo(() => {
    return accounts.map(acc => {
      let currentBalance = Number(acc.initialBalance || 0);
      transactions.forEach(t => {
        if (t.accountId === acc.id) {
          if (t.type === 'pemasukan') currentBalance += Number(t.amount);
          else if (t.type === 'pengeluaran' || t.type === 'transfer') currentBalance -= Number(t.amount);
        }
        if (t.type === 'transfer' && t.toAccountId === acc.id) currentBalance += Number(t.amount);
      });
      return { ...acc, currentBalance };
    });
  }, [accounts, transactions]);

  const summary = useMemo(() => {
    let income = 0; let expense = 0;
    let todayIncome = 0; let todayExpense = 0;
    const todayStr = getLocalYYYYMMDD(new Date());

    transactions.forEach(t => {
      if (t.type === 'pemasukan') { income += Number(t.amount); if (t.date === todayStr) todayIncome += Number(t.amount); } 
      else if (t.type === 'pengeluaran') { expense += Number(t.amount); if (t.date === todayStr) todayExpense += Number(t.amount); }
    });
    const initialBalancesSum = accounts.reduce((sum, acc) => sum + Number(acc.initialBalance || 0), 0);
    return { income, expense, balance: initialBalancesSum + income - expense, todayIncome, todayExpense };
  }, [transactions, accounts]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter(t => {
      if (filterRange.start && t.date < filterRange.start) return false;
      if (filterRange.end && t.date > filterRange.end) return false;
      return true;
    });
  }, [transactions, filterRange]);

  const expenseStats = useMemo(() => {
    const stats = {}; let total = 0;
    filteredTransactions.filter(t => t.type === 'pengeluaran').forEach(t => { stats[t.category] = (stats[t.category] || 0) + Number(t.amount); total += Number(t.amount); });
    return Object.entries(stats).map(([name, amount]) => ({ name, amount, percentage: total > 0 ? (amount / total) * 100 : 0 })).sort((a, b) => b.amount - a.amount);
  }, [filteredTransactions]);

  const incomeStats = useMemo(() => {
    const stats = {}; let total = 0;
    filteredTransactions.filter(t => t.type === 'pemasukan').forEach(t => { stats[t.category] = (stats[t.category] || 0) + Number(t.amount); total += Number(t.amount); });
    return Object.entries(stats).map(([name, amount]) => ({ name, amount, percentage: total > 0 ? (amount / total) * 100 : 0 })).sort((a, b) => b.amount - a.amount);
  }, [filteredTransactions]);

  const setPresetFilter = (type) => {
    const today = new Date(); const todayStr = getLocalYYYYMMDD(today);
    if (type === 'today') setFilterRange({ start: todayStr, end: todayStr });
    else if (type === 'lastMonth') { const lastMonth = new Date(today); lastMonth.setMonth(lastMonth.getMonth() - 1); setFilterRange({ start: getLocalYYYYMMDD(lastMonth), end: todayStr }); } 
    else setFilterRange({ start: '', end: '' });
  };

  // ============================================================================
  // HANDLERS (SUBMIT & DELETE)
  // ============================================================================

  const handleTxSubmit = async (e) => {
    e.preventDefault();
    if (!user) return;
    if (!txFormData.accountId) { setFormError("Silakan pilih akun sumber dana terlebih dahulu!"); return; }
    setIsSubmitting(true); setFormError('');
    try {
      const dataToSave = { ...txFormData, amount: Number(txFormData.amount) };
      if (isEditingTx) await updateDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'transactions', editTxId), dataToSave);
      else await addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'transactions'), { ...dataToSave, createdAt: Date.now() });
      setIsTxFormOpen(false);
    } catch (error) { setFormError("Gagal menyimpan transaksi."); } finally { setIsSubmitting(false); }
  };

  const handleTransferSubmit = async (e) => {
    e.preventDefault();
    if (!user) return;
    if (transferFormData.fromAccountId === transferFormData.toAccountId) { setFormError("Akun asal dan akun tujuan tidak boleh sama!"); return; }
    setIsSubmitting(true); setFormError('');
    try {
      const dataToSave = { type: 'transfer', accountId: transferFormData.fromAccountId, toAccountId: transferFormData.toAccountId, amount: Number(transferFormData.amount), date: transferFormData.date, note: transferFormData.note };
      if (isEditingTransfer) await updateDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'transactions', editTransferId), dataToSave);
      else await addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'transactions'), { ...dataToSave, createdAt: Date.now() });
      setIsTransferFormOpen(false);
    } catch (error) { setFormError("Gagal memproses transfer."); } finally { setIsSubmitting(false); }
  };

  const handleAccountSubmit = async (e) => {
    e.preventDefault();
    if (!user) return;
    setIsSubmitting(true); setFormError('');
    try {
      const accData = { name: accountFormData.name, initialBalance: Number(accountFormData.initialBalance) };
      if (isEditingAccount) await updateDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'accounts', editAccountId), accData);
      else await addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'accounts'), { ...accData, createdAt: Date.now() });
      setIsAccountFormOpen(false);
    } catch (error) { setFormError("Gagal menyimpan akun."); } finally { setIsSubmitting(false); }
  };

  const handleCategorySubmit = async (e) => {
    e.preventDefault();
    if (!user) return;
    setIsSubmitting(true); setFormError('');
    try {
      await addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'categories'), { name: categoryFormData.name, type: categoryFormData.type, createdAt: Date.now() });
      setIsCategoryFormOpen(false); setCategoryFormData({ name: '', type: 'pengeluaran' });
    } catch (error) { setFormError("Gagal menambah kategori."); } finally { setIsSubmitting(false); }
  };

  const handleDelete = async () => {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, confirmDelete.collection, confirmDelete.id));
      setConfirmDelete({ isOpen: false, id: null, collection: '' });
      setGlobalToast("Data berhasil dihapus.");
    } catch (error) { console.error("Gagal menghapus:", error); }
  };

  // Helper Buka Form
  const openTxForm = (t = null) => {
    setFormError('');
    if (computedAccounts.length === 0) { setGlobalToast("Buat Akun/Dompet terlebih dahulu untuk mencatat transaksi."); setActiveTab('accounts'); return; }
    if (t) { setTxFormData({ type: t.type, amount: t.amount, category: t.category, date: t.date, note: t.note, accountId: t.accountId || '' }); setIsEditingTx(true); setEditTxId(t.id); } 
    else { setTxFormData({ type: 'pengeluaran', amount: '', category: allExpenseCats[0], date: getLocalYYYYMMDD(), note: '', accountId: computedAccounts[0]?.id || '' }); setIsEditingTx(false); setEditTxId(null); }
    setIsTxFormOpen(true);
  };

  const openAccountForm = (acc = null) => {
    setFormError('');
    if (acc) { setAccountFormData({ name: acc.name, initialBalance: acc.initialBalance }); setIsEditingAccount(true); setEditAccountId(acc.id); } 
    else { setAccountFormData({ name: '', initialBalance: '' }); setIsEditingAccount(false); setEditAccountId(null); }
    setIsAccountFormOpen(true);
  };

  const openTransferForm = (t = null) => {
    setFormError('');
    if (computedAccounts.length < 2) { setGlobalToast("Minimal butuh 2 akun untuk transfer."); return; }
    if (t) { setTransferFormData({ fromAccountId: t.accountId, toAccountId: t.toAccountId, amount: t.amount, date: t.date, note: t.note }); setIsEditingTransfer(true); setEditTransferId(t.id); } 
    else { setTransferFormData({ fromAccountId: computedAccounts[0]?.id, toAccountId: computedAccounts[1]?.id, amount: '', date: getLocalYYYYMMDD(), note: 'Transfer Dana' }); setIsEditingTransfer(false); setEditTransferId(null); }
    setIsTransferFormOpen(true);
  };

  // ============================================================================
  // RENDER PENGALIHAN (LOADING & AUTENTIKASI)
  // ============================================================================
  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-[#F4F7F9] flex flex-col items-center justify-center">
        <div className="relative flex items-center justify-center">
           <div className="absolute inset-0 bg-emerald-500 blur-xl opacity-20 rounded-full animate-pulse"></div>
           <div className="animate-spin rounded-full h-14 w-14 border-4 border-emerald-100 border-t-emerald-600 relative z-10"></div>
        </div>
      </div>
    );
  }

  // TAMPILAN HALAMAN LOGIN/DAFTAR
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col justify-center items-center p-5 selection:bg-emerald-500/30 relative overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-emerald-500/20 rounded-full blur-[100px] pointer-events-none"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-96 h-96 bg-teal-500/20 rounded-full blur-[100px] pointer-events-none"></div>
        
        <div className="w-full max-w-md bg-white/10 backdrop-blur-2xl p-8 rounded-[2.5rem] border border-white/10 shadow-2xl relative z-10 animate-in fade-in zoom-in-95 duration-500">
           <div className="flex justify-center mb-6">
             <div className="bg-gradient-to-tr from-emerald-500 to-teal-400 p-4 rounded-3xl shadow-lg shadow-emerald-500/30">
               <Activity size={36} className="text-white" strokeWidth={2.5}/>
             </div>
           </div>
           <h1 className="text-3xl font-black text-white text-center tracking-tight mb-2">FinansialKu</h1>
           <p className="text-slate-400 text-center text-sm font-medium mb-8">
             {authMode === 'login' ? 'Masuk untuk mengelola keuanganmu.' : 'Buat akun untuk memulai.'}
           </p>

           <form onSubmit={handleAuthSubmit} className="flex flex-col gap-4">
              {authError && (
                <div className="bg-rose-500/10 border border-rose-500/20 p-3 rounded-2xl flex items-start gap-2 text-rose-400 text-xs font-bold">
                  <AlertCircle size={16} className="shrink-0" /> <p>{authError}</p>
                </div>
              )}
              
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                <input type="email" required value={authEmail} onChange={(e) => setAuthEmail(e.target.value)}
                  className="w-full bg-slate-800/50 border border-slate-700/50 text-white rounded-2xl py-4 pl-12 pr-4 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all placeholder:text-slate-500 font-medium"
                  placeholder="Alamat Email"
                />
              </div>

              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                <input type="password" required value={authPassword} onChange={(e) => setAuthPassword(e.target.value)}
                  className="w-full bg-slate-800/50 border border-slate-700/50 text-white rounded-2xl py-4 pl-12 pr-4 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all placeholder:text-slate-500 font-medium"
                  placeholder="Kata Sandi"
                />
              </div>

              <button type="submit" disabled={isAuthLoading} className="mt-4 w-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-extrabold py-4 rounded-2xl hover:scale-[1.02] active:scale-95 transition-all shadow-lg shadow-emerald-500/25 flex justify-center items-center">
                 {isAuthLoading ? <span className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full"></span> : (authMode === 'login' ? 'Masuk Sekarang' : 'Daftar Akun')}
              </button>
           </form>

           <div className="mt-8 text-center">
             <button onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setAuthError(''); }} className="text-sm text-slate-400 hover:text-white font-medium transition-colors">
               {authMode === 'login' ? 'Belum punya akun? ' : 'Sudah punya akun? '}
               <span className="text-emerald-400 font-bold underline decoration-emerald-500/30 underline-offset-4">{authMode === 'login' ? 'Daftar Gratis' : 'Masuk Saja'}</span>
             </button>
           </div>
           
           <div className="mt-6 text-[10px] text-slate-500 text-center px-4">
              Penting: Saat di-hosting, pastikan Anda telah memasukkan Konfigurasi Firebase Anda sendiri di file <code>App.jsx</code>.
           </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // RENDER APLIKASI UTAMA (DASHBOARD)
  // ============================================================================

  const TransactionItem = ({ t }) => {
    const isIncome = t.type === 'pemasukan';
    const isTransfer = t.type === 'transfer';
    const accName = computedAccounts.find(a => a.id === t.accountId)?.name || 'Akun Dihapus';
    const toAccName = isTransfer ? (computedAccounts.find(a => a.id === t.toAccountId)?.name || 'Akun Dihapus') : '';

    return (
      <div className="group relative flex items-center justify-between p-4 sm:p-5 bg-white rounded-3xl border border-slate-100/80 shadow-[0_2px_10px_rgb(0,0,0,0.02)] hover:shadow-[0_8px_30px_rgb(0,0,0,0.06)] hover:border-slate-200 hover:-translate-y-0.5 transition-all duration-300 gap-4 mb-3 overflow-hidden">
        <div className={`absolute left-0 top-0 bottom-0 w-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-300 ${isIncome ? 'bg-emerald-500' : isTransfer ? 'bg-blue-500' : 'bg-rose-500'}`}></div>
        <div className="flex items-center gap-4 overflow-hidden z-10 w-full">
          <div className={`p-3.5 rounded-[1.25rem] shrink-0 shadow-sm ${isIncome ? 'bg-emerald-50 text-emerald-600' : isTransfer ? 'bg-blue-50 text-blue-600' : 'bg-rose-50 text-rose-600'}`}>
             {isIncome ? <ArrowDownCircle size={24} strokeWidth={2.5} /> : isTransfer ? <ArrowRightLeft size={24} strokeWidth={2.5} /> : <ArrowUpCircle size={24} strokeWidth={2.5} />}
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="font-extrabold text-slate-800 text-base truncate mb-0.5">{isTransfer ? 'Transfer Saldo' : t.category}</h4>
            <div className="flex items-center gap-2 text-xs text-slate-500">
               <span className="flex items-center gap-1 bg-slate-100/80 px-2 py-0.5 rounded-md text-slate-600 font-bold truncate max-w-[120px]"><Wallet size={12}/> {isTransfer ? `${accName} → ${toAccName}` : accName}</span>
               <span className="truncate text-slate-400 font-medium">{t.note}</span>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0 ml-2 group-hover:pr-20 transition-all duration-300">
            <span className={`font-black text-base sm:text-lg tracking-tight ${isIncome ? 'text-emerald-600' : isTransfer ? 'text-blue-600' : 'text-slate-800'}`}>
              {isIncome ? '+' : isTransfer ? '' : '-'}{formatIDR(t.amount)}
            </span>
            <span className="text-[11px] font-bold text-slate-400 bg-slate-50 px-2 py-0.5 rounded-full">{formatDate(t.date)}</span>
          </div>
        </div>
        <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-1.5 opacity-0 translate-x-4 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300 bg-white/90 backdrop-blur-sm pl-4 py-2 z-20">
           <button onClick={() => isTransfer ? openTransferForm(t) : openTxForm(t)} className="p-2.5 bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white rounded-xl transition-colors shadow-sm"><Edit size={16} strokeWidth={2.5}/></button>
           <button onClick={() => setConfirmDelete({ isOpen: true, id: t.id, collection: 'transactions' })} className="p-2.5 bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white rounded-xl transition-colors shadow-sm"><Trash2 size={16} strokeWidth={2.5}/></button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F4F7F9] text-slate-900 pb-32 font-sans flex flex-col selection:bg-emerald-200 relative">
      
      {globalToast && (
        <div className="fixed top-8 left-1/2 -translate-x-1/2 bg-slate-900 text-white px-6 py-3.5 rounded-2xl shadow-2xl z-[100] flex items-center gap-3 animate-in slide-in-from-top-10 fade-in duration-300 border border-slate-700">
          <AlertCircle size={20} className="text-emerald-400" />
          <span className="text-sm font-bold tracking-wide">{globalToast}</span>
          <button onClick={() => setGlobalToast('')} className="ml-2 text-slate-400 hover:text-white transition-colors"><X size={18} strokeWidth={2.5}/></button>
        </div>
      )}

      <div className="max-w-xl mx-auto w-full p-5 flex-1 relative z-10">
        
        {/* ==================== HEADER UNIVERSAL ==================== */}
        <div className="flex items-center justify-between mb-8 pt-2">
           <div className="flex items-center gap-4">
             <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center overflow-hidden shadow-[0_2px_10px_rgb(0,0,0,0.05)] border border-emerald-200 text-emerald-700 font-black text-xl uppercase">
               {user.email ? user.email.charAt(0) : <User size={24}/>}
             </div>
             <div>
               <p className="text-[11px] text-slate-500 font-black tracking-widest mb-0.5 truncate max-w-[150px]">{user.email || 'Pengguna'}</p>
               <h1 className="text-2xl font-extrabold text-slate-800 tracking-tight leading-none">FinansialKu.</h1>
             </div>
           </div>
           <button onClick={handleLogout} className="relative p-3 bg-white rounded-full shadow-[0_2px_10px_rgb(0,0,0,0.05)] border border-slate-100 text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors active:scale-95 group">
              <LogOut size={20} className="group-hover:-translate-x-0.5 transition-transform" />
           </button>
        </div>

        {/* ==================== TAB: DASHBOARD ==================== */}
        {activeTab === 'dashboard' && (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
            <div className="relative bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 rounded-[2.5rem] p-8 text-white shadow-2xl shadow-slate-900/20 mb-10 overflow-hidden">
              <div className="absolute -top-24 -right-10 w-56 h-56 bg-emerald-500/20 rounded-full blur-3xl"></div>
              <div className="absolute -bottom-24 -left-10 w-56 h-56 bg-blue-500/20 rounded-full blur-3xl"></div>

              <div className="relative z-10">
                <p className="text-slate-400 text-sm font-semibold mb-1">Total Kekayaan Aktif</p>
                <h2 className="text-4xl sm:text-5xl font-black tracking-tighter mb-8">{formatIDR(summary.balance)}</h2>

                <div className="flex items-center justify-between bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl p-4 sm:p-5">
                   <div className="flex items-center gap-3">
                     <div className="bg-emerald-500/20 p-2 sm:p-2.5 rounded-xl"><TrendingDown size={20} className="text-emerald-400" /></div>
                     <div>
                       <span className="text-[10px] sm:text-xs text-slate-400 font-bold uppercase tracking-wider block mb-0.5">Pemasukan (Hari Ini)</span>
                       <p className="text-sm sm:text-base font-bold text-slate-100">{formatIDR(summary.todayIncome)}</p>
                     </div>
                   </div>
                   <div className="w-px h-10 bg-white/10"></div>
                   <div className="flex items-center gap-3">
                     <div className="bg-rose-500/20 p-2 sm:p-2.5 rounded-xl"><TrendingUp size={20} className="text-rose-400" /></div>
                     <div>
                       <span className="text-[10px] sm:text-xs text-slate-400 font-bold uppercase tracking-wider block mb-0.5">Pengeluaran (Hari Ini)</span>
                       <p className="text-sm sm:text-base font-bold text-slate-100">{formatIDR(summary.todayExpense)}</p>
                     </div>
                   </div>
                </div>
              </div>
            </div>

            <div className="flex justify-between items-center mb-5">
              <h2 className="text-lg font-extrabold text-slate-800">Transaksi Terakhir</h2>
              <button onClick={() => setActiveTab('history')} className="text-emerald-600 text-xs font-bold bg-emerald-50 px-3.5 py-1.5 rounded-full hover:bg-emerald-100 transition-colors flex items-center gap-1">
                Lihat Semua <ChevronRight size={14} />
              </button>
            </div>
            
            {transactions.length === 0 ? (
              <div className="text-center py-12 px-4 bg-white rounded-3xl border border-slate-100 shadow-sm border-dashed">
                <div className="bg-slate-50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-300"><FileText size={32} /></div>
                <h3 className="text-lg font-bold text-slate-800 mb-1">Belum Ada Transaksi</h3>
                <p className="text-slate-400 text-sm">Mulai atur keuanganmu hari ini.</p>
              </div>
            ) : (
              transactions.slice(0, 5).map(t => <TransactionItem key={t.id} t={t} />)
            )}
          </div>
        )}

        {/* ==================== TAB: RIWAYAT ==================== */}
        {activeTab === 'history' && (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
            <h2 className="text-2xl font-extrabold text-slate-800 mb-6">Riwayat Lengkap</h2>
            
            <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-[0_4px_20px_rgb(0,0,0,0.03)] mb-6">
               <div className="flex flex-col sm:flex-row gap-3 mb-4">
                 <div className="flex-1">
                   <label className="text-[10px] font-black text-slate-400 block mb-1.5 uppercase tracking-widest">Mulai Tanggal</label>
                   <input type="date" value={filterRange.start} onChange={(e) => setFilterRange({...filterRange, start: e.target.value})} className="w-full text-sm font-bold text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-100 outline-none focus:ring-2 focus:ring-emerald-500 transition-all cursor-pointer" />
                 </div>
                 <div className="flex-1">
                   <label className="text-[10px] font-black text-slate-400 block mb-1.5 uppercase tracking-widest">Sampai Tanggal</label>
                   <input type="date" value={filterRange.end} onChange={(e) => setFilterRange({...filterRange, end: e.target.value})} className="w-full text-sm font-bold text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-100 outline-none focus:ring-2 focus:ring-emerald-500 transition-all cursor-pointer" />
                 </div>
               </div>
               <div className="flex flex-wrap gap-2">
                 <button onClick={() => setPresetFilter('today')} className="text-[11px] font-bold px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 active:scale-95 transition-all">Hari Ini</button>
                 <button onClick={() => setPresetFilter('lastMonth')} className="text-[11px] font-bold px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 active:scale-95 transition-all">1 Bulan Terakhir</button>
                 <button onClick={() => setPresetFilter('all')} className="text-[11px] font-bold px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-600 active:scale-95 transition-all">Tampilkan Semua</button>
               </div>
            </div>

            {filteredTransactions.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-3xl border border-slate-100 border-dashed">
                <FileText className="mx-auto text-slate-300 mb-3" size={40} />
                <p className="text-slate-500 font-medium">Tidak ada transaksi pada periode ini.</p>
              </div>
            ) : (<div className="flex flex-col gap-1">{filteredTransactions.map(t => <TransactionItem key={t.id} t={t} />)}</div>)}
          </div>
        )}

        {/* ==================== TAB: STATISTIK ==================== */}
        {activeTab === 'stats' && (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
            <h2 className="text-2xl font-extrabold text-slate-800 mb-6">Analisis Keuangan</h2>
            
            <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-[0_4px_20px_rgb(0,0,0,0.03)] mb-8">
               <div className="flex flex-col sm:flex-row gap-3 mb-4">
                 <div className="flex-1">
                   <label className="text-[10px] font-black text-slate-400 block mb-1.5 uppercase tracking-widest">Mulai Tanggal</label>
                   <input type="date" value={filterRange.start} onChange={(e) => setFilterRange({...filterRange, start: e.target.value})} className="w-full text-sm font-bold text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-100 outline-none focus:ring-2 focus:ring-emerald-500 transition-all cursor-pointer" />
                 </div>
                 <div className="flex-1">
                   <label className="text-[10px] font-black text-slate-400 block mb-1.5 uppercase tracking-widest">Sampai Tanggal</label>
                   <input type="date" value={filterRange.end} onChange={(e) => setFilterRange({...filterRange, end: e.target.value})} className="w-full text-sm font-bold text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-100 outline-none focus:ring-2 focus:ring-emerald-500 transition-all cursor-pointer" />
                 </div>
               </div>
               <div className="flex flex-wrap gap-2">
                 <button onClick={() => setPresetFilter('today')} className="text-[11px] font-bold px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 active:scale-95 transition-all">Hari Ini</button>
                 <button onClick={() => setPresetFilter('lastMonth')} className="text-[11px] font-bold px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 active:scale-95 transition-all">1 Bulan Terakhir</button>
                 <button onClick={() => setPresetFilter('all')} className="text-[11px] font-bold px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-600 active:scale-95 transition-all">Tampilkan Semua</button>
               </div>
            </div>

            <div className="mb-8">
              <div className="flex items-center justify-between mb-4">
                 <h3 className="text-sm font-black uppercase tracking-widest text-rose-600 flex items-center gap-2"><ArrowUpCircle size={18} strokeWidth={2.5}/> Pengeluaran</h3>
              </div>
              <div className="bg-white p-6 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100">
                {expenseStats.length === 0 ? (<p className="text-center text-slate-400 py-6 text-sm font-medium">Data pengeluaran kosong.</p>) : (
                  expenseStats.map((stat, idx) => (
                    <div key={stat.name} className={`mb-5 ${idx === expenseStats.length - 1 ? 'mb-0' : ''}`}>
                      <div className="flex justify-between text-sm mb-2 items-end">
                        <span className="font-extrabold text-slate-700">{stat.name}</span>
                        <div className="text-right">
                          <span className="font-bold text-rose-600 block leading-none">{formatIDR(stat.amount)}</span>
                          <span className="text-[11px] text-slate-400 font-bold">{stat.percentage.toFixed(1)}%</span>
                        </div>
                      </div>
                      <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-rose-400 to-rose-600 rounded-full relative" style={{ width: `${stat.percentage}%` }}><div className="absolute inset-0 bg-white/20"></div></div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-4">
                 <h3 className="text-sm font-black uppercase tracking-widest text-emerald-600 flex items-center gap-2"><ArrowDownCircle size={18} strokeWidth={2.5}/> Pemasukan</h3>
              </div>
              <div className="bg-white p-6 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100">
                {incomeStats.length === 0 ? (<p className="text-center text-slate-400 py-6 text-sm font-medium">Data pemasukan kosong.</p>) : (
                  incomeStats.map((stat, idx) => (
                    <div key={stat.name} className={`mb-5 ${idx === incomeStats.length - 1 ? 'mb-0' : ''}`}>
                      <div className="flex justify-between text-sm mb-2 items-end">
                        <span className="font-extrabold text-slate-700">{stat.name}</span>
                        <div className="text-right">
                          <span className="font-bold text-emerald-600 block leading-none">{formatIDR(stat.amount)}</span>
                          <span className="text-[11px] text-slate-400 font-bold">{stat.percentage.toFixed(1)}%</span>
                        </div>
                      </div>
                      <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-emerald-400 to-emerald-600 rounded-full relative" style={{ width: `${stat.percentage}%` }}><div className="absolute inset-0 bg-white/20"></div></div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB: AKUN & KATEGORI ==================== */}
        {activeTab === 'accounts' && (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-500 flex flex-col gap-10">
            <div>
              <div className="flex justify-between items-center mb-5">
                <h2 className="text-xl font-extrabold text-slate-800">Dompet & Bank</h2>
                <div className="flex gap-2">
                  <button onClick={() => openTransferForm()} className="flex items-center gap-1 text-xs bg-blue-50 text-blue-700 hover:bg-blue-100 px-3.5 py-2 rounded-xl font-bold transition-all shadow-sm"><ArrowRightLeft size={16} strokeWidth={2.5}/> Transfer</button>
                  <button onClick={() => openAccountForm()} className="flex items-center gap-1 text-xs bg-slate-800 hover:bg-slate-700 text-white px-3.5 py-2 rounded-xl font-bold transition-all shadow-md"><Plus size={16} strokeWidth={2.5}/> Tambah</button>
                </div>
              </div>

              {computedAccounts.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-3xl border border-slate-200 border-dashed text-slate-400 font-medium">Belum ada akun yang ditambahkan.</div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {computedAccounts.map((acc, i) => (
                    <div key={acc.id} className="bg-white p-6 rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 relative overflow-hidden group hover:border-emerald-200 transition-colors">
                      <div className={`absolute -right-6 -bottom-6 p-6 rounded-full ${i%2===0 ? 'bg-emerald-50 text-emerald-100' : 'bg-blue-50 text-blue-100'}`}><Landmark size={80} strokeWidth={1} /></div>
                      <div className="relative z-10">
                        <h4 className="text-slate-400 font-black text-[10px] uppercase tracking-widest mb-1.5">{acc.name}</h4>
                        <p className="text-2xl font-black text-slate-800 tracking-tight">{formatIDR(acc.currentBalance)}</p>
                      </div>
                      <div className="absolute top-4 right-4 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity bg-white/80 backdrop-blur-sm rounded-lg p-1">
                        <button onClick={() => openAccountForm(acc)} className="text-slate-400 hover:text-blue-500 p-2 rounded-md"><Edit size={16} strokeWidth={2.5}/></button>
                        <button onClick={() => setConfirmDelete({ isOpen: true, id: acc.id, collection: 'accounts' })} className="text-slate-400 hover:text-rose-500 p-2 rounded-md"><Trash2 size={16} strokeWidth={2.5}/></button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="flex justify-between items-center mb-5">
                <h2 className="text-xl font-extrabold text-slate-800">Kategori Khusus</h2>
                <button onClick={() => setIsCategoryFormOpen(true)} className="flex items-center gap-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-3.5 py-2 rounded-xl font-bold transition-colors"><Plus size={16} strokeWidth={2.5}/> Tambah</button>
              </div>

              {customCategories.length === 0 ? (
                <div className="text-center py-8 bg-white rounded-3xl border border-slate-100 border-dashed text-slate-400 text-sm font-medium">Anda belum membuat kategori sendiri.</div>
              ) : (
                <div className="flex flex-wrap gap-2.5">
                  {customCategories.map(cat => (
                    <div key={cat.id} className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-bold shadow-sm ${cat.type === 'pemasukan' ? 'bg-emerald-50/50 border-emerald-100 text-emerald-700' : 'bg-rose-50/50 border-rose-100 text-rose-700'}`}>
                       <Tags size={16} strokeWidth={2.5}/> {cat.name}
                       <button onClick={() => setConfirmDelete({ isOpen: true, id: cat.id, collection: 'categories' })} className="ml-2 text-slate-300 hover:text-rose-500 transition-colors"><X size={16} strokeWidth={3}/></button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

      </div>

      {/* ============================================================================ */}
      {/* BOTTOM NAVIGATION */}
      {/* ============================================================================ */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 w-[calc(100%-2.5rem)] max-w-sm bg-white/95 backdrop-blur-xl border border-slate-100 rounded-[2rem] shadow-[0_20px_40px_-10px_rgb(0,0,0,0.1)] z-40 px-2 py-2.5 flex justify-between items-center">
         <button onClick={() => setActiveTab('dashboard')} className={`flex flex-col items-center gap-1 w-[20%] transition-colors ${activeTab === 'dashboard' ? 'text-emerald-600' : 'text-slate-400 hover:text-slate-600'}`}>
            <Home size={22} strokeWidth={activeTab === 'dashboard' ? 2.5 : 2} className={activeTab === 'dashboard' ? 'fill-emerald-50' : ''}/>
            <span className="text-[9px] font-black uppercase tracking-wider">Home</span>
         </button>
         <button onClick={() => setActiveTab('history')} className={`flex flex-col items-center gap-1 w-[20%] transition-colors ${activeTab === 'history' ? 'text-emerald-600' : 'text-slate-400 hover:text-slate-600'}`}>
            <List size={22} strokeWidth={activeTab === 'history' ? 2.5 : 2}/>
            <span className="text-[9px] font-black uppercase tracking-wider">Riwayat</span>
         </button>
         <div className="w-[20%] flex justify-center">
            <button onClick={() => openTxForm()} className="absolute -top-6 w-14 h-14 bg-gradient-to-tr from-emerald-600 to-teal-500 rounded-full flex items-center justify-center text-white shadow-[0_10px_20px_rgb(16,185,129,0.3)] border-4 border-[#F4F7F9] hover:scale-105 active:scale-95 transition-all">
               <Plus size={26} strokeWidth={3}/>
            </button>
         </div>
         <button onClick={() => setActiveTab('stats')} className={`flex flex-col items-center gap-1 w-[20%] transition-colors ${activeTab === 'stats' ? 'text-emerald-600' : 'text-slate-400 hover:text-slate-600'}`}>
            <PieChart size={22} strokeWidth={activeTab === 'stats' ? 2.5 : 2} className={activeTab === 'stats' ? 'fill-emerald-50' : ''}/>
            <span className="text-[9px] font-black uppercase tracking-wider">Statistik</span>
         </button>
         <button onClick={() => setActiveTab('accounts')} className={`flex flex-col items-center gap-1 w-[20%] transition-colors ${activeTab === 'accounts' ? 'text-emerald-600' : 'text-slate-400 hover:text-slate-600'}`}>
            <CreditCard size={22} strokeWidth={activeTab === 'accounts' ? 2.5 : 2} className={activeTab === 'accounts' ? 'fill-emerald-50' : ''}/>
            <span className="text-[9px] font-black uppercase tracking-wider">Akun</span>
         </button>
      </div>

      {/* ============================================================================ */}
      {/* MODAL: FORM TRANSAKSI REGULER */}
      {/* ============================================================================ */}
      {isTxFormOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-end sm:items-center justify-center sm:p-4 backdrop-blur-sm transition-opacity">
          <div className="bg-white rounded-t-[2.5rem] sm:rounded-[2.5rem] w-full max-w-md shadow-[0_-20px_60px_rgba(0,0,0,0.1)] overflow-hidden animate-in slide-in-from-bottom-full sm:slide-in-from-bottom-0 duration-300 max-h-[95vh] overflow-y-auto pb-safe">
             <div className="w-12 h-1.5 bg-slate-200 rounded-full mx-auto mt-4 mb-2 sm:hidden"></div>
             <div className="sticky top-0 px-8 py-4 flex justify-between items-center bg-white/90 backdrop-blur-md z-10 border-b border-slate-100">
                <h3 className="text-xl font-extrabold text-slate-800">{isEditingTx ? 'Edit Transaksi' : 'Catat Transaksi'}</h3>
                <button onClick={() => setIsTxFormOpen(false)} className="bg-slate-100 hover:bg-slate-200 text-slate-500 p-2 rounded-full transition-colors active:scale-95"><X size={20} strokeWidth={2.5}/></button>
             </div>
             
             <form onSubmit={handleTxSubmit} className="p-8 flex flex-col gap-6">
                {formError && (<div className="bg-rose-50 text-rose-600 text-xs font-bold p-3 rounded-xl flex items-center gap-2"><AlertCircle size={16}/> {formError}</div>)}
                
                <div className="flex p-1.5 bg-slate-100/80 rounded-2xl gap-1">
                   <button type="button" className={`flex-1 py-3 rounded-xl text-sm font-bold transition-all duration-300 ${txFormData.type === 'pengeluaran' ? 'bg-white text-rose-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`} onClick={() => setTxFormData({...txFormData, type: 'pengeluaran', category: allExpenseCats[0]})}>Pengeluaran</button>
                   <button type="button" className={`flex-1 py-3 rounded-xl text-sm font-bold transition-all duration-300 ${txFormData.type === 'pemasukan' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`} onClick={() => setTxFormData({...txFormData, type: 'pemasukan', category: allIncomeCats[0]})}>Pemasukan</button>
                </div>
                <div>
                   <label className="block text-[11px] font-black text-slate-400 mb-2 uppercase tracking-wider">Sumber Dana</label>
                   <select required value={txFormData.accountId} onChange={(e) => setTxFormData({...txFormData, accountId: e.target.value})} className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:ring-2 focus:ring-emerald-500 outline-none text-sm font-bold text-slate-700 transition-all cursor-pointer appearance-none">
                     <option value="" disabled>-- Pilih Akun --</option>
                     {computedAccounts.map(acc => (<option key={acc.id} value={acc.id}>{acc.name} (Saldo: {formatIDR(acc.currentBalance)})</option>))}
                   </select>
                </div>
                <div>
                   <label className="block text-[11px] font-black text-slate-400 mb-2 uppercase tracking-wider">Jumlah (Rp)</label>
                   <div className="relative">
                     <span className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400 font-bold">Rp</span>
                     <input type="number" required min="1" value={txFormData.amount} onChange={(e) => setTxFormData({...txFormData, amount: e.target.value})} className="w-full pl-14 pr-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:ring-2 focus:ring-emerald-500 outline-none text-2xl font-black text-slate-800 transition-all" placeholder="0" />
                   </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                     <label className="block text-[11px] font-black text-slate-400 mb-2 uppercase tracking-wider">Kategori</label>
                     <select required value={txFormData.category} onChange={(e) => setTxFormData({...txFormData, category: e.target.value})} className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:ring-2 focus:ring-emerald-500 outline-none text-sm font-bold text-slate-700 transition-all cursor-pointer appearance-none">
                       {(txFormData.type === 'pemasukan' ? allIncomeCats : allExpenseCats).map(cat => (<option key={cat} value={cat}>{cat}</option>))}
                     </select>
                  </div>
                  <div>
                     <label className="block text-[11px] font-black text-slate-400 mb-2 uppercase tracking-wider">Tanggal</label>
                     <input type="date" required value={txFormData.date} onChange={(e) => setTxFormData({...txFormData, date: e.target.value})} className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:ring-2 focus:ring-emerald-500 outline-none text-sm font-bold text-slate-700 transition-all" />
                  </div>
                </div>
                <div>
                   <label className="block text-[11px] font-black text-slate-400 mb-2 uppercase tracking-wider">Catatan Tambahan</label>
                   <input type="text" required value={txFormData.note} onChange={(e) => setTxFormData({...txFormData, note: e.target.value})} className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:ring-2 focus:ring-emerald-500 outline-none text-sm font-bold text-slate-700 transition-all" placeholder="Misal: Makan siang bareng teman..." />
                </div>
                <button type="submit" disabled={isSubmitting} className="mt-4 w-full bg-slate-900 text-white font-extrabold py-4 rounded-2xl hover:bg-slate-800 active:scale-95 transition-all shadow-[0_10px_20px_rgba(0,0,0,0.1)] flex justify-center items-center">
                  {isSubmitting ? <span className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full"></span> : 'Simpan Transaksi'}
                </button>
             </form>
          </div>
        </div>
      )}

      {/* ============================================================================ */}
      {/* MODAL: FORM TRANSFER ANTAR AKUN */}
      {/* ============================================================================ */}
      {isTransferFormOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-end sm:items-center justify-center sm:p-4 backdrop-blur-sm transition-opacity">
          <div className="bg-white rounded-t-[2.5rem] sm:rounded-[2.5rem] w-full max-w-md shadow-[0_-20px_60px_rgba(0,0,0,0.1)] overflow-hidden animate-in slide-in-from-bottom-full sm:slide-in-from-bottom-0 duration-300 max-h-[95vh] overflow-y-auto pb-safe border-t-4 border-blue-500">
             <div className="w-12 h-1.5 bg-slate-200 rounded-full mx-auto mt-4 mb-2 sm:hidden"></div>
             <div className="sticky top-0 px-8 py-4 flex justify-between items-center bg-white/90 backdrop-blur-md z-10 border-b border-slate-100">
                <h3 className="text-xl font-extrabold text-blue-700 flex items-center gap-2"><ArrowRightLeft size={22} strokeWidth={2.5}/> {isEditingTransfer ? 'Edit Transfer' : 'Transfer Saldo'}</h3>
                <button onClick={() => setIsTransferFormOpen(false)} className="bg-slate-100 hover:bg-slate-200 text-slate-500 p-2 rounded-full transition-colors active:scale-95"><X size={20} strokeWidth={2.5}/></button>
             </div>
             
             <form onSubmit={handleTransferSubmit} className="p-8 flex flex-col gap-6">
                {formError && (<div className="bg-rose-50 text-rose-600 text-xs font-bold p-3 rounded-xl flex items-center gap-2"><AlertCircle size={16}/> {formError}</div>)}
                
                <div className="bg-blue-50/50 p-5 rounded-3xl border border-blue-100 flex flex-col gap-4 relative">
                  <div>
                     <label className="block text-[10px] font-black text-blue-400 mb-1.5 uppercase tracking-wider">Dari Akun (Sumber Dana)</label>
                     <select required value={transferFormData.fromAccountId} onChange={(e) => setTransferFormData({...transferFormData, fromAccountId: e.target.value})} className="w-full px-4 py-3.5 bg-white border border-blue-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none text-sm font-bold text-slate-700 transition-all appearance-none">
                       {computedAccounts.map(acc => (<option key={acc.id} value={acc.id}>{acc.name} (Saldo: {formatIDR(acc.currentBalance)})</option>))}
                     </select>
                  </div>
                  <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-blue-500 text-white p-2 rounded-full border-4 border-white shadow-sm z-10"><ArrowDownCircle size={16} strokeWidth={3}/></div>
                  <div>
                     <label className="block text-[10px] font-black text-blue-400 mb-1.5 uppercase tracking-wider">Ke Akun (Tujuan)</label>
                     <select required value={transferFormData.toAccountId} onChange={(e) => setTransferFormData({...transferFormData, toAccountId: e.target.value})} className="w-full px-4 py-3.5 bg-white border border-blue-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none text-sm font-bold text-slate-700 transition-all appearance-none">
                       {computedAccounts.map(acc => (<option key={acc.id} value={acc.id}>{acc.name} (Saldo: {formatIDR(acc.currentBalance)})</option>))}
                     </select>
                  </div>
                </div>
                <div>
                   <label className="block text-[11px] font-black text-slate-400 mb-2 uppercase tracking-wider">Jumlah Transfer (Rp)</label>
                   <div className="relative">
                     <span className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400 font-bold">Rp</span>
                     <input type="number" required min="1" value={transferFormData.amount} onChange={(e) => setTransferFormData({...transferFormData, amount: e.target.value})} className="w-full pl-14 pr-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none text-2xl font-black text-slate-800 transition-all" placeholder="0" />
                   </div>
                </div>
                <div>
                   <label className="block text-[11px] font-black text-slate-400 mb-2 uppercase tracking-wider">Tanggal</label>
                   <input type="date" required value={transferFormData.date} onChange={(e) => setTransferFormData({...transferFormData, date: e.target.value})} className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none text-sm font-bold text-slate-700 transition-all" />
                </div>
                <div>
                   <label className="block text-[11px] font-black text-slate-400 mb-2 uppercase tracking-wider">Catatan</label>
                   <input type="text" required value={transferFormData.note} onChange={(e) => setTransferFormData({...transferFormData, note: e.target.value})} className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none text-sm font-bold text-slate-700 transition-all" placeholder="Opsional..." />
                </div>
                <button type="submit" disabled={isSubmitting} className="mt-4 w-full bg-blue-600 text-white font-extrabold py-4 rounded-2xl hover:bg-blue-700 active:scale-95 transition-all shadow-[0_10px_20px_rgba(59,130,246,0.3)] flex justify-center items-center">
                  {isSubmitting ? <span className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full"></span> : 'Kirim Saldo'}
                </button>
             </form>
          </div>
        </div>
      )}

      {/* ============================================================================ */}
      {/* MODAL: FORM AKUN */}
      {/* ============================================================================ */}
      {isAccountFormOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm transition-opacity">
          <div className="bg-white rounded-[2.5rem] w-full max-w-sm shadow-2xl animate-in zoom-in-95 duration-300 overflow-hidden">
             <div className="px-8 py-6 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
                <h3 className="text-xl font-extrabold text-slate-800">{isEditingAccount ? 'Edit Akun' : 'Akun Baru'}</h3>
                <button onClick={() => setIsAccountFormOpen(false)} className="text-slate-400 hover:text-slate-700 bg-white p-2 rounded-full shadow-sm"><X size={20} strokeWidth={2.5}/></button>
             </div>
             <form onSubmit={handleAccountSubmit} className="p-8 flex flex-col gap-5">
                {formError && (<div className="bg-rose-50 text-rose-600 text-xs font-bold p-3 rounded-xl flex items-center gap-2"><AlertCircle size={16}/> {formError}</div>)}
                <div>
                   <label className="block text-[11px] font-black text-slate-400 mb-2 uppercase tracking-wider">Nama Akun (BCA, OVO, dll)</label>
                   <input type="text" required value={accountFormData.name} onChange={(e) => setAccountFormData({...accountFormData, name: e.target.value})} className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:ring-2 focus:ring-emerald-500 outline-none font-bold text-slate-700 transition-all" placeholder="Misal: Dompet Cash" />
                </div>
                <div>
                   <label className="block text-[11px] font-black text-slate-400 mb-2 uppercase tracking-wider">Saldo Awal (Rp)</label>
                   <input type="number" required value={accountFormData.initialBalance} onChange={(e) => setAccountFormData({...accountFormData, initialBalance: e.target.value})} className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:ring-2 focus:ring-emerald-500 outline-none font-black text-xl text-slate-800 transition-all" placeholder="0" />
                   <p className="text-[10px] font-semibold text-slate-400 mt-2">*Hanya ubah untuk mengoreksi saldo asli.</p>
                </div>
                <button type="submit" disabled={isSubmitting} className="mt-4 bg-slate-900 text-white font-extrabold py-4 rounded-2xl hover:bg-slate-800 transition-all shadow-[0_10px_20px_rgba(0,0,0,0.1)] active:scale-95 flex justify-center items-center">
                  {isSubmitting ? <span className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full"></span> : 'Simpan Akun'}
                </button>
             </form>
          </div>
        </div>
      )}

      {/* ============================================================================ */}
      {/* MODAL: FORM KATEGORI */}
      {/* ============================================================================ */}
      {isCategoryFormOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm transition-opacity">
          <div className="bg-white rounded-[2.5rem] w-full max-w-sm shadow-2xl animate-in zoom-in-95 duration-300 overflow-hidden">
             <div className="px-8 py-6 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
                <h3 className="text-xl font-extrabold text-slate-800">Kategori Baru</h3>
                <button onClick={() => setIsCategoryFormOpen(false)} className="text-slate-400 hover:text-slate-700 bg-white p-2 rounded-full shadow-sm"><X size={20} strokeWidth={2.5}/></button>
             </div>
             <form onSubmit={handleCategorySubmit} className="p-8 flex flex-col gap-5">
                {formError && (<div className="bg-rose-50 text-rose-600 text-xs font-bold p-3 rounded-xl flex items-center gap-2"><AlertCircle size={16}/> {formError}</div>)}
                <div>
                   <label className="block text-[11px] font-black text-slate-400 mb-2 uppercase tracking-wider">Nama Kategori</label>
                   <input type="text" required value={categoryFormData.name} onChange={(e) => setCategoryFormData({...categoryFormData, name: e.target.value})} className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:ring-2 focus:ring-emerald-500 outline-none font-bold text-slate-700 transition-all" placeholder="Misal: Langganan Netflix" />
                </div>
                <div>
                   <label className="block text-[11px] font-black text-slate-400 mb-2 uppercase tracking-wider">Tipe Transaksi</label>
                   <select required value={categoryFormData.type} onChange={(e) => setCategoryFormData({...categoryFormData, type: e.target.value})} className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:ring-2 focus:ring-emerald-500 outline-none font-bold text-slate-700 transition-all appearance-none cursor-pointer">
                     <option value="pengeluaran">Pengeluaran</option>
                     <option value="pemasukan">Pemasukan</option>
                   </select>
                </div>
                <button type="submit" disabled={isSubmitting} className="mt-4 bg-slate-900 text-white font-extrabold py-4 rounded-2xl hover:bg-slate-800 transition-all shadow-[0_10px_20px_rgba(0,0,0,0.1)] active:scale-95 flex justify-center items-center">
                  {isSubmitting ? <span className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full"></span> : 'Simpan Kategori'}
                </button>
             </form>
          </div>
        </div>
      )}

      {/* ============================================================================ */}
      {/* MODAL: KONFIRMASI HAPUS (UNIVERSAL) */}
      {/* ============================================================================ */}
      {confirmDelete.isOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-[60] flex items-center justify-center p-4 backdrop-blur-sm transition-opacity">
          <div className="bg-white rounded-[2rem] p-8 max-w-sm w-full shadow-2xl animate-in zoom-in-95 duration-300">
            <div className="flex flex-col items-center text-center gap-4 mb-6">
              <div className="bg-rose-50 text-rose-500 p-4 rounded-full"><AlertCircle size={40} strokeWidth={2}/></div>
              <div>
                 <h3 className="text-xl font-extrabold text-slate-800 mb-2">Hapus Data Ini?</h3>
                 <p className="text-slate-500 font-medium text-sm leading-relaxed">Data yang dihapus tidak dapat dibatalkan atau dikembalikan lagi.</p>
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setConfirmDelete({ isOpen: false, id: null, collection: '' })} className="flex-1 py-3.5 rounded-2xl font-extrabold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors">Batal</button>
              <button onClick={handleDelete} className="flex-1 py-3.5 rounded-2xl font-extrabold bg-rose-500 text-white hover:bg-rose-600 transition-colors shadow-[0_10px_20px_rgba(244,63,94,0.3)]">Ya, Hapus</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
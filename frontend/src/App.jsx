import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, useNavigate } from 'react-router-dom';
import { LayoutDashboard, FileText, LogOut } from 'lucide-react';
import ReportForm from './components/ReportForm';
import Dashboard from './components/Dashboard';
import { supabase } from './supabaseClient';
import axios from 'axios';

function Login({ setAuth }) {
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErr('');
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email,
      password: pass
    });
    if (error) {
      setErr(error.message);
    } else if (data?.session) {
      setAuth(data.session);
    }
    setLoading(false);
  };

  return (
    <div className="login-wrap">
      <div className="panel login-card">
        <h2 className="login-logo">Pantomath PMS</h2>
        <p style={{ color: 'var(--text-muted)', marginBottom: '2rem' }}>Sign in to continue to Reporting</p>
        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <input className="form-input" type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required />
          <input className="form-input" type="password" placeholder="Password" value={pass} onChange={e => setPass(e.target.value)} required />
          {err && <p style={{ color: 'var(--danger)', fontSize: '0.85rem' }}>{err}</p>}
          <button type="submit" className="btn btn-primary" style={{ justifyContent: 'center', marginTop: '1rem' }} disabled={loading}>
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>
      </div>
    </div>
  );
}

function Sidebar() {
  const navigate = useNavigate();
  return (
    <div className="sidebar">
      <div className="sidebar-title">
        <div style={{width: 32, height: 32, borderRadius: 8, background: 'linear-gradient(135deg, var(--brand-color), var(--brand-light))'}}></div>
        PMS Engine
      </div>
      <div className="nav-link" onClick={() => navigate('/')}>
        <LayoutDashboard size={20} /> Dashboard
      </div>
      <div className="nav-link" onClick={() => navigate('/new')}>
        <FileText size={20} /> New Report
      </div>
      <div style={{ flex: 1 }}></div>
      <div className="nav-link" onClick={() => supabase.auth.signOut()}>
        <LogOut size={20} /> Logout
      </div>
    </div>
  );
}

function MainLayout({ children }) {
  return (
    <div className="dashboard-container">
      <Sidebar />
      <div className="main-content">
        {children}
      </div>
    </div>
  );
}

function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    // Intercept axios requests and attach the supabase JWT token
    const interceptor = axios.interceptors.request.use(config => {
      if (session?.access_token) {
        config.headers.Authorization = `Bearer ${session.access_token}`;
      }
      return config;
    });
    
    return () => {
      axios.interceptors.request.eject(interceptor);
    };
  }, [session]);

  if (loading) {
    return <div style={{display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', color: '#fff'}}>Loading...</div>;
  }

  if (!session) {
    return <Login setAuth={setSession} />;
  }

  return (
    <BrowserRouter>
      <MainLayout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/new" element={<ReportForm />} />
          <Route path="/edit/:id" element={<ReportForm />} />
        </Routes>
      </MainLayout>
    </BrowserRouter>
  );
}

export default App;

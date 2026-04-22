import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Save, CheckCircle, ArrowLeft, AlertTriangle, Zap, Plus, X } from 'lucide-react';

const API_BN = 'http://localhost:8000/api';

const defaultForm = {
  status: 'draft',
  strategy_info: { strategy_name: '', inception_date: '' },
  form1_holdings: [],
  form2_fundamentals: [],
  form3_market_cap: [],
  form3_sector: [],
  form4_top5: [],
  form4_parameters: [],
  form4_rolling_5y: [],
  form4_rolling_3y: [],
  form4_twrr: [],
  form5_timeseries: []
};

export default function ReportForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(defaultForm);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (id) {
      axios.get(`${API_BN}/reports/${id}`).then(res => setData(res.data)).catch(e => console.error(e));
    }
  }, [id]);

  const handleSave = async (status) => {
    try {
      setLoading(true); setError('');
      const payload = { ...data, status };
      let res = id ? await axios.put(`${API_BN}/reports/${id}`, payload) : await axios.post(`${API_BN}/reports`, payload);
      if (!id && payload.status === 'draft') navigate(`/edit/${res.data.id}`);
      if (status === 'submitted') navigate('/');
    } catch (e) {
      setError("An error occurred. Make sure backend is running on 8000 via 'uvicorn main:app --reload'.");
    } finally {
      setLoading(false);
    }
  };

  const updateArr = (arrKey, idx, field, val) => {
    setData(p => {
      const newArr = [...p[arrKey]];
      newArr[idx] = { ...newArr[idx], [field]: val };
      return { ...p, [arrKey]: newArr };
    });
  };

  const removeRow = (arrKey, idx) => {
    setData(p => {
      const newArr = [...p[arrKey]];
      newArr.splice(idx, 1);
      return { ...p, [arrKey]: newArr };
    });
  };

  const addRow = (arrKey, emptyObj) => {
    setData(p => ({ ...p, [arrKey]: [...p[arrKey], emptyObj] }));
  };

  // --- AUTO COMPUTATION LOGIC ---
  const autoComputeSummaries = () => {
    const f1 = data.form1_holdings;
    const f2 = data.form2_fundamentals;

    // Form 3: Market Cap Split
    const caps = {};
    f1.forEach(h => {
        const c = h.market_cap || "Other";
        caps[c] = (caps[c] || 0) + (parseFloat(h.holding_ex_sip) || 0);
    });
    const f3_cap = Object.keys(caps).map(k => ({ label: k, value: parseFloat(caps[k].toFixed(2)) }));

    // Form 3: Sector Allocation
    const secs = {};
    f1.forEach(h => {
        const s = h.sector || "Unknown";
        secs[s] = (secs[s] || 0) + (parseFloat(h.holding) || 0);
    });
    const f3_sec = Object.keys(secs).map(k => ({ label: k, value: parseFloat(secs[k].toFixed(2)) }));

    // Form 4: Top 5 Holdings
    const sorted = [...f1].sort((a,b) => (parseFloat(b.holding)||0) - (parseFloat(a.holding)||0));
    const top5 = sorted.slice(0,5).map(h => ({ name: h.security, value: parseFloat(h.holding) }));

    // Form 4: Parameters (Using weighted averages)
    let w_pe = 0, w_div = 0, w_mcap = 0, weightSum = 0;
    const limit = Math.min(f1.length, f2.length);
    for(let i=0; i<limit; i++) {
        const w = parseFloat(f1[i].holding)/100 || 0;
        weightSum += w;
        w_pe += (parseFloat(f2[i].pe)||0) * w;
        w_div += (parseFloat(f2[i].dividend)||0) * w;
        w_mcap += (parseFloat(f2[i].market_cap)||0) * w;
    }
    const finalPE = weightSum > 0 ? (w_pe/weightSum).toFixed(2) : 0;
    const finalDiv = weightSum > 0 ? (w_div/weightSum).toFixed(2) : 0;
    const finalMcap = weightSum > 0 ? (w_mcap/weightSum).toFixed(2) : 0;

    const f4_params = [
        { metric: "Price to Earnings", portfolio: finalPE, benchmark: "0" },
        { metric: "Dividend Yield (%)", portfolio: finalDiv, benchmark: "0" },
        { metric: "Beta", portfolio: "0", benchmark: "0" },
        { metric: "Sharpe", portfolio: "0", benchmark: "0" },
        { metric: "Wt. Mcap (INR Cr.)", portfolio: finalMcap, benchmark: "0" },
    ];

    setData(p => ({
        ...p,
        form3_market_cap: f3_cap.length ? f3_cap : p.form3_market_cap,
        form3_sector: f3_sec.length ? f3_sec : p.form3_sector,
        form4_top5: top5.length ? top5 : p.form4_top5,
        form4_parameters: limit > 0 ? f4_params : p.form4_parameters,
    }));
  };

  const handlePasteF1 = (e) => {
    e.preventDefault();
    const rows = e.clipboardData.getData('text').split('\n').filter(r=>r.trim());
    const parsed = rows.map(row => {
      const cols = row.split('\t').map(c=>c.trim().replace(/%/g, '').replace(/,/g, ''));
      return { isin: cols[0]||'', symbol: cols[1]||'', security: cols[2]||'', market_cap: cols[3]||'', sector: cols[4]||'', holding: parseFloat(cols[5])||0, holding_ex_sip: parseFloat(cols[6])||0, holding_ex_all: parseFloat(cols[7])||0 };
    });
    setData(p => ({ ...p, form1_holdings: parsed, form2_fundamentals: parsed.map(h=>({ market_cap:0, pe:0, dividend:0 })) }));
  };

  const handlePasteF2 = (e) => {
    e.preventDefault();
    const rows = e.clipboardData.getData('text').split('\n').filter(r=>r.trim());
    const parsed = rows.map(row => {
      const cols = row.split('\t').map(c=>c.trim().replace(/%/g, '').replace(/,/g, ''));
      return { market_cap: parseFloat(cols[0])||0, pe: parseFloat(cols[1])||0, dividend: parseFloat(cols[2])||0 };
    });
    setData(p => ({ ...p, form2_fundamentals: parsed }));
  };

  const handlePasteF3Cap = (e) => {
    e.preventDefault();
    const rows = e.clipboardData.getData('text').split('\n').filter(r=>r.trim());
    const parsed = rows.map(row => { const c = row.split('\t'); return { label: c[0]||'', value: parseFloat(c[1]?.replace(/%/g,''))||0 }; });
    setData(p => ({ ...p, form3_market_cap: parsed }));
  };
  
  const handlePasteF3Sec = (e) => {
    e.preventDefault();
    const rows = e.clipboardData.getData('text').split('\n').filter(r=>r.trim());
    const parsed = rows.map(row => { const c = row.split('\t'); return { label: c[0]||'', value: parseFloat(c[1]?.replace(/%/g,''))||0 }; });
    setData(p => ({ ...p, form3_sector: parsed }));
  };

  const handlePasteF4Top5 = (e) => {
    e.preventDefault();
    const rows = e.clipboardData.getData('text').split('\n').filter(r=>r.trim());
    const parsed = rows.map(row => { const c = row.split('\t'); return { name: c[0]||'', value: parseFloat(c[1]?.replace(/%/g,''))||0 }; });
    setData(p => ({ ...p, form4_top5: parsed }));
  };

  const handlePasteF4Params = (e) => {
    e.preventDefault();
    const rows = e.clipboardData.getData('text').split('\n').filter(r=>r.trim());
    const parsed = rows.map(row => { const c = row.split('\t'); return { metric: c[0]||'', portfolio: c[1]||'0', benchmark: c[2]||'0' }; });
    setData(p => ({ ...p, form4_parameters: parsed }));
  };

  const handlePasteF4Rolling5Y = (e) => {
    e.preventDefault();
    const rows = e.clipboardData.getData('text').split('\n').filter(r=>r.trim());
    const parsed = rows.map(row => { const c = row.split('\t'); return { metric: c[0]||'', portfolio: c[1]||'0', benchmark: c[2]||'0' }; });
    setData(p => ({ ...p, form4_rolling_5y: parsed }));
  };

  const handlePasteF4Rolling3Y = (e) => {
    e.preventDefault();
    const rows = e.clipboardData.getData('text').split('\n').filter(r=>r.trim());
    const parsed = rows.map(row => { const c = row.split('\t'); return { metric: c[0]||'', portfolio: c[1]||'0', benchmark: c[2]||'0' }; });
    setData(p => ({ ...p, form4_rolling_3y: parsed }));
  };

  const handlePasteF4Twrr = (e) => {
    e.preventDefault();
    const rows = e.clipboardData.getData('text').split('\n').filter(r=>r.trim());
    const parsed = rows.map(row => { const c = row.split('\t'); return { type_label: c[0]||'', fy26_td: c[1]||'0', m1: c[2]||'0', m3: c[3]||'0', m6: c[4]||'0', yr1: c[5]||'0', yr3: c[6]||'0', yr5: c[7]||'0', since_inc: c[8]||'0' }; });
    setData(p => ({ ...p, form4_twrr: parsed }));
  };

  const handlePasteF5 = (e) => {
    e.preventDefault();
    const rows = e.clipboardData.getData('text').split('\n').filter(r=>r.trim());
    const parsed = rows.map(row => { const c = row.split('\t'); return { date: c[0]||'', portfolio: c[1]||'0', benchmark: c[2]||'0' }; });
    setData(p => ({ ...p, form5_timeseries: parsed }));
  };

  return (
    <div style={{ paddingBottom: '6rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2rem' }}>
        <button className="btn btn-secondary" style={{ padding: '0.5rem' }} onClick={() => navigate('/')}><ArrowLeft size={18} /></button>
        <h1 style={{ fontSize: '2rem', flex: 1 }}>{id ? 'Edit Report Computations' : 'New Report Computations'}</h1>
        <button className="btn btn-primary" onClick={autoComputeSummaries} style={{background: 'var(--accent)', color: '#000'}}><Zap size={18}/> Auto-Calculate Derived Fields</button>
      </div>

      {error && <div style={{ background: 'rgba(248,81,73,0.1)', color: 'var(--danger)', padding: '1rem', borderRadius: '8px', marginBottom: '1rem', border: '1px solid var(--danger)' }}>{error}</div>}

      <div className="panel form-section" style={{marginBottom: '2rem'}}>
        <h3 className="form-section-title">Strategy Information</h3>
        <div style={{ display: 'flex', gap: '1rem' }}>
            <div style={{ flex: 1 }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Strategy Name</label>
                <input type="text" className="form-input" style={{ width: '100%' }} value={data.strategy_info.strategy_name} onChange={e => setData(p => ({...p, strategy_info: {...p.strategy_info, strategy_name: e.target.value}}))} placeholder="e.g. ACE Multicap" />
            </div>
            <div style={{ flex: 1 }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Inception Date</label>
                <input type="text" className="form-input" style={{ width: '100%' }} value={data.strategy_info.inception_date} onChange={e => setData(p => ({...p, strategy_info: {...p.strategy_info, inception_date: e.target.value}}))} placeholder="e.g. 15-Sep-2023" />
            </div>
        </div>
      </div>

      <div className="panel form-section" style={{marginBottom: '2rem'}}>
        <h3 className="form-section-title">Form 1: Holdings Master Data</h3>
        <input type="text" placeholder="Paste 8-Col Excel Holdings (ISIN -> Ex-All)..." onPaste={handlePasteF1} className="form-input" style={{ width: '100%', marginBottom: '1rem' }} />
        <table className="table-glass" style={{ fontSize: '0.85rem', width: '100%' }}>
            <thead><tr><th>ISIN</th><th>Symbol</th><th>Security</th><th>Market Cap</th><th>Sector</th><th>Hold %</th><th>Ex-SIP %</th><th>Ex-All %</th><th></th></tr></thead>
            <tbody>
            {data.form1_holdings.map((h, i) => (
                <tr key={i}>
                <td><input value={h.isin} onChange={e=>updateArr('form1_holdings', i, 'isin', e.target.value)} className="form-input" style={{width:'100px'}} /></td>
                <td><input value={h.symbol} onChange={e=>updateArr('form1_holdings', i, 'symbol', e.target.value)} className="form-input" style={{width:'80px'}} /></td>
                <td><input value={h.security} onChange={e=>updateArr('form1_holdings', i, 'security', e.target.value)} className="form-input" style={{width:'150px'}} /></td>
                <td><input value={h.market_cap} onChange={e=>updateArr('form1_holdings', i, 'market_cap', e.target.value)} className="form-input" style={{width:'100px'}} /></td>
                <td><input value={h.sector} onChange={e=>updateArr('form1_holdings', i, 'sector', e.target.value)} className="form-input" style={{width:'150px'}} /></td>
                <td><input type="number" value={h.holding} onChange={e=>updateArr('form1_holdings', i, 'holding', parseFloat(e.target.value)||0)} className="form-input" style={{width:'70px'}} /></td>
                <td><input type="number" value={h.holding_ex_sip} onChange={e=>updateArr('form1_holdings', i, 'holding_ex_sip', parseFloat(e.target.value)||0)} className="form-input" style={{width:'70px'}} /></td>
                <td><input type="number" value={h.holding_ex_all} onChange={e=>updateArr('form1_holdings', i, 'holding_ex_all', parseFloat(e.target.value)||0)} className="form-input" style={{width:'70px'}} /></td>
                <td><button className="btn btn-secondary" onClick={()=>removeRow('form1_holdings', i)} style={{padding: '0.2rem 0.5rem'}}><X size={14}/></button></td>
                </tr>
            ))}
            </tbody>
        </table>
        <button className="btn btn-secondary" style={{ marginTop: '1rem' }} onClick={()=>addRow('form1_holdings', {isin:'', symbol:'', security:'', market_cap:'', sector:'', holding:0, holding_ex_sip:0, holding_ex_all:0})}><Plus size={16}/> Add Row</button>
      </div>

      <div className="panel form-section" style={{marginBottom: '2rem'}}>
        <h3 className="form-section-title">Form 2: Security Fundamentals</h3>
        <input type="text" placeholder="Paste 3-Col Excel Fundamentals (Market Cap | PE | Div)..." onPaste={handlePasteF2} className="form-input" style={{ width: '100%', marginBottom: '1rem' }} />
        <table className="table-glass" style={{ width: '600px' }}>
            <thead><tr><th>Linked Security Info</th><th>Market Cap</th><th>Adjusted PE</th><th>Dividend Yield</th><th></th></tr></thead>
            <tbody>
            {data.form2_fundamentals.map((f, i) => (
                <tr key={i}>
                <td style={{color: 'var(--text-muted)'}}>{data.form1_holdings[i]?.security || `Unknown Row ${i}`}</td>
                <td><input type="number" value={f.market_cap} onChange={e=>updateArr('form2_fundamentals', i, 'market_cap', parseFloat(e.target.value)||0)} className="form-input" style={{width:'100px'}} /></td>
                <td><input type="number" value={f.pe} onChange={e=>updateArr('form2_fundamentals', i, 'pe', parseFloat(e.target.value)||0)} className="form-input" style={{width:'100px'}} /></td>
                <td><input type="number" value={f.dividend} onChange={e=>updateArr('form2_fundamentals', i, 'dividend', parseFloat(e.target.value)||0)} className="form-input" style={{width:'100px'}} /></td>
                <td><button className="btn btn-secondary" onClick={()=>removeRow('form2_fundamentals', i)} style={{padding: '0.2rem 0.5rem'}}><X size={14}/></button></td>
                </tr>
            ))}
            </tbody>
        </table>
        <button className="btn btn-secondary" style={{ marginTop: '1rem' }} onClick={()=>addRow('form2_fundamentals', {market_cap:0, pe:0, dividend:0})}><Plus size={16}/> Add Row</button>
      </div>

      <div className="panel form-section" style={{marginBottom: '2rem'}}>
        <h3 className="form-section-title">Form 3: Component Summaries</h3>
        <p style={{color: 'var(--text-muted)'}}>Auto-calculates from Form 1 via Top Button OR manually paste Pivot Table values here.</p>
        <div style={{display:'flex', gap:'2rem'}}>
            <div style={{flex: 1}}>
                <h4 style={{marginBottom:'10px'}}>Market Cap Split</h4>
                <input type="text" placeholder="Paste Market Cap Split..." onPaste={handlePasteF3Cap} className="form-input" style={{ width: '100%', marginBottom: '10px' }} />
                <table className="table-glass" style={{ width: '100%' }}>
                    <thead><tr><th>Label</th><th>Value %</th><th></th></tr></thead>
                    <tbody>
                    {data.form3_market_cap.map((r, i) => (
                        <tr key={i}>
                            <td><input value={r.label} onChange={e=>updateArr('form3_market_cap', i, 'label', e.target.value)} className="form-input" style={{width:'150px'}} /></td>
                            <td><input type="number" value={r.value} onChange={e=>updateArr('form3_market_cap', i, 'value', parseFloat(e.target.value)||0)} className="form-input" style={{width:'80px'}} /></td>
                            <td><button className="btn btn-secondary" onClick={()=>removeRow('form3_market_cap', i)} style={{padding: '0.2rem 0.5rem'}}><X size={14}/></button></td>
                        </tr>
                    ))}
                    </tbody>
                </table>
                <button className="btn btn-secondary" style={{ marginTop: '0.5rem' }} onClick={()=>addRow('form3_market_cap', {label:'', value:0})}><Plus size={16}/></button>
            </div>
            <div style={{flex: 1}}>
                <h4 style={{marginBottom:'10px'}}>Sector Allocation</h4>
                <input type="text" placeholder="Paste Sector Allocation..." onPaste={handlePasteF3Sec} className="form-input" style={{ width: '100%', marginBottom: '10px' }} />
                <table className="table-glass" style={{ width: '100%' }}>
                    <thead><tr><th>Label</th><th>Value %</th><th></th></tr></thead>
                    <tbody>
                    {data.form3_sector.map((r, i) => (
                        <tr key={i}>
                            <td><input value={r.label} onChange={e=>updateArr('form3_sector', i, 'label', e.target.value)} className="form-input" style={{width:'150px'}} /></td>
                            <td><input type="number" value={r.value} onChange={e=>updateArr('form3_sector', i, 'value', parseFloat(e.target.value)||0)} className="form-input" style={{width:'80px'}} /></td>
                            <td><button className="btn btn-secondary" onClick={()=>removeRow('form3_sector', i)} style={{padding: '0.2rem 0.5rem'}}><X size={14}/></button></td>
                        </tr>
                    ))}
                    </tbody>
                </table>
                <button className="btn btn-secondary" style={{ marginTop: '0.5rem' }} onClick={()=>addRow('form3_sector', {label:'', value:0})}><Plus size={16}/></button>
            </div>
        </div>
      </div>

      <div className="panel form-section" style={{marginBottom: '2rem'}}>
        <h3 className="form-section-title">Form 4: Report Metrics Block</h3>
        <p style={{color: 'var(--text-muted)'}}>Auto-calculates from Forms 1 & 2 via Top Button OR manually paste direct overrides.</p>
        
        <div style={{display:'flex', gap:'2rem', marginBottom: '2rem'}}>
            <div style={{flex: 1}}>
                <h4 style={{marginBottom:'10px'}}>Top 5 Holdings</h4>
                <input type="text" placeholder="Paste Top 5..." onPaste={handlePasteF4Top5} className="form-input" style={{ width: '100%', marginBottom: '10px' }} />
                <table className="table-glass" style={{ width: '100%' }}>
                    <thead><tr><th>Name</th><th>Value %</th><th></th></tr></thead>
                    <tbody>
                    {data.form4_top5.map((r, i) => (
                        <tr key={i}>
                            <td><input value={r.name} onChange={e=>updateArr('form4_top5', i, 'name', e.target.value)} className="form-input" style={{width:'100%'}} /></td>
                            <td><input type="number" value={r.value} onChange={e=>updateArr('form4_top5', i, 'value', parseFloat(e.target.value)||0)} className="form-input" style={{width:'80px'}} /></td>
                            <td><button className="btn btn-secondary" onClick={()=>removeRow('form4_top5', i)} style={{padding: '0.2rem 0.5rem'}}><X size={14}/></button></td>
                        </tr>
                    ))}
                    </tbody>
                </table>
                <button className="btn btn-secondary" style={{ marginTop: '0.5rem' }} onClick={()=>addRow('form4_top5', {name:'', value:0})}><Plus size={16}/></button>
            </div>
            <div style={{flex: 1.5}}>
                <h4 style={{marginBottom:'10px'}}>Parameters</h4>
                <input type="text" placeholder="Paste Parameter Block..." onPaste={handlePasteF4Params} className="form-input" style={{ width: '100%', marginBottom: '10px' }} />
                <table className="table-glass" style={{ width: '100%' }}>
                    <thead><tr><th>Metric</th><th>Portfolio</th><th>Benchmark</th><th></th></tr></thead>
                    <tbody>
                    {data.form4_parameters.map((r, i) => (
                        <tr key={i}>
                            <td><input value={r.metric} onChange={e=>updateArr('form4_parameters', i, 'metric', e.target.value)} className="form-input" style={{width:'150px'}} /></td>
                            <td><input type="text" value={r.portfolio} onChange={e=>updateArr('form4_parameters', i, 'portfolio', e.target.value)} className="form-input" style={{width:'100px'}} /></td>
                            <td><input type="text" value={r.benchmark} onChange={e=>updateArr('form4_parameters', i, 'benchmark', e.target.value)} className="form-input" style={{width:'100px'}} /></td>
                            <td><button className="btn btn-secondary" onClick={()=>removeRow('form4_parameters', i)} style={{padding: '0.2rem 0.5rem'}}><X size={14}/></button></td>
                        </tr>
                    ))}
                    </tbody>
                </table>
                <button className="btn btn-secondary" style={{ marginTop: '0.5rem' }} onClick={()=>addRow('form4_parameters', {metric:'', portfolio:'0', benchmark:'0'})}><Plus size={16}/></button>
            </div>
        </div>

        <div style={{display:'flex', gap:'2rem', marginBottom: '2rem'}}>
            <div style={{flex: 1}}>
                <h4 style={{marginBottom:'10px'}}>Rolling Returns (5Y)</h4>
                <input type="text" placeholder="Paste 5Y Returns..." onPaste={handlePasteF4Rolling5Y} className="form-input" style={{ width: '100%', marginBottom: '10px' }} />
                <table className="table-glass" style={{ width: '100%' }}>
                    <thead><tr><th>Metric</th><th>Portfolio</th><th>Benchmark</th><th></th></tr></thead>
                    <tbody>
                    {data.form4_rolling_5y.map((r, i) => (
                        <tr key={i}>
                            <td><input value={r.metric} onChange={e=>updateArr('form4_rolling_5y', i, 'metric', e.target.value)} className="form-input" style={{width:'80px'}} /></td>
                            <td><input type="text" value={r.portfolio} onChange={e=>updateArr('form4_rolling_5y', i, 'portfolio', e.target.value)} className="form-input" style={{width:'80px'}} /></td>
                            <td><input type="text" value={r.benchmark} onChange={e=>updateArr('form4_rolling_5y', i, 'benchmark', e.target.value)} className="form-input" style={{width:'80px'}} /></td>
                            <td><button className="btn btn-secondary" onClick={()=>removeRow('form4_rolling_5y', i)} style={{padding: '0.2rem 0.5rem'}}><X size={14}/></button></td>
                        </tr>
                    ))}
                    </tbody>
                </table>
                <button className="btn btn-secondary" style={{ marginTop: '0.5rem' }} onClick={()=>addRow('form4_rolling_5y', {metric:'', portfolio:'0', benchmark:'0'})}><Plus size={16}/></button>
            </div>
            <div style={{flex: 1}}>
                <h4 style={{marginBottom:'10px'}}>Rolling Returns (3Y)</h4>
                <input type="text" placeholder="Paste 3Y Returns..." onPaste={handlePasteF4Rolling3Y} className="form-input" style={{ width: '100%', marginBottom: '10px' }} />
                <table className="table-glass" style={{ width: '100%' }}>
                    <thead><tr><th>Metric</th><th>Portfolio</th><th>Benchmark</th><th></th></tr></thead>
                    <tbody>
                    {data.form4_rolling_3y.map((r, i) => (
                        <tr key={i}>
                            <td><input value={r.metric} onChange={e=>updateArr('form4_rolling_3y', i, 'metric', e.target.value)} className="form-input" style={{width:'80px'}} /></td>
                            <td><input type="text" value={r.portfolio} onChange={e=>updateArr('form4_rolling_3y', i, 'portfolio', e.target.value)} className="form-input" style={{width:'80px'}} /></td>
                            <td><input type="text" value={r.benchmark} onChange={e=>updateArr('form4_rolling_3y', i, 'benchmark', e.target.value)} className="form-input" style={{width:'80px'}} /></td>
                            <td><button className="btn btn-secondary" onClick={()=>removeRow('form4_rolling_3y', i)} style={{padding: '0.2rem 0.5rem'}}><X size={14}/></button></td>
                        </tr>
                    ))}
                    </tbody>
                </table>
                <button className="btn btn-secondary" style={{ marginTop: '0.5rem' }} onClick={()=>addRow('form4_rolling_3y', {metric:'', portfolio:'0', benchmark:'0'})}><Plus size={16}/></button>
            </div>
        </div>

        <div style={{display:'flex', gap:'2rem', marginBottom: '2rem'}}>
            <div style={{flex: 1}}>
                <h4 style={{marginBottom:'10px'}}>TWRR Performance</h4>
                <input type="text" placeholder="Paste TWRR Grid..." onPaste={handlePasteF4Twrr} className="form-input" style={{ width: '100%', marginBottom: '10px' }} />
                <table className="table-glass" style={{ width: '100%' }}>
                    <thead><tr><th>Type</th><th>FY26 TD</th><th>1M</th><th>3M</th><th>6M</th><th>1Yr</th><th>3Yr</th><th>5Yr</th><th>Since Inc</th><th></th></tr></thead>
                    <tbody>
                    {data.form4_twrr.map((r, i) => (
                        <tr key={i}>
                            <td><input value={r.type_label} onChange={e=>updateArr('form4_twrr', i, 'type_label', e.target.value)} className="form-input" style={{width:'90px', padding:'0'}} /></td>
                            <td><input type="text" value={r.fy26_td} onChange={e=>updateArr('form4_twrr', i, 'fy26_td', e.target.value)} className="form-input" style={{width:'50px', padding:'0'}} /></td>
                            <td><input type="text" value={r.m1} onChange={e=>updateArr('form4_twrr', i, 'm1', e.target.value)} className="form-input" style={{width:'50px', padding:'0'}} /></td>
                            <td><input type="text" value={r.m3} onChange={e=>updateArr('form4_twrr', i, 'm3', e.target.value)} className="form-input" style={{width:'50px', padding:'0'}} /></td>
                            <td><input type="text" value={r.m6} onChange={e=>updateArr('form4_twrr', i, 'm6', e.target.value)} className="form-input" style={{width:'50px', padding:'0'}} /></td>
                            <td><input type="text" value={r.yr1} onChange={e=>updateArr('form4_twrr', i, 'yr1', e.target.value)} className="form-input" style={{width:'50px', padding:'0'}} /></td>
                            <td><input type="text" value={r.yr3} onChange={e=>updateArr('form4_twrr', i, 'yr3', e.target.value)} className="form-input" style={{width:'50px', padding:'0'}} /></td>
                            <td><input type="text" value={r.yr5} onChange={e=>updateArr('form4_twrr', i, 'yr5', e.target.value)} className="form-input" style={{width:'50px', padding:'0'}} /></td>
                            <td><input type="text" value={r.since_inc} onChange={e=>updateArr('form4_twrr', i, 'since_inc', e.target.value)} className="form-input" style={{width:'50px', padding:'0'}} /></td>
                            <td><button className="btn btn-secondary" onClick={()=>removeRow('form4_twrr', i)} style={{padding: '0.2rem 0.5rem'}}><X size={14}/></button></td>
                        </tr>
                    ))}
                    </tbody>
                </table>
                <button className="btn btn-secondary" style={{ marginTop: '0.5rem' }} onClick={()=>addRow('form4_twrr', {type_label:'', fy26_td:'', m1:'', m3:'', m6:'', yr1:'', yr3:'', yr5:'', since_inc:''})}><Plus size={16}/></button>
            </div>
        </div>
      </div>

      <div className="panel form-section" style={{marginBottom: '2rem'}}>
        <h3 className="form-section-title">Form 5: Line Graph Data</h3>
        <input type="text" placeholder="Paste Time Series Data..." onPaste={handlePasteF5} className="form-input" style={{ width: '100%', marginBottom: '1rem' }} />
        <table className="table-glass" style={{ width: '500px' }}>
            <thead><tr><th>MM/YY</th><th>Portfolio</th><th>Benchmark</th><th></th></tr></thead>
            <tbody>
            {data.form5_timeseries.map((ts, i) => (
                <tr key={i}>
                    <td><input value={ts.date} onChange={e=>updateArr('form5_timeseries', i, 'date', e.target.value)} className="form-input" style={{width:'100px'}} /></td>
                    <td><input type="text" value={ts.portfolio} onChange={e=>updateArr('form5_timeseries', i, 'portfolio', e.target.value)} className="form-input" style={{width:'100px'}} /></td>
                    <td><input type="text" value={ts.benchmark} onChange={e=>updateArr('form5_timeseries', i, 'benchmark', e.target.value)} className="form-input" style={{width:'100px'}} /></td>
                    <td><button className="btn btn-secondary" onClick={()=>removeRow('form5_timeseries', i)} style={{padding: '0.2rem 0.5rem'}}><X size={14}/></button></td>
                </tr>
            ))}
            </tbody>
        </table>
        <button className="btn btn-secondary" style={{ marginTop: '1rem' }} onClick={()=>addRow('form5_timeseries', {date:'', portfolio:'0', benchmark:'0'})}><Plus size={16}/> Add Row</button>
      </div>

      <div className="action-bar" style={{ position: 'fixed', bottom: 0, left: 250, right: 0, padding: '1rem 2rem', background: 'var(--surface)', borderTop: '1px solid var(--border)', zIndex: 100 }}>
        <button className="btn btn-secondary" onClick={() => handleSave('draft')} disabled={loading} style={{ marginRight: '1rem' }}>
          <Save size={18} /> Save Computation Draft
        </button>
        <button className="btn btn-primary" onClick={() => handleSave('submitted')} disabled={loading}>
          <CheckCircle size={18} /> Run Aggregation & Finish
        </button>
      </div>
    </div>
  );
}

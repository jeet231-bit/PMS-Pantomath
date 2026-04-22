import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { FileText, Plus, Download, Edit } from 'lucide-react';

const API_BN = 'http://localhost:8000/api';

export default function Dashboard() {
  const [reports, setReports] = useState([]);
  const navigate = useNavigate();
  const [downloading, setDownloading] = useState(null);

  const handleDownload = async (reportId, strategyName, updatedAt) => {
    setDownloading(reportId);
    try {
      let res;
      try {
        res = await axios.get(`${API_BN}/reports/${reportId}/download`, { responseType: 'blob' });
      } catch (err) {
        if (err.response && err.response.status === 404) {
          await axios.post(`${API_BN}/reports/${reportId}/generate-ppt`);
          res = await axios.get(`${API_BN}/reports/${reportId}/download`, { responseType: 'blob' });
        } else {
          throw err;
        }
      }
      
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      const safeName = strategyName ? strategyName.replace(/\s+/g, '_') : 'Report';
      const dateStr = updatedAt ? new Date(updatedAt * 1000).toISOString().split('T')[0] : 'date';
      link.setAttribute('download', `${safeName}_${dateStr}_${reportId.substring(0,4)}.pptx`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Download failed", error);
      alert("Failed to download the presentation.");
    } finally {
      setDownloading(null);
    }
  };

  useEffect(() => {
    const loadData = async () => {
      try {
        const res = await axios.get(`${API_BN}/reports`);
        if (Array.isArray(res.data)) {
            setReports(res.data);
        }
      } catch (e) {
        console.error("Backend not running or API issue", e);
      }
    };
    loadData();
  }, []);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>PMS Dashboard</h1>
          <p style={{ color: 'var(--text-muted)' }}>Manage your institutional factsheets and reports.</p>
        </div>
        <button className="btn btn-primary" onClick={() => navigate('/new')}>
          <Plus size={18} /> Generate New
        </button>
      </div>

      <div className="panel">
        <h3 style={{ marginBottom: '1rem' }}>Recent Reports</h3>
        {reports.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
            <FileText size={48} style={{ opacity: 0.2, marginBottom: '1rem', margin: '0 auto' }} />
            <p>No reports generated yet.</p>
          </div>
        ) : (
          <table className="table-glass">
            <thead>
              <tr>
                <th>Strategy Name</th>
                <th>Status</th>
                <th>Inception Date</th>
                <th>Last Updated</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {reports.map(r => (
                <tr key={r.id}>
                  <td style={{ fontWeight: 600, color: '#fff' }}>{r.strategy_name}</td>
                  <td>
                    <span style={{ 
                      padding: '4px 8px', 
                      borderRadius: '4px', 
                      fontSize: '0.75rem', 
                      background: r.status === 'draft' ? 'rgba(88, 166, 255, 0.2)' : 'rgba(46, 160, 67, 0.2)',
                      color: r.status === 'draft' ? 'var(--accent)' : 'var(--success)',
                      fontWeight: 'bold'
                    }}>
                      {r.status.toUpperCase()}
                    </span>
                  </td>
                  <td>{r.inception_date}</td>
                  <td>{new Date(r.updated_at * 1000).toLocaleDateString()}</td>
                  <td style={{ display: 'flex', gap: '0.5rem' }}>
                    <button className="btn btn-secondary" style={{ padding: '0.4rem 0.6rem' }} onClick={() => navigate(`/edit/${r.id}`)}>
                      <Edit size={16} />
                    </button>
                    {r.status === 'submitted' && (
                      <button 
                        className="btn btn-secondary" 
                        style={{ padding: '0.4rem 0.6rem', color: 'var(--brand-light)', borderColor: 'var(--brand-light)' }} 
                        title="Download PPTX"
                        onClick={() => handleDownload(r.id, r.strategy_name, r.updated_at)}
                        disabled={downloading === r.id}
                      >
                        {downloading === r.id ? <span style={{fontSize: '0.8rem'}}>...</span> : <Download size={16} />}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

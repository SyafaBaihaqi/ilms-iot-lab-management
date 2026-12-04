import { useState } from 'react';
import { request, parseError } from '../services/api';
import { useToast } from '../components/Toast';

type ReportType = 'inventory' | 'borrowing' | 'damage' | 'iot';
type ReportFormat = 'json' | 'csv' | 'xlsx' | 'pdf';

interface ReportData {
  meta: { title: string; generatedAt: string; totalRows: number };
  summary: Record<string, any>;
  columns: { key: string; label: string }[];
  rows: Record<string, any>[];
}

const TABS: { key: ReportType; label: string }[] = [
  { key: 'inventory', label: 'Inventaris' },
  { key: 'borrowing', label: 'Peminjaman' },
  { key: 'damage', label: 'Kerusakan' },
  { key: 'iot', label: 'IoT Device' }
];

const humanize = (key: string) => key.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

export default function ReportsPage() {
  const [active, setActive] = useState<ReportType>('inventory');
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(false);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const { notify } = useToast();

  const buildUrl = (type: ReportType, format: ReportFormat) => {
    const params = new URLSearchParams();
    if (from) params.set('from', `${from}T00:00:00.000Z`);
    if (to) params.set('to', `${to}T23:59:59.999Z`);
    if (format !== 'json') params.set('format', format);
    const qs = params.toString();
    return `/reports/${type}${qs ? `?${qs}` : ''}`;
  };

  const download = async (format: Exclude<ReportFormat, 'json'>) => {
    if (loading) return;
    setLoading(true);
    try {
      const res = await request<any>('GET', buildUrl(active, format), undefined, { responseType: 'blob' });
      const disposition = (res as any)?.headers?.['content-disposition'] || '';
      const match = disposition.match(/filename="?([^";]+)"?/);
      const filename = match ? match[1] : `laporan-${active}.${format}`;
      const url = URL.createObjectURL(res);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify(`Laporan ${format.toUpperCase()} berhasil diunduh.`);
    } catch (err) {
      notify(parseError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchReport = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const res = await request<any>('GET', buildUrl(active, 'json'));
      setData(res.data);
    } catch (err) {
      notify(parseError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-slate-800">Laporan</h2>
        <p className="text-sm text-slate-500">Generasi & ekspor laporan inventaris, peminjaman, kerusakan, dan IoT</p>
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => {
              setActive(t.key);
              setData(null);
            }}
            className={`badge px-3 py-1 cursor-pointer ${
              active === t.key ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}

        {(active === 'borrowing' || active === 'damage') && (
          <>
            <input className="input max-w-[160px] !py-1.5" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            <span className="text-xs text-slate-400">s.d.</span>
            <input className="input max-w-[160px] !py-1.5" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </>
        )}

        <div className="flex flex-wrap gap-2 ml-auto">
          <button className="btn btn-primary !py-1.5" onClick={fetchReport} disabled={loading}>
            {loading ? 'Memuat...' : 'Lihat'}
          </button>
          <button className="btn btn-secondary !py-1.5" onClick={() => download('csv')} disabled={loading}>⬇ CSV</button>
          <button className="btn btn-secondary !py-1.5" onClick={() => download('xlsx')} disabled={loading}>⬇ XLSX</button>
          <button className="btn btn-secondary !py-1.5" onClick={() => download('pdf')} disabled={loading}>⬇ PDF</button>
        </div>
      </div>

      {!data && <div className="card p-6 text-center text-sm text-slate-400">Pilih tab, lalu klik &quot;Lihat&quot; untuk memuat laporan.</div>}

      {data && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-slate-800">{data.meta?.title}</h3>
            <p className="text-xs text-slate-400">
              {data.meta?.totalRows ?? data.rows?.length ?? 0} baris · {data.meta?.generatedAt ? new Date(data.meta.generatedAt).toLocaleString('id-ID') : '-'}
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {Object.entries(data.summary || {}).map(([key, value]) => (
              <div key={key} className="card p-3">
                <p className="text-xs text-slate-400">{humanize(key)}</p>
                <p className="text-lg font-bold text-slate-800">{typeof value === 'object' ? JSON.stringify(value) : String(value ?? '-')}</p>
              </div>
            ))}
          </div>

          <div className="card overflow-x-auto">
            {!data.rows || data.rows.length === 0 ? (
              <div className="text-center py-10 text-slate-400 text-sm">Tidak ada data untuk laporan ini</div>
            ) : (
              <table className="table-base text-xs">
                <thead className="bg-slate-50">
                  <tr>
                    {(data.columns || []).map((col) => (
                      <th key={col.key} className="table-th">{col.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {data.rows.map((row, i) => (
                    <tr key={i} className="hover:bg-slate-50">
                      {(data.columns || []).map((col) => (
                        <td key={col.key} className="table-td">
                          {Array.isArray(row[col.key]) ? row[col.key].join(', ') : String(row[col.key] ?? '-')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

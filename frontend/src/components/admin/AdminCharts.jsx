const chartPalette = [
  '#426cf5',
  '#8058e8',
  '#10a372',
  '#0891b2',
  '#d98218',
  '#e11d48',
  '#64748b',
];

const monthShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function RevenueBarChart({ data = [] }) {
  if (!data.length) {
    return <p style={{ margin: 0, color: '#6b7893', fontSize: 13 }}>No paid revenue transactions recorded yet.</p>;
  }

  const maxRevenue = Math.max(...data.map((d) => Number(d.revenue) || 0), 1);
  const svgHeight = 220;
  const topPad = 24;
  const bottomPad = 34;
  const barAreaHeight = svgHeight - topPad - bottomPad;
  const slotWidth = 64;
  const barWidth = 34;
  const svgWidth = Math.max(data.length * slotWidth + 24, 320);

  return (
    <div className="adm-chart-wrap">
      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        width="100%"
        style={{ minWidth: Math.min(svgWidth, 520), maxHeight: 240, display: 'block' }}
        role="img"
        aria-label="Monthly revenue bar chart"
      >
        <defs>
          <linearGradient id="adm-rev-bar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#426cf5" />
            <stop offset="100%" stopColor="#8058e8" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((ratio) => {
          const y = topPad + barAreaHeight * (1 - ratio);
          return (
            <line
              key={ratio}
              x1={8}
              x2={svgWidth - 8}
              y1={y}
              y2={y}
              stroke="#e9eef8"
              strokeDasharray={ratio === 0 ? undefined : '4 4'}
            />
          );
        })}
        {data.map((item, idx) => {
          const rev = Number(item.revenue) || 0;
          const height = Math.max((rev / maxRevenue) * barAreaHeight, rev > 0 ? 6 : 2);
          const x = 12 + idx * slotWidth + (slotWidth - barWidth) / 2;
          const y = topPad + barAreaHeight - height;
          const label = `${monthShort[(item._id?.month || 1) - 1] || ''} ${String(item._id?.year || '').slice(-2)}`;
          const compactRev = rev >= 100000 ? `₹${(rev / 100000).toFixed(1)}L`
            : rev >= 1000 ? `₹${(rev / 1000).toFixed(1)}k` : `₹${rev}`;
          return (
            <g key={`${item._id?.year}-${item._id?.month}`}>
              <title>{`${label}: ₹${rev.toLocaleString('en-IN')} (${item.count} payment${item.count !== 1 ? 's' : ''})`}</title>
              <rect x={x} y={y} width={barWidth} height={height} rx={7} fill="url(#adm-rev-bar)" />
              <text x={x + barWidth / 2} y={Math.max(y - 7, 12)} textAnchor="middle" fill="#334263" fontSize="10.5" fontWeight="700">
                {compactRev}
              </text>
              <text x={x + barWidth / 2} y={svgHeight - 12} textAnchor="middle" fill="#6b7893" fontSize="11" fontWeight="600">
                {label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function StatusDonutChart({ data = [], emptyText = 'No records yet.' }) {
  const total = data.reduce((sum, item) => sum + (Number(item.value) || 0), 0);
  if (!total) {
    return <p style={{ margin: 0, color: '#6b7893', fontSize: 13 }}>{emptyText}</p>;
  }

  const size = 160;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const segments = data.reduce((acc, item, index) => {
    const val = Number(item.value) || 0;
    if (val <= 0) return acc;
    const dash = (val / total) * circumference;
    const prevOffset = acc.length ? acc[acc.length - 1].nextOffset : 0;
    acc.push({
      ...item,
      value: val,
      dash,
      offset: prevOffset,
      nextOffset: prevOffset + dash,
      color: item.color || chartPalette[index % chartPalette.length],
    });
    return acc;
  }, []);

  return (
    <div className="adm-donut-layout">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Distribution donut chart">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#edf1fa" strokeWidth={strokeWidth} />
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          {segments.map((seg) => (
            <circle
              key={seg.label}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth={strokeWidth}
              strokeDasharray={`${seg.dash} ${circumference - seg.dash}`}
              strokeDashoffset={-seg.offset}
            >
              <title>{`${seg.label}: ${seg.value} (${Math.round((seg.value / total) * 100)}%)`}</title>
            </circle>
          ))}
        </g>
        <text x={size / 2} y={size / 2 - 4} textAnchor="middle" fill="#131e3a" fontSize="24" fontWeight="850">
          {total}
        </text>
        <text x={size / 2} y={size / 2 + 16} textAnchor="middle" fill="#6b7893" fontSize="11" fontWeight="700">
          TOTAL
        </text>
      </svg>
      <div className="adm-donut-legend">
        {segments.map((seg) => (
          <div className="adm-legend-row" key={seg.label}>
            <span className="adm-legend-label">
              <i className="adm-legend-swatch" style={{ background: seg.color }} />
              <span>{seg.label}</span>
            </span>
            <strong>
              {seg.value} <small style={{ color: '#7a87a3', fontWeight: 600 }}>({Math.round((seg.value / total) * 100)}%)</small>
            </strong>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HorizontalBarChart({ data = [], emptyText = 'No data available.', unit = '' }) {
  if (!data.length) {
    return <p style={{ margin: 0, color: '#6b7893', fontSize: 13 }}>{emptyText}</p>;
  }
  const maxVal = Math.max(...data.map((d) => Number(d.value) || 0), 1);

  return (
    <div className="adm-hbar-list">
      {data.map((item, idx) => {
        const val = Number(item.value) || 0;
        const pct = Math.max((val / maxVal) * 100, val > 0 ? 4 : 0);
        const color = item.color || chartPalette[idx % chartPalette.length];
        return (
          <div key={`${item.label}-${idx}`}>
            <div className="adm-hbar-head">
              <strong>
                {item.label}
                {item.sublabel && <small style={{ marginLeft: 7 }}>· {item.sublabel}</small>}
              </strong>
              <small>{val.toLocaleString('en-IN')}{unit}</small>
            </div>
            <div className="adm-hbar-track">
              <div className="adm-hbar-fill" style={{ width: `${pct}%`, background: color }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

// src/components/StatusChart.jsx
import React, { useEffect, useRef } from 'react';

const PALETTE = ['#0F766E', '#D6A84F', '#3B82F6', '#8B5CF6', '#F97316', '#EF4444', '#94A3B8'];

export default function StatusChart({
  values = [0, 0, 0],
  labels = ['Submitted', 'In progress', 'Draft'],
  colors = PALETTE,
  ariaLabel = 'Doughnut chart',
}) {
  const canvas = useRef(null);
  const signature = JSON.stringify({ values, labels, colors });

  useEffect(() => {
    let chart;
    let cancelled = false;
    import('chart.js').then(({ Chart, registerables }) => {
      if (cancelled || !canvas.current) return;
      Chart.register(...registerables);
      chart = new Chart(canvas.current, {
        type: 'doughnut',
        data: {
          labels,
          datasets: [{ data: values, backgroundColor: colors, borderWidth: 0, hoverOffset: 6 }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '68%',
          plugins: {
            legend: { position: 'bottom', labels: { boxWidth: 10, usePointStyle: true, padding: 14 } },
            tooltip: { enabled: true },
          },
        },
      });
    });
    return () => {
      cancelled = true;
      chart?.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  return (
    <div className="h-64">
      <canvas ref={canvas} role="img" aria-label={ariaLabel} />
    </div>
  );
}

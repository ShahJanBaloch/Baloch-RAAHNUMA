// src/components/LineChart.jsx
import React, { useEffect, useRef } from 'react';

export default function LineChart({ labels = [], values = [], ariaLabel = 'Line chart' }) {
  const canvas = useRef(null);
  const signature = JSON.stringify({ labels, values });

  useEffect(() => {
    let chart;
    let cancelled = false;
    import('chart.js').then(({ Chart, registerables }) => {
      if (cancelled || !canvas.current) return;
      Chart.register(...registerables);
      chart = new Chart(canvas.current, {
        type: 'line',
        data: {
          labels,
          datasets: [
            {
              label: 'Applications',
              data: values,
              borderColor: '#0F766E',
              backgroundColor: 'rgba(15, 118, 110, 0.14)',
              fill: true,
              tension: 0.35,
              pointBackgroundColor: '#0F766E',
              pointRadius: 4,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { grid: { display: false }, ticks: { color: '#64748B' } },
            y: { beginAtZero: true, grid: { color: '#E2E8F0' }, ticks: { precision: 0, color: '#64748B' } },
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
    <div className="h-72">
      <canvas ref={canvas} role="img" aria-label={ariaLabel} />
    </div>
  );
}

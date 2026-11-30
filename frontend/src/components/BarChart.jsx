// src/components/BarChart.jsx
import React, { useEffect, useRef } from 'react';

const PALETTE = ['#0F766E', '#D6A84F', '#3B82F6', '#8B5CF6', '#F97316', '#EF4444', '#94A3B8'];

export default function BarChart({
  labels = [],
  values = [],
  colors = PALETTE,
  horizontal = false,
  ariaLabel = 'Bar chart',
}) {
  const canvas = useRef(null);
  const signature = JSON.stringify({ labels, values, colors, horizontal });

  useEffect(() => {
    let chart;
    let cancelled = false;
    import('chart.js').then(({ Chart, registerables }) => {
      if (cancelled || !canvas.current) return;
      Chart.register(...registerables);
      const background = horizontal
        ? values.map((_, index) => colors[index % colors.length])
        : colors[0];
      chart = new Chart(canvas.current, {
        type: 'bar',
        data: {
          labels,
          datasets: [
            {
              label: 'Count',
              data: values,
              backgroundColor: background,
              borderRadius: 6,
              maxBarThickness: 42,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          indexAxis: horizontal ? 'y' : 'x',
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

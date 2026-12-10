'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { BarChart3, Calendar } from 'lucide-react';
import { formatVND } from '@/lib/utils';

let googleChartsPromise = null;

function loadGoogleCharts() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window unavailable'));
  }

  if (window.google?.visualization?.ColumnChart) {
    return Promise.resolve(window.google);
  }

  if (!googleChartsPromise) {
    googleChartsPromise = new Promise((resolve, reject) => {
      const initCoreChart = () => {
        if (!window.google?.charts) {
          reject(new Error('Google Charts loader unavailable'));
          return;
        }
        window.google.charts.load('current', { packages: ['corechart'] });
        window.google.charts.setOnLoadCallback(() => resolve(window.google));
      };

      const existingScript = document.querySelector('script[data-google-charts="true"]');
      if (existingScript) {
        if (window.google?.charts) {
          initCoreChart();
        } else {
          existingScript.addEventListener('load', initCoreChart, { once: true });
          existingScript.addEventListener('error', () => reject(new Error('Failed to load Google Charts')), { once: true });
        }
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://www.gstatic.com/charts/loader.js';
      script.async = true;
      script.dataset.googleCharts = 'true';
      script.onload = initCoreChart;
      script.onerror = () => {
        googleChartsPromise = null;
        reject(new Error('Failed to load Google Charts'));
      };
      document.head.appendChild(script);
    });
  }

  return googleChartsPromise;
}

const PERIOD_TABS = [
  { id: 'day', label: 'Theo Ngày' },
  { id: 'month', label: 'Theo Tháng' },
  { id: 'year', label: 'Theo Năm' },
];

export default function RevenueGoogleChart({ revenueSummary, revenueSeries }) {
  const [period, setPeriod] = useState('day');
  const [chartReady, setChartReady] = useState(false);
  const [chartError, setChartError] = useState(false);
  const chartContainerRef = useRef(null);

  const drawChart = useCallback(() => {
    const activeData = revenueSeries?.[period] || [];
    const container = chartContainerRef.current;
    const google = typeof window !== 'undefined' ? window.google : null;
    if (!container || !google?.visualization?.ColumnChart) return;

    const dataTable = new google.visualization.DataTable();
    dataTable.addColumn('string', 'Thời Gian');
    dataTable.addColumn('number', 'Doanh Thu (₫)');
    dataTable.addColumn({ type: 'string', role: 'tooltip', p: { html: true } });

    const rows =
      activeData.length > 0
        ? activeData.map((item) => [
            item.label,
            item.revenue || 0,
            `<div style="padding:10px 12px;font-family:sans-serif;min-width:160px;">
              <div style="font-size:11px;font-weight:700;color:#64748B;margin-bottom:4px;">${item.label} (${item.key})</div>
              <div style="font-size:14px;font-weight:900;color:#10243A;">${formatVND(item.revenue || 0)}</div>
              <div style="font-size:11px;color:#F97316;font-weight:700;margin-top:2px;">${item.orders || 0} đơn xác nhận</div>
            </div>`,
          ])
        : [['Chưa có dữ liệu', 0, '<div style="padding:8px 10px;">Chưa có doanh thu</div>']];

    dataTable.addRows(rows);

    const options = {
      height: 300,
      backgroundColor: 'transparent',
      colors: ['#F97316'],
      legend: { position: 'none' },
      tooltip: { isHtml: true },
      chartArea: { left: 80, right: 20, top: 24, bottom: 44, width: '100%', height: '74%' },
      hAxis: {
        textStyle: { color: '#64748B', fontSize: 11, bold: true },
        gridlines: { color: 'transparent' },
      },
      vAxis: {
        minValue: 0,
        format: 'short',
        textStyle: { color: '#64748B', fontSize: 11 },
        gridlines: { color: '#F1F5F9' },
        baselineColor: '#E2E8F0',
      },
      bar: { groupWidth: period === 'year' ? '32%' : '56%' },
      animation: { startup: true, duration: 350, easing: 'out' },
    };

    const chart = new google.visualization.ColumnChart(container);
    chart.draw(dataTable, options);
  }, [revenueSeries, period]);

  useEffect(() => {
    let active = true;
    loadGoogleCharts()
      .then(() => {
        if (!active) return;
        setChartError(false);
        setChartReady(true);
        drawChart();
      })
      .catch(() => {
        if (!active) return;
        setChartError(true);
      });

    return () => {
      active = false;
    };
  }, [drawChart]);

  useEffect(() => {
    if (!chartReady) return;
    const handleResize = () => drawChart();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [chartReady, drawChart]);

  const todaySummary = revenueSummary?.today || { revenue: 0, orders: 0 };
  const monthSummary = revenueSummary?.thisMonth || { revenue: 0, orders: 0 };
  const yearSummary = revenueSummary?.thisYear || { revenue: 0, orders: 0 };

  return (
    <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h3 className="text-base font-black text-[#10243A] flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#F97316]" />
            Doanh Thu Ngày / Tháng / Năm (Google Charts)
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Thống kê đơn hàng đã xác nhận và đang xử lý/hoàn thành theo múi giờ Việt Nam
          </p>
        </div>

        <div className="inline-flex bg-slate-100 p-1 rounded-2xl self-start">
          {PERIOD_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPeriod(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                period === tab.id
                  ? 'bg-[#10243A] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#10243A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Summary pills: Ngày / Tháng / Năm */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
          <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5 uppercase">
            <Calendar className="w-3.5 h-3.5 text-[#F97316]" /> Doanh Thu Hôm Nay
          </span>
          <p className="text-lg font-black text-[#10243A] mt-1">{formatVND(todaySummary.revenue)}</p>
          <span className="text-[11px] font-semibold text-slate-500">{todaySummary.orders} đơn xác nhận</span>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
          <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5 uppercase">
            <Calendar className="w-3.5 h-3.5 text-blue-600" /> Doanh Thu Tháng Này
          </span>
          <p className="text-lg font-black text-[#10243A] mt-1">{formatVND(monthSummary.revenue)}</p>
          <span className="text-[11px] font-semibold text-slate-500">{monthSummary.orders} đơn xác nhận</span>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
          <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5 uppercase">
            <Calendar className="w-3.5 h-3.5 text-emerald-600" /> Doanh Thu Năm Nay
          </span>
          <p className="text-lg font-black text-emerald-600 mt-1">{formatVND(yearSummary.revenue)}</p>
          <span className="text-[11px] font-semibold text-slate-500">{yearSummary.orders} đơn xác nhận</span>
        </div>
      </div>

      {/* Google Charts canvas */}
      <div className="w-full min-h-[300px] relative">
        {chartError ? (
          <div className="h-[300px] flex items-center justify-center rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-xs font-bold text-slate-500">
            Không tải được Google Charts (vui lòng kiểm tra kết nối mạng).
          </div>
        ) : (
          <>
            {!chartReady && (
              <div className="absolute inset-0 flex items-center justify-center text-xs font-bold text-slate-400">
                Đang tải biểu đồ Google Charts...
              </div>
            )}
            <div ref={chartContainerRef} className="w-full h-[300px]" />
          </>
        )}
      </div>
    </div>
  );
}

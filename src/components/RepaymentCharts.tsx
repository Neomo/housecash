import React, { useState, useId, useMemo } from 'react';
import { CalculationResult, LoanInputConfig, MonthlyPaymentItem } from '../types/mortgage';
import { formatCurrency, formatWan, calculateSingleLoanSchedule, round2 } from '../utils/mortgageCalculator';
import { BarChart3, TrendingDown, PieChart, Calendar, Info, LineChart, TrendingUp, Sparkles, Activity } from 'lucide-react';

interface RepaymentChartsProps {
  config: LoanInputConfig;
  result: CalculationResult;
}

export const RepaymentCharts: React.FC<RepaymentChartsProps> = ({ config, result }) => {
  const [activeTab, setActiveTab] = useState<'trend' | 'balance' | 'sensitivity' | 'yearly' | 'donut'>('trend');
  const [hoveredPoint, setHoveredPoint] = useState<{
    index: number;
    x: number;
    y: number;
    item: MonthlyPaymentItem;
  } | null>(null);

  const [hoveredYear, setHoveredYear] = useState<number | null>(null);
  const [hoveredSensitivityRate, setHoveredSensitivityRate] = useState<number | null>(null);

  const filterId = useId();

  const schedule = result.monthlySchedule;
  const yearly = result.yearlySchedule;
  const baselineSchedule = result.baseline?.monthlySchedule || [];
  const trendSchedule = result.hasPrepayment
    ? schedule.filter((it) => !it.isPrepaymentMonth)
    : schedule;

  // Chart dimensions
  const chartWidth = 800;
  const chartHeight = 280;
  const padding = { top: 25, right: 30, bottom: 35, left: 65 };
  const innerWidth = chartWidth - padding.left - padding.right;
  const innerHeight = chartHeight - padding.top - padding.bottom;

  // Max value for Trend chart (payment) - calculated from trendSchedule without lump-sum prepayment spike
  const maxPayment =
    trendSchedule.length > 0 ? Math.max(...trendSchedule.map((it) => it.payment), 1) : 1;
  const maxBalance =
    schedule.length > 0
      ? Math.max(...schedule.map((it) => it.remainingBalance), result.loanPrincipal, 1)
      : Math.max(result.loanPrincipal, 1);

  // SVG coordinate helpers
  const getX = (index: number, total: number) => {
    return padding.left + (index / (total - 1 || 1)) * innerWidth;
  };

  const getYPayment = (val: number) => {
    return padding.top + innerHeight - (val / (maxPayment * 1.1)) * innerHeight;
  };

  const getYBalance = (val: number) => {
    return padding.top + innerHeight - (val / (maxBalance * 1.05)) * innerHeight;
  };

  // Build Balance Curve Path
  const balancePoints = schedule.map((it, idx) => ({
    x: getX(idx, schedule.length),
    y: getYBalance(it.remainingBalance),
  }));

  const balancePathD = balancePoints.reduce((acc, pt, i) => {
    return i === 0 ? `M ${pt.x},${pt.y}` : `${acc} L ${pt.x},${pt.y}`;
  }, '');

  const balanceAreaD =
    balancePoints.length > 0
      ? `${balancePathD} L ${balancePoints[balancePoints.length - 1]?.x || 0},${
          padding.top + innerHeight
        } L ${padding.left},${padding.top + innerHeight} Z`
      : '';

  // Baseline balance path (if prepayment is active)
  let baselinePathD = '';
  if (result.hasPrepayment && baselineSchedule.length > 0) {
    const basePts = baselineSchedule.map((it, idx) => ({
      x: getX(idx, baselineSchedule.length),
      y: getYBalance(it.remainingBalance),
    }));
    baselinePathD = basePts.reduce((acc, pt, i) => {
      return i === 0 ? `M ${pt.x},${pt.y}` : `${acc} L ${pt.x},${pt.y}`;
    }, '');
  }

  // Prepayment index
  const prepIndex = schedule.findIndex((it) => it.isPrepaymentMonth);
  const prepPoint = prepIndex >= 0 ? balancePoints[prepIndex] : null;

  // Donut chart calculations
  const totalPrincipal = result.loanPrincipal;
  const totalInterest = result.totalInterest;
  const totalAmount = totalPrincipal + totalInterest;
  const principalRatio = totalAmount > 0 ? totalPrincipal / totalAmount : 1;
  const interestRatio = totalAmount > 0 ? totalInterest / totalAmount : 0;

  // Donut geometry
  const donutSize = 220;
  const center = donutSize / 2;
  const radius = 80;
  const strokeWidth = 32;
  const circumference = 2 * Math.PI * radius;
  const principalStrokeDash = circumference * principalRatio;
  const interestStrokeDash = circumference * interestRatio;

  // Sensitivity Analysis across Interest Rates (2.0% to 5.5%)
  const sensitivityData = useMemo(() => {
    const isRemaining = config.calculationMode === 'remaining_loan';
    const rawRate = isRemaining ? config.currentRate : config.annualRate;
    const activeRate = Number.isFinite(rawRate) && rawRate > 0 ? rawRate : 3.3;
    const prepAmount = isRemaining
      ? (config.remainingPrepaymentAmount || 20) * 10000
      : (config.prepaymentAmount || 20) * 10000;
    const prepMode = isRemaining
      ? (config.remainingPrepaymentMode === 'none' ? 'reduce_term' : config.remainingPrepaymentMode)
      : (config.prepaymentMode === 'none' ? 'reduce_term' : config.prepaymentMode);

    const principal = isRemaining ? config.remainingPrincipal * 10000 : config.totalAmount * 10000;
    const totalMonths = isRemaining ? config.remainingMonths : config.termYears * 12;
    const startYear = isRemaining ? config.nextPaymentYear : config.startYear;
    const startMonth = isRemaining ? config.nextPaymentMonth : config.startMonth;
    const prepMonth = isRemaining ? 1 : (config.prepaymentMonth || 36);

    // Standard rate ticks + activeRate
    const standardRates = [2.0, 2.25, 2.5, 2.75, 3.0, 3.25, 3.5, 3.75, 4.0, 4.25, 4.5, 4.75, 5.0, 5.25, 5.5];
    const rateSet = new Set(standardRates);
    rateSet.add(round2(activeRate));
    const sortedRates = Array.from(rateSet).sort((a, b) => a - b);

    const points = sortedRates.map((rate) => {
      // 1. Without prepayment
      const baseSched = calculateSingleLoanSchedule({
        principal,
        annualRate: rate,
        totalMonths,
        repaymentMethod: config.repaymentMethod,
        enablePrepayment: false,
        prepaymentMonth: 0,
        prepaymentAmount: 0,
        prepaymentMode: 'none',
        startYear,
        startMonth,
      });

      // 2. With prepayment
      const prepSched = calculateSingleLoanSchedule({
        principal,
        annualRate: rate,
        totalMonths,
        repaymentMethod: config.repaymentMethod,
        enablePrepayment: prepAmount > 0,
        prepaymentMonth: prepMonth,
        prepaymentAmount: prepAmount,
        prepaymentMode: prepMode,
        startYear,
        startMonth,
      });

      const baseInterest = baseSched.totalInterest;
      const prepInterest = prepSched.totalInterest;
      const savedInterest = Math.max(0, round2(baseInterest - prepInterest));
      const savedRatio = baseInterest > 0 ? (savedInterest / baseInterest) * 100 : 0;
      const isCurrent = Math.abs(rate - activeRate) < 0.001;

      return {
        rate,
        baseInterest,
        prepInterest,
        savedInterest,
        savedRatio,
        isCurrent,
        actualMonths: prepSched.actualMonths,
        shortenedMonths: totalMonths - prepSched.actualMonths,
        firstMonthPayment: prepSched.firstMonthPayment,
      };
    });

    const minRate = sortedRates[0];
    const maxRate = sortedRates[sortedRates.length - 1];
    const rateSpan = maxRate - minRate || 1;
    const maxInterest = Math.max(...points.map((p) => p.baseInterest), 1);

    // Compute SVG coordinates
    const chartPoints = points.map((p) => {
      const x = padding.left + ((p.rate - minRate) / rateSpan) * innerWidth;
      const yBase = padding.top + innerHeight - (p.baseInterest / (maxInterest * 1.08)) * innerHeight;
      const yPrep = padding.top + innerHeight - (p.prepInterest / (maxInterest * 1.08)) * innerHeight;
      return {
        ...p,
        x,
        yBase,
        yPrep,
      };
    });

    const baseLineD = chartPoints.reduce(
      (acc, pt, i) => (i === 0 ? `M ${pt.x},${pt.yBase}` : `${acc} L ${pt.x},${pt.yBase}`),
      ''
    );

    const prepLineD = chartPoints.reduce(
      (acc, pt, i) => (i === 0 ? `M ${pt.x},${pt.yPrep}` : `${acc} L ${pt.x},${pt.yPrep}`),
      ''
    );

    // Shaded area between Base Line and Prep Line
    const reversedPrep = [...chartPoints].reverse();
    const areaD =
      `${baseLineD} L ${reversedPrep[0].x},${reversedPrep[0].yPrep} ` +
      reversedPrep.slice(1).map((pt) => `L ${pt.x},${pt.yPrep}`).join(' ') +
      ' Z';

    const currentPoint = chartPoints.find((p) => p.isCurrent) || chartPoints[0];

    return {
      points: chartPoints,
      baseLineD,
      prepLineD,
      areaD,
      minRate,
      maxRate,
      maxInterest,
      currentPoint,
      activeRate,
      prepAmount,
      prepMode,
    };
  }, [config, padding.left, innerWidth, padding.top, innerHeight]);

  if (schedule.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-400">
        请输入有效的贷款本金、期数与利率后查看还款走势图表
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-base font-bold text-slate-900 tracking-tight">
            还款走势与多维可视化
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            直观展现本金、利息与还款周期的动态演化规律
          </p>
        </div>

        {/* Chart View Switcher */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs font-medium flex-wrap">
          <button
            type="button"
            onClick={() => setActiveTab('trend')}
            className={`px-3 py-1.5 rounded-md transition-all ${
              activeTab === 'trend'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            月供本息走势
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('balance')}
            className={`px-3 py-1.5 rounded-md transition-all ${
              activeTab === 'balance'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            剩余本金曲线
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sensitivity')}
            className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1.5 ${
              activeTab === 'sensitivity'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-blue-600" />
            <span>利率敏感度分析</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('yearly')}
            className={`px-3 py-1.5 rounded-md transition-all ${
              activeTab === 'yearly'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            年度还款柱状
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('donut')}
            className={`px-3 py-1.5 rounded-md transition-all ${
              activeTab === 'donut'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            本息占比环形
          </button>
        </div>
      </div>

      {/* Chart Canvas Area */}
      <div className="mt-4">
        {/* TAB 1: Monthly Payment Trend (Principal vs Interest) */}
        {activeTab === 'trend' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500 flex-wrap gap-2">
              <div className="flex items-center gap-4 flex-wrap">
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs bg-blue-600 inline-block"></span>
                  <span>偿还本金 (逐月增加)</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs bg-amber-500 inline-block"></span>
                  <span>偿还利息 (逐月递减)</span>
                </span>
                {result.hasPrepayment && (
                  <span className="text-[11px] text-emerald-700 font-medium">
                    {schedule[0]?.isPrepaymentMonth
                      ? '已隐藏含大额提前还款的第1期，自第2期起展示正常月供走势'
                      : `已过滤第${config.prepaymentMonth}期提前还款大额支出，展示常规月供走势`}
                  </span>
                )}
              </div>
              <span className="text-[11px] text-slate-400">
                鼠标移至图表可查看当期本息详细数值
              </span>
            </div>

            {trendSchedule.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500 bg-slate-50 rounded-lg border border-slate-100">
                本次提前还款已在第1期全部结清剩余本金，后续无月供还款走势。
              </div>
            ) : (
            <div className="relative overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                className="w-full h-auto select-none"
                style={{ minWidth: '600px' }}
                onMouseLeave={() => setHoveredPoint(null)}
              >
                {/* Grid Lines */}
                {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
                  const y = padding.top + innerHeight * (1 - pct);
                  const val = maxPayment * 1.1 * pct;
                  return (
                    <g key={idx}>
                      <line
                        x1={padding.left}
                        y1={y}
                        x2={chartWidth - padding.right}
                        y2={y}
                        stroke="#f1f5f9"
                        strokeDasharray={pct === 0 ? '' : '3 3'}
                      />
                      <text
                        x={padding.left - 8}
                        y={y + 4}
                        textAnchor="end"
                        fontSize="10"
                        fill="#94a3b8"
                        fontFamily="monospace"
                      >
                        {formatCurrency(val, false)}
                      </text>
                    </g>
                  );
                })}

                {/* Vertical Step Markers (First displayed period + Every 5 Years = 60 months) */}
                {trendSchedule.map((it, idx) => {
                  if (idx === 0 || it.monthIndex % 60 === 0) {
                    const x = getX(idx, trendSchedule.length);
                    return (
                      <g key={it.monthIndex}>
                        <line
                          x1={x}
                          y1={padding.top}
                          x2={x}
                          y2={padding.top + innerHeight}
                          stroke="#f8fafc"
                        />
                        <text
                          x={x}
                          y={chartHeight - 12}
                          textAnchor="middle"
                          fontSize="10"
                          fill="#64748b"
                          fontFamily="monospace"
                        >
                          {idx === 0 ? `第${it.monthIndex}期` : `第${it.monthIndex / 12}年`}
                        </text>
                      </g>
                    );
                  }
                  return null;
                })}

                {/* Sampled Bars for Trend (excluding prepayment lump-sum month) */}
                {trendSchedule.map((item, idx) => {
                  const step = Math.max(1, Math.floor(trendSchedule.length / 90));
                  if (idx % step !== 0 && idx !== trendSchedule.length - 1) return null;

                  const x = getX(idx, trendSchedule.length);
                  const barWidth = Math.max(3, innerWidth / (trendSchedule.length / step) - 1.5);

                  // Normalized height for interest & principal
                  const interestHeight = (item.interest / (maxPayment * 1.1)) * innerHeight;
                  const principalHeight = (item.principal / (maxPayment * 1.1)) * innerHeight;

                  const yBottom = padding.top + innerHeight;
                  const yInterestTop = yBottom - interestHeight;
                  const yPrincipalTop = yInterestTop - principalHeight;

                  const isHovered = hoveredPoint?.index === idx;

                  return (
                    <g
                      key={item.monthIndex}
                      className="cursor-pointer transition-opacity"
                      onMouseEnter={() => {
                        setHoveredPoint({
                          index: idx,
                          x,
                          y: yPrincipalTop,
                          item,
                        });
                      }}
                    >
                      {/* Interest Portion (Bottom) */}
                      <rect
                        x={x - barWidth / 2}
                        y={yInterestTop}
                        width={barWidth}
                        height={Math.max(1, interestHeight)}
                        fill="#F59E0B"
                        opacity={isHovered ? 1 : 0.8}
                        rx="1"
                      />
                      {/* Principal Portion (Top) */}
                      <rect
                        x={x - barWidth / 2}
                        y={yPrincipalTop}
                        width={barWidth}
                        height={Math.max(1, principalHeight)}
                        fill="#2563EB"
                        opacity={isHovered ? 1 : 0.85}
                        rx="1"
                      />
                    </g>
                  );
                })}

                {/* Prepayment Inflection Marker (when prepayment occurred mid-schedule after period 1) */}
                {result.hasPrepayment && !schedule[0]?.isPrepaymentMonth && (() => {
                  const postPrepIdx = trendSchedule.findIndex(
                    (it) => it.monthIndex > config.prepaymentMonth
                  );
                  if (postPrepIdx <= 0) return null;
                  const markerX =
                    (getX(postPrepIdx - 1, trendSchedule.length) +
                      getX(postPrepIdx, trendSchedule.length)) /
                    2;
                  return (
                    <g pointerEvents="none">
                      <line
                        x1={markerX}
                        y1={padding.top}
                        x2={markerX}
                        y2={padding.top + innerHeight}
                        stroke="#10B981"
                        strokeWidth="1.5"
                        strokeDasharray="4 2"
                      />
                      <circle cx={markerX} cy={padding.top + 6} r="3.5" fill="#10B981" />
                      <text
                        x={markerX}
                        y={padding.top - 8}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="bold"
                        fill="#047857"
                      >
                        提前还款节点
                      </text>
                    </g>
                  );
                })()}

                {/* Tooltip Overlay */}
                {hoveredPoint && (
                  <g pointerEvents="none">
                    <line
                      x1={hoveredPoint.x}
                      y1={padding.top}
                      x2={hoveredPoint.x}
                      y2={padding.top + innerHeight}
                      stroke="#3B82F6"
                      strokeWidth="1"
                      strokeDasharray="2 2"
                    />
                    <circle
                      cx={hoveredPoint.x}
                      cy={hoveredPoint.y}
                      r="4"
                      fill="#2563EB"
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                  </g>
                )}
              </svg>

              {/* Floating Tooltip Div */}
              {hoveredPoint && (
                <div
                  className="absolute pointer-events-none bg-slate-900/95 text-white p-3 rounded-lg shadow-xl text-xs z-20 backdrop-blur"
                  style={{
                    left: `${Math.min(
                      Math.max(hoveredPoint.x - 80, 10),
                      chartWidth - 190
                    )}px`,
                    top: `${Math.max(hoveredPoint.y - 110, 10)}px`,
                  }}
                >
                  <div className="font-semibold text-slate-200 border-b border-slate-700/80 pb-1 mb-1.5 flex justify-between gap-4">
                    <span>
                      第 {hoveredPoint.item.monthIndex} 期 (
                      {hoveredPoint.item.calendarYear}年{hoveredPoint.item.calendarMonth}月)
                    </span>
                    {hoveredPoint.item.isPrepaymentMonth && (
                      <span className="text-emerald-400 font-bold">提前还款月</span>
                    )}
                  </div>
                  <div className="space-y-1 font-mono text-[11px]">
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-400">当月还款:</span>
                      <span className="font-bold text-white">
                        {formatCurrency(hoveredPoint.item.payment)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-blue-300">当月本金:</span>
                      <span>{formatCurrency(hoveredPoint.item.principal)}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-amber-300">当月利息:</span>
                      <span>{formatCurrency(hoveredPoint.item.interest)}</span>
                    </div>
                    {hoveredPoint.item.prepayment > 0 && (
                      <div className="flex justify-between gap-4 text-emerald-400 font-bold">
                        <span>提前还款本金:</span>
                        <span>{formatCurrency(hoveredPoint.item.prepayment)}</span>
                      </div>
                    )}
                    <div className="flex justify-between gap-4 border-t border-slate-700/60 pt-1 text-slate-300">
                      <span>剩余本金:</span>
                      <span>{formatCurrency(hoveredPoint.item.remainingBalance)}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
            )}
          </div>
        )}

        {/* TAB 2: Remaining Balance Curve */}
        {activeTab === 'balance' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500 flex-wrap gap-2">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1.5">
                  <span className="w-3.5 h-1 rounded-full bg-emerald-600 inline-block"></span>
                  <span className="text-slate-800 font-medium">当前还款方案剩余本金</span>
                </span>
                {result.hasPrepayment && (
                  <span className="flex items-center gap-1.5">
                    <span className="w-3.5 h-0.5 border-t-2 border-dashed border-slate-400 inline-block"></span>
                    <span className="text-slate-500">原计划无提前还款曲线</span>
                  </span>
                )}
              </div>
              <span className="text-slate-400 text-[11px]">
                直观对比提前还款使本金曲线快速下坠或提前归零的轨迹
              </span>
            </div>

            <div className="relative overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                className="w-full h-auto select-none"
                style={{ minWidth: '600px' }}
              >
                <defs>
                  <linearGradient id={`balanceGrad-${filterId}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10B981" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#10B981" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Y Axis Grid Lines */}
                {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
                  const y = padding.top + innerHeight * (1 - pct);
                  const val = maxBalance * 1.05 * pct;
                  return (
                    <g key={idx}>
                      <line
                        x1={padding.left}
                        y1={y}
                        x2={chartWidth - padding.right}
                        y2={y}
                        stroke="#f1f5f9"
                        strokeDasharray={pct === 0 ? '' : '3 3'}
                      />
                      <text
                        x={padding.left - 8}
                        y={y + 4}
                        textAnchor="end"
                        fontSize="10"
                        fill="#94a3b8"
                        fontFamily="monospace"
                      >
                        {formatWan(val, 0)}
                      </text>
                    </g>
                  );
                })}

                {/* Baseline path without prepayment (dashed) */}
                {baselinePathD && (
                  <path
                    d={baselinePathD}
                    fill="none"
                    stroke="#94A3B8"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                  />
                )}

                {/* Active Plan Area */}
                <path d={balanceAreaD} fill={`url(#balanceGrad-${filterId})`} />

                {/* Active Plan Balance Line */}
                <path
                  d={balancePathD}
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />

                {/* Prepayment Drop Point Marker */}
                {prepPoint && (
                  <g>
                    <line
                      x1={prepPoint.x}
                      y1={padding.top}
                      x2={prepPoint.x}
                      y2={padding.top + innerHeight}
                      stroke="#059669"
                      strokeWidth="1.5"
                      strokeDasharray="3 3"
                    />
                    <circle
                      cx={prepPoint.x}
                      cy={prepPoint.y}
                      r="5"
                      fill="#059669"
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                    <text
                      x={prepPoint.x}
                      y={prepPoint.y - 12}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="bold"
                      fill="#065F46"
                    >
                      提前还款 {(result.prepaymentAmount / 10000).toFixed(0)}万
                    </text>
                  </g>
                )}

                {/* X Axis labels */}
                {schedule.map((it, idx) => {
                  if (it.monthIndex % 60 === 0 || it.monthIndex === 1) {
                    const x = getX(idx, schedule.length);
                    return (
                      <text
                        key={idx}
                        x={x}
                        y={chartHeight - 12}
                        textAnchor="middle"
                        fontSize="10"
                        fill="#64748b"
                        fontFamily="monospace"
                      >
                        {it.monthIndex === 1 ? '第1期' : `第${it.monthIndex / 12}年`}
                      </text>
                    );
                  }
                  return null;
                })}
              </svg>
            </div>
          </div>
        )}

        {/* TAB 3: Yearly Summary Chart */}
        {activeTab === 'yearly' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs bg-blue-600 inline-block"></span>
                  <span>当年归还本金</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs bg-amber-500 inline-block"></span>
                  <span>当年偿还利息</span>
                </span>
                {result.hasPrepayment && (
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-xs bg-emerald-500 inline-block"></span>
                    <span>提前还款本金</span>
                  </span>
                )}
              </div>
              <span className="text-[11px] text-slate-400">总计 {yearly.length} 个还款年度</span>
            </div>

            <div className="relative overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                className="w-full h-auto select-none"
                style={{ minWidth: '600px' }}
              >
                {/* Find max yearly payment */}
                {(() => {
                  const maxYearPayment = Math.max(...yearly.map((y) => y.totalPayment), 1);

                  return (
                    <>
                      {/* Grid */}
                      {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
                        const y = padding.top + innerHeight * (1 - pct);
                        const val = maxYearPayment * 1.1 * pct;
                        return (
                          <g key={idx}>
                            <line
                              x1={padding.left}
                              y1={y}
                              x2={chartWidth - padding.right}
                              y2={y}
                              stroke="#f1f5f9"
                              strokeDasharray={pct === 0 ? '' : '3 3'}
                            />
                            <text
                              x={padding.left - 8}
                              y={y + 4}
                              textAnchor="end"
                              fontSize="10"
                              fill="#94a3b8"
                              fontFamily="monospace"
                            >
                              {formatWan(val, 1)}
                            </text>
                          </g>
                        );
                      })}

                      {/* Bars */}
                      {yearly.map((item, idx) => {
                        const x =
                          padding.left +
                          (idx / (yearly.length || 1)) * innerWidth +
                          innerWidth / (yearly.length * 2);
                        const barW = Math.max(6, (innerWidth / yearly.length) * 0.7);

                        const intH =
                          (item.totalInterest / (maxYearPayment * 1.1)) * innerHeight;
                        const prinH =
                          (item.totalPrincipal / (maxYearPayment * 1.1)) * innerHeight;
                        const prepH =
                          (item.totalPrepayment / (maxYearPayment * 1.1)) * innerHeight;

                        const yBase = padding.top + innerHeight;
                        const yInt = yBase - intH;
                        const yPrin = yInt - prinH;
                        const yPrep = yPrin - prepH;

                        const isHov = hoveredYear === item.calendarYear;

                        return (
                          <g
                            key={item.calendarYear}
                            className="cursor-pointer"
                            onMouseEnter={() => setHoveredYear(item.calendarYear)}
                            onMouseLeave={() => setHoveredYear(null)}
                          >
                            {/* Interest */}
                            <rect
                              x={x - barW / 2}
                              y={yInt}
                              width={barW}
                              height={Math.max(1, intH)}
                              fill="#F59E0B"
                              opacity={isHov ? 1 : 0.8}
                            />
                            {/* Principal */}
                            <rect
                              x={x - barW / 2}
                              y={yPrin}
                              width={barW}
                              height={Math.max(1, prinH)}
                              fill="#2563EB"
                              opacity={isHov ? 1 : 0.85}
                            />
                            {/* Prepayment */}
                            {prepH > 0 && (
                              <rect
                                x={x - barW / 2}
                                y={yPrep}
                                width={barW}
                                height={Math.max(1, prepH)}
                                fill="#10B981"
                                opacity={isHov ? 1 : 0.9}
                              />
                            )}

                            {/* Label */}
                            <text
                              x={x}
                              y={chartHeight - 12}
                              textAnchor="middle"
                              fontSize="9"
                              fill="#64748b"
                              fontFamily="monospace"
                            >
                              {item.yearIndex % 2 === 1 || yearly.length <= 15
                                ? `${item.calendarYear}`
                                : ''}
                            </text>
                          </g>
                        );
                      })}
                    </>
                  );
                })()}
              </svg>
            </div>
          </div>
        )}

        {/* TAB 4: Principal vs Interest Donut */}
        {activeTab === 'donut' && (
          <div className="py-4 flex flex-col md:flex-row items-center justify-around gap-8">
            {/* SVG Donut */}
            <div className="relative flex items-center justify-center">
              <svg width={donutSize} height={donutSize} className="-rotate-90">
                {/* Background Ring */}
                <circle
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="transparent"
                  stroke="#F1F5F9"
                  strokeWidth={strokeWidth}
                />
                {/* Principal Segment */}
                <circle
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="transparent"
                  stroke="#2563EB"
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${principalStrokeDash} ${circumference}`}
                  strokeDashoffset={0}
                  className="transition-all duration-500"
                />
                {/* Interest Segment */}
                <circle
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="transparent"
                  stroke="#F59E0B"
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${interestStrokeDash} ${circumference}`}
                  strokeDashoffset={-principalStrokeDash}
                  className="transition-all duration-500"
                />
              </svg>

              {/* Center Metrics */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                <span className="text-xs text-slate-500 font-medium">还款总额</span>
                <span className="text-lg font-bold text-slate-900 font-mono">
                  {formatWan(totalAmount)}
                </span>
                <span className="text-[11px] text-slate-400">
                  利息占比 {(interestRatio * 100).toFixed(1)}%
                </span>
              </div>
            </div>

            {/* Legend & Breakdown Details */}
            <div className="space-y-4 max-w-sm w-full">
              <div className="p-3 rounded-lg border border-blue-200/80 bg-blue-50/50">
                <div className="flex items-center justify-between text-xs font-semibold text-blue-900">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
                    贷款本金
                  </span>
                  <span className="font-mono">{(principalRatio * 100).toFixed(1)}%</span>
                </div>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="text-base font-bold font-mono text-blue-950">
                    {formatCurrency(totalPrincipal)}
                  </span>
                  <span className="text-xs text-blue-700 font-mono">
                    {formatWan(totalPrincipal)}
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-lg border border-amber-200/80 bg-amber-50/50">
                <div className="flex items-center justify-between text-xs font-semibold text-amber-900">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                    支付利息总额
                  </span>
                  <span className="font-mono">{(interestRatio * 100).toFixed(1)}%</span>
                </div>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="text-base font-bold font-mono text-amber-950">
                    {formatCurrency(totalInterest)}
                  </span>
                  <span className="text-xs text-amber-700 font-mono">
                    {formatWan(totalInterest)}
                  </span>
                </div>
              </div>

              {result.hasPrepayment && (
                <div className="p-3 rounded-lg border border-emerald-200/80 bg-emerald-50/50">
                  <div className="flex items-center justify-between text-xs font-semibold text-emerald-900">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-600"></span>
                      提前还款省下利息
                    </span>
                    <span className="font-mono text-emerald-700">节省利息</span>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between">
                    <span className="text-base font-bold font-mono text-emerald-950">
                      {formatCurrency(result.savedInterest)}
                    </span>
                    <span className="text-xs text-emerald-700 font-mono">
                      {formatWan(result.savedInterest)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: Interest Rate Sensitivity Analysis */}
        {activeTab === 'sensitivity' && (
          <div className="space-y-4">
            {/* Header info & Legend */}
            <div className="flex items-center justify-between text-xs text-slate-500 flex-wrap gap-2">
              <div className="flex items-center gap-4 flex-wrap">
                <span className="flex items-center gap-1.5">
                  <span className="w-3.5 h-1 rounded-full bg-amber-500 inline-block"></span>
                  <span className="text-slate-800 font-medium">不提前还款总利息支出</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3.5 h-1 rounded-full bg-blue-600 inline-block"></span>
                  <span className="text-slate-800 font-medium">提前还款后总利息支出</span>
                </span>
                <span className="flex items-center gap-1.5 text-emerald-700">
                  <span className="w-3.5 h-3.5 rounded-xs bg-emerald-500/25 border border-emerald-500 inline-block"></span>
                  <span className="font-semibold">提前还款省息空间 (两者差额)</span>
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                移至各利率点查看不同利率下的总利息与省息对比
              </div>
            </div>

            {/* SVG Chart Container */}
            <div className="relative overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                className="w-full h-auto select-none"
                style={{ minWidth: '600px' }}
                onMouseLeave={() => setHoveredSensitivityRate(null)}
              >
                <defs>
                  <linearGradient id={`sensitivityGrad-${filterId}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10B981" stopOpacity="0.30" />
                    <stop offset="100%" stopColor="#10B981" stopOpacity="0.06" />
                  </linearGradient>
                </defs>

                {/* Y-Axis Grid Lines & Values */}
                {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
                  const y = padding.top + innerHeight * (1 - pct);
                  const val = sensitivityData.maxInterest * 1.08 * pct;
                  return (
                    <g key={idx}>
                      <line
                        x1={padding.left}
                        y1={y}
                        x2={chartWidth - padding.right}
                        y2={y}
                        stroke="#f1f5f9"
                        strokeDasharray={pct === 0 ? '' : '3 3'}
                      />
                      <text
                        x={padding.left - 8}
                        y={y + 4}
                        textAnchor="end"
                        fontSize="10"
                        fill="#94a3b8"
                        fontFamily="monospace"
                      >
                        {formatWan(val, 0)}
                      </text>
                    </g>
                  );
                })}

                {/* X-Axis Rate Ticks */}
                {[2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5].map((rate) => {
                  const x =
                    padding.left +
                    ((rate - sensitivityData.minRate) /
                      (sensitivityData.maxRate - sensitivityData.minRate)) *
                      innerWidth;
                  return (
                    <g key={rate}>
                      <line
                        x1={x}
                        y1={padding.top + innerHeight}
                        x2={x}
                        y2={padding.top + innerHeight + 4}
                        stroke="#cbd5e1"
                      />
                      <text
                        x={x}
                        y={chartHeight - 12}
                        textAnchor="middle"
                        fontSize="10"
                        fill="#64748b"
                        fontFamily="monospace"
                      >
                        {rate.toFixed(1)}%
                      </text>
                    </g>
                  );
                })}

                {/* Shaded Area between Baseline and Prepayment Line */}
                <path d={sensitivityData.areaD} fill={`url(#sensitivityGrad-${filterId})`} />

                {/* Baseline Total Interest Line (Amber/Orange) */}
                <path
                  d={sensitivityData.baseLineD}
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />

                {/* Post-Prepayment Total Interest Line (Blue) */}
                <path
                  d={sensitivityData.prepLineD}
                  fill="none"
                  stroke="#2563EB"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />

                {/* Current Active Rate Indicator Vertical Line */}
                {sensitivityData.currentPoint && (
                  <g pointerEvents="none">
                    <line
                      x1={sensitivityData.currentPoint.x}
                      y1={padding.top}
                      x2={sensitivityData.currentPoint.x}
                      y2={padding.top + innerHeight}
                      stroke="#10B981"
                      strokeWidth="1.5"
                      strokeDasharray="4 2"
                    />
                    <circle
                      cx={sensitivityData.currentPoint.x}
                      cy={sensitivityData.currentPoint.yBase}
                      r="4"
                      fill="#F59E0B"
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                    <circle
                      cx={sensitivityData.currentPoint.x}
                      cy={sensitivityData.currentPoint.yPrep}
                      r="4"
                      fill="#2563EB"
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                    {/* Badge tag */}
                    <rect
                      x={sensitivityData.currentPoint.x - 48}
                      y={padding.top - 20}
                      width={96}
                      height={18}
                      rx="4"
                      fill="#10B981"
                    />
                    <text
                      x={sensitivityData.currentPoint.x}
                      y={padding.top - 8}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="bold"
                      fill="#ffffff"
                    >
                      当前执行 {sensitivityData.activeRate}%
                    </text>
                  </g>
                )}

                {/* Hover Interaction Vertical Column Catchers */}
                {sensitivityData.points.map((pt) => {
                  const barWidth = innerWidth / sensitivityData.points.length;
                  const isHovered = hoveredSensitivityRate === pt.rate;
                  return (
                    <g
                      key={pt.rate}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredSensitivityRate(pt.rate)}
                    >
                      <rect
                        x={pt.x - barWidth / 2}
                        y={padding.top}
                        width={barWidth}
                        height={innerHeight}
                        fill="transparent"
                      />
                      {isHovered && (
                        <g pointerEvents="none">
                          <line
                            x1={pt.x}
                            y1={padding.top}
                            x2={pt.x}
                            y2={padding.top + innerHeight}
                            stroke="#3B82F6"
                            strokeWidth="1"
                            strokeDasharray="2 2"
                          />
                          <circle
                            cx={pt.x}
                            cy={pt.yBase}
                            r="5"
                            fill="#F59E0B"
                            stroke="#ffffff"
                            strokeWidth="2"
                          />
                          <circle
                            cx={pt.x}
                            cy={pt.yPrep}
                            r="5"
                            fill="#2563EB"
                            stroke="#ffffff"
                            strokeWidth="2"
                          />
                        </g>
                      )}
                    </g>
                  );
                })}
              </svg>

              {/* Floating Tooltip */}
              {(() => {
                const activePt =
                  hoveredSensitivityRate !== null
                    ? sensitivityData.points.find((p) => p.rate === hoveredSensitivityRate)
                    : null;
                if (!activePt) return null;

                const tooltipX = Math.min(Math.max(activePt.x - 90, 10), chartWidth - 220);
                const tooltipY = Math.max(activePt.yPrep - 135, 10);

                let economicEvaluation = '利率适中，收益优于普通稳健理财';
                let evalColor = 'text-blue-400';
                if (activePt.rate >= 4.0) {
                  economicEvaluation = '高利率环境，提前还款省息性价比极高！';
                  evalColor = 'text-emerald-400';
                } else if (activePt.rate <= 2.8) {
                  economicEvaluation = '低利率环境，借贷成本低，可保留流动性';
                  evalColor = 'text-amber-400';
                }

                return (
                  <div
                    className="absolute pointer-events-none bg-slate-900/95 text-white p-3 rounded-lg shadow-xl text-xs z-20 backdrop-blur w-54"
                    style={{ left: `${tooltipX}px`, top: `${tooltipY}px` }}
                  >
                    <div className="font-semibold text-slate-200 border-b border-slate-700/80 pb-1 mb-1.5 flex justify-between items-center">
                      <span className="font-mono text-sm text-white">
                        年利率 {activePt.rate.toFixed(2)}%
                      </span>
                      {activePt.isCurrent && (
                        <span className="text-[10px] bg-emerald-700 text-white px-1.5 py-0.2 rounded font-medium">
                          当前执行
                        </span>
                      )}
                    </div>
                    <div className="space-y-1 font-mono text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-amber-300">原计划总利息:</span>
                        <span>{formatWan(activePt.baseInterest)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-blue-300">提前还款后利息:</span>
                        <span>{formatWan(activePt.prepInterest)}</span>
                      </div>
                      <div className="flex justify-between border-t border-slate-700/60 pt-1 text-emerald-400 font-bold">
                        <span>可节省利息:</span>
                        <span>{formatWan(activePt.savedInterest)}</span>
                      </div>
                      <div className="flex justify-between text-slate-400 text-[10px]">
                        <span>利息降幅:</span>
                        <span>{activePt.savedRatio.toFixed(1)}%</span>
                      </div>
                    </div>
                    <div className={`mt-2 pt-1.5 border-t border-slate-800 text-[10px] font-sans ${evalColor}`}>
                      {economicEvaluation}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Sensitivity Analytical Insight Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1">
                <div className="text-[11px] text-slate-500 font-medium">
                  当前利率 ({sensitivityData.activeRate}%) 省息收益
                </div>
                <div className="text-base font-bold font-mono text-emerald-700">
                  {formatCurrency(sensitivityData.currentPoint.savedInterest)}
                </div>
                <div className="text-[11px] text-slate-500">
                  利息直接降低 {sensitivityData.currentPoint.savedRatio.toFixed(1)}%
                </div>
              </div>

              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1">
                <div className="text-[11px] text-slate-500 font-medium">
                  高利率情境 (4.50%) 省息对比
                </div>
                {(() => {
                  const pt45 =
                    sensitivityData.points.find((p) => Math.abs(p.rate - 4.5) < 0.01) ||
                    sensitivityData.points[sensitivityData.points.length - 1];
                  const diff = pt45.savedInterest - sensitivityData.currentPoint.savedInterest;
                  return (
                    <>
                      <div className="text-base font-bold font-mono text-amber-700">
                        {formatCurrency(pt45.savedInterest)}
                      </div>
                      <div className="text-[11px] text-amber-600">
                        比当前利率多省 {formatWan(diff)}
                      </div>
                    </>
                  );
                })()}
              </div>

              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1">
                <div className="text-[11px] text-slate-500 font-medium">
                  低利率情境 (2.50%) 资金对比
                </div>
                {(() => {
                  const pt25 =
                    sensitivityData.points.find((p) => Math.abs(p.rate - 2.5) < 0.01) ||
                    sensitivityData.points[0];
                  return (
                    <>
                      <div className="text-base font-bold font-mono text-blue-700">
                        {formatCurrency(pt25.savedInterest)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        利息成本低，资金可留作备用
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>

            {/* Economic Decision Guide */}
            <div className="p-3.5 bg-blue-50/60 rounded-lg border border-blue-200/80 text-xs space-y-1.5">
              <div className="font-semibold text-blue-900 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                <span>利率变动对提前还款经济性的决定性规律</span>
              </div>
              <p className="text-slate-600 leading-relaxed text-[11px]">
                1. <strong>利息敏感度递增效应</strong>：随着利率提升，房贷利息支出呈陡峭的向上抛物线增长。利率每上浮 50BP (0.5%)，提前还款所能为你保住的利息就将显著放大。
              </p>
              <p className="text-slate-600 leading-relaxed text-[11px]">
                2. <strong>机会成本权衡法则</strong>：提前还款的本质收益率 = 房贷执行年利率（目前约为 {sensitivityData.activeRate}%）。如果家庭当前无风险或低风险理财年化收益低于该利率（如银行大额存单 1.8%~2.2%），则提前还款具有<strong>确定性财务超额收益</strong>。
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

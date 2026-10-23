import React, { useState, useMemo } from 'react';
import { CalculationResult, LoanInputConfig, MonthlyPaymentItem } from '../types/mortgage';
import { formatCurrency, formatWan } from '../utils/mortgageCalculator';
import {
  FileSpreadsheet,
  Search,
  ChevronLeft,
  ChevronRight,
  Filter,
  ArrowUpDown,
  CheckCircle2,
  Calendar,
  Layers,
} from 'lucide-react';

interface AmortizationTableProps {
  config: LoanInputConfig;
  result: CalculationResult;
  onExportExcel: () => void;
}

export const AmortizationTable: React.FC<AmortizationTableProps> = ({
  config,
  result,
  onExportExcel,
}) => {
  const [viewMode, setViewMode] = useState<'monthly' | 'yearly'>('monthly');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedYearFilter, setSelectedYearFilter] = useState<string>('all');
  const [pageSize, setPageSize] = useState<number>(24);
  const [currentPage, setCurrentPage] = useState<number>(1);

  const monthlySchedule = result.monthlySchedule;
  const yearlySchedule = result.yearlySchedule;

  // Available calendar years
  const availableYears = useMemo(() => {
    const years = Array.from(new Set(monthlySchedule.map((m) => m.calendarYear)));
    return years.sort((a, b) => a - b);
  }, [monthlySchedule]);

  // Filtered monthly items
  const filteredMonthly = useMemo(() => {
    return monthlySchedule.filter((item) => {
      // Year filter
      if (selectedYearFilter !== 'all' && item.calendarYear.toString() !== selectedYearFilter) {
        return false;
      }
      // Query filter (e.g. "第36期", "2026", "提前")
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchesPeriod = item.monthIndex.toString().includes(q);
        const matchesDate = `${item.calendarYear}年${item.calendarMonth}月`.includes(q);
        const matchesPrep = item.isPrepaymentMonth && '提前还款'.includes(q);
        return matchesPeriod || matchesDate || matchesPrep;
      }
      return true;
    });
  }, [monthlySchedule, selectedYearFilter, searchQuery]);

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(filteredMonthly.length / pageSize));
  const paginatedMonthly = useMemo(() => {
    if (pageSize === 9999) return filteredMonthly;
    const start = (currentPage - 1) * pageSize;
    return filteredMonthly.slice(start, start + pageSize);
  }, [filteredMonthly, currentPage, pageSize]);

  // Jump to prepayment month
  const handleJumpToPrepayment = () => {
    if (!result.hasPrepayment) return;
    const prepIdx = monthlySchedule.findIndex((it) => it.isPrepaymentMonth);
    if (prepIdx >= 0) {
      setViewMode('monthly');
      setSelectedYearFilter('all');
      setSearchQuery('');
      const targetPage = Math.floor(prepIdx / pageSize) + 1;
      setCurrentPage(targetPage);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
      {/* Table Header Controls */}
      <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900 tracking-tight">
              还款明细数据表
            </h2>
            <span className="text-xs text-slate-500 font-mono">
              共 {result.totalMonths} 期 / {result.yearlySchedule.length} 年
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            完整记录各期应还本金、利息、提前还款与剩余贷款本金
          </p>
        </div>

        {/* View Mode & Jump Tools */}
        <div className="flex items-center gap-2 flex-wrap">
          {result.hasPrepayment && (
            <button
              type="button"
              onClick={handleJumpToPrepayment}
              className="text-xs font-medium px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 transition-colors flex items-center gap-1"
            >
              <span>
                {result.isRemainingMode
                  ? `定位第1期 (${config.nextPaymentYear}年${config.nextPaymentMonth}月) 提前还款`
                  : `定位第 ${config.prepaymentMonth} 期提前还款`}
              </span>
            </button>
          )}

          {/* Monthly vs Yearly Switcher */}
          <div className="flex items-center p-1 bg-slate-100 rounded-lg text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setViewMode('monthly');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-md transition-all ${
                viewMode === 'monthly'
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              逐月明细 ({result.totalMonths}期)
            </button>
            <button
              type="button"
              onClick={() => setViewMode('yearly')}
              className={`px-3 py-1.5 rounded-md transition-all ${
                viewMode === 'yearly'
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              按年汇总 ({yearlySchedule.length}年)
            </button>
          </div>

          {/* Export Excel Button */}
          <button
            type="button"
            onClick={onExportExcel}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-lg transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>导出Excel</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar (Only for Monthly view) */}
      {viewMode === 'monthly' && (
        <div className="px-4 py-3 bg-slate-50/70 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 flex-1 max-w-md">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="搜索期数 / 年月..."
                className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {/* Year Selector */}
            <select
              value={selectedYearFilter}
              onChange={(e) => {
                setSelectedYearFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-700"
            >
              <option value="all">所有年份 ({availableYears.length}年)</option>
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr} 年
                </option>
              ))}
            </select>
          </div>

          {/* Page size select */}
          <div className="flex items-center gap-2 text-slate-500">
            <span>每页显示:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="px-2 py-1 bg-white border border-slate-300 rounded text-xs text-slate-700"
            >
              <option value={12}>12 期 (1年)</option>
              <option value={24}>24 期 (2年)</option>
              <option value={60}>60 期 (5年)</option>
              <option value={9999}>全部展示</option>
            </select>
          </div>
        </div>
      )}

      {/* TABLE CONTENT */}
      <div className="overflow-x-auto">
        {viewMode === 'monthly' ? (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/90 text-slate-500 font-semibold border-b border-slate-200">
                <th className="py-2.5 px-3.5 w-16">期数</th>
                <th className="py-2.5 px-3.5">还款年月</th>
                <th className="py-2.5 px-3.5 text-right font-mono">当月月供(元)</th>
                <th className="py-2.5 px-3.5 text-right font-mono">偿还本金(元)</th>
                <th className="py-2.5 px-3.5 text-right font-mono">偿还利息(元)</th>
                <th className="py-2.5 px-3.5 text-right font-mono">提前还款(元)</th>
                <th className="py-2.5 px-3.5 text-right font-mono">剩余本金(元)</th>
                <th className="py-2.5 px-3.5 text-right font-mono">累计还本(元)</th>
                <th className="py-2.5 px-3.5 text-right font-mono">累计利息(元)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedMonthly.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    未找到匹配的期数记录
                  </td>
                </tr>
              ) : (
                paginatedMonthly.map((item) => (
                  <tr
                    key={item.monthIndex}
                    className={`transition-colors hover:bg-slate-50/80 ${
                      item.isPrepaymentMonth
                        ? 'bg-emerald-50/70 font-medium'
                        : item.monthIndex % 2 === 0
                        ? 'bg-white'
                        : 'bg-slate-50/30'
                    }`}
                  >
                    <td className="py-2 px-3.5 font-mono text-slate-700">
                      <span className="flex items-center gap-1.5">
                        {item.monthIndex}
                        {item.isPrepaymentMonth && (
                          <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
                        )}
                      </span>
                    </td>
                    <td className="py-2 px-3.5 text-slate-900 whitespace-nowrap">
                      {item.calendarYear}年{item.calendarMonth}月
                      {item.isPrepaymentMonth && (
                        <span className="ml-1.5 text-[10px] bg-emerald-600 text-white px-1.5 py-0.5 rounded font-medium">
                          提前还款
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3.5 text-right font-mono font-medium text-slate-900 tabular-nums">
                      {formatCurrency(item.payment)}
                    </td>
                    <td className="py-2 px-3.5 text-right font-mono text-blue-700 tabular-nums">
                      {formatCurrency(item.principal)}
                    </td>
                    <td className="py-2 px-3.5 text-right font-mono text-amber-600 tabular-nums">
                      {formatCurrency(item.interest)}
                    </td>
                    <td className="py-2 px-3.5 text-right font-mono text-emerald-700 tabular-nums font-semibold">
                      {item.prepayment > 0 ? formatCurrency(item.prepayment) : '-'}
                    </td>
                    <td className="py-2 px-3.5 text-right font-mono text-slate-700 tabular-nums">
                      {formatCurrency(item.remainingBalance)}
                    </td>
                    <td className="py-2 px-3.5 text-right font-mono text-slate-500 tabular-nums">
                      {formatCurrency(item.cumulativePrincipal)}
                    </td>
                    <td className="py-2 px-3.5 text-right font-mono text-slate-500 tabular-nums">
                      {formatCurrency(item.cumulativeInterest)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        ) : (
          /* YEARLY SUMMARY TABLE */
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/90 text-slate-500 font-semibold border-b border-slate-200">
                <th className="py-2.5 px-3.5">贷款年度</th>
                <th className="py-2.5 px-3.5">公历年份</th>
                <th className="py-2.5 px-3.5 text-right font-mono">当年还款总额(元)</th>
                <th className="py-2.5 px-3.5 text-right font-mono">当年偿还本金(元)</th>
                <th className="py-2.5 px-3.5 text-right font-mono">当年偿还利息(元)</th>
                <th className="py-2.5 px-3.5 text-right font-mono">当年提前还款(元)</th>
                <th className="py-2.5 px-3.5 text-right font-mono">年末剩余本金(元)</th>
                <th className="py-2.5 px-3.5 text-center">还款月数</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {yearlySchedule.map((yItem) => (
                <tr
                  key={yItem.calendarYear}
                  className={`hover:bg-slate-50/80 transition-colors ${
                    yItem.totalPrepayment > 0 ? 'bg-emerald-50/50' : 'bg-white'
                  }`}
                >
                  <td className="py-2.5 px-3.5 font-medium text-slate-900">
                    第 {yItem.yearIndex} 年
                  </td>
                  <td className="py-2.5 px-3.5 text-slate-700">
                    {yItem.calendarYear} 年
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono font-medium text-slate-900 tabular-nums">
                    {formatCurrency(yItem.totalPayment)}
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono text-blue-700 tabular-nums">
                    {formatCurrency(yItem.totalPrincipal)}
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono text-amber-600 tabular-nums">
                    {formatCurrency(yItem.totalInterest)}
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono text-emerald-700 tabular-nums font-semibold">
                    {yItem.totalPrepayment > 0 ? formatCurrency(yItem.totalPrepayment) : '-'}
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono text-slate-700 tabular-nums font-medium">
                    {formatCurrency(yItem.endBalance)}
                  </td>
                  <td className="py-2.5 px-3.5 text-center text-slate-500 font-mono">
                    {yItem.monthCount} 个月
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination Bar (Monthly view only) */}
      {viewMode === 'monthly' && pageSize !== 9999 && totalPages > 1 && (
        <div className="p-3 border-t border-slate-200 bg-white flex items-center justify-between text-xs text-slate-600">
          <div>
            显示第 {(currentPage - 1) * pageSize + 1} 至{' '}
            {Math.min(currentPage * pageSize, filteredMonthly.length)} 期 (共{' '}
            {filteredMonthly.length} 期)
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 font-mono">
              {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

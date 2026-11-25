import React from 'react';
import { CalculationResult, LoanInputConfig } from '../types/mortgage';
import { formatCurrency, formatWan } from '../utils/mortgageCalculator';
import { TrendingDown, Calendar, Percent, PiggyBank, ArrowDownRight, Clock, ArrowRight } from 'lucide-react';

interface SummaryCardsProps {
  config: LoanInputConfig;
  result: CalculationResult;
}

export const SummaryCards: React.FC<SummaryCardsProps> = ({ config, result }) => {
  const isRemaining = result.isRemainingMode;
  const interestRatio =
    result.loanPrincipal > 0
      ? ((result.totalInterest / result.loanPrincipal) * 100).toFixed(1)
      : '0.0';

  const finishYear =
    result.monthlySchedule.length > 0
      ? result.monthlySchedule[result.monthlySchedule.length - 1].calendarYear
      : (isRemaining ? config.nextPaymentYear : config.startYear) + Math.ceil(result.totalMonths / 12);
  const finishMonth =
    result.monthlySchedule.length > 0
      ? result.monthlySchedule[result.monthlySchedule.length - 1].calendarMonth
      : (isRemaining ? config.nextPaymentMonth : config.startMonth);

  const prepMode = isRemaining ? config.remainingPrepaymentMode : config.prepaymentMode;

  return (
    <div className="space-y-4">
      {/* Prepayment Highlight Banner */}
      {result.hasPrepayment && (
        <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white rounded-xl p-4 sm:p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <PiggyBank className="w-5 h-5 text-emerald-200" />
                <span className="text-xs uppercase tracking-wider text-emerald-100 font-semibold">
                  {isRemaining
                    ? `本次提前还款效益 (${config.nextPaymentYear}年${config.nextPaymentMonth}月还款日执行)`
                    : `提前还款收益测算结果 (第${config.prepaymentMonth}期执行)`}
                </span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold mt-1 tracking-tight">
                累计节省利息 {formatCurrency(result.savedInterest)}
              </h3>
              <p className="text-xs sm:text-sm text-emerald-100 mt-0.5">
                提前偿还本金 {formatCurrency(result.prepaymentAmount)}
                {isRemaining && (
                  <span>
                    {' '}· 剩余本金由 {config.remainingPrincipal}万 降至{' '}
                    {(config.remainingPrincipal - (config.remainingPrepaymentAmount || 0)).toFixed(1)}万
                  </span>
                )}
              </p>
            </div>

            <div className="flex items-center gap-3 sm:gap-6 border-t sm:border-t-0 sm:border-l border-emerald-500/50 pt-3 sm:pt-0 sm:pl-6">
              {prepMode === 'reduce_term' ? (
                <div>
                  <div className="text-xs text-emerald-200">还款期限大幅缩短</div>
                  <div className="text-lg sm:text-xl font-bold font-mono">
                    {result.shortenedMonths} 个月
                  </div>
                  <div className="text-[11px] text-emerald-200">
                    约 {(result.shortenedMonths / 12).toFixed(1)} 年 · {finishYear}年{finishMonth}月提前结清
                  </div>
                </div>
              ) : (
                <div>
                  <div className="text-xs text-emerald-200">后续月供降低至</div>
                  <div className="text-lg sm:text-xl font-bold font-mono">
                    {result.newMonthlyPayment ? formatCurrency(result.newMonthlyPayment) : '-'}
                  </div>
                  <div className="text-[11px] text-emerald-200 flex items-center gap-1">
                    <span>每月减负</span>
                    <span className="font-bold text-white font-mono">
                      {result.monthlyPaymentReduction
                        ? formatCurrency(result.monthlyPaymentReduction)
                        : '-'}/月
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4 Standard Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Monthly Payment */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs hover:border-slate-300 transition-colors">
          <div className="text-xs font-semibold text-slate-500 mb-1">
            {isRemaining
              ? result.newMonthlyPayment && prepMode === 'reduce_payment'
                ? '提前还款后新月供'
                : '当前每月月供'
              : config.repaymentMethod === 'equal_payment'
              ? '每月还款 (月供)'
              : '首月还款 (月供)'}
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tracking-tight tabular-nums">
            {isRemaining && result.newMonthlyPayment && prepMode === 'reduce_payment'
              ? formatCurrency(result.newMonthlyPayment)
              : formatCurrency(result.firstMonthPayment)}
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
            {isRemaining && result.originalMonthlyPayment ? (
              <span className="text-slate-500 font-mono">
                原月供 {formatCurrency(result.originalMonthlyPayment)}
              </span>
            ) : config.repaymentMethod === 'equal_principal' ? (
              <span className="text-emerald-600 flex items-center gap-1 font-mono">
                <ArrowDownRight className="w-3.5 h-3.5" />
                每月递减 {result.monthlyDecrease?.toFixed(2)} 元
              </span>
            ) : (
              <span>固定月供至结清</span>
            )}
            <span className="text-slate-400 font-mono">
              末月 {formatCurrency(result.lastMonthPayment)}
            </span>
          </div>
        </div>

        {/* Card 2: Total Repayment */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs hover:border-slate-300 transition-colors">
          <div className="text-xs font-semibold text-slate-500 mb-1">
            {isRemaining ? '后续还款总额 (本息合计)' : '累计还款总额'}
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tracking-tight tabular-nums">
            {formatWan(result.totalRepayment)}
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
            <span>{isRemaining ? '剩余贷款本金' : '贷款本金'}</span>
            <span className="font-mono text-slate-700 font-medium">
              {formatWan(result.loanPrincipal)}
            </span>
          </div>
        </div>

        {/* Card 3: Total Interest */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs hover:border-slate-300 transition-colors">
          <div className="text-xs font-semibold text-slate-500 mb-1">
            {isRemaining ? '后续支付利息总额' : '支付利息总额'}
          </div>
          <div className="text-2xl font-bold text-amber-600 font-mono tracking-tight tabular-nums">
            {formatWan(result.totalInterest)}
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
            <span>利息/本金比率</span>
            <span className="font-mono text-slate-700 font-medium">{interestRatio}%</span>
          </div>
        </div>

        {/* Card 4: Total Months & Term */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs hover:border-slate-300 transition-colors">
          <div className="text-xs font-semibold text-slate-500 mb-1">
            {isRemaining ? '后续实际还款期数' : '实际还款期数'}
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tracking-tight tabular-nums">
            {result.totalMonths} <span className="text-base font-normal text-slate-500">期</span>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
            <span>预计结清年月</span>
            <span className="font-mono text-slate-700 font-medium">
              {finishYear}年{finishMonth}月
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

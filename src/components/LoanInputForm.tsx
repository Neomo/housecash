import React from 'react';
import {
  LoanInputConfig,
  LoanType,
  RepaymentMethod,
  PrepaymentMode,
  CalculationMode,
} from '../types/mortgage';
import {
  HelpCircle,
  TrendingDown,
  Clock,
  DollarSign,
  ChevronRight,
  ShieldCheck,
  Zap,
  Calendar,
  Layers,
  History,
} from 'lucide-react';

interface LoanInputFormProps {
  config: LoanInputConfig;
  onChange: (newConfig: LoanInputConfig) => void;
}

export const LoanInputForm: React.FC<LoanInputFormProps> = ({ config, onChange }) => {
  const updateField = <K extends keyof LoanInputConfig>(
    key: K,
    value: LoanInputConfig[K]
  ) => {
    onChange({
      ...config,
      [key]: value,
    });
  };

  const isRemainingMode = config.calculationMode === 'remaining_loan';

  // Preset rates
  const commercialRatePresets = [
    { label: '3.10% (LPR-50BP)', value: 3.1 },
    { label: '3.30% (主流均值)', value: 3.3 },
    { label: '3.60% (基准参考)', value: 3.6 },
    { label: '3.85% (LPR基准)', value: 3.85 },
  ];

  const providentRatePresets = [
    { label: '2.85% (首套公积金)', value: 2.85 },
    { label: '3.325% (二套公积金)', value: 3.325 },
  ];

  const termPresets = [10, 15, 20, 25, 30];
  const amountPresets = [80, 100, 150, 200, 300];

  const remainingMonthsPresets = [
    { label: '5年 (60期)', value: 60 },
    { label: '10年 (120期)', value: 120 },
    { label: '15年 (180期)', value: 180 },
    { label: '20年 (240期)', value: 240 },
    { label: '25年 (300期)', value: 300 },
  ];

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-5">
      {/* 0. Primary Calculation Mode Selector */}
      <div>
        <label className="block text-xs font-semibold text-slate-500 tracking-wider mb-2">
          测算场景选择
        </label>
        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => updateField('calculationMode', 'remaining_loan')}
            className={`py-2 px-2.5 text-xs font-medium rounded-md transition-all flex items-center justify-center gap-1.5 ${
              isRemainingMode
                ? 'bg-white text-slate-900 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <History className="w-3.5 h-3.5 text-emerald-600" />
            <span>按当前实际情况 (已还部分)</span>
          </button>
          <button
            type="button"
            onClick={() => updateField('calculationMode', 'full_cycle')}
            className={`py-2 px-2.5 text-xs font-medium rounded-md transition-all flex items-center justify-center gap-1.5 ${
              !isRemainingMode
                ? 'bg-white text-slate-900 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-blue-600" />
            <span>从头全周期推算</span>
          </button>
        </div>
        <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
          {isRemainingMode
            ? '适用于手头已有正在供的房贷，直接输入手机银行查到的剩余本金与期数，测算在下个还款日提前还款的后续计划。'
            : '适用于新购房规划或从头贷款第1期开始测算，并自由模拟未来在第X期进行提前还款。'}
        </p>
      </div>

      {/* 1. Loan Type Tabs */}
      <div>
        <label className="block text-xs font-semibold text-slate-500 tracking-wider mb-2">
          贷款类型
        </label>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { type: 'commercial', label: '商业贷款' },
              { type: 'provident', label: '公积金贷款' },
              { type: 'combined', label: '组合贷款' },
            ] as const
          ).map((item) => (
            <button
              key={item.type}
              type="button"
              onClick={() => {
                let updated = { ...config, loanType: item.type };
                if (item.type === 'commercial') {
                  if (config.annualRate < 3.0) updated.annualRate = 3.3;
                  if (config.currentRate < 3.0) updated.currentRate = 3.3;
                } else if (item.type === 'provident') {
                  if (config.annualRate > 3.5) updated.annualRate = 2.85;
                  if (config.currentRate > 3.5) updated.currentRate = 2.85;
                }
                onChange(updated);
              }}
              className={`py-2 px-3 text-xs sm:text-sm font-medium rounded-lg border transition-all text-center ${
                config.loanType === item.type
                  ? 'bg-blue-50 border-blue-600 text-blue-700 shadow-xs font-semibold'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* 2. Repayment Method: 等额本息 vs 等额本金 */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="block text-xs font-semibold text-slate-500 tracking-wider">
            还款方式
          </label>
          <span className="text-[11px] text-slate-400">
            {config.repaymentMethod === 'equal_payment'
              ? '每月还款额固定'
              : '每月递减，利息最省'}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => updateField('repaymentMethod', 'equal_payment')}
            className={`p-3 rounded-lg border text-left transition-all ${
              config.repaymentMethod === 'equal_payment'
                ? 'bg-blue-50/70 border-blue-600 ring-1 ring-blue-600'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-semibold text-slate-900">等额本息</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-100/60 text-blue-700 font-medium">
                主流首选
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
              每月月供固定不变，便于家庭现金流规划
            </p>
          </button>

          <button
            type="button"
            onClick={() => updateField('repaymentMethod', 'equal_principal')}
            className={`p-3 rounded-lg border text-left transition-all ${
              config.repaymentMethod === 'equal_principal'
                ? 'bg-blue-50/70 border-blue-600 ring-1 ring-blue-600'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-semibold text-slate-900">等额本金</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100/60 text-emerald-700 font-medium">
                总利息少
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
              首月月供最高后逐月递减，利息支出少
            </p>
          </button>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* MODE SPECIFIC FIELDS: REMAINING LOAN MODE (当前实际情况)       */}
      {/* ------------------------------------------------------------- */}
      {isRemainingMode ? (
        <div className="space-y-4">
          {/* Remaining Loan Balance */}
          {config.loanType !== 'combined' ? (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  当前剩余贷款本金 (万元)
                </label>
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  {(config.remainingPrincipal * 10000).toLocaleString('zh-CN')} 元
                </span>
              </div>
              <div className="relative">
                <input
                  type="number"
                  min={0.1}
                  max={5000}
                  step={0.1}
                  value={config.remainingPrincipal || ''}
                  onChange={(e) =>
                    updateField(
                      'remainingPrincipal',
                      Math.max(0, parseFloat(e.target.value) || 0)
                    )
                  }
                  className="w-full px-3 py-2 pr-10 border border-slate-300 rounded-lg text-slate-900 font-mono font-medium focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  placeholder="如银行App中显示的剩余本金"
                />
                <span className="absolute right-3 top-2.5 text-xs text-slate-400 font-medium">
                  万元
                </span>
              </div>
              {/* Quick remaining amounts */}
              <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                {[50, 80, 100, 120, 150].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => updateField('remainingPrincipal', amt)}
                    className={`px-2 py-0.5 text-xs rounded border transition-colors ${
                      config.remainingPrincipal === amt
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {amt}万
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* Combined Remaining Details */
            <div className="space-y-3 p-3.5 bg-slate-50 rounded-lg border border-slate-200">
              <div className="text-xs font-semibold text-slate-800">
                存量组合贷剩余分拆
              </div>
              {/* Commercial */}
              <div className="grid grid-cols-2 gap-2">
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={config.remainingCommercialPrincipal || ''}
                    onChange={(e) => {
                      const val = Math.max(0, parseFloat(e.target.value) || 0);
                      onChange({
                        ...config,
                        remainingCommercialPrincipal: val,
                        remainingPrincipal: val + config.remainingProvidentPrincipal,
                      });
                    }}
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded bg-white"
                    placeholder="剩余商贷(万)"
                  />
                  <span className="absolute right-2 top-2 text-[10px] text-slate-400">万</span>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    min={0.1}
                    step={0.01}
                    value={config.remainingCommercialRate || ''}
                    onChange={(e) =>
                      updateField(
                        'remainingCommercialRate',
                        Math.max(0, parseFloat(e.target.value) || 0)
                      )
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded bg-white"
                    placeholder="商贷利率(%)"
                  />
                  <span className="absolute right-2 top-2 text-[10px] text-slate-400">%</span>
                </div>
              </div>
              {/* Provident */}
              <div className="grid grid-cols-2 gap-2">
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={config.remainingProvidentPrincipal || ''}
                    onChange={(e) => {
                      const val = Math.max(0, parseFloat(e.target.value) || 0);
                      onChange({
                        ...config,
                        remainingProvidentPrincipal: val,
                        remainingPrincipal: config.remainingCommercialPrincipal + val,
                      });
                    }}
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded bg-white"
                    placeholder="剩余公积金(万)"
                  />
                  <span className="absolute right-2 top-2 text-[10px] text-slate-400">万</span>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    min={0.1}
                    step={0.01}
                    value={config.remainingProvidentRate || ''}
                    onChange={(e) =>
                      updateField(
                        'remainingProvidentRate',
                        Math.max(0, parseFloat(e.target.value) || 0)
                      )
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded bg-white"
                    placeholder="公积金利率(%)"
                  />
                  <span className="absolute right-2 top-2 text-[10px] text-slate-400">%</span>
                </div>
              </div>
              <div className="text-xs text-slate-500 pt-1 border-t border-slate-200/80 flex justify-between">
                <span>合计剩余本金:</span>
                <span className="font-bold text-slate-800 font-mono">
                  {(
                    config.remainingCommercialPrincipal +
                    config.remainingProvidentPrincipal
                  ).toFixed(1)}{' '}
                  万元
                </span>
              </div>
            </div>
          )}

          {/* Remaining Months */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700">
                剩余还款期数 (月)
              </label>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                约 {(config.remainingMonths / 12).toFixed(1)} 年
              </span>
            </div>
            <div className="relative">
              <input
                type="number"
                min={1}
                max={480}
                value={config.remainingMonths || ''}
                onChange={(e) =>
                  updateField(
                    'remainingMonths',
                    Math.max(1, parseInt(e.target.value, 10) || 1)
                  )
                }
                className="w-full px-3 py-2 pr-10 border border-slate-300 rounded-lg text-slate-900 font-mono font-medium focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                placeholder="例如 216"
              />
              <span className="absolute right-3 top-2.5 text-xs text-slate-400 font-medium">
                期
              </span>
            </div>
            {/* Quick months */}
            <div className="flex items-center gap-1.5 mt-2 flex-wrap">
              {remainingMonthsPresets.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => updateField('remainingMonths', preset.value)}
                  className={`px-2 py-0.5 text-xs rounded border transition-colors ${
                    config.remainingMonths === preset.value
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Current Rate (for single loan) */}
          {config.loanType !== 'combined' && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  当前执行年利率 (%)
                </label>
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  月利率 {(config.currentRate / 12).toFixed(4)}%
                </span>
              </div>
              <div className="relative">
                <input
                  type="number"
                  min={0.1}
                  max={20}
                  step={0.01}
                  value={config.currentRate || ''}
                  onChange={(e) =>
                    updateField('currentRate', Math.max(0, parseFloat(e.target.value) || 0))
                  }
                  className="w-full px-3 py-2 pr-10 border border-slate-300 rounded-lg text-slate-900 font-mono font-medium focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
                <span className="absolute right-3 top-2.5 text-xs text-slate-400 font-medium">
                  %
                </span>
              </div>
              {/* Presets */}
              <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                {(config.loanType === 'provident'
                  ? providentRatePresets
                  : commercialRatePresets
                ).map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => updateField('currentRate', preset.value)}
                    className={`px-2 py-0.5 text-xs rounded border transition-colors ${
                      config.currentRate === preset.value
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Prepayment Date (Default: Next scheduled repayment date) */}
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                <span>提前还款约定执行日期</span>
              </label>
              <span className="text-[10px] text-emerald-700 bg-emerald-100/70 px-1.5 py-0.2 rounded font-medium">
                默认最近下一次还款日
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={config.nextPaymentYear}
                onChange={(e) => updateField('nextPaymentYear', parseInt(e.target.value, 10))}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white text-slate-800 font-mono"
              >
                {Array.from({ length: 10 }, (_, i) => 2026 + i).map((y) => (
                  <option key={y} value={y}>
                    {y} 年
                  </option>
                ))}
              </select>
              <select
                value={config.nextPaymentMonth}
                onChange={(e) => updateField('nextPaymentMonth', parseInt(e.target.value, 10))}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white text-slate-800 font-mono"
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>
                    {m} 月还款日
                  </option>
                ))}
              </select>
            </div>
            <p className="text-[11px] text-slate-500 leading-tight">
              银行通常约定在当期约定扣款日一并扣划提前还款本金与当期正常月供。
            </p>
          </div>

          {/* Prepayment Amount Box */}
          <div className="p-4 bg-emerald-50/70 rounded-xl border border-emerald-200 space-y-3.5">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-emerald-600" />
                  <span>本次提前还款金额 (万元)</span>
                </label>
                <span className="text-xs text-emerald-800 font-mono">
                  {(config.remainingPrepaymentAmount * 10000).toLocaleString('zh-CN')} 元
                </span>
              </div>
              <div className="relative">
                <input
                  type="number"
                  min={0}
                  max={config.remainingPrincipal}
                  step={1}
                  value={config.remainingPrepaymentAmount || ''}
                  onChange={(e) =>
                    updateField(
                      'remainingPrepaymentAmount',
                      Math.max(0, parseFloat(e.target.value) || 0)
                    )
                  }
                  className="w-full px-3 py-2 pr-10 border border-emerald-300 rounded-lg text-slate-900 font-mono font-medium focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none bg-white"
                  placeholder="输入提前还款本金"
                />
                <span className="absolute right-3 top-2.5 text-xs text-slate-400 font-medium">
                  万元
                </span>
              </div>
              {/* Quick amounts */}
              <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                {[10, 20, 30, 50].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => updateField('remainingPrepaymentAmount', amt)}
                    className={`px-2 py-0.5 text-xs rounded border transition-colors ${
                      config.remainingPrepaymentAmount === amt
                        ? 'bg-emerald-700 text-white border-emerald-700 font-medium'
                        : 'border-emerald-200 bg-white text-emerald-900 hover:bg-emerald-100/60'
                    }`}
                  >
                    {amt}万
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => updateField('remainingPrepaymentAmount', config.remainingPrincipal)}
                  className="px-2 py-0.5 text-xs rounded border border-emerald-300 bg-emerald-100/80 text-emerald-900 hover:bg-emerald-200 font-medium"
                >
                  全部结清 ({config.remainingPrincipal}万)
                </button>
              </div>
            </div>

            {/* Prepayment Mode Selector: 缩短期数 vs 减少月供 */}
            <div>
              <label className="block text-xs font-semibold text-emerald-950 mb-2">
                提前还款后处理方式
              </label>
              <div className="space-y-2">
                <label
                  onClick={() => updateField('remainingPrepaymentMode', 'reduce_term')}
                  className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-all ${
                    config.remainingPrepaymentMode === 'reduce_term'
                      ? 'bg-white border-emerald-600 ring-1 ring-emerald-600 shadow-xs'
                      : 'bg-emerald-50/40 border-emerald-200 hover:bg-white'
                  }`}
                >
                  <input
                    type="radio"
                    name="remainingPrepaymentMode"
                    checked={config.remainingPrepaymentMode === 'reduce_term'}
                    onChange={() => updateField('remainingPrepaymentMode', 'reduce_term')}
                    className="mt-0.5 text-emerald-600 focus:ring-emerald-500"
                  />
                  <div>
                    <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <span>缩短还款期限，月供基本不变</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-600 text-white font-medium">
                        省利息最多
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      保持原有每月还款金额，大幅度压缩剩余期数，最大化斩断后续利息。
                    </p>
                  </div>
                </label>

                <label
                  onClick={() => updateField('remainingPrepaymentMode', 'reduce_payment')}
                  className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-all ${
                    config.remainingPrepaymentMode === 'reduce_payment'
                      ? 'bg-white border-emerald-600 ring-1 ring-emerald-600 shadow-xs'
                      : 'bg-emerald-50/40 border-emerald-200 hover:bg-white'
                  }`}
                >
                  <input
                    type="radio"
                    name="remainingPrepaymentMode"
                    checked={config.remainingPrepaymentMode === 'reduce_payment'}
                    onChange={() => updateField('remainingPrepaymentMode', 'reduce_payment')}
                    className="mt-0.5 text-emerald-600 focus:ring-emerald-500"
                  />
                  <div>
                    <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <span>减少每月月供，还款期限不变</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-600 text-white font-medium">
                        减轻月供压力
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      剩余期数保持不变，后续每月月供显著降低，即刻释放家庭每月现金流。
                    </p>
                  </div>
                </label>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ------------------------------------------------------------- */
        /* MODE SPECIFIC FIELDS: FULL CYCLE MODE (从头全周期推算)         */
        /* ------------------------------------------------------------- */
        <div className="space-y-4">
          {config.loanType !== 'combined' ? (
            <>
              {/* Total Amount */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    贷款总额 (万元)
                  </label>
                  <span className="text-xs text-slate-500 font-mono tabular-nums">
                    {(config.totalAmount * 10000).toLocaleString('zh-CN')} 元
                  </span>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    step={1}
                    value={config.totalAmount || ''}
                    onChange={(e) =>
                      updateField('totalAmount', Math.max(0, parseFloat(e.target.value) || 0))
                    }
                    className="w-full px-3 py-2 pr-10 border border-slate-300 rounded-lg text-slate-900 font-mono font-medium focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    placeholder="请输入贷款金额"
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-slate-400 font-medium">
                    万元
                  </span>
                </div>
                {/* Quick amounts */}
                <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                  {amountPresets.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => updateField('totalAmount', amt)}
                      className={`px-2 py-0.5 text-xs rounded border transition-colors ${
                        config.totalAmount === amt
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {amt}万
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => updateField('totalAmount', config.totalAmount + 10)}
                    className="px-2 py-0.5 text-xs rounded border border-dashed border-slate-300 text-slate-600 hover:bg-slate-100"
                  >
                    +10万
                  </button>
                </div>
              </div>

              {/* Interest Rate */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    贷款年利率 (%)
                  </label>
                  <span className="text-xs text-slate-500 font-mono tabular-nums">
                    月利率 {(config.annualRate / 12).toFixed(4)}%
                  </span>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    min={0.1}
                    max={20}
                    step={0.01}
                    value={config.annualRate || ''}
                    onChange={(e) =>
                      updateField('annualRate', Math.max(0, parseFloat(e.target.value) || 0))
                    }
                    className="w-full px-3 py-2 pr-10 border border-slate-300 rounded-lg text-slate-900 font-mono font-medium focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-slate-400 font-medium">
                    %
                  </span>
                </div>
                {/* Rate Presets */}
                <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                  {(config.loanType === 'provident'
                    ? providentRatePresets
                    : commercialRatePresets
                  ).map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => updateField('annualRate', preset.value)}
                      className={`px-2 py-0.5 text-xs rounded border transition-colors ${
                        config.annualRate === preset.value
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            /* Combined Loan Form */
            <div className="space-y-3 p-3.5 bg-slate-50 rounded-lg border border-slate-200">
              <div className="text-xs font-semibold text-slate-800">组合贷分拆设置</div>
              <div className="grid grid-cols-2 gap-2">
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={config.commercialAmount || ''}
                    onChange={(e) => {
                      const val = Math.max(0, parseFloat(e.target.value) || 0);
                      onChange({
                        ...config,
                        commercialAmount: val,
                        totalAmount: val + config.providentAmount,
                      });
                    }}
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded bg-white"
                    placeholder="商贷金额(万)"
                  />
                  <span className="absolute right-2 top-2 text-[10px] text-slate-400">万</span>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    min={0.1}
                    step={0.01}
                    value={config.commercialRate || ''}
                    onChange={(e) =>
                      updateField(
                        'commercialRate',
                        Math.max(0, parseFloat(e.target.value) || 0)
                      )
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded bg-white"
                    placeholder="商贷利率(%)"
                  />
                  <span className="absolute right-2 top-2 text-[10px] text-slate-400">%</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={config.providentAmount || ''}
                    onChange={(e) => {
                      const val = Math.max(0, parseFloat(e.target.value) || 0);
                      onChange({
                        ...config,
                        providentAmount: val,
                        totalAmount: config.commercialAmount + val,
                      });
                    }}
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded bg-white"
                    placeholder="公积金金额(万)"
                  />
                  <span className="absolute right-2 top-2 text-[10px] text-slate-400">万</span>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    min={0.1}
                    step={0.01}
                    value={config.providentRate || ''}
                    onChange={(e) =>
                      updateField(
                        'providentRate',
                        Math.max(0, parseFloat(e.target.value) || 0)
                      )
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded bg-white"
                    placeholder="公积金利率(%)"
                  />
                  <span className="absolute right-2 top-2 text-[10px] text-slate-400">%</span>
                </div>
              </div>

              <div className="text-xs text-slate-500 pt-1 border-t border-slate-200/80 flex justify-between">
                <span>合计贷款金额:</span>
                <span className="font-bold text-slate-800 font-mono">
                  {(config.commercialAmount + config.providentAmount).toFixed(1)} 万元
                </span>
              </div>
            </div>
          )}

          {/* Loan Term (Years) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700">
                还款年限 (期数)
              </label>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {config.termYears} 年 / {config.termYears * 12} 期
              </span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {termPresets.map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => updateField('termYears', yr)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                    config.termYears === yr
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {yr}年 ({yr * 12}期)
                </button>
              ))}
            </div>
          </div>

          {/* Start Date */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              首次还款年月
            </label>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={config.startYear}
                onChange={(e) => updateField('startYear', parseInt(e.target.value, 10))}
                className="px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white text-slate-800"
              >
                {Array.from({ length: 15 }, (_, i) => 2020 + i).map((y) => (
                  <option key={y} value={y}>
                    {y} 年
                  </option>
                ))}
              </select>
              <select
                value={config.startMonth}
                onChange={(e) => updateField('startMonth', parseInt(e.target.value, 10))}
                className="px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white text-slate-800"
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>
                    {m} 月
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Full Cycle Prepayment Section */}
          <div className="pt-3 border-t border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-emerald-600" />
                <span className="text-xs font-bold text-slate-900">模拟未来提前还款</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.enablePrepayment}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    onChange({
                      ...config,
                      enablePrepayment: checked,
                      prepaymentMode: checked
                        ? config.prepaymentMode === 'none'
                          ? 'reduce_term'
                          : config.prepaymentMode
                        : 'none',
                    });
                  }}
                  className="sr-only peer"
                />
                <div className="w-10 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
              </label>
            </div>

            {config.enablePrepayment && (
              <div className="p-3.5 bg-emerald-50/60 rounded-xl border border-emerald-200/80 space-y-3 animate-in fade-in duration-200">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-emerald-950">
                      提前还款金额 (万元)
                    </label>
                    <span className="text-xs text-emerald-800 font-mono">
                      {(config.prepaymentAmount * 10000).toLocaleString('zh-CN')} 元
                    </span>
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={config.totalAmount}
                    step={1}
                    value={config.prepaymentAmount || ''}
                    onChange={(e) =>
                      updateField(
                        'prepaymentAmount',
                        Math.max(0, parseFloat(e.target.value) || 0)
                      )
                    }
                    className="w-full px-3 py-1.5 border border-emerald-300 rounded-lg text-slate-900 font-mono text-xs font-medium bg-white"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-emerald-950">
                      第几期提前还款
                    </label>
                    <span className="text-xs text-emerald-800 font-mono">
                      第 {config.prepaymentMonth} 期 (第 {Math.ceil(config.prepaymentMonth / 12)} 年)
                    </span>
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={config.termYears * 12 - 1}
                    value={config.prepaymentMonth}
                    onChange={(e) =>
                      updateField(
                        'prepaymentMonth',
                        Math.max(1, parseInt(e.target.value, 10) || 1)
                      )
                    }
                    className="w-full px-3 py-1.5 border border-emerald-300 rounded-lg text-slate-900 font-mono text-xs bg-white"
                  />
                </div>

                <div className="space-y-1.5 pt-1">
                  <label
                    onClick={() => updateField('prepaymentMode', 'reduce_term')}
                    className={`flex items-center gap-2 p-2 rounded border text-xs cursor-pointer ${
                      config.prepaymentMode === 'reduce_term'
                        ? 'bg-white border-emerald-600 font-medium'
                        : 'bg-emerald-50/50 border-emerald-200'
                    }`}
                  >
                    <input
                      type="radio"
                      name="prepModeFull"
                      checked={config.prepaymentMode === 'reduce_term'}
                      onChange={() => updateField('prepaymentMode', 'reduce_term')}
                    />
                    <span>缩短还款期限，月供基本不变 (省利息最多)</span>
                  </label>
                  <label
                    onClick={() => updateField('prepaymentMode', 'reduce_payment')}
                    className={`flex items-center gap-2 p-2 rounded border text-xs cursor-pointer ${
                      config.prepaymentMode === 'reduce_payment'
                        ? 'bg-white border-emerald-600 font-medium'
                        : 'bg-emerald-50/50 border-emerald-200'
                    }`}
                  >
                    <input
                      type="radio"
                      name="prepModeFull"
                      checked={config.prepaymentMode === 'reduce_payment'}
                      onChange={() => updateField('prepaymentMode', 'reduce_payment')}
                    />
                    <span>减少每月月供，还款期限不变 (降低月供)</span>
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import { LoanInputConfig, ScenarioPlan } from '../types/mortgage';
import {
  formatCurrency,
  formatWan,
  generateComparisonPlans,
} from '../utils/mortgageCalculator';
import {
  Scale,
  CheckCircle2,
  TrendingDown,
  ArrowRight,
  ShieldCheck,
  Zap,
  DollarSign,
  HelpCircle,
  Lightbulb,
} from 'lucide-react';

interface ScenarioComparisonProps {
  currentConfig: LoanInputConfig;
  onApplyPlan: (config: LoanInputConfig) => void;
  onSwitchToCalculator: () => void;
}

export const ScenarioComparison: React.FC<ScenarioComparisonProps> = ({
  currentConfig,
  onApplyPlan,
  onSwitchToCalculator,
}) => {
  const plans = generateComparisonPlans(currentConfig);

  const baselineTotalInterest = plans[0].result.totalInterest;
  const maxInterest = Math.max(...plans.map((p) => p.result.totalInterest), 1);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Scale className="w-5 h-5 text-blue-600" />
              <h2 className="text-lg font-bold text-slate-900 tracking-tight">
                房贷多方案对比分析决策中心
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {currentConfig.calculationMode === 'remaining_loan'
                ? `基于您当前剩余本金 ${currentConfig.remainingPrincipal} 万元 (剩余 ${currentConfig.remainingMonths} 期 / 利率 ${currentConfig.currentRate}%)，横向对比提前还款缩短期数、降低月供与不提前还款的经济效益与现金流变化`
                : `基于您贷款 ${currentConfig.totalAmount} 万元 (${currentConfig.termYears}年 / 利率 ${currentConfig.annualRate}%)，横向对比不同还款模式及提前还款策略的经济效益与现金流压力`}
            </p>
          </div>
          <button
            type="button"
            onClick={onSwitchToCalculator}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap self-start md:self-auto"
          >
            <span>返回单方案明细</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Visual Bar Comparison: Total Interest Paid */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <span>支付总利息横向对比 (利息越少越划算)</span>
          </h3>
          <span className="text-xs text-slate-400 font-mono">
            基准利息: {formatWan(baselineTotalInterest)}
          </span>
        </div>

        <div className="space-y-3.5 pt-1">
          {plans.map((plan) => {
            const interest = plan.result.totalInterest;
            const widthPct = Math.max(12, (interest / maxInterest) * 100);
            const delta = interest - baselineTotalInterest;
            const isLowest =
              interest === Math.min(...plans.map((p) => p.result.totalInterest));

            return (
              <div key={plan.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: plan.color }}
                    ></span>
                    <span className="font-semibold text-slate-800">{plan.name}</span>
                    {isLowest && (
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-medium">
                        全场利息最低
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 font-mono">
                    <span className="font-bold text-slate-900">
                      {formatWan(interest)}
                    </span>
                    {plan.id !== 'current' && (
                      <span
                        className={`text-xs ${
                          delta < 0
                            ? 'text-emerald-600 font-medium'
                            : delta > 0
                            ? 'text-amber-600'
                            : 'text-slate-400'
                        }`}
                      >
                        {delta < 0
                          ? `省 ${formatWan(Math.abs(delta))}`
                          : delta > 0
                          ? `多 ${formatWan(delta)}`
                          : '无差额'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Progress bar */}
                <div className="h-5 bg-slate-100 rounded-md overflow-hidden flex items-center p-0.5">
                  <div
                    className="h-full rounded transition-all duration-500 flex items-center justify-end pr-2 text-[10px] text-white font-mono font-medium"
                    style={{
                      width: `${widthPct}%`,
                      backgroundColor: plan.color,
                    }}
                  >
                    {formatCurrency(interest, false)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Side-by-Side Detailed Plan Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {plans.map((plan) => {
          const res = plan.result;
          const isCurrent = plan.id === 'current';
          const savedInterest = baselineTotalInterest - res.totalInterest;

          return (
            <div
              key={plan.id}
              className={`bg-white rounded-xl border p-4 flex flex-col justify-between transition-all ${
                isCurrent
                  ? 'border-blue-500 ring-2 ring-blue-500/20 shadow-xs'
                  : 'border-slate-200 hover:border-slate-300 shadow-2xs'
              }`}
            >
              <div>
                {/* Header */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: plan.color }}
                    ></span>
                    <span className="font-bold text-slate-900 text-sm">{plan.name}</span>
                  </div>
                  {isCurrent && (
                    <span className="text-[10px] bg-blue-100 text-blue-800 font-semibold px-1.5 py-0.5 rounded">
                      当前配置
                    </span>
                  )}
                </div>

                {/* Key Metrics List */}
                <div className="py-3 space-y-2.5 text-xs">
                  <div>
                    <div className="text-slate-400 text-[11px]">还款方式</div>
                    <div className="font-medium text-slate-800">
                      {plan.config.repaymentMethod === 'equal_payment'
                        ? '等额本息 (固定月供)'
                        : '等额本金 (逐月递减)'}
                    </div>
                  </div>

                  <div>
                    <div className="text-slate-400 text-[11px]">每月月供 (首月)</div>
                    <div className="text-base font-bold font-mono text-slate-900">
                      {formatCurrency(res.firstMonthPayment)}
                    </div>
                    {plan.config.repaymentMethod === 'equal_principal' && (
                      <div className="text-[11px] text-emerald-600 font-mono">
                        末月 {formatCurrency(res.lastMonthPayment)}
                      </div>
                    )}
                    {res.newMonthlyPayment && (
                      <div className="text-[11px] text-emerald-600 font-mono font-medium">
                        提前还款后降为 {formatCurrency(res.newMonthlyPayment)}
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="text-slate-400 text-[11px]">累计利息总额</div>
                    <div className="text-base font-bold font-mono text-amber-600">
                      {formatWan(res.totalInterest)}
                    </div>
                  </div>

                  <div>
                    <div className="text-slate-400 text-[11px]">还款总额 (本息合计)</div>
                    <div className="font-semibold font-mono text-slate-800">
                      {formatWan(res.totalRepayment)}
                    </div>
                  </div>

                  <div>
                    <div className="text-slate-400 text-[11px]">实际还款期限</div>
                    <div className="font-semibold text-slate-800 font-mono">
                      {res.totalMonths} 期 ({(res.totalMonths / 12).toFixed(1)} 年)
                    </div>
                  </div>

                  {/* Prepayment info */}
                  {res.hasPrepayment && (
                    <div className="pt-2 border-t border-slate-100">
                      <div className="text-[11px] text-emerald-700 font-semibold flex items-center justify-between">
                        <span>累计节省利息:</span>
                        <span className="font-mono text-sm">
                          {formatWan(res.savedInterest)}
                        </span>
                      </div>
                      {res.shortenedMonths > 0 && (
                        <div className="text-[11px] text-emerald-700 flex items-center justify-between">
                          <span>提早还清时间:</span>
                          <span className="font-mono">{res.shortenedMonths} 个月</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Action Button */}
              <div className="pt-3 border-t border-slate-100">
                {isCurrent ? (
                  <button
                    type="button"
                    onClick={onSwitchToCalculator}
                    className="w-full py-1.5 px-3 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors text-center"
                  >
                    查看明细报表
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onApplyPlan(plan.config)}
                    className="w-full py-1.5 px-3 text-xs font-semibold text-slate-700 hover:text-white bg-slate-100 hover:bg-slate-900 rounded-lg transition-colors text-center"
                  >
                    应用此方案测算
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Expert Financial Guide & Decision Support */}
      <div className="bg-slate-900 text-white rounded-xl p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <Lightbulb className="w-5 h-5 text-amber-400" />
          <h3 className="text-base font-bold tracking-tight">
            房贷专家建议与最优还款策略指南
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs leading-relaxed text-slate-300">
          <div className="bg-slate-800/80 p-3.5 rounded-lg border border-slate-700/60 space-y-1.5">
            <div className="font-bold text-white text-sm">1. 等额本息 vs 等额本金</div>
            <p>
              • <strong className="text-white">等额本金</strong>：总利息最少，但首月还款压力最大，适合当前收入充裕、希望尽量少给银行交利息的家庭。
            </p>
            <p>
              • <strong className="text-white">等额本息</strong>：每月月供固定，前期压力均衡，更适合绝大多数工薪阶层与年轻购房者。
            </p>
          </div>

          <div className="bg-slate-800/80 p-3.5 rounded-lg border border-slate-700/60 space-y-1.5">
            <div className="font-bold text-white text-sm">2. 缩短期数 vs 减少月供</div>
            <p>
              • <strong className="text-emerald-400">缩短还款期限（月供不变）</strong>：
              这是<span className="text-emerald-300 font-semibold">节省利息效果最极致</span>的方式，剩余本金会被极快偿还，避免长期利息复利堆积。
            </p>
            <p>
              • <strong className="text-amber-300">减少月供（期限不变）</strong>：
              适合未来家庭开销增加、希望释放每月可支配现金流的借款人。
            </p>
          </div>

          <div className="bg-slate-800/80 p-3.5 rounded-lg border border-slate-700/60 space-y-1.5">
            <div className="font-bold text-white text-sm">3. 提前还款的最佳时机</div>
            <p>
              • 房贷在<strong className="text-white">还款周期的前1/3阶段</strong>提前还款划算程度最高（例如30年贷款在前5~8年内）。
            </p>
            <p>
              • 组合贷款用户强烈建议<strong className="text-white">优先偿还商业贷款部分</strong>，因为商业贷款利率通常显著高于公积金贷款。
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

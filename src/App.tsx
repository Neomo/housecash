import React, { useState, useMemo, useEffect } from 'react';
import { LoanInputConfig } from './types/mortgage';
import { calculateMortgage } from './utils/mortgageCalculator';
import { exportMortgageToExcel } from './utils/excelExport';
import { Header } from './components/Header';
import { LoanInputForm } from './components/LoanInputForm';
import { SummaryCards } from './components/SummaryCards';
import { RepaymentCharts } from './components/RepaymentCharts';
import { AmortizationTable } from './components/AmortizationTable';
import { ScenarioComparison } from './components/ScenarioComparison';
import {
  Sparkles,
  FileSpreadsheet,
  RotateCcw,
  CheckCircle2,
  ArrowRight,
  History,
} from 'lucide-react';

const STORAGE_KEY_CONFIG = 'smart_mortgage_config_v1';
const STORAGE_KEY_VIEW = 'smart_mortgage_active_view_v1';

const DEFAULT_CONFIG: LoanInputConfig = {
  // Default to the in-progress remaining loan mode
  calculationMode: 'remaining_loan',

  loanType: 'commercial',
  totalAmount: 100, // 100万元
  termYears: 30, // 30年 (360期)
  annualRate: 3.3, // 3.3%
  repaymentMethod: 'equal_payment', // 等额本息
  startYear: 2026,
  startMonth: 10,

  // Combined loan fields
  commercialAmount: 80,
  commercialRate: 3.3,
  providentAmount: 40,
  providentRate: 2.85,

  // Full cycle prepayment config
  enablePrepayment: false,
  prepaymentMonth: 36,
  prepaymentAmount: 20,
  prepaymentMode: 'reduce_term',

  // Remaining loan mode config (按当前实际情况：已还部分期数)
  remainingPrincipal: 80, // 剩余贷款本金 80万元
  remainingMonths: 240, // 剩余240期 (20年)
  currentRate: 3.3, // 当前执行年利率 3.3%
  nextPaymentYear: 2026,
  nextPaymentMonth: 11, // 最近下一次约定还款日为下个月
  remainingPrepaymentAmount: 20, // 本次提前偿还20万元
  remainingPrepaymentMode: 'reduce_term', // 缩短还款期限

  // Combined remaining loan config
  remainingCommercialPrincipal: 60,
  remainingCommercialRate: 3.3,
  remainingProvidentPrincipal: 20,
  remainingProvidentRate: 2.85,
};

function loadSavedConfig(): LoanInputConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_CONFIG);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return DEFAULT_CONFIG;
    }

    const merged: LoanInputConfig = { ...DEFAULT_CONFIG, ...parsed };

    // Validate enum fields
    if (merged.calculationMode !== 'full_cycle' && merged.calculationMode !== 'remaining_loan') {
      merged.calculationMode = DEFAULT_CONFIG.calculationMode;
    }
    if (
      merged.loanType !== 'commercial' &&
      merged.loanType !== 'provident' &&
      merged.loanType !== 'combined'
    ) {
      merged.loanType = DEFAULT_CONFIG.loanType;
    }
    if (
      merged.repaymentMethod !== 'equal_payment' &&
      merged.repaymentMethod !== 'equal_principal'
    ) {
      merged.repaymentMethod = DEFAULT_CONFIG.repaymentMethod;
    }

    // Ensure numeric fields are finite numbers
    const numericKeys: (keyof LoanInputConfig)[] = [
      'totalAmount',
      'termYears',
      'annualRate',
      'startYear',
      'startMonth',
      'commercialAmount',
      'commercialRate',
      'providentAmount',
      'providentRate',
      'prepaymentMonth',
      'prepaymentAmount',
      'remainingPrincipal',
      'remainingMonths',
      'currentRate',
      'nextPaymentYear',
      'nextPaymentMonth',
      'remainingPrepaymentAmount',
      'remainingCommercialPrincipal',
      'remainingCommercialRate',
      'remainingProvidentPrincipal',
      'remainingProvidentRate',
    ];

    for (const key of numericKeys) {
      const val = merged[key];
      if (typeof val !== 'number' || !Number.isFinite(val)) {
        (merged as unknown as Record<string, unknown>)[key] = DEFAULT_CONFIG[key];
      }
    }

    return merged;
  } catch {
    return DEFAULT_CONFIG;
  }
}

function loadSavedView(): 'calculator' | 'comparison' {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_VIEW);
    return raw === 'comparison' ? 'comparison' : 'calculator';
  } catch {
    return 'calculator';
  }
}

export default function App() {
  const [config, setConfig] = useState<LoanInputConfig>(loadSavedConfig);
  const [activeView, setActiveView] = useState<'calculator' | 'comparison'>(loadSavedView);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Persist user input configuration to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(config));
    } catch {
      // Ignore storage quota or private mode errors
    }
  }, [config]);

  // Persist active view tab
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_VIEW, activeView);
    } catch {
      // Ignore storage errors
    }
  }, [activeView]);

  // Trigger calculation whenever config changes
  const result = useMemo(() => {
    return calculateMortgage(config);
  }, [config]);

  // Show brief toast
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  // Export to Excel handler
  const handleExportExcel = () => {
    try {
      exportMortgageToExcel(config, result);
      showToast('已成功导出房贷还款明细 Excel 报表！');
    } catch (err) {
      console.error('Export failed:', err);
      showToast('导出 Excel 失败，请稍后重试');
    }
  };

  // Reset to default
  const handleReset = () => {
    setConfig(DEFAULT_CONFIG);
    try {
      window.localStorage.removeItem(STORAGE_KEY_CONFIG);
    } catch {
      // Ignore storage errors
    }
    showToast('已重置为默认测算参数');
  };

  // Preset scenarios
  const applyPreset = (presetName: string) => {
    if (presetName === 'remaining_shorten') {
      setConfig({
        ...DEFAULT_CONFIG,
        calculationMode: 'remaining_loan',
        loanType: 'commercial',
        remainingPrincipal: 80,
        remainingMonths: 240,
        currentRate: 3.3,
        remainingPrepaymentAmount: 20,
        remainingPrepaymentMode: 'reduce_term',
        nextPaymentYear: 2026,
        nextPaymentMonth: 11,
      });
      showToast('已载入：存量房贷 剩80万/剩240期 (提前还20万·缩短期数)');
    } else if (presetName === 'remaining_reduce_pay') {
      setConfig({
        ...DEFAULT_CONFIG,
        calculationMode: 'remaining_loan',
        loanType: 'commercial',
        remainingPrincipal: 80,
        remainingMonths: 240,
        currentRate: 3.3,
        remainingPrepaymentAmount: 20,
        remainingPrepaymentMode: 'reduce_payment',
        nextPaymentYear: 2026,
        nextPaymentMonth: 11,
      });
      showToast('已载入：存量房贷 剩80万/剩240期 (提前还20万·减少月供)');
    } else if (presetName === 'remaining_combined') {
      setConfig({
        ...DEFAULT_CONFIG,
        calculationMode: 'remaining_loan',
        loanType: 'combined',
        remainingCommercialPrincipal: 60,
        remainingCommercialRate: 3.3,
        remainingProvidentPrincipal: 20,
        remainingProvidentRate: 2.85,
        remainingPrincipal: 80,
        remainingMonths: 240,
        remainingPrepaymentAmount: 20,
        remainingPrepaymentMode: 'reduce_term',
        nextPaymentYear: 2026,
        nextPaymentMonth: 11,
      });
      showToast('已载入：存量组合贷 (商贷剩60万+公积金剩20万·提还20万)');
    } else if (presetName === 'first_home') {
      setConfig({
        ...DEFAULT_CONFIG,
        calculationMode: 'full_cycle',
        loanType: 'commercial',
        totalAmount: 100,
        termYears: 30,
        annualRate: 3.1,
        repaymentMethod: 'equal_payment',
        enablePrepayment: false,
      });
      showToast('已切换至：新贷全周期 100万/30年 (3.1%等额本息)');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      {/* Header */}
      <Header
        onExportExcel={handleExportExcel}
        onReset={handleReset}
        activeView={activeView}
        setActiveView={setActiveView}
      />

      {/* Quick Presets Ribbon */}
      <div className="bg-slate-100/80 border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-2">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 overflow-x-auto text-xs">
          <div className="flex items-center gap-2 shrink-0 text-slate-500">
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            <span className="font-medium">常用预设场景:</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => applyPreset('remaining_shorten')}
              className="px-2.5 py-1 rounded bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 transition-colors shadow-2xs whitespace-nowrap font-medium"
            >
              存量房贷·提前还20万(缩短期数)
            </button>
            <button
              type="button"
              onClick={() => applyPreset('remaining_reduce_pay')}
              className="px-2.5 py-1 rounded bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 transition-colors shadow-2xs whitespace-nowrap font-medium"
            >
              存量房贷·提前还20万(减少月供)
            </button>
            <button
              type="button"
              onClick={() => applyPreset('remaining_combined')}
              className="px-2.5 py-1 rounded bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-800 transition-colors shadow-2xs whitespace-nowrap font-medium"
            >
              存量组合贷·提前还20万
            </button>
            <button
              type="button"
              onClick={() => applyPreset('first_home')}
              className="px-2.5 py-1 rounded bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 transition-colors shadow-2xs whitespace-nowrap"
            >
              新贷全周期100万·30年
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {activeView === 'calculator' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Loan Input Form (4 cols on lg) */}
            <div className="lg:col-span-4 space-y-6">
              <LoanInputForm config={config} onChange={setConfig} />
            </div>

            {/* Right Column: Summaries, Charts, Table (8 cols on lg) */}
            <div className="lg:col-span-8 space-y-6">
              {/* Summary Cards */}
              <SummaryCards config={config} result={result} />

              {/* Visual Charts */}
              <RepaymentCharts config={config} result={result} />

              {/* Amortization Table */}
              <AmortizationTable
                config={config}
                result={result}
                onExportExcel={handleExportExcel}
              />
            </div>
          </div>
        ) : (
          /* Multi-Scenario Comparison View */
          <ScenarioComparison
            currentConfig={config}
            onApplyPlan={(newConfig) => {
              setConfig(newConfig);
              setActiveView('calculator');
              showToast('已成功载入所选对比方案');
            }}
            onSwitchToCalculator={() => setActiveView('calculator')}
          />
        )}
      </main>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-lg shadow-xl text-xs sm:text-sm flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 mt-12 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 space-y-1">
          <p>智算房贷 · 专业存量房贷与新贷提前还款测算系统</p>
          <p className="text-[11px] text-slate-400">
            测算数据依据中国人民银行及各主要商业银行标准结息算法，实际执行月供及利息请以贷款经办银行签署的合同为准。
          </p>
        </div>
      </footer>
    </div>
  );
}

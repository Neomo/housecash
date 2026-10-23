import React from 'react';
import { Calculator, FileSpreadsheet, Scale, RotateCcw } from 'lucide-react';

interface HeaderProps {
  onExportExcel: () => void;
  onReset: () => void;
  activeView: 'calculator' | 'comparison';
  setActiveView: (view: 'calculator' | 'comparison') => void;
}

export const Header: React.FC<HeaderProps> = ({
  onExportExcel,
  onReset,
  activeView,
  setActiveView,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Zone 1: Single text wordmark */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shadow-sm">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 tracking-tight leading-tight">
              智算房贷
            </h1>
            <p className="text-xs text-slate-500 hidden sm:block">
              专业房贷还款与提前还款规划分析器
            </p>
          </div>
        </div>

        {/* Zone 2: Navigation / Mode Segmented Control */}
        <nav className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveView('calculator')}
            className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-all ${
              activeView === 'calculator'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            还款测算与明细
          </button>
          <button
            type="button"
            onClick={() => setActiveView('comparison')}
            className={`flex items-center gap-1 px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-all ${
              activeView === 'comparison'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            多方案对比分析
          </button>
        </nav>

        {/* Zone 3: Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onReset}
            title="重置为默认值"
            className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onExportExcel}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 rounded-lg shadow-sm transition-all whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span className="hidden sm:inline">导出 Excel 报表</span>
            <span className="sm:hidden">导出</span>
          </button>
        </div>
      </div>
    </header>
  );
};

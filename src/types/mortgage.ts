export type LoanType = 'commercial' | 'provident' | 'combined';

export type RepaymentMethod = 'equal_payment' | 'equal_principal'; // 等额本息 vs 等额本金

export type PrepaymentMode = 'none' | 'reduce_term' | 'reduce_payment'; // 不提前还款 | 缩短还款期限 | 减少月供金额

export type CalculationMode = 'full_cycle' | 'remaining_loan'; // 从头全周期测算 vs 按当前实际存量房贷测算

export interface LoanInputConfig {
  // Calculation mode
  calculationMode: CalculationMode;

  loanType: LoanType;
  // Full cycle mode params
  totalAmount: number; // in 万 (wan, 10,000 RMB)
  termYears: number; // in years (e.g. 30)
  annualRate: number; // in percent (e.g. 3.3 for 3.3%)
  repaymentMethod: RepaymentMethod;
  startYear: number;
  startMonth: number;

  // Combined loan specific (Full cycle)
  commercialAmount: number; // in 万
  commercialRate: number; // in %
  providentAmount: number; // in 万
  providentRate: number; // in %

  // Prepayment configuration (Full cycle mode)
  enablePrepayment: boolean;
  prepaymentMonth: number; // 1-indexed repayment month (e.g. month 36 = after 3 years)
  prepaymentAmount: number; // in 万 (wan)
  prepaymentMode: PrepaymentMode;

  // Remaining loan mode params (当前实际情况：已还部分期数)
  remainingPrincipal: number; // 当前剩余贷款总额 (万元)
  remainingMonths: number; // 剩余期数 (月)
  currentRate: number; // 当前执行年利率 (%)
  nextPaymentYear: number; // 最近约定还款年 (默认下月)
  nextPaymentMonth: number; // 最近约定还款月
  remainingPrepaymentAmount: number; // 本次提前还款金额 (万元)
  remainingPrepaymentMode: PrepaymentMode; // 缩短期数 vs 减少月供

  // Combined remaining params
  remainingCommercialPrincipal: number; // 剩余商贷 (万元)
  remainingCommercialRate: number; // 商贷利率 (%)
  remainingProvidentPrincipal: number; // 剩余公积金 (万元)
  remainingProvidentRate: number; // 公积金利率 (%)
}

export interface MonthlyPaymentItem {
  monthIndex: number; // 1 to totalMonths
  yearIndex: number; // 1 to totalYears
  calendarYear: number;
  calendarMonth: number;
  payment: number; // 当月还款总额 (元)
  principal: number; // 当月应还本金 (元)
  interest: number; // 当月应还利息 (元)
  prepayment: number; // 当月提前还款本金 (元)
  remainingBalance: number; // 剩余贷款本金 (元)
  cumulativePrincipal: number; // 累计已还本金 (元)
  cumulativeInterest: number; // 累计已还利息 (元)
  cumulativePayment: number; // 累计已还总额 (元)
  isPrepaymentMonth: boolean;
  
  // Breakdown for combined loan
  commercialPayment?: number;
  commercialPrincipal?: number;
  commercialInterest?: number;
  providentPayment?: number;
  providentPrincipal?: number;
  providentInterest?: number;
}

export interface YearlySummaryItem {
  yearIndex: number;
  calendarYear: number;
  totalPayment: number;
  totalPrincipal: number;
  totalInterest: number;
  totalPrepayment: number;
  endBalance: number;
  monthCount: number;
}

export interface CalculationResult {
  isRemainingMode: boolean;
  loanPrincipal: number; // 贷款总额 / 剩余本金 (元)
  totalRepayment: number; // 还款总额 (元)
  totalInterest: number; // 总利息 (元)
  totalMonths: number; // 实际还款期数 (月)
  originalTotalMonths: number; // 原计划期数 / 原剩余期数 (月)
  firstMonthPayment: number; // 首月月供 (元)
  lastMonthPayment: number; // 末月月供 (元)
  monthlyDecrease?: number; // 等额本金每月递减金额 (元)
  
  // Prepayment outcomes
  hasPrepayment: boolean;
  prepaymentAmount: number; // 提前还款总额 (元)
  savedInterest: number; // 累计节省利息 (元)
  shortenedMonths: number; // 缩短的月数
  newMonthlyPayment?: number; // 减少月供模式下的新月供 (元)
  originalMonthlyPayment?: number; // 提前还款前原月供 (元)
  monthlyPaymentReduction?: number; // 每月月供减少金额 (元)

  // Schedules
  monthlySchedule: MonthlyPaymentItem[];
  yearlySchedule: YearlySummaryItem[];

  // Baseline comparison (without prepayment)
  baseline?: {
    totalRepayment: number;
    totalInterest: number;
    totalMonths: number;
    monthlySchedule: MonthlyPaymentItem[];
  };
}

export interface ScenarioPlan {
  id: string;
  name: string;
  color: string;
  config: LoanInputConfig;
  result: CalculationResult;
}

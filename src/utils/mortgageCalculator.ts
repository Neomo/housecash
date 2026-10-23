import {
  LoanInputConfig,
  MonthlyPaymentItem,
  YearlySummaryItem,
  CalculationResult,
  RepaymentMethod,
  PrepaymentMode,
} from '../types/mortgage';

// Helper to round to 2 decimal places
export function round2(num: number): number {
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

// Format currency in RMB (元)
export function formatCurrency(amount: number, showDecimals: boolean = true): string {
  return new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(amount);
}

// Format Wan (万元)
export function formatWan(amountInYuan: number, decimals: number = 2): string {
  const wan = amountInYuan / 10000;
  return `${wan.toFixed(decimals)}万`;
}

// Calculate single loan schedule
interface SingleLoanScheduleParams {
  principal: number; // in Yuan
  annualRate: number; // in percent, e.g. 3.3
  totalMonths: number;
  repaymentMethod: RepaymentMethod;
  enablePrepayment: boolean;
  prepaymentMonth: number; // 1-indexed
  prepaymentAmount: number; // in Yuan
  prepaymentMode: PrepaymentMode;
  startYear: number;
  startMonth: number;
}

export function calculateSingleLoanSchedule(params: SingleLoanScheduleParams) {
  const {
    principal,
    annualRate,
    totalMonths,
    repaymentMethod,
    enablePrepayment,
    prepaymentMonth,
    prepaymentAmount,
    prepaymentMode,
    startYear,
    startMonth,
  } = params;

  const monthlyRate = annualRate / 100 / 12;
  const items: MonthlyPaymentItem[] = [];

  let currentBalance = principal;
  let cumulativePrincipal = 0;
  let cumulativeInterest = 0;
  let cumulativePayment = 0;

  // Baseline standard monthly payment (for 等额本息)
  const baseMonthlyPayment =
    monthlyRate > 0
      ? (principal * (monthlyRate * Math.pow(1 + monthlyRate, totalMonths))) /
        (Math.pow(1 + monthlyRate, totalMonths) - 1)
      : principal / totalMonths;

  // Baseline monthly principal (for 等额本金)
  const baseMonthlyPrincipal = principal / totalMonths;

  let activeMonthlyPayment = baseMonthlyPayment;
  let activeMonthlyPrincipal = baseMonthlyPrincipal;
  let activeRemainingMonths = totalMonths;

  let month = 1;
  const maxSimulationMonths = totalMonths + 120; // safety ceiling

  while (currentBalance > 0.01 && month <= maxSimulationMonths) {
    const isPrepMonth = enablePrepayment && month === prepaymentMonth;
    const prepExtra = isPrepMonth ? Math.min(prepaymentAmount, currentBalance) : 0;

    // Calculate interest for this month
    const interest = round2(currentBalance * monthlyRate);

    let monthlyPrincipalPayment = 0;
    let normalPayment = 0;

    if (repaymentMethod === 'equal_payment') {
      // 等额本息
      normalPayment = activeMonthlyPayment;
      monthlyPrincipalPayment = normalPayment - interest;

      // Handle final month payoff
      if (monthlyPrincipalPayment >= currentBalance) {
        monthlyPrincipalPayment = currentBalance;
        normalPayment = monthlyPrincipalPayment + interest;
      }
    } else {
      // 等额本金
      monthlyPrincipalPayment = Math.min(activeMonthlyPrincipal, currentBalance);
      normalPayment = monthlyPrincipalPayment + interest;
    }

    monthlyPrincipalPayment = round2(monthlyPrincipalPayment);
    normalPayment = round2(normalPayment);

    // Balance after normal payment
    let balanceAfterNormal = Math.max(0, round2(currentBalance - monthlyPrincipalPayment));
    let actualPrepThisMonth = 0;

    if (isPrepMonth && prepExtra > 0) {
      actualPrepThisMonth = Math.min(prepExtra, balanceAfterNormal);
      balanceAfterNormal = round2(balanceAfterNormal - actualPrepThisMonth);
    }

    const totalMonthPayment = round2(normalPayment + actualPrepThisMonth);
    const totalPrincipalThisMonth = round2(monthlyPrincipalPayment + actualPrepThisMonth);

    cumulativePrincipal = round2(cumulativePrincipal + totalPrincipalThisMonth);
    cumulativeInterest = round2(cumulativeInterest + interest);
    cumulativePayment = round2(cumulativePayment + totalMonthPayment);

    // Calculate calendar dates
    const totalElapsedMonths = month - 1;
    const curYear = startYear + Math.floor((startMonth - 1 + totalElapsedMonths) / 12);
    const curMonth = ((startMonth - 1 + totalElapsedMonths) % 12) + 1;
    const yearIndex = Math.floor((month - 1) / 12) + 1;

    items.push({
      monthIndex: month,
      yearIndex,
      calendarYear: curYear,
      calendarMonth: curMonth,
      payment: totalMonthPayment,
      principal: totalPrincipalThisMonth,
      interest,
      prepayment: actualPrepThisMonth,
      remainingBalance: balanceAfterNormal,
      cumulativePrincipal,
      cumulativeInterest,
      cumulativePayment,
      isPrepaymentMonth: isPrepMonth && actualPrepThisMonth > 0,
    });

    currentBalance = balanceAfterNormal;

    // If prepayment just happened and balance remains, recalculate future payments
    if (isPrepMonth && currentBalance > 0.01) {
      const remainingTermMonths = totalMonths - month;

      if (prepaymentMode === 'reduce_payment') {
        // 模式一：期限不变，月供减少
        activeRemainingMonths = remainingTermMonths;
        if (remainingTermMonths > 0) {
          if (repaymentMethod === 'equal_payment') {
            activeMonthlyPayment =
              monthlyRate > 0
                ? (currentBalance *
                    (monthlyRate * Math.pow(1 + monthlyRate, remainingTermMonths))) /
                  (Math.pow(1 + monthlyRate, remainingTermMonths) - 1)
                : currentBalance / remainingTermMonths;
          } else {
            activeMonthlyPrincipal = currentBalance / remainingTermMonths;
          }
        }
      } else if (prepaymentMode === 'reduce_term') {
        // 模式二：月供基本不变，缩短还款期限
        if (repaymentMethod === 'equal_payment') {
          activeMonthlyPayment = baseMonthlyPayment;
        } else {
          activeMonthlyPrincipal = baseMonthlyPrincipal;
        }
      }
    }

    month++;
  }

  return {
    items,
    baseMonthlyPayment,
    baseMonthlyPrincipal,
    firstMonthPayment: items.length > 0 ? items[0].payment : 0,
    lastMonthPayment: items.length > 0 ? items[items.length - 1].payment : 0,
    totalRepayment: cumulativePayment,
    totalInterest: cumulativeInterest,
    totalPrincipal: cumulativePrincipal,
    actualMonths: items.length,
  };
}

// Generate yearly summary from monthly items
export function aggregateYearlySummary(monthlySchedule: MonthlyPaymentItem[]): YearlySummaryItem[] {
  const map = new Map<number, YearlySummaryItem>();

  for (const item of monthlySchedule) {
    const y = item.calendarYear;
    if (!map.has(y)) {
      map.set(y, {
        yearIndex: item.yearIndex,
        calendarYear: y,
        totalPayment: 0,
        totalPrincipal: 0,
        totalInterest: 0,
        totalPrepayment: 0,
        endBalance: 0,
        monthCount: 0,
      });
    }

    const cur = map.get(y)!;
    cur.totalPayment = round2(cur.totalPayment + item.payment);
    cur.totalPrincipal = round2(cur.totalPrincipal + item.principal);
    cur.totalInterest = round2(cur.totalInterest + item.interest);
    cur.totalPrepayment = round2(cur.totalPrepayment + item.prepayment);
    cur.endBalance = item.remainingBalance;
    cur.monthCount += 1;
  }

  return Array.from(map.values());
}

// Master calculation function
export function calculateMortgage(config: LoanInputConfig): CalculationResult {
  const isRemainingMode = config.calculationMode === 'remaining_loan';

  if (isRemainingMode) {
    // -------------------------------------------------------------
    // MODE 2: 按当前实际存量房贷（已还部分期数）测算后续还款计划
    // -------------------------------------------------------------
    const isCombined = config.loanType === 'combined';
    const totalMonths = config.remainingMonths;
    const startYear = config.nextPaymentYear;
    const startMonth = config.nextPaymentMonth;
    const prepAmountYuan = (config.remainingPrepaymentAmount || 0) * 10000;
    const prepMode = config.remainingPrepaymentMode;
    const hasPrep = prepAmountYuan > 0 && prepMode !== 'none';

    if (!isCombined) {
      const principalYuan = config.remainingPrincipal * 10000;

      // Baseline: If no prepayment, how will subsequent months play out?
      const baselineResult = calculateSingleLoanSchedule({
        principal: principalYuan,
        annualRate: config.currentRate,
        totalMonths,
        repaymentMethod: config.repaymentMethod,
        enablePrepayment: false,
        prepaymentMonth: 0,
        prepaymentAmount: 0,
        prepaymentMode: 'none',
        startYear,
        startMonth,
      });

      // Actual: Prepayment executed on Month 1 (最近约定还款日)
      const actualResult = calculateSingleLoanSchedule({
        principal: principalYuan,
        annualRate: config.currentRate,
        totalMonths,
        repaymentMethod: config.repaymentMethod,
        enablePrepayment: hasPrep,
        prepaymentMonth: 1, // Next scheduled repayment date is Month 1
        prepaymentAmount: prepAmountYuan,
        prepaymentMode: prepMode,
        startYear,
        startMonth,
      });

      const yearlySchedule = aggregateYearlySummary(actualResult.items);

      const savedInterest = hasPrep
        ? Math.max(0, round2(baselineResult.totalInterest - actualResult.totalInterest))
        : 0;

      const shortenedMonths =
        hasPrep && prepMode === 'reduce_term'
          ? Math.max(0, totalMonths - actualResult.actualMonths)
          : 0;

      const monthlyDecrease =
        config.repaymentMethod === 'equal_principal'
          ? round2((principalYuan / totalMonths) * (config.currentRate / 100 / 12))
          : undefined;

      // Original monthly payment before prepayment
      const originalMonthlyPayment = baselineResult.firstMonthPayment;

      // New monthly payment (from Month 2 onwards)
      let newMonthlyPayment: number | undefined;
      let monthlyPaymentReduction: number | undefined;

      if (hasPrep && prepMode === 'reduce_payment') {
        const postPrepItem = actualResult.items.find((it) => it.monthIndex === 2);
        if (postPrepItem) {
          newMonthlyPayment = postPrepItem.payment;
          monthlyPaymentReduction = Math.max(0, round2(originalMonthlyPayment - newMonthlyPayment));
        } else if (actualResult.items.length === 1) {
          // Fully cleared!
          newMonthlyPayment = 0;
          monthlyPaymentReduction = originalMonthlyPayment;
        }
      }

      return {
        isRemainingMode: true,
        loanPrincipal: principalYuan,
        totalRepayment: actualResult.totalRepayment,
        totalInterest: actualResult.totalInterest,
        totalMonths: actualResult.actualMonths,
        originalTotalMonths: totalMonths,
        firstMonthPayment: actualResult.firstMonthPayment,
        lastMonthPayment: actualResult.lastMonthPayment,
        monthlyDecrease,
        hasPrepayment: hasPrep,
        prepaymentAmount: prepAmountYuan,
        savedInterest,
        shortenedMonths,
        newMonthlyPayment,
        originalMonthlyPayment,
        monthlyPaymentReduction,
        monthlySchedule: actualResult.items,
        yearlySchedule,
        baseline: {
          totalRepayment: baselineResult.totalRepayment,
          totalInterest: baselineResult.totalInterest,
          totalMonths: baselineResult.actualMonths,
          monthlySchedule: baselineResult.items,
        },
      };
    } else {
      // Combined Loan in Remaining Mode
      const commPrincipalYuan = config.remainingCommercialPrincipal * 10000;
      const provPrincipalYuan = config.remainingProvidentPrincipal * 10000;
      const totalPrincipalYuan = commPrincipalYuan + provPrincipalYuan;

      const commPrep = Math.min(prepAmountYuan, commPrincipalYuan);
      const provPrep = Math.max(0, prepAmountYuan - commPrep);

      const baseComm = calculateSingleLoanSchedule({
        principal: commPrincipalYuan,
        annualRate: config.remainingCommercialRate,
        totalMonths,
        repaymentMethod: config.repaymentMethod,
        enablePrepayment: false,
        prepaymentMonth: 0,
        prepaymentAmount: 0,
        prepaymentMode: 'none',
        startYear,
        startMonth,
      });

      const baseProv = calculateSingleLoanSchedule({
        principal: provPrincipalYuan,
        annualRate: config.remainingProvidentRate,
        totalMonths,
        repaymentMethod: config.repaymentMethod,
        enablePrepayment: false,
        prepaymentMonth: 0,
        prepaymentAmount: 0,
        prepaymentMode: 'none',
        startYear,
        startMonth,
      });

      const actualComm = calculateSingleLoanSchedule({
        principal: commPrincipalYuan,
        annualRate: config.remainingCommercialRate,
        totalMonths,
        repaymentMethod: config.repaymentMethod,
        enablePrepayment: hasPrep && commPrep > 0,
        prepaymentMonth: 1,
        prepaymentAmount: commPrep,
        prepaymentMode: prepMode,
        startYear,
        startMonth,
      });

      const actualProv = calculateSingleLoanSchedule({
        principal: provPrincipalYuan,
        annualRate: config.remainingProvidentRate,
        totalMonths,
        repaymentMethod: config.repaymentMethod,
        enablePrepayment: hasPrep && provPrep > 0,
        prepaymentMonth: 1,
        prepaymentAmount: provPrep,
        prepaymentMode: prepMode,
        startYear,
        startMonth,
      });

      const mergedMonths = Math.max(actualComm.actualMonths, actualProv.actualMonths);
      const monthlySchedule: MonthlyPaymentItem[] = [];

      let cumPrincipal = 0;
      let cumInterest = 0;
      let cumPayment = 0;

      for (let i = 0; i < mergedMonths; i++) {
        const cItem = actualComm.items[i];
        const pItem = actualProv.items[i];

        const cPay = cItem ? cItem.payment : 0;
        const pPay = pItem ? pItem.payment : 0;
        const cPrin = cItem ? cItem.principal : 0;
        const pPrin = pItem ? pItem.principal : 0;
        const cInt = cItem ? cItem.interest : 0;
        const pInt = pItem ? pItem.interest : 0;
        const cPrep = cItem ? cItem.prepayment : 0;
        const pPrep = pItem ? pItem.prepayment : 0;
        const cBal = cItem ? cItem.remainingBalance : 0;
        const pBal = pItem ? pItem.remainingBalance : 0;

        const totalMonthPay = round2(cPay + pPay);
        const totalMonthPrin = round2(cPrin + pPrin);
        const totalMonthInt = round2(cInt + pInt);
        const totalMonthPrep = round2(cPrep + pPrep);
        const remainingBalance = round2(cBal + pBal);

        cumPrincipal = round2(cumPrincipal + totalMonthPrin);
        cumInterest = round2(cumInterest + totalMonthInt);
        cumPayment = round2(cumPayment + totalMonthPay);

        const refItem = cItem || pItem;

        monthlySchedule.push({
          monthIndex: i + 1,
          yearIndex: refItem.yearIndex,
          calendarYear: refItem.calendarYear,
          calendarMonth: refItem.calendarMonth,
          payment: totalMonthPay,
          principal: totalMonthPrin,
          interest: totalMonthInt,
          prepayment: totalMonthPrep,
          remainingBalance,
          cumulativePrincipal: cumPrincipal,
          cumulativeInterest: cumInterest,
          cumulativePayment: cumPayment,
          isPrepaymentMonth:
            (cItem?.isPrepaymentMonth ?? false) || (pItem?.isPrepaymentMonth ?? false),
          commercialPayment: cPay,
          commercialPrincipal: cPrin,
          commercialInterest: cInt,
          providentPayment: pPay,
          providentPrincipal: pPrin,
          providentInterest: pInt,
        });
      }

      const baseTotalInterest = round2(baseComm.totalInterest + baseProv.totalInterest);
      const baseTotalPayment = round2(baseComm.totalRepayment + baseProv.totalRepayment);

      const actualTotalInterest = round2(actualComm.totalInterest + actualProv.totalInterest);
      const actualTotalRepayment = round2(actualComm.totalRepayment + actualProv.totalRepayment);

      const savedInterest = hasPrep
        ? Math.max(0, round2(baseTotalInterest - actualTotalInterest))
        : 0;

      const shortenedMonths =
        hasPrep && prepMode === 'reduce_term'
          ? Math.max(0, totalMonths - mergedMonths)
          : 0;

      const originalMonthlyPayment = round2(
        baseComm.firstMonthPayment + baseProv.firstMonthPayment
      );

      let newMonthlyPayment: number | undefined;
      let monthlyPaymentReduction: number | undefined;
      if (hasPrep && prepMode === 'reduce_payment') {
        const postPrepItem = monthlySchedule.find((it) => it.monthIndex === 2);
        if (postPrepItem) {
          newMonthlyPayment = postPrepItem.payment;
          monthlyPaymentReduction = Math.max(0, round2(originalMonthlyPayment - newMonthlyPayment));
        } else if (monthlySchedule.length === 1) {
          newMonthlyPayment = 0;
          monthlyPaymentReduction = originalMonthlyPayment;
        }
      }

      return {
        isRemainingMode: true,
        loanPrincipal: totalPrincipalYuan,
        totalRepayment: actualTotalRepayment,
        totalInterest: actualTotalInterest,
        totalMonths: mergedMonths,
        originalTotalMonths: totalMonths,
        firstMonthPayment: monthlySchedule[0]?.payment || 0,
        lastMonthPayment: monthlySchedule[monthlySchedule.length - 1]?.payment || 0,
        hasPrepayment: hasPrep,
        prepaymentAmount: prepAmountYuan,
        savedInterest,
        shortenedMonths,
        newMonthlyPayment,
        originalMonthlyPayment,
        monthlyPaymentReduction,
        monthlySchedule,
        yearlySchedule: aggregateYearlySummary(monthlySchedule),
        baseline: {
          totalRepayment: baseTotalPayment,
          totalInterest: baseTotalInterest,
          totalMonths,
          monthlySchedule: [],
        },
      };
    }
  }

  // -------------------------------------------------------------
  // MODE 1: 从头全周期测算 (Full Cycle Mode)
  // -------------------------------------------------------------
  const totalMonths = config.termYears * 12;
  const isCombined = config.loanType === 'combined';

  if (!isCombined) {
    const principalYuan = config.totalAmount * 10000;
    const prepAmountYuan = (config.prepaymentAmount || 0) * 10000;

    // Baseline calculation without prepayment
    const baselineResult = calculateSingleLoanSchedule({
      principal: principalYuan,
      annualRate: config.annualRate,
      totalMonths,
      repaymentMethod: config.repaymentMethod,
      enablePrepayment: false,
      prepaymentMonth: 0,
      prepaymentAmount: 0,
      prepaymentMode: 'none',
      startYear: config.startYear,
      startMonth: config.startMonth,
    });

    // Actual calculation (with prepayment if enabled)
    const actualResult = calculateSingleLoanSchedule({
      principal: principalYuan,
      annualRate: config.annualRate,
      totalMonths,
      repaymentMethod: config.repaymentMethod,
      enablePrepayment: config.enablePrepayment && config.prepaymentMode !== 'none',
      prepaymentMonth: config.prepaymentMonth,
      prepaymentAmount: prepAmountYuan,
      prepaymentMode: config.prepaymentMode,
      startYear: config.startYear,
      startMonth: config.startMonth,
    });

    const yearlySchedule = aggregateYearlySummary(actualResult.items);

    const savedInterest =
      config.enablePrepayment && config.prepaymentMode !== 'none'
        ? Math.max(0, round2(baselineResult.totalInterest - actualResult.totalInterest))
        : 0;

    const shortenedMonths =
      config.enablePrepayment && config.prepaymentMode === 'reduce_term'
        ? Math.max(0, totalMonths - actualResult.actualMonths)
        : 0;

    // Monthly decrease for 等额本金
    const monthlyDecrease =
      config.repaymentMethod === 'equal_principal'
        ? round2((principalYuan / totalMonths) * (config.annualRate / 100 / 12))
        : undefined;

    // Find new monthly payment after prepayment for 'reduce_payment' mode
    let newMonthlyPayment: number | undefined;
    let monthlyPaymentReduction: number | undefined;
    if (config.enablePrepayment && config.prepaymentMode === 'reduce_payment') {
      const postPrepItem = actualResult.items.find(
        (it) => it.monthIndex === config.prepaymentMonth + 1
      );
      if (postPrepItem) {
        newMonthlyPayment = postPrepItem.payment;
        monthlyPaymentReduction = Math.max(0, round2(baselineResult.firstMonthPayment - newMonthlyPayment));
      }
    }

    return {
      isRemainingMode: false,
      loanPrincipal: principalYuan,
      totalRepayment: actualResult.totalRepayment,
      totalInterest: actualResult.totalInterest,
      totalMonths: actualResult.actualMonths,
      originalTotalMonths: totalMonths,
      firstMonthPayment: actualResult.firstMonthPayment,
      lastMonthPayment: actualResult.lastMonthPayment,
      monthlyDecrease,
      hasPrepayment: config.enablePrepayment && config.prepaymentMode !== 'none',
      prepaymentAmount: prepAmountYuan,
      savedInterest,
      shortenedMonths,
      newMonthlyPayment,
      originalMonthlyPayment: baselineResult.firstMonthPayment,
      monthlyPaymentReduction,
      monthlySchedule: actualResult.items,
      yearlySchedule,
      baseline: {
        totalRepayment: baselineResult.totalRepayment,
        totalInterest: baselineResult.totalInterest,
        totalMonths: baselineResult.actualMonths,
        monthlySchedule: baselineResult.items,
      },
    };
  } else {
    // Combined Loan: Commercial + Provident Fund
    const commPrincipalYuan = config.commercialAmount * 10000;
    const provPrincipalYuan = config.providentAmount * 10000;
    const totalPrincipalYuan = commPrincipalYuan + provPrincipalYuan;
    const totalPrepYuan = (config.prepaymentAmount || 0) * 10000;

    const commPrep = Math.min(totalPrepYuan, commPrincipalYuan);
    const provPrep = Math.max(0, totalPrepYuan - commPrep);

    const baseComm = calculateSingleLoanSchedule({
      principal: commPrincipalYuan,
      annualRate: config.commercialRate,
      totalMonths,
      repaymentMethod: config.repaymentMethod,
      enablePrepayment: false,
      prepaymentMonth: 0,
      prepaymentAmount: 0,
      prepaymentMode: 'none',
      startYear: config.startYear,
      startMonth: config.startMonth,
    });

    const baseProv = calculateSingleLoanSchedule({
      principal: provPrincipalYuan,
      annualRate: config.providentRate,
      totalMonths,
      repaymentMethod: config.repaymentMethod,
      enablePrepayment: false,
      prepaymentMonth: 0,
      prepaymentAmount: 0,
      prepaymentMode: 'none',
      startYear: config.startYear,
      startMonth: config.startMonth,
    });

    const actualComm = calculateSingleLoanSchedule({
      principal: commPrincipalYuan,
      annualRate: config.commercialRate,
      totalMonths,
      repaymentMethod: config.repaymentMethod,
      enablePrepayment: config.enablePrepayment && config.prepaymentMode !== 'none',
      prepaymentMonth: config.prepaymentMonth,
      prepaymentAmount: commPrep,
      prepaymentMode: config.prepaymentMode,
      startYear: config.startYear,
      startMonth: config.startMonth,
    });

    const actualProv = calculateSingleLoanSchedule({
      principal: provPrincipalYuan,
      annualRate: config.providentRate,
      totalMonths,
      repaymentMethod: config.repaymentMethod,
      enablePrepayment: config.enablePrepayment && config.prepaymentMode !== 'none' && provPrep > 0,
      prepaymentMonth: config.prepaymentMonth,
      prepaymentAmount: provPrep,
      prepaymentMode: config.prepaymentMode,
      startYear: config.startYear,
      startMonth: config.startMonth,
    });

    const mergedMonths = Math.max(actualComm.actualMonths, actualProv.actualMonths);
    const monthlySchedule: MonthlyPaymentItem[] = [];

    let cumPrincipal = 0;
    let cumInterest = 0;
    let cumPayment = 0;

    for (let i = 0; i < mergedMonths; i++) {
      const cItem = actualComm.items[i];
      const pItem = actualProv.items[i];

      const cPay = cItem ? cItem.payment : 0;
      const pPay = pItem ? pItem.payment : 0;
      const cPrin = cItem ? cItem.principal : 0;
      const pPrin = pItem ? pItem.principal : 0;
      const cInt = cItem ? cItem.interest : 0;
      const pInt = pItem ? pItem.interest : 0;
      const cPrep = cItem ? cItem.prepayment : 0;
      const pPrep = pItem ? pItem.prepayment : 0;
      const cBal = cItem ? cItem.remainingBalance : 0;
      const pBal = pItem ? pItem.remainingBalance : 0;

      const totalMonthPay = round2(cPay + pPay);
      const totalMonthPrin = round2(cPrin + pPrin);
      const totalMonthInt = round2(cInt + pInt);
      const totalMonthPrep = round2(cPrep + pPrep);
      const remainingBalance = round2(cBal + pBal);

      cumPrincipal = round2(cumPrincipal + totalMonthPrin);
      cumInterest = round2(cumInterest + totalMonthInt);
      cumPayment = round2(cumPayment + totalMonthPay);

      const refItem = cItem || pItem;

      monthlySchedule.push({
        monthIndex: i + 1,
        yearIndex: refItem.yearIndex,
        calendarYear: refItem.calendarYear,
        calendarMonth: refItem.calendarMonth,
        payment: totalMonthPay,
        principal: totalMonthPrin,
        interest: totalMonthInt,
        prepayment: totalMonthPrep,
        remainingBalance,
        cumulativePrincipal: cumPrincipal,
        cumulativeInterest: cumInterest,
        cumulativePayment: cumPayment,
        isPrepaymentMonth:
          (cItem?.isPrepaymentMonth ?? false) || (pItem?.isPrepaymentMonth ?? false),
        commercialPayment: cPay,
        commercialPrincipal: cPrin,
        commercialInterest: cInt,
        providentPayment: pPay,
        providentPrincipal: pPrin,
        providentInterest: pInt,
      });
    }

    const baseTotalInterest = round2(baseComm.totalInterest + baseProv.totalInterest);
    const baseTotalPayment = round2(baseComm.totalRepayment + baseProv.totalRepayment);

    const actualTotalInterest = round2(actualComm.totalInterest + actualProv.totalInterest);
    const actualTotalRepayment = round2(actualComm.totalRepayment + actualProv.totalRepayment);

    const savedInterest =
      config.enablePrepayment && config.prepaymentMode !== 'none'
        ? Math.max(0, round2(baseTotalInterest - actualTotalInterest))
        : 0;

    const shortenedMonths =
      config.enablePrepayment && config.prepaymentMode === 'reduce_term'
        ? Math.max(0, totalMonths - mergedMonths)
        : 0;

    const monthlyDecrease =
      config.repaymentMethod === 'equal_principal'
        ? round2(
            (commPrincipalYuan / totalMonths) * (config.commercialRate / 100 / 12) +
              (provPrincipalYuan / totalMonths) * (config.providentRate / 100 / 12)
          )
        : undefined;

    let newMonthlyPayment: number | undefined;
    let monthlyPaymentReduction: number | undefined;
    const originalMonthlyPayment = round2(
      baseComm.firstMonthPayment + baseProv.firstMonthPayment
    );

    if (config.enablePrepayment && config.prepaymentMode === 'reduce_payment') {
      const postPrepItem = monthlySchedule.find(
        (it) => it.monthIndex === config.prepaymentMonth + 1
      );
      if (postPrepItem) {
        newMonthlyPayment = postPrepItem.payment;
        monthlyPaymentReduction = Math.max(0, round2(originalMonthlyPayment - newMonthlyPayment));
      }
    }

    return {
      isRemainingMode: false,
      loanPrincipal: totalPrincipalYuan,
      totalRepayment: actualTotalRepayment,
      totalInterest: actualTotalInterest,
      totalMonths: mergedMonths,
      originalTotalMonths: totalMonths,
      firstMonthPayment: monthlySchedule[0]?.payment || 0,
      lastMonthPayment: monthlySchedule[monthlySchedule.length - 1]?.payment || 0,
      monthlyDecrease,
      hasPrepayment: config.enablePrepayment && config.prepaymentMode !== 'none',
      prepaymentAmount: totalPrepYuan,
      savedInterest,
      shortenedMonths,
      newMonthlyPayment,
      originalMonthlyPayment,
      monthlyPaymentReduction,
      monthlySchedule,
      yearlySchedule: aggregateYearlySummary(monthlySchedule),
      baseline: {
        totalRepayment: baseTotalPayment,
        totalInterest: baseTotalInterest,
        totalMonths,
        monthlySchedule: [],
      },
    };
  }
}

// Generate pre-configured comparison presets
export function generateComparisonPlans(baseConfig: LoanInputConfig) {
  if (baseConfig.calculationMode === 'remaining_loan') {
    // Plans for Remaining Loan Mode:
    // 1. Current Plan (as selected by user)
    const planCurrent = {
      id: 'current',
      name: '当前配置方案',
      color: '#3B82F6',
      config: { ...baseConfig },
      result: calculateMortgage(baseConfig),
    };

    // 2. Baseline: No prepayment at all (不提前还款，按原计划还完剩余期数)
    const planNoPrepConfig: LoanInputConfig = {
      ...baseConfig,
      remainingPrepaymentAmount: 0,
      remainingPrepaymentMode: 'none',
    };
    const planNoPrep = {
      id: 'no_prep',
      name: '原计划继续还 (不提前还款)',
      color: '#64748B',
      config: planNoPrepConfig,
      result: calculateMortgage(planNoPrepConfig),
    };

    // 3. Option A: Prepay & Shorten Term (缩短还款期限)
    const prepAmount = baseConfig.remainingPrepaymentAmount > 0 ? baseConfig.remainingPrepaymentAmount : 20;
    const planShortenConfig: LoanInputConfig = {
      ...baseConfig,
      remainingPrepaymentAmount: prepAmount,
      remainingPrepaymentMode: 'reduce_term',
    };
    const planShorten = {
      id: 'prep_shorten',
      name: `提前还${prepAmount}万·缩短还款期`,
      color: '#10B981', // Emerald
      config: planShortenConfig,
      result: calculateMortgage(planShortenConfig),
    };

    // 4. Option B: Prepay & Reduce Monthly Payment (减少月供)
    const planReducePayConfig: LoanInputConfig = {
      ...baseConfig,
      remainingPrepaymentAmount: prepAmount,
      remainingPrepaymentMode: 'reduce_payment',
    };
    const planReducePay = {
      id: 'prep_reduce_pay',
      name: `提前还${prepAmount}万·降低月供`,
      color: '#F59E0B', // Amber
      config: planReducePayConfig,
      result: calculateMortgage(planReducePayConfig),
    };

    return [planCurrent, planNoPrep, planShorten, planReducePay];
  }

  // Full Cycle comparison
  const planCurrent = {
    id: 'current',
    name: '当前方案',
    color: '#3B82F6', // Blue
    config: { ...baseConfig },
    result: calculateMortgage(baseConfig),
  };

  const altMethod: RepaymentMethod =
    baseConfig.repaymentMethod === 'equal_payment' ? 'equal_principal' : 'equal_payment';
  const planAltConfig: LoanInputConfig = {
    ...baseConfig,
    repaymentMethod: altMethod,
  };
  const planAltMethod = {
    id: 'alt_method',
    name: altMethod === 'equal_payment' ? '方案二：等额本息 (固定月供)' : '方案二：等额本金 (省利息)',
    color: '#8B5CF6', // Purple
    config: planAltConfig,
    result: calculateMortgage(planAltConfig),
  };

  const planPrepTermConfig: LoanInputConfig = {
    ...baseConfig,
    enablePrepayment: true,
    prepaymentMonth: baseConfig.prepaymentMonth || 36,
    prepaymentAmount: baseConfig.prepaymentAmount > 0 ? baseConfig.prepaymentAmount : 20,
    prepaymentMode: 'reduce_term',
  };
  const planPrepTerm = {
    id: 'prep_term',
    name: `提前还${planPrepTermConfig.prepaymentAmount}万·缩短还款期`,
    color: '#10B981', // Emerald
    config: planPrepTermConfig,
    result: calculateMortgage(planPrepTermConfig),
  };

  const planPrepPaymentConfig: LoanInputConfig = {
    ...baseConfig,
    enablePrepayment: true,
    prepaymentMonth: baseConfig.prepaymentMonth || 36,
    prepaymentAmount: baseConfig.prepaymentAmount > 0 ? baseConfig.prepaymentAmount : 20,
    prepaymentMode: 'reduce_payment',
  };
  const planPrepPayment = {
    id: 'prep_payment',
    name: `提前还${planPrepPaymentConfig.prepaymentAmount}万·降低月供`,
    color: '#F59E0B', // Amber
    config: planPrepPaymentConfig,
    result: calculateMortgage(planPrepPaymentConfig),
  };

  return [planCurrent, planAltMethod, planPrepTerm, planPrepPayment];
}

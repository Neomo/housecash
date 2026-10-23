import * as XLSX from 'xlsx';
import { CalculationResult, LoanInputConfig } from '../types/mortgage';
import { round2 } from './mortgageCalculator';

export function exportMortgageToExcel(
  config: LoanInputConfig,
  result: CalculationResult,
  filename?: string
) {
  const wb = XLSX.utils.book_new();

  const loanTypeMap: Record<string, string> = {
    commercial: '商业贷款',
    provident: '公积金贷款',
    combined: '组合贷款 (商业贷 + 公积金)',
  };

  const methodMap: Record<string, string> = {
    equal_payment: '等额本息 (每月还款额固定，前期利息多本金少)',
    equal_principal: '等额本金 (每月本金相同，月供逐月递减，总利息更少)',
  };

  const isRemaining = config.calculationMode === 'remaining_loan';
  const prepMode = isRemaining ? config.remainingPrepaymentMode : config.prepaymentMode;

  const prepModeMap: Record<string, string> = {
    none: '不提前还款',
    reduce_term: '月供基本不变，缩短还款期限 (最省利息)',
    reduce_payment: '还款期限不变，减少月供金额 (降低每月现金流压力)',
  };

  // 1. Overview Sheet
  const overviewRows: (string | number)[][] = [
    [isRemaining ? '存量房贷提前还款测算与后续还款规划报表' : '房贷还款测算与财务分析报表'],
    ['测算模式', isRemaining ? '按当前实际情况（存量房贷·已还部分期数）' : '从头规划（全周期推算）'],
    ['生成日期', new Date().toLocaleDateString('zh-CN')],
    [],
  ];

  if (isRemaining) {
    overviewRows.push(
      ['【一、当前存量房贷实际情况】'],
      ['贷款类型', loanTypeMap[config.loanType] || config.loanType],
      ['当前剩余贷款本金', `${config.remainingPrincipal} 万元 (${(config.remainingPrincipal * 10000).toLocaleString('zh-CN')} 元)`],
      ['当前剩余还款期数', `${config.remainingMonths} 期 (约 ${(config.remainingMonths / 12).toFixed(1)} 年)`],
      ['当前执行年利率', `${config.currentRate}%`],
      ['还款方式', methodMap[config.repaymentMethod] || config.repaymentMethod],
      ['最近下一次约定还款日', `${config.nextPaymentYear}年${config.nextPaymentMonth}月`],
      ['提前还款前原月供', `${(result.originalMonthlyPayment || result.firstMonthPayment).toFixed(2)} 元/月`],
      [],
      ['【二、本次提前还款方案与经济效益】'],
      ['本次提前还款金额', `${config.remainingPrepaymentAmount} 万元 (${(config.remainingPrepaymentAmount * 10000).toLocaleString('zh-CN')} 元)`],
      ['提前还款执行时间', `最近约定还款日 (${config.nextPaymentYear}年${config.nextPaymentMonth}月)`],
      ['还款后处理方式', prepModeMap[prepMode] || prepMode],
      ['后续累计节省利息', `${result.savedInterest.toFixed(2)} 元 (${(result.savedInterest / 10000).toFixed(2)} 万元)`],
      ['后续还款总期数', `${result.totalMonths} 期 (缩短了 ${result.shortenedMonths} 个月)`]
    );

    if (result.newMonthlyPayment !== undefined) {
      overviewRows.push(
        ['提前还款后新月供', `${result.newMonthlyPayment.toFixed(2)} 元/月`],
        ['每月月供减少金额', `${(result.monthlyPaymentReduction || 0).toFixed(2)} 元/月`]
      );
    }
  } else {
    overviewRows.push(
      ['【一、贷款基本参数】'],
      ['贷款类型', loanTypeMap[config.loanType] || config.loanType],
      ['贷款总本金', `${config.totalAmount} 万元 (${(config.totalAmount * 10000).toLocaleString('zh-CN')} 元)`],
      ['贷款期限', `${config.termYears} 年 (${config.termYears * 12} 期)`],
      ['还款方式', methodMap[config.repaymentMethod] || config.repaymentMethod],
      ['首次还款年月', `${config.startYear}年${config.startMonth}月`]
    );

    if (config.loanType === 'combined') {
      overviewRows.push(
        ['商业贷款金额', `${config.commercialAmount} 万元`],
        ['商业贷款年利率', `${config.commercialRate}%`],
        ['公积金贷款金额', `${config.providentAmount} 万元`],
        ['公积金贷款年利率', `${config.providentRate}%`]
      );
    } else {
      overviewRows.push(['执行年利率', `${config.annualRate}%`]);
    }

    overviewRows.push(
      [],
      ['【二、还款测算汇总】'],
      ['首月月供', `${result.firstMonthPayment.toFixed(2)} 元`],
      ['末月月供', `${result.lastMonthPayment.toFixed(2)} 元`]
    );

    if (result.monthlyDecrease) {
      overviewRows.push(['每月月供递减额', `${result.monthlyDecrease.toFixed(2)} 元/月`]);
    }

    overviewRows.push(
      ['累计还款总额', `${result.totalRepayment.toFixed(2)} 元`],
      ['累计支付利息', `${result.totalInterest.toFixed(2)} 元`],
      ['利息占本金比例', `${((result.totalInterest / result.loanPrincipal) * 100).toFixed(2)}%`],
      ['实际还款期数', `${result.totalMonths} 期 (${(result.totalMonths / 12).toFixed(1)} 年)`]
    );

    if (result.hasPrepayment) {
      overviewRows.push(
        [],
        ['【三、提前还款分析】'],
        ['提前还款方式', prepModeMap[config.prepaymentMode] || config.prepaymentMode],
        ['提前还款节点', `第 ${config.prepaymentMonth} 期`],
        ['提前还款金额', `${config.prepaymentAmount} 万元 (${result.prepaymentAmount.toFixed(2)} 元)`],
        ['累计节省利息', `${result.savedInterest.toFixed(2)} 元`],
        ['缩短还款期限', `${result.shortenedMonths} 个月 (${(result.shortenedMonths / 12).toFixed(1)} 年)`]
      );

      if (result.newMonthlyPayment) {
        overviewRows.push(['提前还款后新月供', `${result.newMonthlyPayment.toFixed(2)} 元`]);
      }
    }
  }

  const wsOverview = XLSX.utils.aoa_to_sheet(overviewRows);
  wsOverview['!cols'] = [{ wch: 25 }, { wch: 45 }];
  XLSX.utils.book_append_sheet(wb, wsOverview, '测算概览与分析');

  // 2. Monthly Amortization Schedule Sheet
  const monthlyHeaders = [
    '后续期数',
    '约定还款年月',
    '当月还款总额(元)',
    '当月还本金(元)',
    '当月还利息(元)',
    '提前还款本金(元)',
    '剩余贷款本金(元)',
    '累计已还本金(元)',
    '累计已还利息(元)',
    '累计已还总额(元)',
    '备注说明',
  ];

  const monthlyDataRows = result.monthlySchedule.map((item) => {
    let note = '';
    if (item.isPrepaymentMonth) {
      note = `提前还款 ${(item.prepayment / 10000).toFixed(2)}万元 (最近还款日)`;
    } else if (item.monthIndex === result.totalMonths) {
      note = '最终结清';
    }

    return [
      item.monthIndex,
      `${item.calendarYear}年${item.calendarMonth}月`,
      round2(item.payment),
      round2(item.principal),
      round2(item.interest),
      round2(item.prepayment),
      round2(item.remainingBalance),
      round2(item.cumulativePrincipal),
      round2(item.cumulativeInterest),
      round2(item.cumulativePayment),
      note,
    ];
  });

  const wsMonthly = XLSX.utils.aoa_to_sheet([monthlyHeaders, ...monthlyDataRows]);
  wsMonthly['!cols'] = [
    { wch: 10 },
    { wch: 14 },
    { wch: 16 },
    { wch: 16 },
    { wch: 16 },
    { wch: 16 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 25 },
  ];
  XLSX.utils.book_append_sheet(wb, wsMonthly, isRemaining ? '后续逐月还款计划' : '逐月还款明细');

  // 3. Yearly Summary Sheet
  const yearlyHeaders = [
    '贷款年度',
    '公历年份',
    '当年还款总额(元)',
    '当年偿还本金(元)',
    '当年偿还利息(元)',
    '当年提前还款(元)',
    '年末剩余本金(元)',
    '当期月数',
  ];

  const yearlyDataRows = result.yearlySchedule.map((item) => [
    `第 ${item.yearIndex} 年`,
    `${item.calendarYear}年`,
    round2(item.totalPayment),
    round2(item.totalPrincipal),
    round2(item.totalInterest),
    round2(item.totalPrepayment),
    round2(item.endBalance),
    `${item.monthCount} 个月`,
  ]);

  const wsYearly = XLSX.utils.aoa_to_sheet([yearlyHeaders, ...yearlyDataRows]);
  wsYearly['!cols'] = [
    { wch: 12 },
    { wch: 12 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, wsYearly, '年度汇总统计');

  const defaultName = isRemaining
    ? `存量房贷提前还款计划表_剩${config.remainingPrincipal}万_提还${config.remainingPrepaymentAmount}万_${new Date().toISOString().slice(0, 10)}.xlsx`
    : `房贷还款明细报表_${config.totalAmount}万_${config.repaymentMethod === 'equal_payment' ? '等额本息' : '等额本金'}_${new Date().toISOString().slice(0, 10)}.xlsx`;

  XLSX.writeFile(wb, filename || defaultName);
}

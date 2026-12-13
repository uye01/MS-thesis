/* All numbers shown in charts and tables. Source: naPINN_preprint.pdf (AISTATS 2027 preprint).
   Edit here; js/charts.js renders them into [data-chart] and [data-table] elements. */
(function () {
  'use strict';

  /* One colour per method, the same on every chart. Checked with the dataviz palette validator (light surface):
     bars in this order (pinn, lad, or29, ebm, navy) have a worst adjacent colour-blind distance of 10.2 and the
     line charts (lad, or19, or29, navy) 11.5 over all pairs (target 8). naPINN keeps the deck's navy and the
     plain PINN a neutral grey. abl1-abl3 are the three ablation variants (all pairs 10.2). */
  var C = { g1: '#c9ced8', g2: '#a9b1c0', g3: '#7c8496', navy: '#214782', orange: '#d9822b',
    pinn: '#a9b1c0', lad: '#00a383', or19: '#e39a00', or29: '#6a4ce2', ebm: '#d9588f',
    abl1: '#a9b1c0', abl2: '#00a383', abl3: '#e39a00' };
  var PDE = ['Allen–Cahn', 'Burgers', '$\\lambda$–$\\omega$'];

  window.CHARTS = {
    /* Table 1, rMAE at 15% outliers, ten trials */
    simRmae: {
      type: 'bar', cats: PDE, max: 1.0, step: 0.25, dec: 2, inner: 0.9,
      series: [
        { name: 'PINN (MSE)', color: C.pinn, vals: [0.823, 0.568, 0.437] },
        { name: 'LAD-PINN', color: C.lad, vals: [0.352, 0.242, 0.190] },
        { name: 'OrPINN ($q=2.9$)', color: C.or29, vals: [0.269, 0.175, 0.150] },
        { name: 'PINN-EBM', color: C.ebm, vals: [0.153, 0.077, 0.104] },
        { name: 'naPINN', color: C.navy, vals: [0.134, 0.072, 0.076], hi: true }
      ]
    },
    /* Table 1, rMSE vs outlier ratio (corrected Figure 4: panel titles match the data) */
    ratioAC: {
      type: 'line', title: 'Allen–Cahn', cats: ['5%', '10%', '15%'], max: 0.6, step: 0.2,
      series: [
        { name: 'LAD-PINN', color: C.lad, vals: [0.233, 0.272, 0.296] },
        { name: 'OrPINN ($q=1.9$)', color: C.or19, vals: [0.219, 0.379, 0.545] },
        { name: 'OrPINN ($q=2.9$)', color: C.or29, vals: [0.151, 0.195, 0.234] },
        { name: 'naPINN', color: C.navy, vals: [0.101, 0.108, 0.127], hi: true }
      ]
    },
    ratioBG: {
      type: 'line', title: 'Burgers', cats: ['5%', '10%', '15%'], max: 0.6, step: 0.2,
      series: [
        { name: 'LAD-PINN', color: C.lad, vals: [0.194, 0.216, 0.241] },
        { name: 'OrPINN ($q=1.9$)', color: C.or19, vals: [0.158, 0.267, 0.373] },
        { name: 'OrPINN ($q=2.9$)', color: C.or29, vals: [0.132, 0.155, 0.180] },
        { name: 'naPINN', color: C.navy, vals: [0.089, 0.092, 0.091], hi: true }
      ]
    },
    ratioLO: {
      type: 'line', title: '$\\lambda$–$\\omega$', cats: ['5%', '10%', '15%'], max: 0.6, step: 0.2,
      series: [
        { name: 'LAD-PINN', color: C.lad, vals: [0.164, 0.181, 0.199] },
        { name: 'OrPINN ($q=1.9$)', color: C.or19, vals: [0.109, 0.150, 0.201] },
        { name: 'OrPINN ($q=2.9$)', color: C.or29, vals: [0.140, 0.151, 0.163] },
        { name: 'naPINN', color: C.navy, vals: [0.092, 0.092, 0.095], hi: true }
      ]
    },
    /* Table 2, real PIV rMAE at the 7,747 positions not used for training, seeds 40–42 */
    pivRmae: {
      type: 'bar', cats: ['10% corrupted', '15% corrupted'], max: 0.7, step: 0.1, dec: 2, axisDec: 1, inner: 0.9,
      series: [
        { name: 'PINN (MSE)', color: C.pinn, vals: [0.406, 0.574] },
        { name: 'LAD-PINN', color: C.lad, vals: [0.246, 0.270] },
        { name: 'OrPINN ($q=2.9$)', color: C.or29, vals: [0.214, 0.231] },
        { name: 'PINN-EBM', color: C.ebm, vals: [0.224, 0.336] },
        { name: 'naPINN', color: C.navy, vals: [0.155, 0.160], hi: true }
      ]
    },
    pivGate: {
      type: 'bar', cats: ['10%', '15%'], max: 100, step: 25, dec: 1, axisDec: 0,
      series: [
        { name: 'Clean', color: C.g2, vals: [2.95, 4.23] },
        { name: 'Corrupted', color: C.orange, vals: [98.99, 99.23] }
      ]
    },
    /* Table 3, ablation at 15%, seeds 40–42 */
    ablation: {
      type: 'bar', cats: PDE, max: 0.8, step: 0.2, dec: 2, axisDec: 1, inner: 0.9, inner: 0.9,
      series: [
        { name: '둘 다 제거', color: C.abl1, vals: [0.509, 0.373, 0.237] },
        { name: 'Density 제거', color: C.abl2, vals: [0.244, 0.345, 0.148] },
        { name: 'Gate 고정', color: C.abl3, vals: [0.675, 0.514, 0.351] },
        { name: 'naPINN', color: C.navy, vals: [0.092, 0.082, 0.071], hi: true }
      ]
    },
    /* Table 4, backbones, Allen–Cahn 10% */
    backbone: {
      type: 'bar', cats: ['MLP', 'KAN', 'FLS', 'QRes', 'PirateNet'], max: 0.8, step: 0.2, dec: 2, axisDec: 1,
      series: [
        { name: 'Vanilla PINN', color: C.g2, vals: [0.584, 0.564, 0.617, 0.593, 0.615] },
        { name: '+ naPINN', color: C.navy, vals: [0.110, 0.110, 0.080, 0.103, 0.113], hi: true }
      ]
    }
  };

  window.TABLES = {
    table1: {
      cls: 'dense', hl: [6],
      head: ['Method', 'AC 5%', 'AC 10%', 'AC 15%', 'Burgers 5%', 'Burgers 10%', 'Burgers 15%', '$\\lambda$–$\\omega$ 5%', '$\\lambda$–$\\omega$ 10%', '$\\lambda$–$\\omega$ 15%'],
      rows: [
        ['PINN (MSE)', '0.305 (0.028)', '0.584 (0.041)', '0.823 (0.058)', '0.221 (0.021)', '0.387 (0.023)', '0.568 (0.027)', '0.161 (0.011)', '0.273 (0.011)', '0.437 (0.013)'],
        ['B-PINN (VI)', '0.367 (0.159)', '0.608 (0.117)', '0.885 (0.229)', '0.278 (0.025)', '0.429 (0.016)', '0.592 (0.016)', '0.190 (0.025)', '0.314 (0.035)', '0.490 (0.038)'],
        ['LAD-PINN', '0.272 (0.068)', '0.318 (0.075)', '0.352 (0.057)', '0.203 (0.014)', '0.225 (0.014)', '0.242 (0.019)', '0.155 (0.013)', '0.172 (0.013)', '0.190 (0.011)'],
        ['OrPINN ($q=1.9$)', '0.249 (0.027)', '0.450 (0.036)', '0.654 (0.065)', '0.153 (0.017)', '0.258 (0.017)', '0.376 (0.021)', '0.093 (0.013)', '0.130 (0.010)', '0.178 (0.012)'],
        ['OrPINN ($q=2.9$)', '0.165 (0.047)', '0.219 (0.050)', '0.269 (0.055)', '0.130 (0.010)', '0.155 (0.014)', '0.175 (0.019)', '0.123 (0.016)', '0.138 (0.009)', '0.150 (0.008)'],
        ['PINN-EBM', '0.103 (0.046)', '0.131 (0.040)', '0.153 (0.063)', '0.075 (0.010)', '0.075 (0.010)', '0.077 (0.020)', '0.080 (0.009)', '0.091 (0.010)', '0.104 (0.008)'],
        ['naPINN', '0.104 (0.050)', '0.110 (0.027)', '0.134 (0.060)', '0.075 (0.010)', '0.074 (0.009)', '0.072 (0.014)', '0.073 (0.006)', '0.074 (0.006)', '0.076 (0.006)'],
        ['Clean data', '', '0.066 (0.042)', '', '', '0.028 (0.003)', '', '', '0.032 (0.006)', '']
      ]
    },
    coef: {
      hl: [5],
      head: ['Method', '$\\varepsilon$ (Allen–Cahn)', '$\\nu$ (Burgers)', '$\\beta$ ($\\lambda$–$\\omega$)'],
      rows: [
        ['PINN (MSE)', '1.18', '56.6', '32.8'],
        ['LAD-PINN', '1.04', '18.1', '8.37'],
        ['OrPINN ($q=1.9$)', '2.02', '51.5', '6.09'],
        ['OrPINN ($q=2.9$)', '1.07', '12.3', '5.23'],
        ['PINN-EBM', '0.72', '6.46', '1.02'],
        ['naPINN', '0.92', '7.20', '1.36']
      ]
    },
    pivFull: {
      hl: [7],
      head: ['Method', '10% corrupted', '15% corrupted'],
      rows: [
        ['PINN (MSE)', '0.406 / 0.429', '0.574 / 0.591'],
        ['LAD-PINN', '0.246 / 0.278', '0.270 / 0.300'],
        ['OrPINN ($q=2.9$)', '0.214 / 0.250', '0.231 / 0.265'],
        ['PINN-EBM ($w_{\\mathrm{PDE}}=1$)', '0.370 / 0.425', '0.424 / 0.464'],
        ['PINN-EBM ($w_{\\mathrm{PDE}}=50$)', '0.224 / 0.331', '0.336 / 0.414'],
        ['naPINN-L1', '0.220 / 0.262', '0.226 / 0.270'],
        ['naPINN-q2.9', '0.206 / 0.252', '0.216 / 0.261'],
        ['naPINN', '0.155 / 0.215', '0.160 / 0.223']
      ]
    },
    scenarios: {
      hl: [7],
      head: ['Method', 'Controlled Cyl. 10%', 'Controlled Cyl. 15%', 'FSI 10%', 'FSI 15%', 'Foil 10%', 'Foil 15%'],
      rows: [
        ['PINN (MSE)', '0.404', '0.563', '0.564', '0.690', '0.386', '0.552'],
        ['LAD-PINN', '0.247', '0.271', '0.451', '0.466', '0.224', '0.246'],
        ['OrPINN ($q=2.9$)', '0.226', '0.239', '0.425', '0.436', '0.196', '0.215'],
        ['PINN-EBM ($w_{\\mathrm{PDE}}=1$)', '0.342', '0.258', '0.703', '0.728', '0.289', '0.239'],
        ['PINN-EBM ($w_{\\mathrm{PDE}}=50$)', '0.283', '0.256', '0.591', '0.542', '0.291', '0.442'],
        ['naPINN-L1', '0.217', '0.222', '0.464', '0.466', '0.188', '0.210'],
        ['naPINN-q2.9', '0.254', '0.265', '0.526', '0.500', '0.186', '0.700'],
        ['naPINN', '0.149', '0.152', '0.399', '0.418', '0.100', '0.118']
      ]
    },
    estimator: {
      cls: 'left2 tight',
      head: ['Benchmark', 'Estimator', '5%', '10%', '15%'],
      rows: [
        ['Allen–Cahn', 'EBM', '0.104', '0.110', '0.134'],
        ['', 'GMM', '0.110', '0.081', '0.117'],
        ['', 'KDE', '0.132', '0.117', '0.090'],
        ['Burgers', 'EBM', '0.075', '0.074', '0.072'],
        ['', 'GMM', '0.083', '0.085', '0.093'],
        ['', 'KDE', '0.086', '0.104', '0.101'],
        ['$\\lambda$–$\\omega$', 'EBM', '0.073', '0.074', '0.076'],
        ['', 'GMM', '0.078', '0.081', '0.082'],
        ['', 'KDE', '0.083', '0.090', '0.083']
      ]
    },
    noiseFamily: {
      hl: [4],
      head: ['Method', 'Laplace', 'Gaussian'],
      rows: [
        ['PINN (MSE)', '0.323', '0.326'],
        ['LAD-PINN', '0.085', '0.109'],
        ['OrPINN ($q=2.9$)', '0.081', '0.107'],
        ['naPINN', '0.085', '0.126'],
        ['naPINN-L1', '0.059', '0.064'],
        ['naPINN-q2.9', '0.071', '0.067']
      ]
    },
    gateInit: {
      hl: [0],
      head: ['초기값', 'rMAE mean ± s.d.'],
      rows: [
        ['$\\tau = 2,\\ a = 30$ (사용)', '0.092 ± 0.004'],
        ['$\\tau = 1$', '0.100 ± 0.027'],
        ['$\\tau = 4$', '0.128 ± 0.045'],
        ['$a = 10$', '0.083 ± 0.019'],
        ['$a = 60$', '0.197 ± 0.184']
      ]
    },
    compute: {
      head: ['Benchmark', 'PINN', 'naPINN'],
      rows: [
        ['Allen–Cahn', '0.0356', '0.0397'],
        ['Burgers', '0.0423', '0.0478'],
        ['$\\lambda$–$\\omega$', '0.0458', '0.0472']
      ]
    },
    wallclock: {
      bestCol: 1,
      head: ['Benchmark', 'naPINN', 'OrPINN ($q=2.9$)', 'LAD-PINN', 'PINN (MSE)'],
      rows: [
        ['Allen–Cahn', '0.092', '0.285', '0.357', '0.860'],
        ['Burgers', '0.082', '0.190', '0.244', '0.577'],
        ['$\\lambda$–$\\omega$', '0.071', '0.137', '0.198', '0.427']
      ]
    }
  };
})();

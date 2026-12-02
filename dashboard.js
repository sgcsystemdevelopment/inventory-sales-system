/**
 * Dashboard Script — Inventory & Sales System
 * Handles: Theme, Sidebar, Charts (Chart.js), Summary cards, Transactions table,
 * Supabase live metrics, and Stocks checkout modal (synced with Inventory).
 */

import { supabase } from './supabaseClient.js';

const initDashboard = async () => {

  let salesChart = null;
  let breakdownChart = null;

  // ── DATA (SUPABASE ONLY — no localStorage fallback for display) ───────────
  const STORAGE_KEY = 'inv_stocks_data'; // only used as a write-through cache for checkout modal UX

  let inMemoryStocks = [];

  // ── ELEMENT REFS ─────────────────────────────────────────────────────────
  const themeToggleBtn  = document.getElementById('themeToggleBtn');
  const themeIcon       = document.getElementById('themeIcon');
  const sidebarEl       = document.getElementById('sidebar');
  const menuBtn         = document.getElementById('menuBtn');
  const sidebarCloseBtn = document.getElementById('sidebarCloseBtn');
  const sidebarOverlay  = document.getElementById('sidebarOverlay');
  const dateRangeSelect = document.getElementById('dateRangeSelect');
  const tableSearch     = document.getElementById('tableSearch');
  const sidebarLogo     = document.getElementById('sidebarLogo');

  // Summary value elements
  const els = {
    paid:     document.getElementById('val-paid'),
    unpaid:   document.getElementById('val-unpaid'),
    expense:  document.getElementById('val-expense'),
    discount: document.getElementById('val-discount'),
    cash:     document.getElementById('val-cash'),
    net:      document.getElementById('val-net'),
    donut:    document.getElementById('donutTotal'),
  };

  // ── THEME ─────────────────────────────────────────────────────────────────
  const initTheme = () => {
    const saved = localStorage.getItem('inv_theme') ||
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    applyTheme(saved);
  };

  const applyTheme = (theme) => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('inv_theme', theme);
    if (theme === 'dark') {
      if (themeIcon) themeIcon.className = 'fa-regular fa-sun';
      if (sidebarLogo) sidebarLogo.style.filter = 'brightness(0) invert(1)';
    } else {
      if (themeIcon) themeIcon.className = 'fa-regular fa-moon';
      if (sidebarLogo) sidebarLogo.style.filter = 'brightness(0) invert(1)';
    }
    updateChartTheme();
  };

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'light';
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });
  }

  initTheme();

  // ── IMMEDIATELY POPULATE SIDEBAR STOCKS ──────────────────────────────────
  // Show loading state, then fetch fresh from Supabase
  (function showLoadingState() {
    const container = document.getElementById('sidebarStocksList');
    if (container) container.innerHTML = '<span class="sidebar-stock-empty">Loading stocks...</span>';
  })();
  loadStocks();

  // ── SIDEBAR TOGGLE ────────────────────────────────────────────────────────
  const openSidebar = () => {
    sidebarEl.classList.add('open');
    sidebarOverlay.classList.add('open');
    document.body.style.overflow = 'hidden';
  };

  const closeSidebar = () => {
    sidebarEl.classList.remove('open');
    sidebarOverlay.classList.remove('open');
    document.body.style.overflow = '';
  };

  if (menuBtn) menuBtn.addEventListener('click', openSidebar);
  if (sidebarCloseBtn) sidebarCloseBtn.addEventListener('click', closeSidebar);
  if (sidebarOverlay) sidebarOverlay.addEventListener('click', closeSidebar);

  // ── CURRENCY FORMATTER ────────────────────────────────────────────────────
  const currency = (val) =>
    '₱' + Number(val || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const formatDateWithTime = (dateStr) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const dFmt = d.toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' });
    const hasTime = String(dateStr).includes('T') || String(dateStr).includes(':');
    if (!hasTime) return dFmt;
    const tFmt = d.toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
    return `<div style="font-weight:600;color:var(--text-primary);line-height:1.2;">${dFmt}</div><div style="font-size:0.75rem;color:var(--text-muted);margin-top:2px;"><i class="fa-regular fa-clock" style="font-size:0.68rem;margin-right:3px;"></i>${tFmt}</div>`;
  };

  function getStocks() {
    // Always prefer in-memory (loaded from Supabase); fallback to cache only for modal UX
    return inMemoryStocks;
  }

  function syncCache(stocks) {
    inMemoryStocks = stocks;
    // Write-through cache so checkout modal can read quantities synchronously
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stocks));
    renderSidebarStocks();
  }

  async function loadStocks() {
    try {
      const { data, error } = await supabase
        .from('stock_items')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && Array.isArray(data)) {
        const mapped = data.map(item => ({
          id: item.id,
          date: item.date_added || item.created_at,
          batch: item.batch,
          name: item.name,
          stocks: Number(item.quantity) || 0,
          price: parseFloat(item.unit_price) || 0,
          createdAt: item.created_at,
          updatedAt: item.updated_at
        }));
        syncCache(mapped);
        return;
      }
      if (error) console.warn('loadStocks Supabase error:', error.message);
    } catch (err) {
      console.warn('loadStocks exception:', err);
    }
    // Supabase unavailable — keep whatever is cached, but do NOT show stale data in dashboard
    renderSidebarStocks();
  }

  // ── RENDER SIDEBAR STOCKS ────────────────────────────────────────────────
  function renderSidebarStocks() {
    const container = document.getElementById('sidebarStocksList');
    if (!container) return;
    const stocks = getStocks();
    if (!Array.isArray(stocks) || stocks.length === 0) {
      container.innerHTML = '<span class="sidebar-stock-empty">No stocks added yet.</span>';
      return;
    }
    container.innerHTML = stocks.map(item => {
      const qty = Number(item.stocks) || 0;
      const cls = qty === 0 ? 'out-of-stock' : qty <= 10 ? 'low-stock' : '';
      const badgeLabel = qty === 0 ? 'Out' : (qty <= 10 ? qty + ' low' : qty);
      return `<div class="sidebar-stock-item ${cls}" data-id="${item.id}" title="${item.name}">
        <span class="stock-icon"><i class="fa-solid fa-box-open"></i></span>
        <span class="stock-item-name">${item.name}</span>
        <span class="stock-item-badge">${badgeLabel}</span>
      </div>`;
    }).join('');

    container.querySelectorAll('.sidebar-stock-item').forEach(el => {
      el.addEventListener('click', () => {
        const id = el.dataset.id;
        const found = getStocks().find(s => String(s.id) === String(id));
        if (found) openCheckoutModal(found);
      });
    });
  }

  // ── CHECKOUT MODAL ───────────────────────────────────────────────────────
  let _checkoutItem = null;
  let _payMode = 'cash'; // 'cash' | 'credit'

  function updateCheckoutSummary() {
    if (!_checkoutItem) return;
    const qtyInp = document.getElementById('coQtyInput');
    const qty = Math.max(1, parseInt(qtyInp ? qtyInp.value : 1) || 1);
    const price = Number(_checkoutItem.price) || 0;
    const subtotal = qty * price;

    const subtotalEl = document.getElementById('coSubtotal');
    if (subtotalEl) subtotalEl.textContent = currency(subtotal);

    const chargeRow = document.getElementById('summaryChargeRow');
    const discountRow = document.getElementById('summaryDiscountRow');
    const chargeValEl = document.getElementById('coCharge');
    const discValEl = document.getElementById('coDiscount');
    const totalLabelEl = document.getElementById('coTotalLabel');
    const totalEl = document.getElementById('coGrandTotal');

    if (_payMode === 'credit') {
      const chargeInp = document.getElementById('coChargeInput');
      const discInp = document.getElementById('coDiscountInput');
      const chargeAmt = Math.max(0, parseFloat(chargeInp ? chargeInp.value : 0) || 0);
      const rawDisc = Math.max(0, parseFloat(discInp ? discInp.value : 0) || 0);
      const discountAmt = Math.min(rawDisc, subtotal + chargeAmt);
      const total = Math.max(0, subtotal + chargeAmt - discountAmt);

      if (chargeRow) chargeRow.style.display = 'flex';
      if (discountRow) discountRow.style.display = 'flex';
      if (chargeValEl) chargeValEl.textContent = '+' + currency(chargeAmt);
      if (discValEl) discValEl.textContent = '-' + currency(discountAmt);
      if (totalLabelEl) totalLabelEl.textContent = 'Total (Credit)';
      if (totalEl) totalEl.textContent = currency(total);
    } else {
      const discInp = document.getElementById('coDiscountInput');
      const discVal = Math.max(0, parseFloat(discInp ? discInp.value : 0) || 0);
      const discountAmt = Math.min(discVal, subtotal);
      const total = Math.max(0, subtotal - discountAmt);

      if (chargeRow) chargeRow.style.display = 'none';
      if (discountRow) discountRow.style.display = 'flex';
      if (discValEl) discValEl.textContent = '-' + currency(discountAmt);
      if (totalLabelEl) totalLabelEl.textContent = 'Total';
      if (totalEl) totalEl.textContent = currency(total);
    }
  }

  function setPayMode(mode) {
    _payMode = mode;
    const payModeCash = document.getElementById('payModeCash');
    const payModeCredit = document.getElementById('payModeCredit');
    const cashSection = document.getElementById('cashSection');
    const creditSection = document.getElementById('creditSection');

    if (payModeCash) payModeCash.classList.toggle('active', mode === 'cash');
    if (payModeCredit) payModeCredit.classList.toggle('active', mode === 'credit');

    if (cashSection) cashSection.style.display = 'block';
    if (creditSection) creditSection.style.display = mode === 'credit' ? 'block' : 'none';

    updateCheckoutSummary();
  }

  function openCheckoutModal(item) {
    _checkoutItem = item;
    const qty = Number(item.stocks) || 0;
    document.getElementById('coProductName').textContent = item.name;
    document.getElementById('coUnitPrice').textContent = currency(item.price) + '/unit';
    const stockBadge = document.getElementById('coStockAvail');
    stockBadge.textContent = qty + ' units available';
    stockBadge.className = 'co-stock-badge' + (qty === 0 ? ' out' : qty <= 10 ? ' low' : '');
    document.getElementById('coBatchTag').textContent = item.batch ? 'Batch: ' + item.batch : '';
    const qtyInput = document.getElementById('coQtyInput');
    qtyInput.value = qty > 0 ? 1 : 0;
    qtyInput.max = qty;

    const discInp = document.getElementById('coDiscountInput');
    if (discInp) discInp.value = '';
    const chargeInp = document.getElementById('coChargeInput');
    if (chargeInp) chargeInp.value = '';
    const soldToInp = document.getElementById('coSoldToInput');
    if (soldToInp) soldToInp.value = '';

    const minusBtn = document.getElementById('coQtyMinus');
    const plusBtn = document.getElementById('coQtyPlus');
    const confirmBtn = document.getElementById('confirmCheckoutBtn');

    if (minusBtn) minusBtn.disabled = true;
    if (plusBtn) plusBtn.disabled = qty <= 1;
    if (confirmBtn) confirmBtn.disabled = qty === 0;

    setPayMode('cash');

    const modal = document.getElementById('checkoutModal');
    if (modal) {
      modal.classList.add('active');
    }
  }

  function closeCheckoutModal() {
    const modal = document.getElementById('checkoutModal');
    if (!modal) return;
    modal.classList.remove('active');
    _checkoutItem = null;
  }

  let _toastTimer = null;
  let _toastFadeTimer = null;
  function showToast(msg, typeOrIsError = false) {
    const toast = document.getElementById('toastNotice');
    const toastMsg = document.getElementById('toastMsg');
    const toastIcon = document.getElementById('toastIcon');
    if (!toast || !toastMsg) return;

    const isError = typeOrIsError === true || typeOrIsError === 'danger' || typeOrIsError === 'error';
    clearTimeout(_toastTimer);
    clearTimeout(_toastFadeTimer);

    toastMsg.textContent = msg;
    if (toastIcon) {
      toastIcon.className = isError ? 'fa-solid fa-triangle-exclamation' : 'fa-solid fa-circle-check';
    }
    toast.className = `toast-notice ${isError ? 'danger' : 'success'}`;
    toast.style.display = 'flex';
    // Force reflow so transition always replays cleanly
    void toast.offsetWidth;
    toast.classList.add('show');

    _toastTimer = setTimeout(() => {
      toast.classList.remove('show');
      _toastFadeTimer = setTimeout(() => { toast.style.display = 'none'; }, 300);
    }, 3200);
  }

  const checkoutModal = document.getElementById('checkoutModal');
  if (checkoutModal) {
    const closeBtn = document.getElementById('closeCheckoutBtn');
    const cancelBtn = document.getElementById('cancelCheckoutBtn');
    const overlay = document.getElementById('checkoutModalOverlay');
    if (closeBtn) closeBtn.addEventListener('click', closeCheckoutModal);
    if (cancelBtn) cancelBtn.addEventListener('click', closeCheckoutModal);
    if (overlay) overlay.addEventListener('click', closeCheckoutModal);

    const minusBtn = document.getElementById('coQtyMinus');
    const plusBtn = document.getElementById('coQtyPlus');
    const qtyInp = document.getElementById('coQtyInput');
    const discInp = document.getElementById('coDiscountInput');
    const chargeInp = document.getElementById('coChargeInput');
    const btnApplyDiscount = document.getElementById('btnApplyDiscount');
    const btnApplyCharge = document.getElementById('btnApplyCharge');
    const payModeCash = document.getElementById('payModeCash');
    const payModeCredit = document.getElementById('payModeCredit');
    const confirmBtn = document.getElementById('confirmCheckoutBtn');

    if (payModeCash) {
      payModeCash.addEventListener('click', () => setPayMode('cash'));
    }
    if (payModeCredit) {
      payModeCredit.addEventListener('click', () => setPayMode('credit'));
    }

    if (btnApplyDiscount) {
      btnApplyDiscount.addEventListener('click', () => {
        updateCheckoutSummary();
        showToast('Discount applied to summary');
      });
    }
    if (btnApplyCharge) {
      btnApplyCharge.addEventListener('click', () => {
        updateCheckoutSummary();
        showToast('Additional charge added to summary');
      });
    }

    if (minusBtn) {
      minusBtn.addEventListener('click', () => {
        const val = Math.max(1, parseInt(qtyInp.value) - 1);
        qtyInp.value = val;
        minusBtn.disabled = val <= 1;
        plusBtn.disabled = _checkoutItem && val >= Number(_checkoutItem.stocks);
        updateCheckoutSummary();
      });
    }

    if (plusBtn) {
      plusBtn.addEventListener('click', () => {
        const max = _checkoutItem ? Number(_checkoutItem.stocks) : 1;
        const val = Math.min(max, parseInt(qtyInp.value) + 1);
        qtyInp.value = val;
        minusBtn.disabled = val <= 1;
        plusBtn.disabled = val >= max;
        updateCheckoutSummary();
      });
    }

    if (qtyInp) {
      qtyInp.addEventListener('input', () => {
        const max = _checkoutItem ? Number(_checkoutItem.stocks) : 1;
        let val = parseInt(qtyInp.value) || 1;
        val = Math.max(1, Math.min(val, max));
        qtyInp.value = val;
        minusBtn.disabled = val <= 1;
        plusBtn.disabled = val >= max;
        updateCheckoutSummary();
      });
    }

    if (discInp) {
      discInp.addEventListener('input', updateCheckoutSummary);
    }
    if (chargeInp) {
      chargeInp.addEventListener('input', updateCheckoutSummary);
    }

    let _pendingCreditCheckout = null;

    function openCreditPartialModal(data) {
      _pendingCreditCheckout = data;
      const cpModal = document.getElementById('creditPartialModal');
      const cpTotal = document.getElementById('cpModalTotalCredit');
      const cpSoldTo = document.getElementById('cpModalSoldTo');
      const cpDiscInp = document.getElementById('cpDiscountInput');
      const cpInput = document.getElementById('cpPartialPaymentInput');
      const cpPaid = document.getElementById('cpPaidAmount');
      const cpUnpaid = document.getElementById('cpUnpaidAmount');

      if (cpTotal) cpTotal.textContent = currency(data.total);
      if (cpSoldTo) cpSoldTo.textContent = data.soldToVal || '—';
      if (cpDiscInp) {
        cpDiscInp.value = data.discountAmt > 0 ? data.discountAmt : '';
      }
      if (cpInput) {
        cpInput.value = '';
        cpInput.max = data.total;
      }
      if (cpPaid) cpPaid.textContent = currency(0);
      if (cpUnpaid) cpUnpaid.textContent = currency(data.total);

      if (checkoutModal) checkoutModal.classList.remove('active');
      if (cpModal) cpModal.classList.add('active');
    }

    function closeCreditPartialModal(returnToCheckout = false) {
      const cpModal = document.getElementById('creditPartialModal');
      if (cpModal) cpModal.classList.remove('active');
      if (returnToCheckout) {
        if (checkoutModal) checkoutModal.classList.add('active');
      } else {
        _pendingCreditCheckout = null;
        closeCheckoutModal();
      }
    }

    function updateCreditPartialCalculation() {
      if (!_pendingCreditCheckout) return;
      const baseTotal = _pendingCreditCheckout.subtotal + (_pendingCreditCheckout.chargeAmt || 0);
      const cpDiscInp = document.getElementById('cpDiscountInput');
      const cpInput = document.getElementById('cpPartialPaymentInput');
      const cpTotal = document.getElementById('cpModalTotalCredit');
      const cpPaid = document.getElementById('cpPaidAmount');
      const cpUnpaid = document.getElementById('cpUnpaidAmount');

      const rawDisc = Math.max(0, parseFloat(cpDiscInp ? cpDiscInp.value : 0) || 0);
      const discountAmt = Math.min(rawDisc, baseTotal);
      const effectiveTotal = Math.max(0, baseTotal - discountAmt);

      let val = parseFloat(cpInput ? cpInput.value : 0) || 0;
      if (val < 0) val = 0;
      if (val > effectiveTotal) val = effectiveTotal;
      const paid = val;
      const unpaid = Math.max(0, effectiveTotal - paid);

      if (cpTotal) cpTotal.textContent = currency(effectiveTotal);
      if (cpInput) cpInput.max = effectiveTotal;
      if (cpPaid) cpPaid.textContent = currency(paid);
      if (cpUnpaid) cpUnpaid.textContent = currency(unpaid);
    }

    const proceedCpBtn = document.getElementById('proceedCreditPartialBtn');
    const cancelCpBtn = document.getElementById('cancelCreditPartialBtn');
    const closeCpBtn = document.getElementById('closeCreditPartialBtn');
    const cpOverlay = document.getElementById('creditPartialModalOverlay');
    const cpDiscInp = document.getElementById('cpDiscountInput');
    const cpInput = document.getElementById('cpPartialPaymentInput');

    if (cpDiscInp) cpDiscInp.addEventListener('input', updateCreditPartialCalculation);
    if (cpInput) cpInput.addEventListener('input', updateCreditPartialCalculation);
    if (cancelCpBtn) cancelCpBtn.addEventListener('click', () => closeCreditPartialModal(true));
    if (closeCpBtn) closeCpBtn.addEventListener('click', () => closeCreditPartialModal(true));
    if (cpOverlay) cpOverlay.addEventListener('click', () => closeCreditPartialModal(true));

    if (proceedCpBtn) {
      proceedCpBtn.addEventListener('click', () => {
        if (!_pendingCreditCheckout) return;
        const data = _pendingCreditCheckout;
        const baseTotal = data.subtotal + (data.chargeAmt || 0);
        const rawDisc = Math.max(0, parseFloat(cpDiscInp ? cpDiscInp.value : 0) || 0);
        const discountAmt = Math.min(rawDisc, baseTotal);
        const total = Math.max(0, baseTotal - discountAmt);

        let rawVal = parseFloat(cpInput ? cpInput.value : 0) || 0;
        if (rawVal < 0) rawVal = 0;
        if (rawVal > total) rawVal = total;
        const partialAmt = rawVal;
        const remainingAmt = Math.max(0, total - partialAmt);

        executeFinalCheckout({
          ...data,
          discountAmt,
          total,
          isCredit: true,
          partialAmt,
          remainingAmt
        });
        closeCreditPartialModal(false);
      });
    }

    function executeFinalCheckout(data) {
      const {
        qty, price, subtotal, discountAmt, chargeAmt, total,
        soldToVal, customerNote, itemName, checkoutItemId, checkoutItemBatch,
        idx, all, isCredit, partialAmt, remainingAmt
      } = data;

      // 1. Optimistic local stock deduction (UI feedback only; Supabase is source of truth)
      if (idx !== -1) {
        all[idx].stocks = Math.max(0, Number(all[idx].stocks) - qty);
        all[idx].updatedAt = new Date().toISOString();
        // Update in-memory and cache for sidebar refresh
        inMemoryStocks = all;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
        renderSidebarStocks();
      }

      const nowIso = new Date().toISOString();
      const baseDate = nowIso.slice(0, 10).replace(/-/g, '');
      // Note: We do NOT write to localStorage inv_transactions.
      // Supabase is the sole source of truth; dashboard re-fetches after sync.

      // Dual recording if partial payment is made for credit
      if (isCredit && partialAmt > 0 && remainingAmt > 0) {
        const localRef1 = 'TXN-' + baseDate + '-' + Math.random().toString(36).substring(2, 8).toUpperCase();
        const discPart = discountAmt > 0 ? ` (Discount: ₱${discountAmt.toFixed(2)})` : '';
        const note1 = (chargeAmt > 0 ? `Credit Sale - Downpayment (Charge: ₱${chargeAmt.toFixed(2)})` : 'Credit Sale - Downpayment') + discPart + ` (Paid: ₱${partialAmt.toFixed(2)} of ₱${total.toFixed(2)})` + customerNote;

        const localRef2 = 'TXN-' + baseDate + '-' + Math.random().toString(36).substring(2, 8).toUpperCase();
        const note2 = `${itemName} — Credit Sale - Remaining Balance` + ` (Unpaid: ₱${remainingAmt.toFixed(2)} of ₱${total.toFixed(2)})` + customerNote;

        closeCheckoutModal();
        renderSidebarStocks();
        showToast(`Credit checkout done! Paid: ${currency(partialAmt)} | Unpaid: ${currency(remainingAmt)}`);
        loadDashboard(dateRangeSelect ? dateRangeSelect.value : 'all');

        // Background sync to Supabase
        (async () => {
          try {
            const isStkLocalId = String(checkoutItemId).startsWith('stk_');
            const txn1Promise = supabase.from('transactions').insert([{
              reference_no: localRef1,
              type: 'sale',
              payment_status: 'paid',
              subtotal: partialAmt + discountAmt,
              discount: discountAmt,
              total: partialAmt,
              notes: note1
            }]).select().single();

            const txn2Promise = supabase.from('transactions').insert([{
              reference_no: localRef2,
              type: 'sale',
              payment_status: 'unpaid',
              subtotal: remainingAmt,
              discount: 0,
              total: remainingAmt,
              notes: note2
            }]).select().single();

            const [{ data: dbTxn1 }, { data: dbTxn2 }] = await Promise.all([txn1Promise, txn2Promise]);

            if (dbTxn1) {
              // Exact qty recorded on Paid row; trg_adjust_stock_on_sale deducts `qty` once on insert
              await supabase.from('transaction_items').insert([{
                transaction_id: dbTxn1.id,
                stock_item_id: isStkLocalId ? null : checkoutItemId,
                product_name: itemName + ' (Downpayment)',
                batch: checkoutItemBatch,
                unit_price: qty > 0 ? Number((partialAmt / qty).toFixed(2)) : partialAmt,
                quantity: qty,
                item_discount: discountAmt
              }]);
            }
            // dbTxn2 (Remaining Balance) has 0 stocks out so combined stocks out = qty + 0 = qty
          } catch (err) {
            console.warn('Supabase credit partial background sync:', err);
          } finally {
            // Re-fetch stocks and dashboard from Supabase to reflect truth
            await loadStocks();
            loadDashboard(dateRangeSelect ? dateRangeSelect.value : 'all');
          }
        })();
        return;
      }

      // Single transaction (Full Cash or Full Credit or Full Paid Credit)
      const isFullPaidCredit = isCredit && partialAmt >= total;
      const paymentStatus = isCredit ? (isFullPaidCredit ? 'paid' : 'unpaid') : 'paid';
      const discText = discountAmt > 0 ? ` (Discount: ₱${discountAmt.toFixed(2)})` : '';
      const notes = isCredit
        ? (isFullPaidCredit
            ? `Credit Sale - Paid in Full${discText}`
            : (chargeAmt > 0 ? `Credit Sale (Charge: ₱${chargeAmt.toFixed(2)})${discText}` : `Credit Sale${discText}`)) + customerNote
        : (discountAmt > 0 ? `Cash Sale (Discount: ₱${discountAmt.toFixed(2)})` : 'Cash Sale') + customerNote;

      const localRef = 'TXN-' + baseDate + '-' + Math.random().toString(36).substring(2, 8).toUpperCase();
      const modeLabel = isCredit ? (isFullPaidCredit ? 'Credit (Paid)' : 'Credit (Unpaid)') : 'Cash';
      closeCheckoutModal();
      renderSidebarStocks();
      showToast(`Checkout done! ${itemName} ×${qty} — ${currency(total)} (${modeLabel})`);
      loadDashboard(dateRangeSelect ? dateRangeSelect.value : 'all');

      (async () => {
        try {
          const isStkLocalId = String(checkoutItemId).startsWith('stk_');
          const { data: txn, error: txnErr } = await supabase
            .from('transactions')
            .insert([{
              reference_no: localRef,
              type: 'sale',
              payment_status: paymentStatus,
              subtotal,
              discount: discountAmt,
              total,
              notes
            }])
            .select()
            .single();

          if (txn && !txnErr) {
            // trg_adjust_stock_on_sale automatically deducts `qty` from stock_items on insert
            await supabase.from('transaction_items').insert([{
              transaction_id: txn.id,
              stock_item_id: isStkLocalId ? null : checkoutItemId,
              product_name: itemName,
              batch: checkoutItemBatch,
              unit_price: price,
              quantity: qty,
              item_discount: discountAmt
            }]);
          }
        } catch (err) {
          console.warn('Supabase checkout background sync:', err);
        } finally {
          // Re-fetch stocks and dashboard from Supabase to reflect truth
          await loadStocks();
          loadDashboard(dateRangeSelect ? dateRangeSelect.value : 'all');
        }
      })();
    }

    if (confirmBtn) {
      let _isCheckingOut = false;
      confirmBtn.addEventListener('click', async () => {
        if (!_checkoutItem || _isCheckingOut) return;
        _isCheckingOut = true;
        setTimeout(() => { _isCheckingOut = false; }, 800);
        const qty = parseInt(qtyInp.value) || 1;
        const price = Number(_checkoutItem.price) || 0;
        const subtotal = qty * price;
        const isCredit = _payMode === 'credit';

        let discountAmt = 0;
        let chargeAmt = 0;
        let total = subtotal;

        if (isCredit) {
          chargeAmt = Math.max(0, parseFloat(chargeInp ? chargeInp.value : 0) || 0);
          const rawDisc = Math.max(0, parseFloat(discInp ? discInp.value : 0) || 0);
          discountAmt = Math.min(rawDisc, subtotal + chargeAmt);
          total = Math.max(0, subtotal + chargeAmt - discountAmt);
        } else {
          const rawDisc = Math.max(0, parseFloat(discInp ? discInp.value : 0) || 0);
          discountAmt = Math.min(rawDisc, subtotal);
          total = Math.max(0, subtotal - discountAmt);
        }

        // Check stock availability
        const currentStock = Number(_checkoutItem.stocks) || 0;
        if (qty > currentStock) {
          showToast(`Cannot checkout ${qty} units. Only ${currentStock} in stock.`, true);
          return;
        }

        const all = [...getStocks()];
        const idx = all.findIndex(s => String(s.id) === String(_checkoutItem.id));
        const soldToVal = (document.getElementById('coSoldToInput')?.value || '').trim();
        const customerNote = soldToVal ? ` | Sold to: ${soldToVal}` : '';
        const itemName = _checkoutItem.name;
        const checkoutItemId = _checkoutItem.id;
        const checkoutItemBatch = _checkoutItem.batch || '';

        const checkoutData = {
          qty, price, subtotal, discountAmt, chargeAmt, total,
          soldToVal, customerNote, itemName, checkoutItemId, checkoutItemBatch,
          idx, all
        };

        // If Credit, pop up the partial payment modal first
        if (isCredit) {
          openCreditPartialModal(checkoutData);
          return;
        }

        // Otherwise (Cash), execute immediate full checkout
        executeFinalCheckout({
          ...checkoutData,
          isCredit: false,
          partialAmt: 0,
          remainingAmt: 0
        });
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const cpModal = document.getElementById('creditPartialModal');
        if (cpModal && cpModal.classList.contains('active')) {
          closeCreditPartialModal(true);
        } else if (checkoutModal && checkoutModal.classList.contains('active')) {
          closeCheckoutModal();
        }
      }
    });
  }

  // ── FETCH SUPABASE DASHBOARD DATA (STRICTLY FROM DATABASE) ───────────────────
  const fetchDashboardData = async (period = 'all') => {
    let txns = [];
    let expenses = [];

    try {
      const { data: dbTxns, error: txnErr } = await supabase
        .from('transactions')
        .select('*, transaction_items(*)')
        .order('created_at', { ascending: false });

      if (txnErr) {
        console.warn('Dashboard transactions fetch error:', txnErr.message);
        showToast('Failed to fetch sales data from database: ' + txnErr.message, 'danger');
      }
      if (Array.isArray(dbTxns)) {
        txns = dbTxns;
      }
    } catch (e) {
      console.warn('Transactions fetch exception:', e);
      showToast('Database connection error loading sales.', 'danger');
    }

    try {
      const { data: dbExpenses, error: expErr } = await supabase
        .from('expenses')
        .select('*')
        .order('expense_date', { ascending: false });

      if (expErr) {
        console.warn('Dashboard expenses fetch error:', expErr.message);
        showToast('Failed to fetch expenses from database: ' + expErr.message, 'danger');
      }
      if (Array.isArray(dbExpenses)) {
        expenses = dbExpenses;
      }
    } catch (e) {
      console.warn('Expenses fetch exception:', e);
      showToast('Database connection error loading expenses.', 'danger');
    }

    // ── DATE RANGE FILTERING ────────────────────────────────────────────────
    const now = new Date();
    const getStartDate = () => {
      const d = new Date(now);
      if (period === 'today') {
        d.setHours(0, 0, 0, 0);
        return d;
      } else if (period === 'week') {
        // Start of current week (Monday)
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1);
        d.setDate(diff);
        d.setHours(0, 0, 0, 0);
        return d;
      } else if (period === 'month') {
        d.setDate(1);
        d.setHours(0, 0, 0, 0);
        return d;
      } else if (period === 'quarter') {
        const currentQuarter = Math.floor(d.getMonth() / 3);
        d.setMonth(currentQuarter * 3, 1);
        d.setHours(0, 0, 0, 0);
        return d;
      } else if (period === 'year') {
        d.setMonth(0, 1);
        d.setHours(0, 0, 0, 0);
        return d;
      }
      return new Date(0); // 'all' or fallback
    };

    const startDate = getStartDate();

    const getItemDate = (item, dateField) => {
      const val = item[dateField] || item.created_at;
      if (!val) return null;
      // Parse YYYY-MM-DD as local midnight to avoid UTC off-by-one shifts
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(val).trim())) {
        const [y, m, day] = String(val).trim().split('-').map(Number);
        return new Date(y, m - 1, day);
      }
      const d = new Date(val);
      return isNaN(d.getTime()) ? null : d;
    };

    const filteredTxns = txns.filter(t => {
      if (period === 'all') return true;
      const d = getItemDate(t, 'created_at');
      return d ? d >= startDate : true;
    });

    const filteredExpenses = expenses.filter(e => {
      if (period === 'all') return true;
      const d = getItemDate(e, 'expense_date');
      return d ? d >= startDate : true;
    });

    // ── SUMMARY TOTALS ──────────────────────────────────────────────────────
    let totalPaid = 0;
    let totalUnpaid = 0;
    let totalDiscount = 0;

    const getPartialPaid = (t) => {
      let p = Number(t.partial) || 0;
      if (!p && t.notes && t.notes.includes('Partial Sale')) {
        const m = t.notes.match(/Paid:\s*₱?([\d,.]+)/i);
        if (m) p = parseFloat(m[1].replace(/,/g, '')) || 0;
      }
      return p;
    };

    filteredTxns.forEach(t => {
      const disc = Number(t.discount) || 0;
      const amt = t.total !== undefined && t.total !== null && !isNaN(Number(t.total))
        ? Number(t.total)
        : Math.max(0, (Number(t.subtotal) || 0) + (Number(t.charge) || 0) - disc);

      const pPaid = getPartialPaid(t);

      if (t.payment_status === 'paid') {
        totalPaid += amt;
      } else if (t.payment_status === 'unpaid' || t.payment_status === 'partial') {
        totalUnpaid += amt;
        if (pPaid > 0) totalPaid += pPaid;
      } else {
        totalPaid += amt;
      }
      totalDiscount += disc;
    });

    // Gross Sales includes overall checkouts: Paid + Unpaid + Total Discounts
    const grossSales = totalPaid + totalUnpaid + totalDiscount;

    const totalExpense = filteredExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const cashOnHand = totalPaid - totalExpense;

    const unpaidCount = filteredTxns.filter(t => t.payment_status === 'unpaid' || t.payment_status === 'partial').length;
    const paidCount = filteredTxns.filter(t => t.payment_status === 'paid').length;
    const discountCount = filteredTxns.filter(t => (Number(t.discount) || 0) > 0).length;
    const expenseCount = filteredExpenses.length;
    const salesCount = filteredTxns.length;

    // ── MAP TO TABLE TRANSACTIONS ───────────────────────────────────────────
    const mappedTxns = filteredTxns.map(t => {
      let soldTo = t.customer || t.soldTo || '';
      if (!soldTo && t.notes) {
        const m = t.notes.match(/Sold to:\s*([^|]+)/i);
        if (m) soldTo = m[1].trim();
      }
      const items = Array.isArray(t.transaction_items) ? t.transaction_items : [];
      const itemDesc = items.map(it => `${it.product_name || 'Item'} ×${it.quantity || 1}`).join(', ');
      const desc = itemDesc || (t.notes ? t.notes.replace(/\|\s*Sold to:.*$/i, '').trim() : 'Counter Sale');

      return {
        type: 'sale',
        ref: t.reference_no || `TXN-${String(t.id).slice(0, 6)}`,
        soldTo: soldTo || '—',
        description: desc,
        date: t.created_at || t.date || new Date().toISOString(),
        amount: Number(t.total) || 0,
        discount: Number(t.discount) || 0,
        status: t.payment_status || 'paid'
      };
    });

    const mappedExpenses = filteredExpenses.map(e => ({
      type: 'expense',
      ref: `EXP-${String(e.id).slice(0, 6)}`,
      soldTo: '—',
      description: e.title || e.category || 'Expense',
      date: e.created_at || e.expense_date || new Date().toISOString(),
      amount: Number(e.amount) || 0,
      discount: 0,
      status: 'recorded'
    }));

    const allMapped = [...mappedTxns, ...mappedExpenses].sort((a, b) => b.date.localeCompare(a.date));

    // ── GENERATE ACTUAL DATE BUCKETS FOR SALES OVERVIEW BAR CHART ────────────
    let chartLabels = [];
    let chartPaid = [];
    let chartUnpaid = [];
    let chartExpense = [];

    const padZero = (n) => String(n).padStart(2, '0');
    const toYMD = (d) => `${d.getFullYear()}-${padZero(d.getMonth() + 1)}-${padZero(d.getDate())}`;

    if (period === 'today') {
      // 6 time buckets throughout the day (4h intervals)
      const hours = ['12 AM', '4 AM', '8 AM', '12 PM', '4 PM', '8 PM'];
      chartLabels = hours;
      chartPaid = new Array(6).fill(0);
      chartUnpaid = new Array(6).fill(0);
      chartExpense = new Array(6).fill(0);

      const todayStr = toYMD(now);
      filteredTxns.forEach(t => {
        const d = getItemDate(t, 'created_at');
        if (!d || toYMD(d) !== todayStr) return;
        const bucket = Math.min(5, Math.floor(d.getHours() / 4));
        const amt = Number(t.total) || 0;
        const isUnpaid = t.payment_status === 'unpaid' || t.payment_status === 'partial';
        if (isUnpaid) {
          chartUnpaid[bucket] += amt;
          const pPaid = getPartialPaid(t);
          if (pPaid > 0) chartPaid[bucket] += pPaid;
        } else {
          chartPaid[bucket] += amt;
        }
      });

      filteredExpenses.forEach(e => {
        const d = getItemDate(e, 'expense_date');
        if (!d || toYMD(d) !== todayStr) return;
        const bucket = Math.min(5, Math.floor(d.getHours() / 4));
        chartExpense[bucket] += Number(e.amount) || 0;
      });

    } else if (period === 'week') {
      // Monday through Sunday of the current week
      const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const weekDates = [];
      const monday = new Date(startDate);

      for (let i = 0; i < 7; i++) {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        const ymd = toYMD(d);
        weekDates.push(ymd);
        chartLabels.push(dayNames[i]);
      }

      chartPaid = new Array(7).fill(0);
      chartUnpaid = new Array(7).fill(0);
      chartExpense = new Array(7).fill(0);

      filteredTxns.forEach(t => {
        const d = getItemDate(t, 'created_at');
        if (!d) return;
        const ymd = toYMD(d);
        const idx = weekDates.indexOf(ymd);
        if (idx !== -1) {
          const amt = Number(t.total) || 0;
          const isUnpaid = t.payment_status === 'unpaid' || t.payment_status === 'partial';
          if (isUnpaid) {
            chartUnpaid[idx] += amt;
            const pPaid = getPartialPaid(t);
            if (pPaid > 0) chartPaid[idx] += pPaid;
          } else {
            chartPaid[idx] += amt;
          }
        }
      });

      filteredExpenses.forEach(e => {
        const d = getItemDate(e, 'expense_date');
        if (!d) return;
        const ymd = toYMD(d);
        const idx = weekDates.indexOf(ymd);
        if (idx !== -1) {
          chartExpense[idx] += Number(e.amount) || 0;
        }
      });

    } else if (period === 'month') {
      // 4 Weekly buckets for the current month
      chartLabels = ['Week 1', 'Week 2', 'Week 3', 'Week 4+'];
      chartPaid = [0, 0, 0, 0];
      chartUnpaid = [0, 0, 0, 0];
      chartExpense = [0, 0, 0, 0];

      filteredTxns.forEach(t => {
        const d = getItemDate(t, 'created_at');
        if (!d) return;
        const weekBucket = Math.min(3, Math.floor((d.getDate() - 1) / 7));
        const amt = Number(t.total) || 0;
        const isUnpaid = t.payment_status === 'unpaid' || t.payment_status === 'partial';
        if (isUnpaid) {
          chartUnpaid[weekBucket] += amt;
          const pPaid = getPartialPaid(t);
          if (pPaid > 0) chartPaid[weekBucket] += pPaid;
        } else {
          chartPaid[weekBucket] += amt;
        }
      });

      filteredExpenses.forEach(e => {
        const d = getItemDate(e, 'expense_date');
        if (!d) return;
        const weekBucket = Math.min(3, Math.floor((d.getDate() - 1) / 7));
        chartExpense[weekBucket] += Number(e.amount) || 0;
      });

    } else if (period === 'quarter') {
      // 3 Months of the current quarter
      const startMonth = startDate.getMonth();
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      chartLabels = [monthNames[startMonth], monthNames[startMonth + 1], monthNames[startMonth + 2]];
      chartPaid = [0, 0, 0];
      chartUnpaid = [0, 0, 0];
      chartExpense = [0, 0, 0];

      filteredTxns.forEach(t => {
        const d = getItemDate(t, 'created_at');
        if (!d) return;
        const bucket = d.getMonth() - startMonth;
        if (bucket >= 0 && bucket < 3) {
          const amt = Number(t.total) || 0;
          const isUnpaid = t.payment_status === 'unpaid' || t.payment_status === 'partial';
          if (isUnpaid) {
            chartUnpaid[bucket] += amt;
            const pPaid = getPartialPaid(t);
            if (pPaid > 0) chartPaid[bucket] += pPaid;
          } else {
            chartPaid[bucket] += amt;
          }
        }
      });

      filteredExpenses.forEach(e => {
        const d = getItemDate(e, 'expense_date');
        if (!d) return;
        const bucket = d.getMonth() - startMonth;
        if (bucket >= 0 && bucket < 3) {
          chartExpense[bucket] += Number(e.amount) || 0;
        }
      });

    } else {
      // 'year' - 12 Months
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      chartLabels = monthNames;
      chartPaid = new Array(12).fill(0);
      chartUnpaid = new Array(12).fill(0);
      chartExpense = new Array(12).fill(0);

      filteredTxns.forEach(t => {
        const d = getItemDate(t, 'created_at');
        if (!d) return;
        const m = d.getMonth();
        const amt = Number(t.total) || 0;
        const isUnpaid = t.payment_status === 'unpaid' || t.payment_status === 'partial';
        if (isUnpaid) {
          chartUnpaid[m] += amt;
          const pPaid = getPartialPaid(t);
          if (pPaid > 0) chartPaid[m] += pPaid;
        } else {
          chartPaid[m] += amt;
        }
      });

      filteredExpenses.forEach(e => {
        const d = getItemDate(e, 'expense_date');
        if (!d) return;
        const m = d.getMonth();
        chartExpense[m] += Number(e.amount) || 0;
      });
    }

    return {
      grossSales: grossSales,
      paid: totalPaid,
      unpaid: totalUnpaid,
      expense: totalExpense,
      discount: totalDiscount,
      cash: cashOnHand,
      salesCount,
      unpaidCount,
      discountCount,
      expenseCount,
      chartLabels,
      chartPaid,
      chartUnpaid,
      chartExpense,
      transactions: allMapped
    };
  };

  // ── UPDATE CARDS ──────────────────────────────────────────────────────────
  const animateCount = (el, target, prefix = '₱') => {
    if (!el) return;
    if (el._animFrame) cancelAnimationFrame(el._animFrame);
    const start = 0;
    const duration = 600;
    const startTime = performance.now();
    const update = (now) => {
      const elapsed = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      const val = elapsed >= 1 ? Number(target || 0) : start + (target - start) * eased;
      el.textContent = prefix + val.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      if (elapsed < 1) {
        el._animFrame = requestAnimationFrame(update);
      } else {
        el._animFrame = null;
      }
    };
    el._animFrame = requestAnimationFrame(update);
  };

  const updateCards = (data) => {
    const net = (data.unpaid || 0) + (data.cash || 0);
    animateCount(els.paid,     data.grossSales !== undefined ? data.grossSales : data.paid);
    animateCount(els.unpaid,   data.unpaid);
    animateCount(els.expense,  data.expense);
    animateCount(els.discount, data.discount);
    animateCount(els.cash,     data.cash);
    animateCount(els.net,      net);
    animateCount(els.donut,    data.paid + data.unpaid + data.expense + data.discount);

    // Update dynamic trend subtitles with real counts from database
    const trendPaid = document.getElementById('trend-paid');
    const trendUnpaid = document.getElementById('trend-unpaid');
    const trendExpense = document.getElementById('trend-expense');
    const trendDiscount = document.getElementById('trend-discount');

    if (trendPaid) {
      const span = trendPaid.querySelector('span');
      if (span) span.textContent = `${data.salesCount || 0} sales transactions`;
    }
    if (trendUnpaid) {
      const span = trendUnpaid.querySelector('span');
      if (span) span.textContent = `${data.unpaidCount || 0} pending accounts`;
    }
    if (trendExpense) {
      const span = trendExpense.querySelector('span');
      if (span) span.textContent = `${data.expenseCount || 0} expense entries`;
    }
    if (trendDiscount) {
      const span = trendDiscount.querySelector('span');
      if (span) span.textContent = `${data.discountCount || 0} discounted sales`;
    }
  };

  // ── CHARTS ────────────────────────────────────────────────────────────────
  const chartColors = {
    paid:    '#10b981',
    unpaid:  '#f59e0b',
    expense: '#ef4444',
    discount:'#8b5cf6',
    cash:    '#06b6d4',
  };

  function getChartTextColor() {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? '#94a3b8' : '#475569';
  }

  function getGridColor() {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
  }

  const initCharts = (data) => {
    const barEl = document.getElementById('salesChart');
    const donutEl = document.getElementById('breakdownChart');
    if (!barEl || !donutEl) return;

    const ctxBar   = barEl.getContext('2d');
    const ctxDonut = donutEl.getContext('2d');
    const textColor = getChartTextColor();
    const gridColor = getGridColor();

    if (salesChart) salesChart.destroy();
    if (breakdownChart) breakdownChart.destroy();

    salesChart = new Chart(ctxBar, {
      type: 'bar',
      data: {
        labels: data.chartLabels,
        datasets: [
          {
            label: 'Paid',
            data: data.chartPaid,
            backgroundColor: chartColors.paid,
            borderRadius: 6,
            borderSkipped: false,
          },
          {
            label: 'Unpaid',
            data: data.chartUnpaid,
            backgroundColor: chartColors.unpaid,
            borderRadius: 6,
            borderSkipped: false,
          },
          {
            label: 'Expense',
            data: data.chartExpense,
            backgroundColor: chartColors.expense,
            borderRadius: 6,
            borderSkipped: false,
          },
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            labels: { color: textColor, boxWidth: 12, font: { family: 'Plus Jakarta Sans', size: 12 } }
          },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.dataset.label}: ${currency(ctx.raw)}`
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: textColor, font: { family: 'Plus Jakarta Sans', size: 12 } }
          },
          y: {
            grid: { color: gridColor },
            ticks: {
              color: textColor,
              font: { family: 'Plus Jakarta Sans', size: 11 },
              callback: (val) => '₱' + (val >= 1000 ? (val / 1000).toFixed(0) + 'k' : val)
            }
          }
        }
      }
    });

    breakdownChart = new Chart(ctxDonut, {
      type: 'doughnut',
      data: {
        labels: ['Paid', 'Unpaid', 'Expense', 'Discount', 'Cash'],
        datasets: [{
          data: [data.paid, data.unpaid, data.expense, data.discount, data.cash],
          backgroundColor: [
            chartColors.paid,
            chartColors.unpaid,
            chartColors.expense,
            chartColors.discount,
            chartColors.cash,
          ],
          borderWidth: 0,
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '72%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: textColor,
              boxWidth: 10,
              padding: 12,
              font: { family: 'Plus Jakarta Sans', size: 11 }
            }
          },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.label}: ${currency(ctx.raw)}`
            }
          }
        }
      }
    });
  };

  function updateChartTheme() {
    if (!salesChart && !breakdownChart) return;
    const textColor = getChartTextColor();
    const gridColor = getGridColor();
    if (salesChart) {
      salesChart.options.plugins.legend.labels.color = textColor;
      salesChart.options.scales.x.ticks.color = textColor;
      salesChart.options.scales.y.ticks.color = textColor;
      salesChart.options.scales.y.grid.color = gridColor;
      salesChart.update();
    }
    if (breakdownChart) {
      breakdownChart.options.plugins.legend.labels.color = textColor;
      breakdownChart.update();
    }
  }

  // ── TRANSACTIONS TABLE ────────────────────────────────────────────────────
  let currentPage = 1;
  const perPage = 5;
  let allTransactions = [];

  const renderTable = (transactions) => {
    const tbody = document.getElementById('transactionTableBody') || document.getElementById('txnTableBody');
    const info = document.getElementById('tableInfo');
    const pageNum = document.getElementById('pageNum');
    if (!tbody || !info || !pageNum) return;

    const totalPages = Math.ceil(transactions.length / perPage) || 1;
    if (currentPage > totalPages) currentPage = totalPages;
    const start = (currentPage - 1) * perPage;
    const paged = transactions.slice(start, start + perPage);

    if (paged.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:2rem;">No transactions found</td></tr>`;
      info.textContent = 'Showing 0 records';
      pageNum.textContent = '1 / 1';
      return;
    }

    const typeBadgeMap = {
      sale:    { cls: 'paid',    icon: 'fa-shopping-cart',         label: 'Sale' },
      expense: { cls: 'expense', icon: 'fa-file-invoice-dollar',   label: 'Expense' },
    };
    tbody.innerHTML = paged.map(t => {
      const tb = typeBadgeMap[t.type] || { cls: 'paid', icon: 'fa-circle', label: 'Sale' };
      return `
      <tr>
        <td><span class="badge ${tb.cls}" style="display:inline-flex;align-items:center;gap:5px;font-size:0.72rem;"><i class="fa-solid ${tb.icon}" style="font-size:0.65rem;"></i>${tb.label}</span></td>
        <td style="font-weight:600; color:var(--text-primary);">${t.soldTo || '—'}</td>
        <td style="max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${t.description || t.customer || '—'}</td>
        <td>${formatDateWithTime(t.date)}</td>
        <td style="font-weight:700;">${currency(t.amount)}</td>
        <td>
          <span class="badge ${t.status || 'paid'}">
            <i class="fa-solid fa-circle" style="font-size:0.45rem;"></i>
            ${((t.status || 'paid').charAt(0).toUpperCase() + (t.status || 'paid').slice(1))}
          </span>
        </td>
      </tr>`;
    }).join('');

    info.textContent = `Showing ${start + 1}–${Math.min(start + perPage, transactions.length)} of ${transactions.length} records`;
    pageNum.textContent = `${currentPage} / ${totalPages}`;
    const prevBtn = document.getElementById('prevPage');
    const nextBtn = document.getElementById('nextPage');
    if (prevBtn) prevBtn.disabled = currentPage === 1;
    if (nextBtn) nextBtn.disabled = currentPage >= totalPages;
  };

  const prevBtn = document.getElementById('prevPage');
  const nextBtn = document.getElementById('nextPage');

  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      if (currentPage > 1) { currentPage--; renderTable(filterTransactions()); }
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      currentPage++; renderTable(filterTransactions());
    });
  }

  const filterTransactions = () => {
    if (!tableSearch) return allTransactions;
    const q = tableSearch.value.trim().toLowerCase();
    if (!q) return allTransactions;
    return allTransactions.filter(t =>
      (t.ref || '').toLowerCase().includes(q) ||
      (t.soldTo || '').toLowerCase().includes(q) ||
      (t.description || t.customer || '').toLowerCase().includes(q) ||
      (t.status || '').toLowerCase().includes(q)
    );
  };

  if (tableSearch) {
    tableSearch.addEventListener('input', () => {
      currentPage = 1;
      renderTable(filterTransactions());
    });
  }

  // ── LOAD DASHBOARD ────────────────────────────────────────────────────────
  const loadDashboard = async (period = 'all') => {
    const data = await fetchDashboardData(period);
    updateCards(data);
    allTransactions = data.transactions;
    currentPage = 1;
    renderTable(allTransactions);

    if (salesChart) {
      salesChart.data.labels = data.chartLabels;
      salesChart.data.datasets[0].data = data.chartPaid;
      salesChart.data.datasets[1].data = data.chartUnpaid;
      salesChart.data.datasets[2].data = data.chartExpense;
      salesChart.update();

      breakdownChart.data.datasets[0].data = [data.paid, data.unpaid, data.expense, data.discount, data.cash];
      breakdownChart.update();
    } else {
      initCharts(data);
    }
  };

  if (dateRangeSelect) {
    dateRangeSelect.addEventListener('change', (e) => loadDashboard(e.target.value));
  }

  // ── USER SESSION & LOGOUT ────────────────────────────────────────────────
  const userAvatar = document.querySelector('.user-avatar');
  const sessionData = sessionStorage.getItem('inv_current_user');
  if (sessionData) {
    try {
      const user = JSON.parse(sessionData);
      if (userAvatar && user.username) {
        userAvatar.title = `${user.username} (${user.roleName || user.role})`;
      }
    } catch (e) {
      console.warn('Session parse error:', e);
    }
  }

  const logoutBtn = document.querySelector('.logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      try { await supabase.auth.signOut(); } catch (_) {}
      sessionStorage.removeItem('inv_current_user');
      window.location.href = 'index.html';
    });
  }

  // ── STARTUP: LOAD FRESH DATA FROM SUPABASE ───────────────────────────────
  const initPeriod = dateRangeSelect ? dateRangeSelect.value : 'all';
  loadDashboard(initPeriod);

};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initDashboard);
} else {
  initDashboard();
}

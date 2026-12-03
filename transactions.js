/**
 * Transactions History — Inventory & Sales System
 * Unified read-only ledger from Supabase: transactions + expenses
 * Design and Develop by: danpastolero
 */

import { supabase } from './supabaseClient.js';
import { renderGlobalSidebarStocks, setupCheckoutModalEvents, cleanLocalTxns, loadGlobalStocksFromSupabase } from './checkoutManager.js';

const initTransactions = async () => {

  // ── ELEMENT REFS ─────────────────────────────────────────────────────────
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const themeIcon = document.getElementById('themeIcon');
  const sidebarEl = document.getElementById('sidebar');
  const menuBtn = document.getElementById('menuBtn');
  const sidebarCloseBtn = document.getElementById('sidebarCloseBtn');
  const sidebarOverlay = document.getElementById('sidebarOverlay');
  const sidebarLogo = document.getElementById('sidebarLogo');
  const userAvatar = document.getElementById('userAvatar');

  const statTotalTxn = document.getElementById('statTotalTxn');
  const statRevenue = document.getElementById('statRevenue');
  const statExpenses = document.getElementById('statExpenses');
  const statNet = document.getElementById('statNet');

  const txnTableBody = document.getElementById('txnTableBody');
  const txnTableInfo = document.getElementById('txnTableInfo');
  const txnPageNum = document.getElementById('txnPageNum');
  const prevTxnPage = document.getElementById('prevTxnPage');
  const nextTxnPage = document.getElementById('nextTxnPage');
  const txnSubtotalAmount = document.getElementById('txnSubtotalAmount');
  const txnSubtotalStocksBar = document.getElementById('txnSubtotalStocksBar');
  const txnSearch = document.getElementById('txnSearch');
  const txnDateFrom = document.getElementById('txnDateFrom');
  const txnDateTo = document.getElementById('txnDateTo');
  const txnTypeFilter = document.getElementById('txnTypeFilter');
  const btnExportCsv = document.getElementById('btnExportCsv');
  const btnExportPdf = document.getElementById('btnExportPdf');

  const txnDetailModal = document.getElementById('txnDetailModal');
  const txnDetailOverlay = document.getElementById('txnDetailOverlay');
  const closeTxnDetail = document.getElementById('closeTxnDetailBtn');
  const txnDetailTitle = document.getElementById('txnDetailTitle');
  const txnDetailSubtitle = document.getElementById('txnDetailSubtitle');
  const txnDetailBody = document.getElementById('txnDetailBody');
  const txnDetailActions = document.getElementById('txnDetailActions');
  const btnDetailPartialPay = document.getElementById('btnDetailPartialPay');

  // Unpaid Partial Payment Modal Elements
  const unpaidPartialPayModal = document.getElementById('unpaidPartialPayModal');
  const unpaidPartialPayOverlay = document.getElementById('unpaidPartialPayOverlay');
  const closeUnpaidPartialBtn = document.getElementById('closeUnpaidPartialBtn');
  const cancelUnpaidPartialBtn = document.getElementById('cancelUnpaidPartialBtn');
  const unpaidPartialPayForm = document.getElementById('unpaidPartialPayForm');
  const upModalRef = document.getElementById('upModalRef');
  const upModalSoldTo = document.getElementById('upModalSoldTo');
  const upModalDesc = document.getElementById('upModalDesc');
  const upModalBalance = document.getElementById('upModalBalance');
  const upDiscountInput = document.getElementById('upDiscountInput');
  const upPaymentInput = document.getElementById('upPaymentInput');
  const upNotesInput = document.getElementById('upNotesInput');
  const upPreviewPaid = document.getElementById('upPreviewPaid');
  const upPreviewBalance = document.getElementById('upPreviewBalance');
  const confirmUnpaidPartialBtn = document.getElementById('confirmUnpaidPartialBtn');

  // Edit Transaction Modal Elements
  const editTxnModal = document.getElementById('editTxnModal');
  const editTxnModalOverlay = document.getElementById('editTxnModalOverlay');
  const closeEditTxnModalBtn = document.getElementById('closeEditTxnModalBtn');
  const cancelEditTxnBtn = document.getElementById('cancelEditTxnBtn');
  const editTxnForm = document.getElementById('editTxnForm');
  const editTxnModalTitle = document.getElementById('editTxnModalTitle');
  const editTxnModalSubtitle = document.getElementById('editTxnModalSubtitle');
  const editTxnId = document.getElementById('editTxnId');
  const editTxnType = document.getElementById('editTxnType');
  const editTxnItemId = document.getElementById('editTxnItemId');
  const editTxnStockId = document.getElementById('editTxnStockId');
  const editTxnOldQty = document.getElementById('editTxnOldQty');
  const editTxnRef = document.getElementById('editTxnRef');
  const editTxnDate = document.getElementById('editTxnDate');
  const editTxnProductGroup = document.getElementById('editTxnProductGroup');
  const editTxnProductName = document.getElementById('editTxnProductName');
  const editTxnProductLabel = document.getElementById('editTxnProductLabel');
  const editTxnProductIcon = document.getElementById('editTxnProductIcon');
  const editTxnQtyGroup = document.getElementById('editTxnQtyGroup');
  const editTxnQty = document.getElementById('editTxnQty');
  const editTxnPriceGroup = document.getElementById('editTxnPriceGroup');
  const editTxnUnitPrice = document.getElementById('editTxnUnitPrice');
  const editTxnDiscountGroup = document.getElementById('editTxnDiscountGroup');
  const editTxnDiscount = document.getElementById('editTxnDiscount');
  const editTxnTotalGroup = document.getElementById('editTxnTotalGroup');
  const editTxnTotal = document.getElementById('editTxnTotal');
  const editTxnStatus = document.getElementById('editTxnStatus');
  const editTxnSoldToGroup = document.getElementById('editTxnSoldToGroup');
  const editTxnCustomer = document.getElementById('editTxnCustomer');
  const editTxnNotes = document.getElementById('editTxnNotes');
  const saveEditTxnBtn = document.getElementById('saveEditTxnBtn');

  const toastNotice = document.getElementById('toastNotice');
  const toastIcon = document.getElementById('toastIcon');
  const toastMsg = document.getElementById('toastMsg');

  // ── THEME ─────────────────────────────────────────────────────────────────
  const initTheme = () => {
    const saved = localStorage.getItem('inv_theme') ||
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    applyTheme(saved);
  };
  const applyTheme = (theme) => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('inv_theme', theme);
    if (themeIcon) themeIcon.className = theme === 'dark' ? 'fa-regular fa-sun' : 'fa-regular fa-moon';
    if (sidebarLogo) sidebarLogo.style.filter = 'brightness(0) invert(1)';
  };
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-theme') || 'light';
      applyTheme(cur === 'dark' ? 'light' : 'dark');
    });
  }
  initTheme();

  // ── SIDEBAR TOGGLE ────────────────────────────────────────────────────────
  const closeSidebar = () => {
    sidebarEl.classList.remove('open');
    sidebarOverlay.classList.remove('open');
    document.body.style.overflow = '';
  };
  if (menuBtn) menuBtn.addEventListener('click', () => {
    sidebarEl.classList.add('open');
    sidebarOverlay.classList.add('open');
    document.body.style.overflow = 'hidden';
  });
  if (sidebarCloseBtn) sidebarCloseBtn.addEventListener('click', closeSidebar);
  if (sidebarOverlay) sidebarOverlay.addEventListener('click', closeSidebar);

  // ── USER SESSION ──────────────────────────────────────────────────────────
  const sessionData = sessionStorage.getItem('inv_current_user');
  if (sessionData && userAvatar) {
    try {
      const user = JSON.parse(sessionData);
      if (user.username) userAvatar.title = `${user.username} (${user.roleName || user.role})`;
    } catch (e) { }
  }
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      sessionStorage.removeItem('inv_current_user');
      window.location.href = 'index.html';
    });
  }

  // ── SIDEBAR STOCKS & CHECKOUT MODAL ───────────────────────────────────────
  loadGlobalStocksFromSupabase('sidebarStocksList');
  setupCheckoutModalEvents(async () => {
    await loadAllTransactions();
  });

  // ── TOAST ─────────────────────────────────────────────────────────────────
  let toastTimer, toastFadeTimer;
  const showToast = (msg, type = 'success') => {
    clearTimeout(toastTimer);
    clearTimeout(toastFadeTimer);
    toastMsg.textContent = msg;
    toastIcon.className = type === 'danger' ? 'fa-solid fa-triangle-exclamation' : 'fa-solid fa-circle-check';
    toastNotice.className = `toast-notice ${type}`;
    toastNotice.style.display = 'flex';
    void toastNotice.offsetWidth;
    toastNotice.classList.add('show');
    toastTimer = setTimeout(() => {
      toastNotice.classList.remove('show');
      toastFadeTimer = setTimeout(() => { toastNotice.style.display = 'none'; }, 300);
    }, 3200);
  };

  // ── CURRENCY & DATE ───────────────────────────────────────────────────────
  const currency = (val) => {
    const num = Number(val || 0);
    const formatted = Math.abs(num).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (num < 0 ? '-₱' : '₱') + formatted;
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const dFmt = d.toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' });
    const hasTime = String(dateStr).includes('T') || String(dateStr).includes(':');
    if (!hasTime) return dFmt;
    const tFmt = d.toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
    return `<div style="font-weight:600;color:var(--text-primary);line-height:1.2;">${dFmt}</div><div style="font-size:0.75rem;color:var(--text-muted);margin-top:2px;"><i class="fa-regular fa-clock" style="font-size:0.68rem;margin-right:3px;"></i>${tFmt}</div>`;
  };

  const formatDateTimePlain = (dateStr) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const dFmt = d.toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' });
    const hasTime = String(dateStr).includes('T') || String(dateStr).includes(':');
    if (!hasTime) return dFmt;
    const tFmt = d.toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
    return `${dFmt}, ${tFmt}`;
  };

  // ── DATA (STRICTLY FROM SUPABASE) ─────────────────────────────────────────
  let allRecords = [];

  async function loadAllTransactions() {
    // Clear any legacy local deleted-registry so UI strictly reflects Supabase truth
    try { localStorage.removeItem('inv_deleted_txns'); } catch (e) { }

    let txns = [], expenses = [];

    try {
      const { data, error } = await supabase
        .from('transactions')
        .select('*, transaction_items(*)')
        .order('created_at', { ascending: false });
      if (error) {
        console.warn('Txn fetch error:', error.message);
        showToast('Failed to load transactions', 'danger');
      } else if (Array.isArray(data)) {
        txns = data;
      }
    } catch (e) {
      console.warn('Txn fetch exception:', e);
      showToast('Connection error loading transactions', 'danger');
    }

    try {
      const { data, error } = await supabase
        .from('expenses')
        .select('*')
        .order('expense_date', { ascending: false });
      if (error) {
        console.warn('Expense fetch error:', error.message);
        showToast('Failed to load expenses', 'danger');
      } else if (Array.isArray(data)) {
        expenses = data;
      }
    } catch (e) {
      console.warn('Expense fetch exception:', e);
      showToast('Connection error loading expenses', 'danger');
    }

    let mappedTxns = txns.map(t => {
      const items = Array.isArray(t.transaction_items) ? t.transaction_items : [];
      const itemDesc = items.map(it => it.product_name || 'Item').join(', ');
      let stocksOut = items.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);
      let desc = itemDesc || (t.notes ? t.notes.replace(/\|\s*Sold to:.*$/i, '').trim() : '') || 'Counter Sale';
      if (!items.length && desc && !/Partial Payment|Remaining Balance/i.test(desc)) {
        const qtyMatch = desc.match(/\s*[×x]\s*(\d+)/i);
        if (qtyMatch) {
          stocksOut = parseInt(qtyMatch[1], 10) || 0;
          desc = desc.replace(/\s*[×x]\s*\d+/gi, '').trim();
        }
      }
      let soldTo = t.customer || t.soldTo || '';
      if (!soldTo && t.notes) {
        const m = t.notes.match(/Sold to:\s*([^|]+)/i);
        if (m) soldTo = m[1].trim();
      }
      return {
        id: t.id,
        type: 'sale',
        ref: t.reference_no || `TXN-${String(t.id).slice(0, 6).toUpperCase()}`,
        soldTo: soldTo || '—',
        description: desc || 'Counter Sale',
        stocksOut,
        amount: Number(t.total) || 0,
        date: t.created_at || new Date().toISOString(),
        status: t.payment_status || 'paid',
        items: items,
        _raw: t
      };
    });

    const mappedExp = expenses.map(e => ({
      id: e.id,
      type: 'expense',
      ref: `EXP-${String(e.id).slice(0, 6).toUpperCase()}`,
      soldTo: '—',
      description: e.title || e.category || 'Expense',
      stocksOut: 0,
      amount: Number(e.amount) || 0,
      date: e.created_at || e.expense_date || new Date().toISOString(),
      status: 'recorded',
      items: [],
      _raw: e
    }));

    // Deduplicate any accidental duplicate rows from Supabase
    const seenTxnIds = new Set();
    mappedTxns = mappedTxns.filter(t => {
      const idKey = String(t.id);
      if (seenTxnIds.has(idKey)) return false;
      seenTxnIds.add(idKey);
      return true;
    });

    allRecords = [...mappedTxns, ...mappedExp].sort((a, b) => b.date.localeCompare(a.date));
    updateSummaryCards();
    currentPage = 1;
    renderTable();
  }

  function updateSummaryCards() {
    const salesTotal = allRecords.filter(r => r.type === 'sale').reduce((s, r) => s + r.amount, 0);
    const expTotal = allRecords.filter(r => r.type === 'expense').reduce((s, r) => s + r.amount, 0);
    const net = salesTotal - expTotal;
    if (statTotalTxn) statTotalTxn.textContent = allRecords.length.toLocaleString();
    if (statRevenue) statRevenue.textContent = currency(salesTotal);
    if (statExpenses) statExpenses.textContent = currency(expTotal);
    if (statNet) {
      statNet.textContent = currency(net);
      statNet.style.color = net >= 0 ? '#10b981' : '#ef4444';
    }
  }

  // ── FILTER ────────────────────────────────────────────────────────────────
  let currentPage = 1;
  const perPage = 15;

  function getFiltered() {
    const q = txnSearch ? txnSearch.value.trim().toLowerCase() : '';
    const from = txnDateFrom ? txnDateFrom.value : '';
    const to = txnDateTo ? txnDateTo.value : '';
    const type = txnTypeFilter ? txnTypeFilter.value : 'all';

    return allRecords.filter(r => {
      if (type !== 'all') {
        if (type === 'unpaid') {
          if (String(r.status || '').toLowerCase() !== 'unpaid') return false;
        } else if (type === 'paid') {
          if (String(r.status || '').toLowerCase() !== 'paid') return false;
        } else if (r.type !== type) {
          return false;
        }
      }
      const recYMD = r.date ? r.date.slice(0, 10) : '';
      if (from && recYMD < from) return false;
      if (to && recYMD > to) return false;
      if (q) {
        const hay = `${r.ref} ${r.soldTo || ''} ${r.description} ${r.status}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  // ── RENDER TABLE ──────────────────────────────────────────────────────────
  const typeBadgeMap = {
    sale: { cls: 'sale', icon: 'fa-shopping-cart', label: 'Sale' },
    expense: { cls: 'expense', icon: 'fa-file-invoice-dollar', label: 'Expense' },
  };

  function renderTable() {
    const filtered = getFiltered();
    const total = filtered.length;
    const totalPages = Math.ceil(total / perPage) || 1;
    if (currentPage > totalPages) currentPage = totalPages;
    const start = (currentPage - 1) * perPage;
    const paged = filtered.slice(start, start + perPage);

    if (total === 0) {
      txnTableBody.innerHTML = `<tr class="empty-row"><td colspan="8">
        <div class="empty-state"><i class="fa-solid fa-inbox"></i><p>No transactions found.</p></div>
      </td></tr>`;
      txnTableInfo.textContent = 'Showing 0 records';
      txnPageNum.textContent = '1 / 1';
      prevTxnPage.disabled = true;
      nextTxnPage.disabled = true;
      if (txnSubtotalAmount) txnSubtotalAmount.textContent = currency(0);
      if (txnSubtotalStocksBar) txnSubtotalStocksBar.textContent = '0';
      return;
    }

    txnTableBody.innerHTML = paged.map((r, i) => {
      const tb = typeBadgeMap[r.type] || { cls: 'sale', icon: 'fa-circle', label: 'Other' };
      const statusLower = String(r.status || 'paid').toLowerCase();
      const statusClass = statusLower === 'paid' ? 'paid' : statusLower === 'unpaid' ? 'unpaid' : statusLower === 'recorded' ? 'discount' : 'paid';
      const stocksDisplay = r.type === 'sale' ? (Number(r.stocksOut) || 0).toLocaleString() : '—';
      const canPartialPay = r.type === 'sale' && statusLower === 'unpaid' && Number(r.amount) > 0;
      const partialPayBtn = canPartialPay
        ? `<button type="button" class="btn-icon-action partial btn-txn-partial" data-id="${r.id}" data-ref="${r.ref}" title="Record Partial Payment">
             <i class="fa-solid fa-hand-holding-dollar"></i>
           </button>`
        : '';
      return `<tr class="txn-row" data-ref="${r.ref}">
        <td><span class="type-badge ${tb.cls}"><i class="fa-solid ${tb.icon}"></i>${tb.label}</span></td>
        <td style="font-weight:600;color:var(--text-primary);">${r.soldTo || '—'}</td>
        <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${r.description || '—'}</td>
        <td style="text-align:center;font-weight:700;color:var(--text-primary);">${stocksDisplay}</td>
        <td>${formatDate(r.date)}</td>
        <td style="text-align:right;font-weight:700;">${currency(r.amount)}</td>
        <td><span class="badge ${statusClass}" style="font-size:0.72rem;">
          <i class="fa-solid fa-circle" style="font-size:0.4rem;"></i>
          ${(r.status || 'paid').charAt(0).toUpperCase() + (r.status || 'paid').slice(1)}
        </span></td>
        <td style="text-align:center;">
          <div class="action-btns" onclick="event.stopPropagation()">
            ${partialPayBtn}
            <button type="button" class="btn-icon-action edit btn-txn-edit" data-id="${r.id}" data-ref="${r.ref}" title="Edit">
              <i class="fa-solid fa-pen-to-square"></i>
            </button>
            <button type="button" class="btn-icon-action delete btn-txn-delete" data-id="${r.id}" data-ref="${r.ref}" title="Delete">
              <i class="fa-solid fa-trash-can"></i>
            </button>
          </div>
        </td>
      </tr>`;
    }).join('');

    txnTableInfo.textContent = `Showing ${start + 1}–${Math.min(start + perPage, total)} of ${total} records`;
    txnPageNum.textContent = `${currentPage} / ${totalPages}`;
    prevTxnPage.disabled = currentPage === 1;
    nextTxnPage.disabled = currentPage >= totalPages;

    // Subtotal of current filtered records (amount & stocks out)
    const selectedType = txnTypeFilter ? txnTypeFilter.value : 'all';
    let subtotal = 0;
    let subtotalStocks = 0;
    if (selectedType === 'expense') {
      subtotal = filtered.reduce((s, r) => s + (Number(r.amount) || 0), 0);
      subtotalStocks = 0;
    } else if (selectedType === 'sale' || selectedType === 'unpaid' || selectedType === 'paid') {
      subtotal = filtered.reduce((s, r) => s + (Number(r.amount) || 0), 0);
      subtotalStocks = filtered.filter(r => r.type === 'sale').reduce((s, r) => s + (Number(r.stocksOut) || 0), 0);
    } else {
      const salesSum = filtered.filter(r => r.type === 'sale').reduce((s, r) => s + (Number(r.amount) || 0), 0);
      const expSum = filtered.filter(r => r.type === 'expense').reduce((s, r) => s + (Number(r.amount) || 0), 0);
      subtotal = expSum > 0 ? (salesSum - expSum) : salesSum;
      subtotalStocks = filtered.filter(r => r.type === 'sale').reduce((s, r) => s + (Number(r.stocksOut) || 0), 0);
    }
    if (txnSubtotalAmount) {
      txnSubtotalAmount.textContent = currency(subtotal);
      txnSubtotalAmount.style.color = subtotal < 0 ? '#ef4444' : '';
    }
    if (txnSubtotalStocksBar) {
      txnSubtotalStocksBar.textContent = subtotalStocks.toLocaleString();
    }

    // Row click → detail modal
    txnTableBody.querySelectorAll('.txn-row').forEach((row, i) => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('.btn-icon-action')) return;
        openDetailModal(paged[i]);
      });
    });

    // Action button listeners
    txnTableBody.querySelectorAll('.btn-txn-partial').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.id;
        const ref = btn.dataset.ref;
        const record = allRecords.find(r => (id && String(r.id) === String(id)) || (ref && r.ref === ref));
        if (record) openUnpaidPartialModal(record);
      });
    });

    txnTableBody.querySelectorAll('.btn-txn-edit').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.id;
        const ref = btn.dataset.ref;
        const record = allRecords.find(r => (id && String(r.id) === String(id)) || (ref && r.ref === ref));
        if (record) openEditModal(record);
      });
    });

    txnTableBody.querySelectorAll('.btn-txn-delete').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.id;
        const ref = btn.dataset.ref;
        const record = allRecords.find(r => (id && String(r.id) === String(id)) || (ref && r.ref === ref));
        if (record) handleDeleteTransaction(record);
      });
    });
  }

  if (prevTxnPage) prevTxnPage.addEventListener('click', () => { if (currentPage > 1) { currentPage--; renderTable(); } });
  if (nextTxnPage) nextTxnPage.addEventListener('click', () => { currentPage++; renderTable(); });
  if (txnSearch) txnSearch.addEventListener('input', () => { currentPage = 1; renderTable(); });
  if (txnDateFrom) txnDateFrom.addEventListener('change', () => { currentPage = 1; renderTable(); });
  if (txnDateTo) txnDateTo.addEventListener('change', () => { currentPage = 1; renderTable(); });
  if (txnTypeFilter) txnTypeFilter.addEventListener('change', () => { currentPage = 1; renderTable(); });

  // ── DETAIL MODAL & UNPAID PARTIAL PAYMENT ─────────────────────────────────
  let _activeDetailRecord = null;
  let _activePartialRecord = null;
  let _isSavingPartial = false;

  function openDetailModal(record) {
    if (!txnDetailModal) return;
    _activeDetailRecord = record;
    txnDetailTitle.textContent = record.type === 'expense' ? 'Expense Detail' : 'Sale Detail';
    txnDetailSubtitle.textContent = `Reference: ${record.ref}`;

    const rows = [
      ['Type', record.type === 'expense' ? 'Expense' : 'Sale'],
      ['Sold To', record.soldTo || '—'],
      ['Reference', record.ref],
      ['Description', record.description || '—'],
      ['No. of Stocks Out', record.type === 'sale' ? (Number(record.stocksOut) || 0).toLocaleString() : '—'],
      ['Date & Time', formatDateTimePlain(record.date)],
      ['Amount', currency(record.amount)],
      ['Status', (record.status || '—').charAt(0).toUpperCase() + (record.status || '').slice(1)],
    ];
    if (record.type === 'sale' && record._raw) {
      if (record._raw.discount > 0) rows.push(['Discount', currency(record._raw.discount)]);
      if (record._raw.subtotal) rows.push(['Subtotal', currency(record._raw.subtotal)]);
      if (record._raw.notes) rows.push(['Notes', record._raw.notes]);
    }
    if (record.type === 'expense' && record._raw) {
      if (record._raw.category) rows.push(['Category', record._raw.category]);
    }

    txnDetailBody.innerHTML = rows.map(([label, val]) =>
      `<div class="txn-detail-row"><span class="txn-detail-label">${label}</span><span class="txn-detail-value">${val}</span></div>`
    ).join('');

    const canPartial = record.type === 'sale' && String(record.status || '').toLowerCase() === 'unpaid' && Number(record.amount) > 0;
    if (txnDetailActions) txnDetailActions.style.display = canPartial ? 'flex' : 'none';

    txnDetailModal.classList.add('active');
  }

  function closeDetailModal() {
    if (!txnDetailModal) return;
    txnDetailModal.classList.remove('active');
    _activeDetailRecord = null;
  }

  if (btnDetailPartialPay) {
    btnDetailPartialPay.addEventListener('click', () => {
      const target = _activeDetailRecord;
      closeDetailModal();
      if (target) openUnpaidPartialModal(target);
    });
  }

  function getCleanItemTitle(record) {
    const rawItems = Array.isArray(record.items) && record.items.length > 0
      ? record.items
      : (record._raw?.transaction_items || []);
    if (rawItems.length > 0 && rawItems[0].product_name) {
      return rawItems[0].product_name
        .replace(/\s*\((Downpayment|Remaining Balance)\)\s*$/i, '')
        .trim();
    }
    const baseDesc = (record.description || 'Credit Sale')
      .replace(/\s*[—-]\s*(Credit Sale|Partial Payment|Remaining Balance).*$/i, '')
      .replace(/\s*\((Downpayment|Remaining Balance)\)\s*/gi, '')
      .trim();
    return baseDesc || 'Credit Balance';
  }

  function updateUnpaidPartialPreview() {
    if (!_activePartialRecord) return;
    const balance = Math.max(0, Number(_activePartialRecord.amount) || 0);
    const rawDisc = Math.max(0, parseFloat(upDiscountInput ? upDiscountInput.value : 0) || 0);
    const discAmt = Math.min(rawDisc, balance);
    const maxPayable = Math.max(0, balance - discAmt);
    const rawPay = Math.max(0, parseFloat(upPaymentInput ? upPaymentInput.value : 0) || 0);
    const clampedPay = Math.min(rawPay, maxPayable);
    const remaining = Math.max(0, Number((balance - clampedPay - discAmt).toFixed(2)));

    if (upPreviewPaid) upPreviewPaid.textContent = currency(clampedPay);
    if (upPreviewBalance) {
      upPreviewBalance.textContent = remaining <= 0 ? '₱0.00 (Paid in Full)' : currency(remaining);
      upPreviewBalance.style.color = remaining <= 0 ? '#10b981' : '#ef4444';
    }
  }

  function openUnpaidPartialModal(record) {
    if (!unpaidPartialPayModal || !record) return;
    _activePartialRecord = record;
    const balance = Math.max(0, Number(record.amount) || 0);
    if (upModalRef) upModalRef.textContent = record.ref || '—';
    if (upModalSoldTo) upModalSoldTo.textContent = record.soldTo || '—';
    if (upModalDesc) upModalDesc.textContent = getCleanItemTitle(record);
    if (upModalBalance) upModalBalance.textContent = currency(balance);
    if (upDiscountInput) upDiscountInput.value = '';
    if (upPaymentInput) {
      upPaymentInput.value = '';
      upPaymentInput.max = balance.toFixed(2);
    }
    if (upNotesInput) upNotesInput.value = '';
    updateUnpaidPartialPreview();
    unpaidPartialPayModal.classList.add('active');
    if (upPaymentInput) setTimeout(() => upPaymentInput.focus(), 80);
  }

  function closeUnpaidPartialModal() {
    if (!unpaidPartialPayModal) return;
    unpaidPartialPayModal.classList.remove('active');
    _activePartialRecord = null;
  }

  if (upDiscountInput) upDiscountInput.addEventListener('input', updateUnpaidPartialPreview);
  if (upPaymentInput) upPaymentInput.addEventListener('input', updateUnpaidPartialPreview);
  if (closeUnpaidPartialBtn) closeUnpaidPartialBtn.addEventListener('click', closeUnpaidPartialModal);
  if (cancelUnpaidPartialBtn) cancelUnpaidPartialBtn.addEventListener('click', closeUnpaidPartialModal);
  if (unpaidPartialPayOverlay) unpaidPartialPayOverlay.addEventListener('click', closeUnpaidPartialModal);

  if (unpaidPartialPayForm) {
    unpaidPartialPayForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!_activePartialRecord || _isSavingPartial) return;

      const record = _activePartialRecord;
      const balance = Math.max(0, Number(record.amount) || 0);
      const discAmt = Math.max(0, parseFloat(upDiscountInput ? upDiscountInput.value : 0) || 0);
      const payAmt = Math.max(0, parseFloat(upPaymentInput ? upPaymentInput.value : 0) || 0);

      if (payAmt + discAmt <= 0) {
        showToast('Enter payment amount', 'danger');
        return;
      }
      if (payAmt + discAmt > balance + 0.01) {
        showToast('Amount exceeds unpaid balance', 'danger');
        return;
      }

      _isSavingPartial = true;
      if (confirmUnpaidPartialBtn) confirmUnpaidPartialBtn.disabled = true;

      try {
        const settledTotal = Number(Math.min(balance, payAmt + discAmt).toFixed(2));
        const finalDisc = Number(Math.min(discAmt, settledTotal).toFixed(2));
        const finalPay = Number(Math.max(0, settledTotal - finalDisc).toFixed(2));
        const remaining = Math.max(0, Number((balance - finalPay - finalDisc).toFixed(2)));

        const soldToVal = record.soldTo && record.soldTo !== '—' ? record.soldTo : '';
        const customerSuffix = soldToVal ? ` | Sold to: ${soldToVal}` : '';
        const cleanItem = getCleanItemTitle(record);
        const extraNote = upNotesInput ? upNotesInput.value.trim() : '';
        const baseDate = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        const payRef = 'TXN-' + baseDate + '-' + Math.random().toString(36).substring(2, 8).toUpperCase();

        const discTag = finalDisc > 0 ? `, Discount: ₱${finalDisc.toFixed(2)}` : '';
        const extraTag = extraNote ? ` (${extraNote})` : '';
        const newPayNotes = `${cleanItem} — Partial Payment for ${record.ref}${extraTag} (Paid: ₱${finalPay.toFixed(2)}${discTag}, Bal: ₱${remaining.toFixed(2)})${customerSuffix}`;

        // 1. Insert new Paid transaction row with NO transaction_items so stocksOut is strictly 0
        const { data: insertedPay, error: insErr } = await supabase
          .from('transactions')
          .insert([{
            reference_no: payRef,
            type: 'sale',
            payment_status: 'paid',
            subtotal: Number((finalPay + finalDisc).toFixed(2)),
            discount: finalDisc,
            total: finalPay,
            notes: newPayNotes
          }])
          .select('id')
          .single();

        if (insErr || !insertedPay) {
          showToast('Failed to record partial payment', 'danger');
          return;
        }

        // 2. Update the original Unpaid transaction balance (preserving its existing discount and transaction_items)
        const origDiscount = Number(record._raw?.discount) || 0;
        const newOrigSubtotal = Number((remaining + origDiscount).toFixed(2));
        const newOrigStatus = remaining <= 0 ? 'paid' : 'unpaid';
        const newOrigNotes = remaining <= 0
          ? `${cleanItem} — Settled in Full (Last Payment: ${payRef})${customerSuffix}`
          : `${cleanItem} — Remaining Balance (Unpaid: ₱${remaining.toFixed(2)})${customerSuffix}`;

        const { data: updRows, error: updErr } = await supabase
          .from('transactions')
          .update({
            subtotal: newOrigSubtotal,
            total: remaining,
            payment_status: newOrigStatus,
            notes: newOrigNotes
          })
          .eq('id', record.id)
          .select('id');

        if (updErr || !updRows || updRows.length === 0) {
          // Roll back inserted payment row if parent balance update could not be persisted
          await supabase.from('transactions').delete().eq('id', insertedPay.id);
          showToast('Failed to update unpaid balance', 'danger');
          return;
        }

        closeUnpaidPartialModal();
        showToast(remaining <= 0 ? 'Balance paid in full' : 'Partial payment recorded', 'success');
        await loadAllTransactions();
      } catch (err) {
        console.warn('Partial payment error:', err);
        showToast('Failed to record partial payment', 'danger');
      } finally {
        _isSavingPartial = false;
        if (confirmUnpaidPartialBtn) confirmUnpaidPartialBtn.disabled = false;
      }
    });
  }

  if (closeTxnDetail) closeTxnDetail.addEventListener('click', closeDetailModal);
  if (txnDetailOverlay) txnDetailOverlay.addEventListener('click', closeDetailModal);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (txnDetailModal && txnDetailModal.classList.contains('active')) closeDetailModal();
      if (editTxnModal && editTxnModal.classList.contains('active')) closeEditModal();
      if (unpaidPartialPayModal && unpaidPartialPayModal.classList.contains('active')) closeUnpaidPartialModal();
    }
  });

  // ── EDIT & DELETE TRANSACTION ─────────────────────────────────────────────
  function openEditModal(record) {
    if (!editTxnModal) return;
    const toDateInputVal = (rawDate) => {
      if (!rawDate) return new Date().toISOString().slice(0, 10);
      const s = String(rawDate);
      if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
      const d = new Date(rawDate);
      if (isNaN(d.getTime())) return s.slice(0, 10);
      const pad = (n) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    };

    const origYMD = toDateInputVal(record.date);
    editTxnId.value = record.id;
    editTxnType.value = record.type;
    editTxnRef.value = record.ref || '';
    editTxnDate.value = origYMD;
    editTxnDate.dataset.origDate = origYMD;
    editTxnDate.dataset.origRawDate = record.date || '';
    editTxnStatus.value = record.status || 'paid';

    if (record.type === 'sale') {
      editTxnModalTitle.textContent = 'Edit Checkout Sale';
      editTxnModalSubtitle.textContent = 'Update checkout details or correct mis-input';
      editTxnProductLabel.textContent = 'Product Name *';
      editTxnProductIcon.className = 'fa-solid fa-box field-icon';
      if (editTxnQtyGroup) editTxnQtyGroup.style.display = 'block';
      if (editTxnPriceGroup) editTxnPriceGroup.style.display = 'block';
      if (editTxnDiscountGroup) editTxnDiscountGroup.style.display = 'block';
      if (editTxnSoldToGroup) editTxnSoldToGroup.style.display = 'block';

      const items = Array.isArray(record.items) && record.items.length > 0
        ? record.items
        : (record._raw?.transaction_items || []);
      const item = items[0] || {};
      const hasStockItems = items.length > 0 || Number(record.stocksOut) > 0;

      if (editTxnQtyGroup) editTxnQtyGroup.style.display = hasStockItems ? 'block' : 'none';
      if (editTxnPriceGroup) editTxnPriceGroup.style.display = hasStockItems ? 'block' : 'none';
      if (editTxnQty) {
        editTxnQty.disabled = !hasStockItems;
        editTxnQty.min = hasStockItems ? '1' : '0';
      }
      if (editTxnUnitPrice) editTxnUnitPrice.disabled = !hasStockItems;

      editTxnItemId.value = item.id || '';
      editTxnStockId.value = item.stock_item_id || '';
      const itemQty = hasStockItems ? (Number(item.quantity) || Number(record.stocksOut) || 1) : 0;
      editTxnOldQty.value = itemQty;
      editTxnQty.value = itemQty;
      editTxnProductName.value = item.product_name || record.description || '';
      editTxnProductName.dataset.origDesc = editTxnProductName.value;
      const unitP = item.unit_price != null ? Number(item.unit_price) : (itemQty > 0 ? Number(record.amount) / itemQty : Number(record.amount));
      editTxnUnitPrice.value = isNaN(unitP) ? '0.00' : unitP.toFixed(2);
      editTxnDiscount.value = Number(item.item_discount || record._raw?.discount || 0).toFixed(2);
      editTxnTotal.value = Number(record.amount || 0).toFixed(2);

      let cust = record._raw?.customer || record._raw?.soldTo || '';
      const rawNotes = record._raw?.notes || '';
      if (!cust && rawNotes) {
        const m = rawNotes.match(/Sold to:\s*([^|]+)/i);
        if (m) cust = m[1].trim();
      }
      editTxnCustomer.value = cust;
      editTxnNotes.value = rawNotes.replace(/\|\s*Sold to:.*$/i, '').trim();
      editTxnNotes.dataset.origNotes = editTxnNotes.value;
    } else {
      editTxnModalTitle.textContent = 'Edit Expense';
      editTxnModalSubtitle.textContent = 'Update expense details';
      editTxnProductLabel.textContent = 'Expense Title / Category *';
      editTxnProductIcon.className = 'fa-solid fa-file-invoice-dollar field-icon';
      if (editTxnQtyGroup) editTxnQtyGroup.style.display = 'none';
      if (editTxnPriceGroup) editTxnPriceGroup.style.display = 'none';
      if (editTxnDiscountGroup) editTxnDiscountGroup.style.display = 'none';
      if (editTxnSoldToGroup) editTxnSoldToGroup.style.display = 'none';
      if (editTxnQty) {
        editTxnQty.disabled = true;
        editTxnQty.min = '0';
      }
      if (editTxnUnitPrice) editTxnUnitPrice.disabled = true;

      editTxnItemId.value = '';
      editTxnStockId.value = '';
      editTxnOldQty.value = '0';
      editTxnProductName.value = record._raw?.title || record.description || '';
      editTxnTotal.value = Number(record.amount || 0).toFixed(2);
      editTxnCustomer.value = '';
      editTxnNotes.value = record._raw?.description || '';
    }

    editTxnModal.classList.add('active');
  }

  function closeEditModal() {
    if (!editTxnModal) return;
    editTxnModal.classList.remove('active');
  }

  if (closeEditTxnModalBtn) closeEditTxnModalBtn.addEventListener('click', closeEditModal);
  if (cancelEditTxnBtn) cancelEditTxnBtn.addEventListener('click', closeEditModal);
  if (editTxnModalOverlay) editTxnModalOverlay.addEventListener('click', closeEditModal);

  const recalcSaleTotal = () => {
    if (editTxnType.value !== 'sale') return;
    if ((parseInt(editTxnOldQty.value) || 0) === 0 && !editTxnItemId.value) return;
    const q = parseFloat(editTxnQty.value) || 0;
    const p = parseFloat(editTxnUnitPrice.value) || 0;
    const d = parseFloat(editTxnDiscount.value) || 0;
    const sub = q * p;
    const tot = Math.max(0, sub - d);
    editTxnTotal.value = tot.toFixed(2);
  };
  if (editTxnQty) editTxnQty.addEventListener('input', recalcSaleTotal);
  if (editTxnUnitPrice) editTxnUnitPrice.addEventListener('input', recalcSaleTotal);
  if (editTxnDiscount) editTxnDiscount.addEventListener('input', recalcSaleTotal);

  if (editTxnForm) {
    let _isSavingEdit = false;
    editTxnForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (_isSavingEdit) return;

      const id = editTxnId.value;
      const type = editTxnType.value;
      const dateVal = editTxnDate.value;
      const prodName = editTxnProductName.value.trim();
      const totalVal = parseFloat(editTxnTotal.value);
      const statusVal = editTxnStatus.value;
      const notesVal = editTxnNotes.value.trim();

      if (!dateVal || !prodName || isNaN(totalVal) || totalVal < 0) {
        showToast('Fill required fields', 'danger');
        return;
      }

      _isSavingEdit = true;
      if (saveEditTxnBtn) saveEditTxnBtn.disabled = true;

      try {
        if (type === 'sale') {
          const oldQty = parseInt(editTxnOldQty.value) || 0;
          const itemId = editTxnItemId.value;
          const stockId = editTxnStockId.value;
          const isZeroStockSale = oldQty === 0 && !itemId;
          const newQty = isZeroStockSale ? 0 : Math.max(1, parseInt(editTxnQty.value) || 1);
          const unitPrice = Math.max(0, parseFloat(editTxnUnitPrice.value) || 0);
          const discountVal = Math.max(0, parseFloat(editTxnDiscount.value) || 0);
          const customerVal = editTxnCustomer.value.trim();
          const subtotalVal = newQty > 0 ? Number((newQty * unitPrice).toFixed(2)) : Number((totalVal + discountVal).toFixed(2));
          const qtyDiff = newQty - oldQty; // e.g. 5 -> 2 = -3 (return 3 to stock)

          const customerSuffix = customerVal ? ` | Sold to: ${customerVal}` : '';
          let baseNote = notesVal;
          if (!itemId && prodName !== (editTxnProductName.dataset.origDesc || '') && notesVal === (editTxnNotes.dataset.origNotes || '')) {
            baseNote = prodName;
          }
          const finalNotes = (baseNote ? baseNote : 'Counter Sale') + customerSuffix;

          // 1. Stock Adjustment in Supabase
          if (qtyDiff !== 0 && stockId) {
            const { data: stItem, error: stFetchErr } = await supabase.from('stock_items').select('quantity').eq('id', stockId).single();
            if (stFetchErr) {
              showToast('Failed to verify stock', 'danger');
              return;
            }
            if (stItem) {
              const updatedQuantity = Math.max(0, (Number(stItem.quantity) || 0) - qtyDiff);
              const { error: stUpdErr } = await supabase.from('stock_items').update({ quantity: updatedQuantity }).eq('id', stockId);
              if (stUpdErr) {
                showToast('Failed to update stock', 'danger');
                return;
              }
            }
          }

          // 2. Update Supabase transactions & transaction_items
          const txnPayload = {
            subtotal: subtotalVal,
            discount: discountVal,
            total: Number(totalVal.toFixed(2)),
            payment_status: statusVal,
            notes: finalNotes
          };
          if (dateVal && dateVal !== (editTxnDate.dataset.origDate || '')) {
            const origRaw = editTxnDate.dataset.origRawDate || '';
            const timePart = origRaw.includes('T') ? origRaw.slice(10) : 'T12:00:00.000Z';
            txnPayload.created_at = `${dateVal}${timePart}`;
          }

          const { data: updatedTxnRows, error: txnUpdErr } = await supabase
            .from('transactions')
            .update(txnPayload)
            .eq('id', id)
            .select('id');

          if (txnUpdErr || !updatedTxnRows || updatedTxnRows.length === 0) {
            showToast('Failed to update transaction', 'danger');
            return;
          }

          if (itemId) {
            const { error: itemUpdErr } = await supabase.from('transaction_items').update({
              product_name: prodName,
              quantity: newQty,
              unit_price: unitPrice,
              item_discount: discountVal
            }).eq('id', itemId);
            if (itemUpdErr) {
              console.warn('Supabase transaction_item update warning:', itemUpdErr.message);
            }
          }

          await loadGlobalStocksFromSupabase('sidebarStocksList');
          showToast('Transaction updated', 'success');
        } else {
          // Expense edit
          const { data: updatedExpRows, error: expUpdErr } = await supabase.from('expenses').update({
            title: prodName,
            amount: Number(totalVal.toFixed(2)),
            expense_date: dateVal,
            description: notesVal
          }).eq('id', id).select('id');

          if (expUpdErr || !updatedExpRows || updatedExpRows.length === 0) {
            showToast('Failed to update expense', 'danger');
            return;
          }

          showToast('Expense updated', 'success');
        }

        closeEditModal();
        await loadAllTransactions();
      } catch (err) {
        console.warn('Edit transaction error:', err);
        showToast('Failed to update record', 'danger');
      } finally {
        _isSavingEdit = false;
        if (saveEditTxnBtn) saveEditTxnBtn.disabled = false;
      }
    });
  }

  function showDeleteConfirmation({ title = "Head's up!", message = "Are you sure do you want to delete?", details = "" } = {}) {
    return new Promise((resolve) => {
      const modal = document.getElementById('deleteConfirmModal');
      const overlay = document.getElementById('deleteModalOverlay');
      const titleEl = document.getElementById('deleteModalTitle');
      const msgEl = document.getElementById('deleteModalMsg');
      const detailsEl = document.getElementById('deleteModalDetails');
      const btnYes = document.getElementById('btnConfirmDelete');
      const btnNo = document.getElementById('btnCancelDelete');

      if (!modal || !btnYes || !btnNo) {
        return resolve(window.confirm(`${title}\n\n${message}`));
      }

      if (titleEl) titleEl.textContent = title;
      if (msgEl) msgEl.textContent = message;
      if (detailsEl) {
        if (details) {
          detailsEl.innerHTML = details;
          detailsEl.style.display = 'block';
        } else {
          detailsEl.style.display = 'none';
        }
      }

      const cleanup = () => {
        modal.classList.remove('active');
        btnYes.removeEventListener('click', onYes);
        btnNo.removeEventListener('click', onNo);
        if (overlay) overlay.removeEventListener('click', onNo);
        document.removeEventListener('keydown', onKey);
      };

      const onYes = () => {
        cleanup();
        resolve(true);
      };

      const onNo = () => {
        cleanup();
        resolve(false);
      };

      const onKey = (e) => {
        if (e.key === 'Escape' && modal.classList.contains('active')) onNo();
      };

      btnYes.addEventListener('click', onYes);
      btnNo.addEventListener('click', onNo);
      if (overlay) overlay.addEventListener('click', onNo);
      document.addEventListener('keydown', onKey);

      modal.classList.add('active');
    });
  }

  async function handleDeleteTransaction(record) {
    const isSale = record.type === 'sale';
    const detailHtml = isSale
      ? `<div><strong>Reference:</strong> ${record.ref}</div>
         <div><strong>Description:</strong> ${record.description || '—'}</div>
         <div><strong>Amount:</strong> ${currency(record.amount)}</div>
         <div style="margin-top:6px;color:#f59e0b;font-size:0.8rem;"><i class="fa-solid fa-triangle-exclamation"></i> Deleting will restore stock and remove record locally and in Supabase.</div>`
      : `<div><strong>Reference:</strong> ${record.ref}</div>
         <div><strong>Description:</strong> ${record.description || '—'}</div>
         <div><strong>Amount:</strong> ${currency(record.amount)}</div>
         <div style="margin-top:6px;color:#f59e0b;font-size:0.8rem;"><i class="fa-solid fa-triangle-exclamation"></i> Deleting will remove record locally and in Supabase.</div>`;

    const confirmed = await showDeleteConfirmation({
      title: "Head's up!",
      message: "Are you sure do you want to delete?",
      details: detailHtml
    });

    if (!confirmed) return;

    // 1. Delete from Supabase FIRST and await confirmation so refresh never brings it back
    try {
      const isUUID = (id) => typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
      const targetId = record._raw?.id || (isUUID(record.id) ? record.id : null);
      const refVal = record.ref || record.reference_no || record._raw?.reference_no;

      if (isSale) {
        let txnUUID = isUUID(targetId) ? targetId : null;
        if (!txnUUID && refVal) {
          const { data: foundRemote } = await supabase
            .from('transactions')
            .select('id')
            .eq('reference_no', refVal)
            .maybeSingle();
          if (foundRemote && isUUID(foundRemote.id)) {
            txnUUID = foundRemote.id;
          }
        }

        let itemsToRestore = Array.isArray(record.items) && record.items.length > 0
          ? [...record.items]
          : (record._raw?.transaction_items ? [...record._raw.transaction_items] : []);

        if (itemsToRestore.length === 0 && txnUUID) {
          const { data: remoteItems } = await supabase
            .from('transaction_items')
            .select('*')
            .eq('transaction_id', txnUUID);
          if (Array.isArray(remoteItems) && remoteItems.length > 0) {
            itemsToRestore = remoteItems;
          }
        }

        if (itemsToRestore.length === 0 && record.description && Number(record.stocksOut) > 0) {
          const match = record.description.match(/^(.*?)(?:\s*[×x]\s*(\d+))?$/i);
          if (match) {
            itemsToRestore.push({
              product_name: match[1].trim(),
              quantity: parseInt(match[2]) || Number(record.stocksOut) || 0
            });
          }
        }

        // Snapshot whether any items were linked to stock_items (restored automatically by trg_adjust_stock_on_sale)
        const deleteParentTransactions = async () => {
          let count = 0;
          if (txnUUID) {
            const { data: delRows, error: delErr } = await supabase
              .from('transactions')
              .delete()
              .eq('id', txnUUID)
              .select('id');
            if (delErr) return { count, error: delErr };
            if (Array.isArray(delRows)) count += delRows.length;
          }
          if (refVal) {
            const { data: delRefRows, error: delRefErr } = await supabase
              .from('transactions')
              .delete()
              .eq('reference_no', refVal)
              .select('id');
            if (delRefErr) return { count, error: delRefErr };
            if (Array.isArray(delRefRows)) count += delRefRows.length;
          }
          return { count, error: null };
        };

        // Try deleting parent transaction first (respects ON DELETE CASCADE and avoids stripping items if RLS blocks DELETE)
        let { count: deletedParentCount, error: parentDelErr } = await deleteParentTransactions();

        // If FK prevents parent-first delete (no CASCADE in DB), delete child items first then retry parent delete
        const triggerRestoredIds = new Set();
        if (parentDelErr && parentDelErr.code === '23503') {
          if (txnUUID) {
            const { data: deletedItems, error: delItemsErr } = await supabase
              .from('transaction_items')
              .delete()
              .eq('transaction_id', txnUUID)
              .select('id, stock_item_id');
            if (delItemsErr) {
              showToast('Failed to delete transaction items', 'danger');
              return;
            }
            if (Array.isArray(deletedItems)) {
              deletedItems.forEach(di => {
                if (di.stock_item_id) triggerRestoredIds.add(di.id);
              });
            }
          }
          if (refVal) {
            const { data: txnsByRef } = await supabase
              .from('transactions')
              .select('id')
              .eq('reference_no', refVal);
            if (Array.isArray(txnsByRef)) {
              for (const tr of txnsByRef) {
                if (tr.id === txnUUID) continue;
                const { data: deletedByRef, error: delRefItemsErr } = await supabase
                  .from('transaction_items')
                  .delete()
                  .eq('transaction_id', tr.id)
                  .select('id, stock_item_id');
                if (delRefItemsErr) {
                  showToast('Failed to delete linked items', 'danger');
                  return;
                }
                if (Array.isArray(deletedByRef)) {
                  deletedByRef.forEach(di => {
                    if (di.stock_item_id) triggerRestoredIds.add(di.id);
                  });
                }
              }
            }
          }

          ({ count: deletedParentCount, error: parentDelErr } = await deleteParentTransactions());
        }

        if (parentDelErr) {
          showToast('Failed to delete transaction', 'danger');
          return;
        }

        if (deletedParentCount === 0) {
          showToast('Delete blocked by database policy', 'danger');
          await loadGlobalStocksFromSupabase('sidebarStocksList');
          await loadAllTransactions();
          return;
        }

        // Only manually restore stock for unlinked items (items with stock_item_id are restored by trg_adjust_stock_on_sale)
        for (const it of itemsToRestore) {
          if (it.stock_item_id || (it.id && triggerRestoredIds.has(it.id))) continue;

          const qty = Number(it.quantity) || 0;
          if (qty <= 0) continue;
          let currentStock = null;

          if (it.product_name) {
            const cleanProdName = it.product_name.replace(/\s*\((Downpayment|Remaining Balance)\)\s*$/i, '').trim();
            const { data: stFound } = await supabase
              .from('stock_items')
              .select('id, quantity')
              .eq('name', cleanProdName)
              .maybeSingle();
            if (stFound) currentStock = stFound;
          }

          if (currentStock) {
            const restoredQty = (Number(currentStock.quantity) || 0) + qty;
            await supabase
              .from('stock_items')
              .update({ quantity: restoredQty, updated_at: new Date().toISOString() })
              .eq('id', currentStock.id);
          }
        }

        allRecords = allRecords.filter(r =>
          String(r.id) !== String(record.id) &&
          (!txnUUID || String(r.id) !== String(txnUUID)) &&
          (!refVal || r.ref !== refVal)
        );
        updateSummaryCards();
        renderTable();

        showToast('Transaction deleted & stock restored', 'success');
      } else {
        // Expense delete in Supabase
        let expUUID = isUUID(targetId) ? targetId : null;
        if (!expUUID && record.description) {
          const { data: foundExp } = await supabase
            .from('expenses')
            .select('id')
            .eq('title', record.description)
            .limit(1)
            .maybeSingle();
          if (foundExp && isUUID(foundExp.id)) {
            expUUID = foundExp.id;
          }
        }
        if (expUUID) {
          const { data: delExpRows, error: expErr } = await supabase
            .from('expenses')
            .delete()
            .eq('id', expUUID)
            .select('id');
          if (expErr) {
            showToast('Failed to delete expense', 'danger');
            return;
          }
          if (!delExpRows || delExpRows.length === 0) {
            showToast('Delete blocked by database policy', 'danger');
            await loadAllTransactions();
            return;
          }
        } else {
          showToast('Expense not found', 'danger');
          return;
        }

        allRecords = allRecords.filter(r => String(r.id) !== String(record.id) && (!expUUID || String(r.id) !== String(expUUID)));
        updateSummaryCards();
        renderTable();

        showToast('Expense deleted', 'success');
      }

      // 2. Refresh live data strictly from Supabase
      await loadGlobalStocksFromSupabase('sidebarStocksList');
      await loadAllTransactions();
    } catch (e) {
      console.warn('Supabase delete error:', e);
      showToast('Failed to delete record', 'danger');
    }
  }

  // ── EXPORT CSV ────────────────────────────────────────────────────────────
  if (btnExportCsv) {
    btnExportCsv.addEventListener('click', () => {
      const filtered = getFiltered();
      const header = 'Type,Sold To,Reference,Description,No. of Stocks Out,Date & Time,Amount,Status';
      const rows = filtered.map(r =>
        `"${r.type}","${(r.soldTo || '').replace(/"/g, '""')}","${r.ref}","${(r.description || '').replace(/"/g, '""')}","${r.type === 'sale' ? (Number(r.stocksOut) || 0) : 0}","${formatDateTimePlain(r.date)}","${r.amount}","${r.status}"`
      );
      const csv = [header, ...rows].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `transactions_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('CSV exported');
    });
  }

  if (btnExportPdf) {
    btnExportPdf.addEventListener('click', () => {
      window.print();
    });
  }

  // ── INIT ──────────────────────────────────────────────────────────────────
  await loadAllTransactions();

};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initTransactions);
} else {
  initTransactions();
}

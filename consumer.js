function resetToConsumerView() {
  if (!AppState.currentUser) {
    AppState.consumerStep = 'select';
    renderApp();
  }
}

function selectCakeAndVariant(cakeId, variantIdx) {
  AppState.selectedCakeId = cakeId;
  AppState.selectedVariantIdx = variantIdx;
  renderApp();
}

function buildTimeSlotOptionsHTML(defaultVal) {
  const slots = [];
  let hour = 17;
  let min = 30;
  while (hour < 22 || (hour === 22 && min <= 30)) {
    const hh = String(hour).padStart(2, '0');
    const mm = String(min).padStart(2, '0');
    slots.push(hh + ':' + mm);
    min += 15;
    if (min >= 60) {
      min = 0;
      hour += 1;
    }
  }
  let html = '';
  for (let i = 0; i < slots.length; i++) {
    const sel = (slots[i] === defaultVal) ? ' selected' : '';
    html += '<option value="' + slots[i] + '"' + sel + '>' + slots[i] + '</option>';
  }
  return html;
}

function renderConsumerView() {
  const root = document.getElementById('app-root');
  const bakeries = (AppState.catalog && AppState.catalog.bakeries) ? AppState.catalog.bakeries : {};
  const cakes = (AppState.catalog && AppState.catalog.cakes) ? AppState.catalog.cakes : [];

  if (AppState.consumerStep === 'lookup') {
    root.innerHTML =
      '<div class="max-w-md mx-auto fade-in">' +
        '<button onclick="AppState.consumerStep=\'select\'; renderApp();" class="text-xs tracking-wider uppercase text-[#8E8E93] hover:text-[#111111] mb-6 inline-block">← 返回</button>' +
        '<div class="studio-card p-7 sm:p-9">' +
          '<p class="text-[11px] font-semibold tracking-widest uppercase text-[#8E8E93]">ORDER LOOKUP</p>' +
          '<h2 class="text-2xl font-bold tracking-tight mt-1 mb-6">查詢訂單</h2>' +
          '<form onsubmit="handleOrderLookupSubmit(event)" class="space-y-4">' +
            '<div>' +
              '<label class="block text-xs font-medium text-[#111111] mb-1.5">訂單編號</label>' +
              '<input id="lookup-order-id" type="text" required placeholder="FS-20261214-193000" class="studio-input font-mono uppercase">' +
            '</div>' +
            '<div>' +
              '<label class="block text-xs font-medium text-[#111111] mb-1.5">手機號碼</label>' +
              '<input id="lookup-phone" type="tel" required placeholder="09xx-xxx-xxx" class="studio-input">' +
            '</div>' +
            '<div class="pt-2">' +
              '<button id="lookup-submit-btn" type="submit" class="btn-studio-primary w-full">查詢</button>' +
            '</div>' +
          '</form>' +
        '</div>' +
      '</div>';
    return;
  }

  if (AppState.consumerStep === 'receipt' && AppState.activeReceipt) {
    const ord = AppState.activeReceipt;
    const bakery = bakeries[ord.bakeryId] || {};
    const copyAccountBtn = bakery.accountNumber
      ? '<button type="button" onclick="copyText(\'' + bakery.accountNumber + '\', \'帳號\')" class="btn-studio-outline !h-7 !px-2.5 !text-[11px]">複製</button>'
      : '';

    let paymentSectionHtml = '';
    if (ord.paymentStatus === 'unpaid') {
      paymentSectionHtml =
        '<form onsubmit="submitPaymentReport(event, \'' + ord.orderId + '\')" class="space-y-3 pt-2">' +
          '<label class="block text-xs font-semibold text-[#111111]">匯款帳號後五碼</label>' +
          '<div class="grid grid-cols-12 gap-2.5 items-center">' +
            '<div class="col-span-7 sm:col-span-8">' +
              '<input id="last-five-input" type="text" maxlength="5" pattern="\\d{5}" required placeholder="請輸入 5 碼數字" class="studio-input font-mono tracking-widest">' +
            '</div>' +
            '<div class="col-span-5 sm:col-span-4">' +
              '<button id="report-pay-btn" type="submit" class="btn-studio-primary w-full !px-3">送出</button>' +
            '</div>' +
          '</div>' +
        '</form>';
    } else if (ord.paymentStatus === 'verifying') {
      paymentSectionHtml =
        '<div class="studio-surface p-4 border border-[#111111] text-xs space-y-1">' +
          '<p class="font-bold text-[#111111]">✓ 已回報後五碼（' + ord.lastFiveDigits + '）</p>' +
          '<p class="text-[#666666]">店家核帳後將寄送成立通知至 ' + ord.customerEmail + '</p>' +
        '</div>';
    } else {
      paymentSectionHtml =
        '<div class="bg-[#111111] text-white p-5 rounded text-xs space-y-1">' +
          '<p class="font-bold">✓ 已確認收款・預訂成立</p>' +
          '<p class="text-white/75">用餐當天由餐廳冷藏保存並上桌。</p>' +
        '</div>';
    }

    root.innerHTML =
      '<div class="max-w-xl mx-auto fade-in">' +
        '<button onclick="AppState.consumerStep=\'select\'; renderApp();" class="text-xs tracking-wider uppercase text-[#8E8E93] hover:text-[#111111] mb-6 inline-block">← 返回</button>' +
        '<div class="studio-card overflow-hidden">' +
          '<div class="p-7 sm:p-9 border-b border-[#E5E5E5]">' +
            '<div class="flex items-center justify-between">' +
              '<span class="text-[11px] font-semibold uppercase tracking-widest text-[#8E8E93]">' + (bakery.brandName || '') + '</span>' +
              getPaymentBadge(ord.paymentStatus) +
            '</div>' +
            '<h2 class="text-2xl font-bold tracking-tight mt-2">預訂已建立</h2>' +
            '<div class="flex items-center gap-2.5 mt-2">' +
              '<p class="text-xs font-mono text-[#111111]">NO. ' + ord.orderId + '</p>' +
              '<button type="button" onclick="copyText(\'' + ord.orderId + '\', \'編號\')" class="text-[11px] underline text-[#8E8E93] hover:text-[#111111]">複製</button>' +
            '</div>' +
          '</div>' +

          '<div class="p-7 sm:p-9 space-y-6">' +
            '<div class="grid grid-cols-2 gap-y-4 gap-x-6 text-sm pb-6 border-b border-[#E5E5E5]">' +
              '<div><p class="text-[11px] uppercase tracking-wider text-[#8E8E93]">品項</p><p class="font-semibold mt-1">' + ord.cakeName + '</p></div>' +
              '<div><p class="text-[11px] uppercase tracking-wider text-[#8E8E93]">金額</p><p class="font-bold text-base mt-1">NT$ ' + Number(ord.price).toLocaleString() + '</p></div>' +
              '<div><p class="text-[11px] uppercase tracking-wider text-[#8E8E93]">用餐時間</p><p class="font-medium mt-1">' + ord.dineDate + ' ' + ord.dineTime + '</p></div>' +
              '<div><p class="text-[11px] uppercase tracking-wider text-[#8E8E93]">訂位人</p><p class="font-medium mt-1">' + ord.customerName + '</p></div>' +
            '</div>' +

            '<div class="studio-surface p-5 space-y-3">' +
              '<div class="flex items-center justify-between">' +
                '<span class="text-xs font-bold text-[#111111]">收款帳戶</span>' +
                '<span class="text-[11px] text-[#8E8E93]">' + (bakery.brandName || '') + '</span>' +
              '</div>' +
              '<div class="space-y-2 text-xs">' +
                '<div class="flex justify-between"><span class="text-[#8E8E93]">銀行</span><span class="font-medium">' + (bakery.bankCode || '') + ' ' + (bakery.bankName || '') + '</span></div>' +
                '<div class="flex justify-between"><span class="text-[#8E8E93]">戶名</span><span class="font-medium">' + (bakery.accountName || '') + '</span></div>' +
                '<div class="flex justify-between items-center pt-1">' +
                  '<span class="text-[#8E8E93]">帳號</span>' +
                  '<div class="flex items-center gap-2">' +
                    '<span class="font-mono font-bold text-sm text-[#111111]">' + (bakery.accountNumber || '未設定') + '</span>' +
                    copyAccountBtn +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</div>' +

            paymentSectionHtml +
          '</div>' +
        '</div>' +
      '</div>';
    return;
  }

  if (!cakes || cakes.length === 0) {
    root.innerHTML = '<div class="studio-card p-16 text-center text-xs tracking-wider text-[#8E8E93]">暫無開放預訂品項</div>';
    return;
  }

  const currentCake = cakes.find(function(c) { return c.id === AppState.selectedCakeId; }) || cakes[0];
  if (AppState.selectedCakeId !== currentCake.id) {
    AppState.selectedCakeId = currentCake.id;
    AppState.selectedVariantIdx = 0;
  }
  const variants = currentCake.variants || [{ label: '4吋', price: currentCake.price }];
  const activeVariantIdx = (AppState.selectedVariantIdx >= 0 && AppState.selectedVariantIdx < variants.length)
    ? AppState.selectedVariantIdx
    : 0;
  const activeVariant = variants[activeVariantIdx];

  const selectedBakery = bakeries[currentCake.bakeryId] || {};
  const minDateStr = getFutureDateStr(selectedBakery.cutoffDays || 2);

  let cakeCardsHtml = '';
  for (let i = 0; i < cakes.length; i++) {
    const cake = cakes[i];
    const b = bakeries[cake.bakeryId] || {};
    const isSelected = currentCake.id === cake.id;
    const cVariants = cake.variants || [{ label: '4吋', price: cake.price }];
    const cardBorderClass = isSelected ? 'border-[#111111] ring-1 ring-[#111111]' : 'border-[#E5E5E5] hover:border-[#999999]';

    let variantPillsHtml = '<div class="flex flex-wrap gap-1.5 mt-3">';
    for (let vIdx = 0; vIdx < cVariants.length; vIdx++) {
      const v = cVariants[vIdx];
      const isVSelected = isSelected && activeVariantIdx === vIdx;
      const pillClass = isVSelected
        ? 'bg-[#111111] text-white border-[#111111]'
        : 'bg-white text-[#111111] border-[#D4D4D4] hover:border-[#111111]';
      variantPillsHtml +=
        '<button type="button" onclick="event.stopPropagation(); selectCakeAndVariant(\'' + cake.id + '\', ' + vIdx + ')" ' +
        'class="text-[11px] px-2.5 py-1 rounded border font-medium transition ' + pillClass + '">' +
        v.label + ' / $' + Number(v.price).toLocaleString() +
        '</button>';
    }
    variantPillsHtml += '</div>';

    const displayPrice = isSelected
      ? 'NT$ ' + Number(activeVariant.price).toLocaleString()
      : (cVariants.length > 1 ? 'NT$ ' + Number(cake.price).toLocaleString() + ' 起' : 'NT$ ' + Number(cake.price).toLocaleString());

    cakeCardsHtml +=
      '<div onclick="selectCakeAndVariant(\'' + cake.id + '\', 0)" class="studio-card overflow-hidden cursor-pointer transition-all ' + cardBorderClass + '">' +
        '<div class="aspect-[4/3] bg-[#F7F7F7] overflow-hidden relative">' +
          '<img src="' + cake.imgUrl + '" alt="' + cake.name + '" class="w-full h-full object-cover">' +
        '</div>' +
        '<div class="p-5">' +
          '<p class="text-[11px] font-semibold tracking-wider uppercase text-[#8E8E93]">' + (b.brandName || '') + '</p>' +
          '<h3 class="text-base font-bold text-[#111111] mt-1">' + cake.name + '</h3>' +
          '<p class="text-xs text-[#666666] mt-1.5 line-clamp-2 leading-relaxed">' + cake.desc + '</p>' +
          variantPillsHtml +
          '<div class="mt-4 pt-3 border-t border-[#E5E5E5] flex items-center justify-between">' +
            '<span class="text-sm font-bold text-[#111111]">' + displayPrice + '</span>' +
            '<span class="text-[11px] font-semibold tracking-wider uppercase ' + (isSelected ? 'text-[#111111]' : 'text-[#8E8E93]') + '">' + (isSelected ? 'SELECTED' : 'SELECT') + '</span>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  root.innerHTML =
    '<div class="fade-in space-y-10">' +
      '<div class="grid grid-cols-1 md:grid-cols-12 gap-6 items-end pb-8 border-b border-[#E5E5E5]">' +
        '<div class="md:col-span-8">' +
          '<p class="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#8E8E93] mb-3">CELEBRATION CAKE</p>' +
          '<h1 class="text-3xl sm:text-5xl font-bold tracking-tight text-[#111111] leading-[1.18]">不慌不忙，<br>也能把生日過得很講究。</h1>' +
        '</div>' +
        '<div class="md:col-span-4">' +
          '<p class="text-xs sm:text-sm text-[#666666] leading-relaxed">精選在地獨立甜點店招牌蛋糕，線上預訂即直送店內冷藏，入座用餐就能完美慶生。</p>' +
        '</div>' +
      '</div>' +

      '<div class="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">' +
        '<div class="lg:col-span-7 space-y-4">' +
          '<div class="flex items-center justify-between">' +
            '<h2 class="text-xs font-bold tracking-widest uppercase text-[#111111]">01. 選擇品項與尺寸</h2>' +
            '<span class="text-xs text-[#8E8E93]">' + cakes.length + ' ITEMS</span>' +
          '</div>' +
          '<div class="grid grid-cols-1 sm:grid-cols-2 gap-5">' + cakeCardsHtml + '</div>' +
        '</div>' +

        '<div class="lg:col-span-5">' +
          '<div class="studio-card p-6 sm:p-8 sticky top-24">' +
            '<p class="text-[11px] font-bold tracking-widest uppercase text-[#8E8E93]">02. RESERVATION</p>' +
            '<h2 class="text-lg font-bold mt-1">訂購資訊</h2>' +
            '<p class="text-xs text-[#666666] mt-1 mb-5 pb-4 border-b border-[#E5E5E5]"><strong class="text-[#111111]">' + currentCake.name + '（' + activeVariant.label + '）</strong></p>' +

            '<form onsubmit="handleConsumerOrderSubmit(event)" class="space-y-4">' +
              '<div class="grid grid-cols-2 gap-3">' +
                '<div>' +
                  '<label class="block text-xs font-medium text-[#111111] mb-1.5">用餐日期（提前' + (selectedBakery.cutoffDays || 2) + '天）</label>' +
                  '<input id="ord-date" type="date" min="' + minDateStr + '" value="' + minDateStr + '" required class="studio-input">' +
                '</div>' +
                '<div>' +
                  '<label class="block text-xs font-medium text-[#111111] mb-1.5">訂位時段</label>' +
                  '<select id="ord-time" class="studio-input">' +
                    buildTimeSlotOptionsHTML('19:30') +
                  '</select>' +
                '</div>' +
              '</div>' +

              '<div class="grid grid-cols-2 gap-3">' +
                '<div>' +
                  '<label class="block text-xs font-medium text-[#111111] mb-1.5">訂位人姓名</label>' +
                  '<input id="ord-name" type="text" required class="studio-input">' +
                '</div>' +
                '<div>' +
                  '<label class="block text-xs font-medium text-[#111111] mb-1.5">聯絡手機</label>' +
                  '<input id="ord-phone" type="tel" required placeholder="09xx-xxx-xxx" class="studio-input">' +
                '</div>' +
              '</div>' +

              '<div>' +
                '<label class="block text-xs font-medium text-[#111111] mb-1.5">Email（接收訂單編號與通知）</label>' +
                '<input id="ord-email" type="email" required class="studio-input">' +
              '</div>' +

              '<div>' +
                '<label class="block text-xs font-medium text-[#111111] mb-1.5">賀卡寫字（選填）</label>' +
                '<input id="ord-card" type="text" class="studio-input">' +
              '</div>' +

              '<div>' +
                '<label class="block text-xs font-medium text-[#111111] mb-1.5">蠟燭</label>' +
                '<select id="ord-candle" class="studio-input">' +
                  '<option value="單支細長金蠟燭">單支細長金蠟燭</option>' +
                  '<option value="金色問號蠟燭 (?)">金色問號蠟燭 (?)</option>' +
                  '<option value="不需要蠟燭">不需要蠟燭</option>' +
                '</select>' +
              '</div>' +

              '<div class="pt-3">' +
                '<button id="order-submit-btn" type="submit" class="btn-studio-primary w-full">' +
                  '送出預訂・NT$ ' + Number(activeVariant.price).toLocaleString() +
                '</button>' +
              '</div>' +
            '</form>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>';
}

async function handleConsumerOrderSubmit(e) {
  e.preventDefault();
  const btn = document.getElementById('order-submit-btn');
  btn.disabled = true;
  btn.textContent = '處理中...';

  const cake = AppState.catalog.cakes.find(function(c) { return c.id === AppState.selectedCakeId; });
  const variants = cake.variants || [{ label: '4吋', price: cake.price }];
  const variant = variants[AppState.selectedVariantIdx || 0] || variants[0];

  const payload = {
    bakeryId: cake.bakeryId,
    cakeName: cake.name + ' (' + variant.label + ')',
    price: variant.price,
    dineDate: document.getElementById('ord-date').value,
    dineTime: document.getElementById('ord-time').value,
    customerName: document.getElementById('ord-name').value.trim(),
    customerPhone: document.getElementById('ord-phone').value.trim(),
    customerEmail: document.getElementById('ord-email').value.trim(),
    cardText: document.getElementById('ord-card').value.trim() || '無',
    candleType: document.getElementById('ord-candle').value,
    frontendUrl: window.location.origin + window.location.pathname
  };

  try {
    const res = await callBackendApi('createNewOrder', { orderData: payload });
    if (res && res.success) {
      AppState.activeReceipt = Object.assign({}, payload, {
        orderId: res.orderId,
        paymentStatus: 'unpaid',
        lastFiveDigits: ''
      });
      AppState.consumerStep = 'receipt';
      renderApp();
      showToast('預訂已建立', '單號 ' + res.orderId + ' 已寄至信箱');
    } else {
      btn.disabled = false;
      btn.textContent = '送出預訂';
      showToast('送出失敗', (res && res.message) || '請稍後再試', false);
    }
  } catch (err) {
    btn.disabled = false;
    btn.textContent = '送出預訂';
    showToast('送出失敗', err.message, false);
  }
}

async function handleOrderLookupSubmit(e) {
  e.preventDefault();
  const btn = document.getElementById('lookup-submit-btn');
  btn.disabled = true;
  btn.textContent = '查詢中...';

  const orderId = document.getElementById('lookup-order-id').value.trim();
  const phone = document.getElementById('lookup-phone').value.trim();

  try {
    const res = await callBackendApi('lookupCustomerOrder', { orderId: orderId, phone: phone });
    btn.disabled = false;
    btn.textContent = '查詢';
    if (!res || !res.success) {
      showToast('查無訂單', (res && res.message) || '請確認單號與手機', false);
      return;
    }
    AppState.activeReceipt = res.order;
    AppState.consumerStep = 'receipt';
    renderApp();
  } catch (err) {
    btn.disabled = false;
    btn.textContent = '查詢';
    showToast('查詢失敗', err.message, false);
  }
}

async function submitPaymentReport(e, orderId) {
  e.preventDefault();
  const digits = document.getElementById('last-five-input').value.trim();
  const btn = document.getElementById('report-pay-btn');
  btn.disabled = true;
  btn.textContent = '傳送中...';

  try {
    const res = await callBackendApi('reportOrderPayment', { orderId: orderId, lastFive: digits });
    if (res && res.success) {
      AppState.activeReceipt.paymentStatus = 'verifying';
      AppState.activeReceipt.lastFiveDigits = digits;
      renderApp();
      showToast('已送出後五碼', '已通知店家核帳');
    } else {
      btn.disabled = false;
      btn.textContent = '送出';
      showToast('回報失敗', (res && res.message) || '請稍後再試', false);
    }
  } catch (err) {
    btn.disabled = false;
    btn.textContent = '送出';
    showToast('回報失敗', err.message, false);
  }
}

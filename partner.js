function openLoginModal() {
  document.getElementById('login-error').classList.add('hidden');
  document.getElementById('login-modal').classList.remove('hidden');
  document.getElementById('login-modal').classList.add('flex');
}

function closeLoginModal() {
  document.getElementById('login-modal').classList.add('hidden');
  document.getElementById('login-modal').classList.remove('flex');
}

async function handleLoginSubmit(e) {
  e.preventDefault();
  const u = document.getElementById('login-username').value.trim();
  const p = document.getElementById('login-password').value.trim();
  const btn = document.getElementById('login-submit-btn');
  btn.disabled = true;
  btn.textContent = '驗證中...';

  try {
    const res = await callBackendApi('loginPartner', { username: u, password: p });
    btn.disabled = false;
    btn.textContent = '登入';
    if (!res || !res.success) {
      const errEl = document.getElementById('login-error');
      errEl.textContent = (res && res.message) || '帳號或密碼錯誤';
      errEl.classList.remove('hidden');
      return;
    }
    AppState.currentUser = res.user;
    AppState.bistroSubTab = 'orders';
    AppState.bakerySubTab = 'orders';
    AppState.editingCakeId = null;
    AppState.editingBakeryId = null;
    AppState.isAddingBakery = false;
    AppState.bistroOrderFilter = 'all';
    closeLoginModal();
    loadPartnerData();
  } catch (err) {
    btn.disabled = false;
    btn.textContent = '登入';
    showToast('登入錯誤', err.message, false);
  }
}

async function loadPartnerData() {
  const user = AppState.currentUser;
  if (!user) return;
  const role = String(user.role || '').trim().toLowerCase();
  document.getElementById('app-root').innerHTML = '<div class="text-center py-24 text-xs tracking-widest uppercase text-[#8E8E93]">LOADING...</div>';

  try {
    const orders = await callBackendApi('getOrdersByRole', { role: role, bakeryId: user.id });
    if (!AppState.currentUser) return;
    AppState.partnerOrders = Array.isArray(orders) ? orders : [];

    if (role === 'bakery') {
      const products = await callBackendApi('getBakeryProducts', { bakeryId: user.id });
      if (!AppState.currentUser) return;
      AppState.partnerProducts = Array.isArray(products) ? products : [];
      renderApp();
    } else {
      const bakeries = await callBackendApi('getAllBakeriesForAdmin', {});
      if (!AppState.currentUser) return;
      AppState.adminBakeries = Array.isArray(bakeries) ? bakeries : [];
      renderApp();
    }
  } catch (err) {
    if (!AppState.currentUser) return;
    showToast('資料載入失敗', err.message, false);
    renderApp();
  }
}

function logout() {
  AppState.currentUser = null;
  AppState.partnerOrders = [];
  AppState.partnerProducts = [];
  AppState.adminBakeries = [];
  AppState.editingCakeId = null;
  AppState.editingBakeryId = null;
  AppState.isAddingBakery = false;
  AppState.pendingCakeBase64 = '';
  AppState.pendingEditCakeBase64 = '';
  AppState.consumerStep = 'select';
  AppState.activeReceipt = null;

  const uInput = document.getElementById('login-username');
  const pInput = document.getElementById('login-password');
  if (uInput) uInput.value = '';
  if (pInput) pInput.value = '';

  renderApp();
  showToast('已登出', '', false);
  fetchPublicCatalog();
}

function handleCakeFileSelected(input, isEditMode) {
  if (isEditMode) {
    AppState.pendingEditCakeBase64 = '';
  } else {
    AppState.pendingCakeBase64 = '';
  }

  const prefix = isEditMode ? 'edit-cake' : 'new-cake';
  const previewBox = document.getElementById(prefix + '-preview-box');
  const previewImg = document.getElementById(prefix + '-preview-img');
  const statusText = document.getElementById(prefix + '-file-status');

  if (!input.files || !input.files[0]) {
    if (previewBox && !isEditMode) previewBox.classList.add('hidden');
    return;
  }

  const file = input.files[0];
  if (statusText) statusText.textContent = '處理中...';

  compressImageFile(file)
    .then(function(base64Str) {
      if (isEditMode) {
        AppState.pendingEditCakeBase64 = base64Str;
      } else {
        AppState.pendingCakeBase64 = base64Str;
      }
      if (previewImg) previewImg.src = base64Str;
      if (previewBox) previewBox.classList.remove('hidden');
      if (statusText) statusText.textContent = '✓ ' + file.name;
    })
    .catch(function(err) {
      if (isEditMode) {
        AppState.pendingEditCakeBase64 = '';
      } else {
        AppState.pendingCakeBase64 = '';
      }
      if (statusText) statusText.textContent = '✕ ' + err.message;
      showToast('圖片錯誤', err.message, false);
    });
}

function compressImageFile(file) {
  return new Promise(function(resolve, reject) {
    if (!file) {
      reject(new Error('請選擇圖片'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = function() {
      reject(new Error('讀取失敗'));
    };
    reader.onload = function(event) {
      const rawDataUrl = event.target.result;
      const img = new Image();
      img.onerror = function() {
        if (file.size <= 3 * 1024 * 1024 && rawDataUrl && rawDataUrl.indexOf('base64,') !== -1) {
          resolve(rawDataUrl);
        } else {
          reject(new Error('請使用 JPG 或 PNG 圖片'));
        }
      };
      img.onload = function() {
        const canvas = document.createElement('canvas');
        const MAX_W = 640;
        let w = img.width;
        let h = img.height;
        if (w > MAX_W) {
          h = Math.round(h * (MAX_W / w));
          w = MAX_W;
        }
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', 0.65);
        resolve(compressed || rawDataUrl);
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function getSizeSelectOptionsHTML(selectedVal) {
  const sizes = ['4吋', '6吋', '8吋'];
  let opts = '';
  for (let i = 0; i < sizes.length; i++) {
    const s = sizes[i];
    const sel = (s === selectedVal) ? ' selected' : '';
    opts += '<option value="' + s + '"' + sel + '>' + s + '</option>';
  }
  return opts;
}

function addVariantInputRow(containerId) {
  const targetId = containerId || 'variant-rows-container';
  const container = document.getElementById(targetId);
  if (!container) return;
  const rows = container.querySelectorAll('.variant-row');
  if (rows.length >= 3) {
    showToast('最多三種尺寸', '', false);
    return;
  }
  const used = [];
  for (let i = 0; i < rows.length; i++) {
    used.push(rows[i].querySelector('.variant-label').value);
  }
  const allSizes = ['4吋', '6吋', '8吋'];
  let nextDefault = '6吋';
  for (let i = 0; i < allSizes.length; i++) {
    if (used.indexOf(allSizes[i]) === -1) {
      nextDefault = allSizes[i];
      break;
    }
  }

  const rowDiv = document.createElement('div');
  rowDiv.className = 'variant-row grid grid-cols-12 gap-2.5 items-center';
  rowDiv.innerHTML =
    '<div class="col-span-5">' +
      '<select class="variant-label studio-input">' +
        getSizeSelectOptionsHTML(nextDefault) +
      '</select>' +
    '</div>' +
    '<div class="col-span-5"><input type="number" required min="1" placeholder="售價" class="variant-price studio-input"></div>' +
    '<div class="col-span-2 text-right"><button type="button" onclick="removeVariantInputRow(this, \'' + targetId + '\')" class="text-xs text-[#8E8E93] hover:text-[#111111] px-2 py-1">移除</button></div>';
  container.appendChild(rowDiv);
}

function removeVariantInputRow(btn, containerId) {
  const targetId = containerId || 'variant-rows-container';
  const container = document.getElementById(targetId);
  if (container && container.querySelectorAll('.variant-row').length > 1) {
    btn.closest('.variant-row').remove();
  } else {
    showToast('至少保留一組規格', '', false);
  }
}

function openEditCakeModal(cakeId) {
  AppState.editingCakeId = cakeId;
  AppState.pendingEditCakeBase64 = '';
  renderApp();
}

function closeEditCakeModal() {
  AppState.editingCakeId = null;
  AppState.pendingEditCakeBase64 = '';
  renderApp();
}

function toggleSelectBakeryPill(bakeryId) {
  AppState.isAddingBakery = false;
  if (AppState.editingBakeryId === bakeryId) {
    AppState.editingBakeryId = null;
  } else {
    AppState.editingBakeryId = bakeryId;
  }
  renderApp();
}

function toggleAddBakeryPill() {
  AppState.editingBakeryId = null;
  AppState.isAddingBakery = !AppState.isAddingBakery;
  renderApp();
}

function renderBakeryDashboard() {
  const user = AppState.currentUser;
  const isPaused = user.isPaused === true || String(user.isPaused).toUpperCase() === 'TRUE';
  const myOrders = AppState.partnerOrders || [];
  const myCakes = AppState.partnerProducts || [];
  const confirmedTotal = myOrders
    .filter(function(o) { return o.paymentStatus === 'confirmed'; })
    .reduce(function(s, o) { return s + Number(o.price); }, 0);
  const verifyingCount = myOrders.filter(function(o) { return o.paymentStatus === 'verifying'; }).length;
  const confirmedCount = myOrders.filter(function(o) { return o.paymentStatus === 'confirmed'; }).length;

  const statusBadgeClass = isPaused ? 'border border-[#111111] text-[#111111]' : 'bg-[#111111] text-white';
  const statusBadgeText = isPaused ? '暫停接單' : '接單中';
  const checkedAttr = isPaused ? 'checked' : '';

  let subContent = '';
  if (AppState.bakerySubTab === 'orders') {
    subContent = renderBakeryOrdersHTML(myOrders);
  } else if (AppState.bakerySubTab === 'products') {
    subContent = renderBakeryProductsHTML(myCakes);
  } else {
    subContent = renderBakerySettingsHTML(user);
  }

  document.getElementById('app-root').innerHTML =
    '<div class="fade-in space-y-8">' +
      '<div class="pb-6 border-b border-[#E5E5E5] flex flex-col sm:flex-row sm:items-center justify-between gap-4">' +
        '<div class="flex items-center gap-3">' +
          '<h1 class="text-2xl font-bold tracking-tight">' + user.brandName + '</h1>' +
          '<span class="text-[10px] tracking-widest uppercase px-2.5 py-0.5 font-semibold ' + statusBadgeClass + '">' + statusBadgeText + '</span>' +
        '</div>' +
        '<div class="flex items-center gap-3 studio-surface px-4 py-2 self-start sm:self-auto">' +
          '<span class="text-xs font-medium">全店暫停接單</span>' +
          '<label class="ios-switch"><input type="checkbox" ' + checkedAttr + ' onchange="toggleBakeryPause(this.checked)"><span class="ios-slider"></span></label>' +
        '</div>' +
      '</div>' +

      '<div class="grid grid-cols-3 gap-3 sm:gap-4">' +
        '<div class="studio-card p-4 sm:p-5"><p class="text-[11px] uppercase tracking-wider text-[#8E8E93]">待核帳</p><p class="text-xl sm:text-2xl font-bold mt-1">' + verifyingCount + '</p></div>' +
        '<div class="studio-card p-4 sm:p-5"><p class="text-[11px] uppercase tracking-wider text-[#8E8E93]">已成立</p><p class="text-xl sm:text-2xl font-bold mt-1">' + confirmedCount + '</p></div>' +
        '<div class="studio-card p-4 sm:p-5"><p class="text-[11px] uppercase tracking-wider text-[#8E8E93]">實收總額</p><p class="text-lg sm:text-2xl font-bold mt-1">$' + confirmedTotal.toLocaleString() + '</p></div>' +
      '</div>' +

      '<div class="flex gap-6 border-b border-[#E5E5E5]">' +
        '<button onclick="AppState.bakerySubTab=\'orders\'; renderApp();" class="pb-3 text-xs font-semibold tracking-wider uppercase border-b-2 transition ' + (AppState.bakerySubTab === 'orders' ? 'border-[#111111] text-[#111111]' : 'border-transparent text-[#8E8E93] hover:text-[#111111]') + '">訂單 (' + myOrders.length + ')</button>' +
        '<button onclick="AppState.bakerySubTab=\'products\'; renderApp();" class="pb-3 text-xs font-semibold tracking-wider uppercase border-b-2 transition ' + (AppState.bakerySubTab === 'products' ? 'border-[#111111] text-[#111111]' : 'border-transparent text-[#8E8E93] hover:text-[#111111]') + '">商品 (' + myCakes.length + ')</button>' +
        '<button onclick="AppState.bakerySubTab=\'bank\'; renderApp();" class="pb-3 text-xs font-semibold tracking-wider uppercase border-b-2 transition ' + (AppState.bakerySubTab === 'bank' ? 'border-[#111111] text-[#111111]' : 'border-transparent text-[#8E8E93] hover:text-[#111111]') + '">設定</button>' +
      '</div>' +

      subContent +
    '</div>';
}

function renderBakeryOrdersHTML(myOrders) {
  if (!myOrders.length) {
    return '<div class="studio-card p-12 text-center text-xs text-[#8E8E93]">尚無訂單</div>';
  }
  let html = '<div class="space-y-3">';
  for (let i = 0; i < myOrders.length; i++) {
    const ord = myOrders[i];
    let actionHtml = '<span class="text-xs text-[#8E8E93]">待匯款</span>';
    if (ord.paymentStatus === 'verifying') {
      actionHtml =
        '<div class="flex items-center justify-between w-full sm:w-auto gap-3 pt-3 sm:pt-0 border-t sm:border-t-0 border-[#E5E5E5]">' +
          '<div><span class="text-[11px] text-[#8E8E93] mr-1.5">後五碼</span><span class="text-base font-mono font-bold text-[#111111]">' + ord.lastFiveDigits + '</span></div>' +
          '<button onclick="confirmPayment(\'' + ord.id + '\')" class="btn-studio-primary !h-9 !px-4 !text-xs">確認收款</button>' +
        '</div>';
    } else if (ord.paymentStatus === 'confirmed') {
      actionHtml = '<span class="text-xs font-semibold text-[#111111]">✓ 已核帳 (' + ord.lastFiveDigits + ')</span>';
    }

    html +=
      '<div class="studio-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">' +
        '<div class="space-y-1.5">' +
          '<div class="flex flex-wrap items-center gap-2">' +
            getPaymentBadge(ord.paymentStatus) +
            '<span class="text-xs font-semibold studio-surface px-2.5 py-0.5">' + ord.dineDate + ' 16:30 前送達</span>' +
            '<span class="text-[11px] font-mono text-[#8E8E93]">' + ord.id + '</span>' +
          '</div>' +
          '<h3 class="text-base font-bold">' + ord.cakeName + ' — NT$ ' + Number(ord.price).toLocaleString() + '</h3>' +
          '<p class="text-xs text-[#666666]">' + ord.customerName + ' (' + ord.customerPhone + ') ｜ 寫字：' + ord.cardText + ' ｜ 蠟燭：' + ord.candleType + '</p>' +
        '</div>' +
        '<div class="shrink-0">' + actionHtml + '</div>' +
      '</div>';
  }
  html += '</div>';
  return html;
}

function renderBakeryProductsHTML(myCakes) {
  let cardsHtml = '';
  for (let i = 0; i < myCakes.length; i++) {
    const cake = myCakes[i];
    const checkedAttr = cake.active ? 'checked' : '';
    const statusLabel = cake.active ? '● 上架中' : '○ 已下架';
    const variants = cake.variants || [{ label: '4吋', price: cake.price }];

    let tagsHtml = '<div class="flex flex-wrap gap-1.5 mt-2">';
    for (let v = 0; v < variants.length; v++) {
      tagsHtml += '<span class="text-[11px] px-2 py-0.5 border border-[#E5E5E5] text-[#111111] font-medium">' + variants[v].label + ' / $' + Number(variants[v].price).toLocaleString() + '</span>';
    }
    tagsHtml += '</div>';

    cardsHtml +=
      '<div class="studio-card p-4 flex items-center gap-4">' +
        '<img src="' + cake.imgUrl + '" class="w-20 h-20 object-cover shrink-0 bg-[#F7F7F7]">' +
        '<div class="flex-1 min-w-0">' +
          '<div class="flex items-center justify-between gap-2">' +
            '<h4 class="text-sm font-bold truncate">' + cake.name + '</h4>' +
            '<label class="ios-switch shrink-0"><input type="checkbox" ' + checkedAttr + ' onchange="toggleCake(\'' + cake.id + '\', this.checked)"><span class="ios-slider"></span></label>' +
          '</div>' +
          '<p class="text-[11px] text-[#8E8E93] truncate mt-0.5">' + cake.desc + '</p>' +
          tagsHtml +
          '<div class="flex items-center justify-between mt-3 pt-2.5 border-t border-[#E5E5E5]">' +
            '<button type="button" onclick="openEditCakeModal(\'' + cake.id + '\')" class="btn-studio-outline !h-7 !px-3 !text-[11px]">編輯</button>' +
            '<span class="text-[10px] font-bold tracking-wider uppercase text-[#8E8E93]">' + statusLabel + '</span>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  let editModalHtml = '';
  if (AppState.editingCakeId) {
    const targetCake = myCakes.find(function(c) { return c.id === AppState.editingCakeId; });
    if (targetCake) {
      const eVariants = targetCake.variants || [{ label: '4吋', price: targetCake.price }];
      let eVariantRowsHtml = '';
      for (let v = 0; v < eVariants.length; v++) {
        const removeBtnHtml = (v === 0)
          ? ''
          : '<button type="button" onclick="removeVariantInputRow(this, \'edit-variant-rows-container\')" class="text-xs text-[#8E8E93] hover:text-[#111111] px-2 py-1">移除</button>';

        eVariantRowsHtml +=
          '<div class="variant-row grid grid-cols-12 gap-2.5 items-center">' +
            '<div class="col-span-5">' +
              '<select class="variant-label studio-input">' +
                getSizeSelectOptionsHTML(eVariants[v].label) +
              '</select>' +
            '</div>' +
            '<div class="col-span-5"><input type="number" required min="1" value="' + eVariants[v].price + '" placeholder="售價" class="variant-price studio-input"></div>' +
            '<div class="col-span-2 text-right">' + removeBtnHtml + '</div>' +
          '</div>';
      }

      editModalHtml =
        '<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 overflow-y-auto">' +
          '<div class="studio-card max-w-xl w-full p-6 sm:p-8 fade-in relative my-8 shadow-2xl">' +
            '<button type="button" onclick="closeEditCakeModal()" class="absolute top-6 right-6 text-xs font-medium tracking-widest uppercase text-[#8E8E93] hover:text-[#111111]">✕</button>' +
            '<h3 class="text-xl font-bold mb-6">編輯商品</h3>' +

            '<form onsubmit="handleEditCakeSubmit(event)" class="space-y-4">' +
              '<div>' +
                '<label class="block text-xs font-medium text-[#111111] mb-1.5">品名</label>' +
                '<input id="edit-cake-name" type="text" required value="' + targetCake.name + '" class="studio-input">' +
              '</div>' +
              '<div>' +
                '<label class="block text-xs font-medium text-[#111111] mb-1.5">簡介</label>' +
                '<input id="edit-cake-desc" type="text" required value="' + targetCake.desc + '" class="studio-input">' +
              '</div>' +
              '<div>' +
                '<label class="block text-xs font-medium text-[#111111] mb-1.5">圖片（留空保留原圖）</label>' +
                '<div id="edit-cake-preview-box" class="flex items-center gap-3 studio-surface p-3">' +
                  '<img id="edit-cake-preview-img" src="' + targetCake.imgUrl + '" class="w-14 h-14 object-cover bg-white shrink-0">' +
                  '<div class="flex-1 min-w-0">' +
                    '<input id="edit-cake-file" type="file" accept="image/jpeg,image/png,image/webp" onchange="handleCakeFileSelected(this, true)" class="studio-input">' +
                    '<p id="edit-cake-file-status" class="text-[11px] text-[#8E8E93] mt-1"></p>' +
                  '</div>' +
                '</div>' +
              '</div>' +

              '<div class="studio-surface p-4 space-y-3">' +
                '<div class="flex items-center justify-between">' +
                  '<label class="text-xs font-bold text-[#111111]">尺寸與售價</label>' +
                  '<button type="button" onclick="addVariantInputRow(\'edit-variant-rows-container\')" class="btn-studio-outline !h-7 !px-3 !text-[11px]">新增</button>' +
                '</div>' +
                '<div id="edit-variant-rows-container" class="space-y-2.5">' + eVariantRowsHtml + '</div>' +
              '</div>' +

              '<div class="pt-2 flex justify-end gap-2.5">' +
                '<button type="button" onclick="closeEditCakeModal()" class="btn-studio-outline !h-11 !px-5">取消</button>' +
                '<button id="save-edit-cake-btn" type="submit" class="btn-studio-primary">儲存</button>' +
              '</div>' +
            '</form>' +
          '</div>' +
        '</div>';
    }
  }

  return (
    '<div class="space-y-8">' +
      '<div class="studio-card p-6 sm:p-8">' +
        '<h3 class="text-lg font-bold mb-5">上架新商品</h3>' +
        '<form onsubmit="handleAddCake(event)" class="space-y-4">' +
          '<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">' +
            '<div>' +
              '<label class="block text-xs font-medium text-[#111111] mb-1.5">品名</label>' +
              '<input id="new-cake-name" type="text" required class="studio-input">' +
            '</div>' +
            '<div>' +
              '<label class="block text-xs font-medium text-[#111111] mb-1.5">圖片</label>' +
              '<input id="new-cake-file" type="file" accept="image/jpeg,image/png,image/webp" required onchange="handleCakeFileSelected(this, false)" class="studio-input">' +
              '<p id="new-cake-file-status" class="text-[11px] text-[#8E8E93] mt-1"></p>' +
            '</div>' +
          '</div>' +

          '<div id="new-cake-preview-box" class="hidden flex items-center gap-3 studio-surface p-3">' +
            '<img id="new-cake-preview-img" src="" class="w-16 h-16 object-cover bg-white">' +
          '</div>' +

          '<div>' +
            '<label class="block text-xs font-medium text-[#111111] mb-1.5">簡介</label>' +
            '<input id="new-cake-desc" type="text" required class="studio-input">' +
          '</div>' +

          '<div class="studio-surface p-4 space-y-3">' +
            '<div class="flex items-center justify-between">' +
              '<label class="text-xs font-bold text-[#111111]">尺寸與售價</label>' +
              '<button type="button" onclick="addVariantInputRow(\'variant-rows-container\')" class="btn-studio-outline !h-7 !px-3 !text-[11px]">新增</button>' +
            '</div>' +
            '<div id="variant-rows-container" class="space-y-2.5">' +
              '<div class="variant-row grid grid-cols-12 gap-2.5 items-center">' +
                '<div class="col-span-5">' +
                  '<select class="variant-label studio-input">' +
                    getSizeSelectOptionsHTML('4吋') +
                  '</select>' +
                '</div>' +
                '<div class="col-span-5"><input type="number" required min="1" placeholder="售價" class="variant-price studio-input"></div>' +
                '<div class="col-span-2"></div>' +
              '</div>' +
            '</div>' +
          '</div>' +

          '<div class="pt-2 flex justify-end">' +
            '<button id="add-cake-btn" type="submit" class="btn-studio-primary">上架</button>' +
          '</div>' +
        '</form>' +
      '</div>' +

      '<div class="grid grid-cols-1 md:grid-cols-2 gap-4">' + cardsHtml + '</div>' +
      editModalHtml +
    '</div>'
  );
}

function renderBakerySettingsHTML(user) {
  const lineStatus = user.lineUserId ? '✓ 已綁定' : '未綁定';

  return (
    '<div class="grid grid-cols-1 lg:grid-cols-12 gap-6">' +
      '<div class="studio-card p-6 sm:p-8 lg:col-span-7">' +
        '<h3 class="text-base font-bold mb-5">收款帳戶</h3>' +
        '<form onsubmit="saveBankSettings(event)" class="space-y-4">' +
          '<div class="grid grid-cols-3 gap-3">' +
            '<div><label class="block text-xs font-medium text-[#111111] mb-1.5">銀行代碼</label><input id="set-bank-code" type="text" required value="' + (user.bankCode || '') + '" class="studio-input font-mono"></div>' +
            '<div class="col-span-2"><label class="block text-xs font-medium text-[#111111] mb-1.5">銀行名稱</label><input id="set-bank-name" type="text" required value="' + (user.bankName || '') + '" class="studio-input"></div>' +
          '</div>' +
          '<div class="grid grid-cols-2 gap-3">' +
            '<div><label class="block text-xs font-medium text-[#111111] mb-1.5">戶名</label><input id="set-acc-name" type="text" required value="' + (user.accountName || '') + '" class="studio-input"></div>' +
            '<div><label class="block text-xs font-medium text-[#111111] mb-1.5">匯款帳號</label><input id="set-acc-num" type="text" required value="' + (user.accountNumber || '') + '" class="studio-input font-mono"></div>' +
          '</div>' +
          '<div><label class="block text-xs font-medium text-[#111111] mb-1.5">匯款備註</label><textarea id="set-note" rows="2" class="studio-input">' + (user.notifyNote || '') + '</textarea></div>' +
          '<div class="pt-1">' +
            '<button type="submit" class="btn-studio-primary">儲存</button>' +
          '</div>' +
        '</form>' +
      '</div>' +
      '<div class="studio-surface p-6 sm:p-8 lg:col-span-5 border border-[#E5E5E5]">' +
        '<h3 class="text-base font-bold">LINE 通知綁定</h3>' +
        '<p class="text-xs text-[#666666] mt-2">加入 @feels_stu 並傳送以下指令：</p>' +
        '<div class="mt-4 p-4 bg-white border border-[#E5E5E5] flex items-center justify-between">' +
          '<code class="text-sm font-mono font-bold text-[#111111]">綁定:' + user.id + '</code>' +
          '<button type="button" onclick="copyText(\'綁定:' + user.id + '\', \'指令\')" class="btn-studio-outline !h-8 !px-3">複製</button>' +
        '</div>' +
        '<p class="text-xs text-[#8E8E93] mt-3">狀態：' + lineStatus + '</p>' +
      '</div>' +
    '</div>'
  );
}

async function toggleBakeryPause(isPaused) {
  AppState.currentUser.isPaused = isPaused;
  renderApp();
  await callBackendApi('updateBakerySettings', { bakeryId: AppState.currentUser.id, settings: { isPaused: isPaused } });
  showToast(isPaused ? '已暫停接單' : '已恢復接單', '', !isPaused);
}

async function toggleCake(cakeId, active) {
  const c = AppState.partnerProducts.find(function(i) { return i.id === cakeId; });
  if (c) c.active = active;
  renderApp();
  await callBackendApi('toggleProductStatus', { cakeId: cakeId, isActive: active });
  showToast(active ? '已上架' : '已下架', '', active);
}

function collectVariantsFromContainer(containerId) {
  const variantRows = document.querySelectorAll('#' + containerId + ' .variant-row');
  const variants = [];
  const seenLabels = {};
  for (let i = 0; i < variantRows.length; i++) {
    const label = variantRows[i].querySelector('.variant-label').value.trim();
    const price = Number(variantRows[i].querySelector('.variant-price').value);
    if (seenLabels[label]) {
      throw new Error('尺寸重複');
    }
    if (label && price > 0) {
      seenLabels[label] = true;
      variants.push({ label: label, price: price });
    }
  }
  if (variants.length === 0) {
    throw new Error('請填寫規格與售價');
  }
  return variants;
}

async function handleAddCake(e) {
  e.preventDefault();
  const btn = document.getElementById('add-cake-btn');
  btn.disabled = true;
  btn.textContent = '上傳中...';

  try {
    const variants = collectVariantsFromContainer('variant-rows-container');
    let imageBase64 = AppState.pendingCakeBase64 || '';
    if (!imageBase64) {
      const fileInput = document.getElementById('new-cake-file');
      const file = fileInput && fileInput.files ? fileInput.files[0] : null;
      imageBase64 = await compressImageFile(file);
    }
    if (!imageBase64 || imageBase64.indexOf('base64,') === -1) {
      throw new Error('請重新選擇圖片');
    }

    const payload = {
      name: document.getElementById('new-cake-name').value.trim(),
      variants: variants,
      desc: document.getElementById('new-cake-desc').value.trim(),
      imageBase64: imageBase64
    };

    const res = await callBackendApi('addCakeProduct', { bakeryId: AppState.currentUser.id, productData: payload });
    btn.disabled = false;
    btn.textContent = '上架';
    if (res && !res.success) {
      showToast('上架失敗', res.message, false);
      return;
    }
    AppState.pendingCakeBase64 = '';
    showToast('已上架', '');
    loadPartnerData();
  } catch (err) {
    btn.disabled = false;
    btn.textContent = '上架';
    showToast('無法上架', err.message, false);
  }
}

async function handleEditCakeSubmit(e) {
  e.preventDefault();
  const btn = document.getElementById('save-edit-cake-btn');
  btn.disabled = true;
  btn.textContent = '儲存中...';

  try {
    const variants = collectVariantsFromContainer('edit-variant-rows-container');
    let imageBase64 = AppState.pendingEditCakeBase64 || '';
    const fileInput = document.getElementById('edit-cake-file');
    if (!imageBase64 && fileInput && fileInput.files && fileInput.files[0]) {
      imageBase64 = await compressImageFile(fileInput.files[0]);
    }

    const payload = {
      name: document.getElementById('edit-cake-name').value.trim(),
      variants: variants,
      desc: document.getElementById('edit-cake-desc').value.trim(),
      imageBase64: imageBase64
    };

    const res = await callBackendApi('updateCakeProduct', {
      bakeryId: AppState.currentUser.id,
      cakeId: AppState.editingCakeId,
      productData: payload
    });

    btn.disabled = false;
    btn.textContent = '儲存';
    if (res && !res.success) {
      showToast('儲存失敗', res.message, false);
      return;
    }
    AppState.editingCakeId = null;
    AppState.pendingEditCakeBase64 = '';
    showToast('已更新', '');
    loadPartnerData();
  } catch (err) {
    btn.disabled = false;
    btn.textContent = '儲存';
    showToast('無法儲存', err.message, false);
  }
}

async function saveBankSettings(e) {
  e.preventDefault();
  const settings = {
    bankCode: document.getElementById('set-bank-code').value.trim(),
    bankName: document.getElementById('set-bank-name').value.trim(),
    accountName: document.getElementById('set-acc-name').value.trim(),
    accountNumber: document.getElementById('set-acc-num').value.trim(),
    notifyNote: document.getElementById('set-note').value.trim()
  };
  Object.assign(AppState.currentUser, settings);
  await callBackendApi('updateBakerySettings', { bakeryId: AppState.currentUser.id, settings: settings });
  showToast('已儲存', '');
}

async function confirmPayment(orderId) {
  const ord = AppState.partnerOrders.find(function(o) { return o.id === orderId; });
  if (ord) ord.paymentStatus = 'confirmed';
  renderApp();
  await callBackendApi('confirmOrderPayment', { orderId: orderId });
  showToast('已確認收款', '已寄發成立通知');
}

function renderBistroDashboard() {
  const orders = AppState.partnerOrders || [];
  const bakeries = AppState.adminBakeries || [];
  const subTab = AppState.bistroSubTab || 'orders';

  const mainContent = (subTab === 'orders')
    ? renderBistroOrdersHTML(orders, bakeries)
    : renderBistroPartnersHTML(bakeries);

  document.getElementById('app-root').innerHTML =
    '<div class="fade-in space-y-6">' +
      '<div class="pb-5 border-b border-[#E5E5E5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">' +
        '<h1 class="text-2xl font-bold tracking-tight">' + AppState.currentUser.brandName + '</h1>' +
        '<div class="text-xs studio-surface px-3.5 py-2 flex items-center justify-between sm:justify-start gap-2">' +
          '<span>LINE 綁定：<code class="font-mono font-bold text-[#111111]">綁定:feels</code></span>' +
          '<button type="button" onclick="copyText(\'綁定:feels\', \'指令\')" class="btn-studio-outline !h-7 !px-2.5 !text-[11px]">複製</button>' +
        '</div>' +
      '</div>' +

      '<div class="flex gap-6 border-b border-[#E5E5E5]">' +
        '<button onclick="AppState.bistroSubTab=\'orders\'; renderApp();" class="pb-3 text-xs font-semibold tracking-wider uppercase border-b-2 transition ' + (subTab === 'orders' ? 'border-[#111111] text-[#111111]' : 'border-transparent text-[#8E8E93] hover:text-[#111111]') + '">' +
          '訂單與對帳 (' + orders.length + ')' +
        '</button>' +
        '<button onclick="AppState.bistroSubTab=\'partners\'; renderApp();" class="pb-3 text-xs font-semibold tracking-wider uppercase border-b-2 transition ' + (subTab === 'partners' ? 'border-[#111111] text-[#111111]' : 'border-transparent text-[#8E8E93] hover:text-[#111111]') + '">' +
          '合作店家 (' + bakeries.length + ')' +
        '</button>' +
      '</div>' +

      mainContent +
    '</div>';
}

function renderBistroOrdersHTML(orders, bakeries) {
  const brandMap = {};
  for (let i = 0; i < bakeries.length; i++) {
    brandMap[bakeries[i].id] = bakeries[i].brandName;
  }

  const filter = AppState.bistroOrderFilter || 'all';
  const confirmedOrders = orders.filter(function(o) { return o.paymentStatus === 'confirmed'; });
  const totalGross = confirmedOrders.reduce(function(s, o) { return s + Number(o.price || 0); }, 0);
  const totalFee = Math.round(totalGross * 0.15);

  const filteredOrders = orders.filter(function(o) {
    if (filter === 'all') return true;
    return o.paymentStatus === filter;
  });

  let cardsHtml = '';
  if (filteredOrders.length === 0) {
    cardsHtml = '<div class="studio-card p-10 text-center text-xs text-[#8E8E93]">無符合條件的訂單</div>';
  } else {
    for (let i = 0; i < filteredOrders.length; i++) {
      const o = filteredOrders[i];
      const fee = Math.round(Number(o.price || 0) * 0.15);
      const brandName = brandMap[o.bakeryId] || o.bakeryId;
      const digitsBadge = o.lastFiveDigits
        ? '<span class="text-[11px] font-mono px-2 py-0.5 studio-surface text-[#111111]">後五碼 ' + o.lastFiveDigits + '</span>'
        : '';

      cardsHtml +=
        '<div class="studio-card p-4 sm:p-5 space-y-3">' +
          '<div class="flex items-center justify-between gap-2">' +
            '<div class="flex items-center gap-2">' +
              getPaymentBadge(o.paymentStatus) +
              digitsBadge +
            '</div>' +
            '<span class="text-xs font-bold text-[#111111]">' + o.dineDate + ' ' + o.dineTime + '</span>' +
          '</div>' +

          '<div>' +
            '<p class="text-[11px] font-bold uppercase tracking-wider text-[#8E8E93]">' + brandName + '</p>' +
            '<h4 class="text-base font-bold text-[#111111] mt-0.5">' + o.cakeName + '</h4>' +
          '</div>' +

          '<div class="text-xs text-[#666666] flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#E5E5E5]">' +
            '<div>' +
              '<span class="font-medium text-[#111111]">' + o.customerName + '</span>' +
              '<a href="tel:' + o.customerPhone + '" class="ml-2 underline text-[#666666]">' + o.customerPhone + '</a>' +
            '</div>' +
            '<span class="font-mono text-[11px] text-[#8E8E93]">' + o.id + '</span>' +
          '</div>' +

          '<div class="studio-surface px-3.5 py-2.5 flex items-center justify-between text-xs">' +
            '<div>' +
              '<span class="text-[#8E8E93] mr-1">訂單</span>' +
              '<span class="font-semibold text-[#111111]">$' + Number(o.price).toLocaleString() + '</span>' +
            '</div>' +
            '<div>' +
              '<span class="text-[#8E8E93] mr-1">服務費 (15%)</span>' +
              '<span class="font-bold text-[#111111]">$' + fee.toLocaleString() + '</span>' +
            '</div>' +
          '</div>' +
        '</div>';
    }
  }

  return (
    '<div class="space-y-5">' +
      '<div class="grid grid-cols-3 gap-2.5 sm:gap-4">' +
        '<div class="studio-card p-3.5 sm:p-5">' +
          '<p class="text-[10px] sm:text-[11px] uppercase tracking-wider text-[#8E8E93]">已成立</p>' +
          '<p class="text-lg sm:text-2xl font-bold mt-1">' + confirmedOrders.length + ' 筆</p>' +
        '</div>' +
        '<div class="studio-card p-3.5 sm:p-5">' +
          '<p class="text-[10px] sm:text-[11px] uppercase tracking-wider text-[#8E8E93]">店家直收</p>' +
          '<p class="text-base sm:text-2xl font-bold mt-1">$' + totalGross.toLocaleString() + '</p>' +
        '</div>' +
        '<div class="studio-card p-3.5 sm:p-5 bg-[#111111] text-white">' +
          '<p class="text-[10px] sm:text-[11px] uppercase tracking-wider text-white/60">應收服務費</p>' +
          '<p class="text-base sm:text-2xl font-bold mt-1">$' + totalFee.toLocaleString() + '</p>' +
        '</div>' +
      '</div>' +

      '<div class="flex flex-wrap gap-2">' +
        '<button type="button" onclick="AppState.bistroOrderFilter=\'all\'; renderApp();" class="text-xs px-3 py-1.5 rounded border transition ' + (filter === 'all' ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white text-[#111111] border-[#D4D4D4]') + '">全部 (' + orders.length + ')</button>' +
        '<button type="button" onclick="AppState.bistroOrderFilter=\'unpaid\'; renderApp();" class="text-xs px-3 py-1.5 rounded border transition ' + (filter === 'unpaid' ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white text-[#111111] border-[#D4D4D4]') + '">待匯款</button>' +
        '<button type="button" onclick="AppState.bistroOrderFilter=\'verifying\'; renderApp();" class="text-xs px-3 py-1.5 rounded border transition ' + (filter === 'verifying' ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white text-[#111111] border-[#D4D4D4]') + '">待核帳</button>' +
        '<button type="button" onclick="AppState.bistroOrderFilter=\'confirmed\'; renderApp();" class="text-xs px-3 py-1.5 rounded border transition ' + (filter === 'confirmed' ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white text-[#111111] border-[#D4D4D4]') + '">已收款</button>' +
      '</div>' +

      '<div class="space-y-3">' + cardsHtml + '</div>' +
    '</div>'
  );
}

function renderBistroPartnersHTML(bakeries) {
  let pillsHtml = '';
  for (let i = 0; i < bakeries.length; i++) {
    const b = bakeries[i];
    const isSelected = AppState.editingBakeryId === b.id;
    const statusDot = b.isPaused ? '○' : '●';
    const pillStyle = isSelected
      ? 'bg-[#111111] text-white border-[#111111]'
      : 'bg-white text-[#111111] border-[#D4D4D4] hover:border-[#111111]';

    pillsHtml +=
      '<button type="button" onclick="toggleSelectBakeryPill(\'' + b.id + '\')" ' +
        'class="inline-flex items-center gap-2 px-4 py-2 rounded-full border text-xs font-semibold transition cursor-pointer ' + pillStyle + '">' +
        '<span class="text-[10px]">' + statusDot + '</span>' +
        '<span>' + b.brandName + '</span>' +
        '<span class="font-mono text-[11px] opacity-60">' + b.id + '</span>' +
      '</button>';
  }

  const addPillStyle = AppState.isAddingBakery
    ? 'bg-[#111111] text-white border-[#111111]'
    : 'bg-[#F7F7F7] text-[#111111] border-[#D4D4D4] hover:border-[#111111]';

  pillsHtml +=
    '<button type="button" onclick="toggleAddBakeryPill()" ' +
      'class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-dashed text-xs font-semibold transition cursor-pointer ' + addPillStyle + '">' +
      '<span>+ 新增</span>' +
    '</button>';

  let panelHtml = '';

  if (AppState.editingBakeryId) {
    const targetB = bakeries.find(function(item) { return item.id === AppState.editingBakeryId; });
    if (targetB) {
      const pausedChecked = targetB.isPaused ? 'checked' : '';
      const lineBadge = targetB.lineUserId ? '✓ LINE 已綁定' : 'LINE 未綁定';

      panelHtml =
        '<div class="studio-card p-6 sm:p-8 fade-in space-y-5">' +
          '<div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5E5E5]">' +
            '<div class="flex items-center gap-2.5">' +
              '<h3 class="text-lg font-bold">' + targetB.brandName + '</h3>' +
              '<span class="text-xs font-mono px-2.5 py-0.5 rounded-full studio-surface text-[#666666]">' + targetB.id + '</span>' +
              '<span class="text-xs text-[#8E8E93]">' + lineBadge + '</span>' +
            '</div>' +
            '<button type="button" onclick="copyPartnerOnboardingGuide(\'' + targetB.id + '\', \'' + targetB.brandName + '\')" class="btn-studio-outline !h-8 !px-3.5 !text-xs">複製開通指引</button>' +
          '</div>' +

          '<form onsubmit="handleEditBakerySubmit(event)" class="space-y-4">' +
            '<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">' +
              '<div><label class="block text-xs font-medium text-[#111111] mb-1.5">品牌名稱</label><input id="edit-b-name" type="text" required value="' + targetB.brandName + '" class="studio-input"></div>' +
              '<div><label class="block text-xs font-medium text-[#111111] mb-1.5">簡介／地區</label><input id="edit-b-sub" type="text" value="' + (targetB.subtitle || '') + '" class="studio-input"></div>' +
            '</div>' +

            '<div class="grid grid-cols-2 gap-4">' +
              '<div><label class="block text-xs font-medium text-[#111111] mb-1.5">提前截單天數</label><input id="edit-b-cutoff" type="number" min="1" max="14" required value="' + targetB.cutoffDays + '" class="studio-input"></div>' +
              '<div><label class="block text-xs font-medium text-[#111111] mb-1.5">重設密碼（留空不改）</label><input id="edit-b-pass" type="text" placeholder="輸入新密碼" class="studio-input font-mono"></div>' +
            '</div>' +

            '<div class="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E5E5E5]">' +
              '<div><label class="block text-xs font-medium text-[#111111] mb-1.5">銀行代碼</label><input id="edit-b-bcode" type="text" value="' + (targetB.bankCode || '') + '" class="studio-input font-mono"></div>' +
              '<div><label class="block text-xs font-medium text-[#111111] mb-1.5">銀行名稱</label><input id="edit-b-bname" type="text" value="' + (targetB.bankName || '') + '" class="studio-input"></div>' +
            '</div>' +

            '<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">' +
              '<div><label class="block text-xs font-medium text-[#111111] mb-1.5">戶名</label><input id="edit-b-aname" type="text" value="' + (targetB.accountName || '') + '" class="studio-input"></div>' +
              '<div><label class="block text-xs font-medium text-[#111111] mb-1.5">匯款帳號</label><input id="edit-b-anum" type="text" value="' + (targetB.accountNumber || '') + '" class="studio-input font-mono"></div>' +
            '</div>' +

            '<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">' +
              '<div><label class="block text-xs font-medium text-[#111111] mb-1.5">Email</label><input id="edit-b-email" type="email" value="' + (targetB.notifyEmail || '') + '" class="studio-input"></div>' +
              '<div><label class="block text-xs font-medium text-[#111111] mb-1.5">匯款備註</label><input id="edit-b-note" type="text" value="' + (targetB.notifyNote || '') + '" class="studio-input"></div>' +
            '</div>' +

            '<div class="studio-surface p-3.5 flex items-center justify-between">' +
              '<span class="text-xs font-medium">暫停該店接單</span>' +
              '<label class="ios-switch"><input id="edit-b-paused" type="checkbox" ' + pausedChecked + '><span class="ios-slider"></span></label>' +
            '</div>' +

            '<div class="pt-2 flex justify-end gap-2.5">' +
              '<button type="button" onclick="toggleSelectBakeryPill(\'' + targetB.id + '\')" class="btn-studio-outline !h-11 !px-5">收合</button>' +
              '<button id="save-edit-bakery-btn" type="submit" class="btn-studio-primary">儲存</button>' +
            '</div>' +
          '</form>' +
        '</div>';
    }
  } else if (AppState.isAddingBakery) {
    panelHtml =
      '<div class="studio-card p-6 sm:p-8 fade-in">' +
        '<div class="flex items-center justify-between pb-4 mb-5 border-b border-[#E5E5E5]">' +
          '<h3 class="text-lg font-bold">新增合作店家</h3>' +
          '<button type="button" onclick="toggleAddBakeryPill()" class="text-xs text-[#8E8E93] hover:text-[#111111]">✕</button>' +
        '</div>' +
        '<form onsubmit="handleCreateBakerySubmit(event)" class="space-y-4">' +
          '<div class="grid grid-cols-1 sm:grid-cols-3 gap-4">' +
            '<div><label class="block text-xs font-medium text-[#111111] mb-1.5">帳號（英數）</label><input id="new-b-id" type="text" required pattern="[a-zA-Z0-9_-]+" class="studio-input font-mono"></div>' +
            '<div><label class="block text-xs font-medium text-[#111111] mb-1.5">密碼</label><input id="new-b-pass" type="text" required class="studio-input font-mono"></div>' +
            '<div><label class="block text-xs font-medium text-[#111111] mb-1.5">提前截單天數</label><input id="new-b-cutoff" type="number" min="1" max="14" value="2" required class="studio-input"></div>' +
          '</div>' +
          '<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">' +
            '<div><label class="block text-xs font-medium text-[#111111] mb-1.5">品牌名稱</label><input id="new-b-name" type="text" required class="studio-input"></div>' +
            '<div><label class="block text-xs font-medium text-[#111111] mb-1.5">簡介／地區（選填）</label><input id="new-b-sub" type="text" class="studio-input"></div>' +
          '</div>' +
          '<div class="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-3 border-t border-[#E5E5E5]">' +
            '<div><label class="block text-xs font-medium text-[#111111] mb-1.5">銀行代碼（選填）</label><input id="new-b-bcode" type="text" class="studio-input font-mono"></div>' +
            '<div><label class="block text-xs font-medium text-[#111111] mb-1.5">銀行名稱（選填）</label><input id="new-b-bname" type="text" class="studio-input"></div>' +
            '<div><label class="block text-xs font-medium text-[#111111] mb-1.5">戶名（選填）</label><input id="new-b-aname" type="text" class="studio-input"></div>' +
            '<div><label class="block text-xs font-medium text-[#111111] mb-1.5">匯款帳號（選填）</label><input id="new-b-anum" type="text" class="studio-input font-mono"></div>' +
          '</div>' +
          '<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">' +
            '<div><label class="block text-xs font-medium text-[#111111] mb-1.5">Email（選填）</label><input id="new-b-email" type="email" class="studio-input"></div>' +
            '<div><label class="block text-xs font-medium text-[#111111] mb-1.5">匯款備註（選填）</label><input id="new-b-note" type="text" class="studio-input"></div>' +
          '</div>' +
          '<div class="pt-2 flex justify-end gap-2.5">' +
            '<button type="button" onclick="toggleAddBakeryPill()" class="btn-studio-outline !h-11 !px-5">取消</button>' +
            '<button id="create-bakery-btn" type="submit" class="btn-studio-primary">建立</button>' +
          '</div>' +
        '</form>' +
      '</div>';
  } else if (bakeries.length === 0) {
    panelHtml = '<div class="studio-card p-10 text-center text-xs text-[#8E8E93]">點擊上方「+ 新增」膠囊建立合作店家</div>';
  } else {
    panelHtml = '<div class="studio-surface p-6 text-center text-xs text-[#8E8E93]">點選上方任一店家膠囊即可檢視或修改資料</div>';
  }

  return (
    '<div class="space-y-6">' +
      '<div class="flex flex-wrap gap-2.5">' +
        pillsHtml +
      '</div>' +
      panelHtml +
    '</div>'
  );
}

async function handleCreateBakerySubmit(e) {
  e.preventDefault();
  const btn = document.getElementById('create-bakery-btn');
  btn.disabled = true;
  btn.textContent = '建立中...';

  const payload = {
    id: document.getElementById('new-b-id').value.trim(),
    password: document.getElementById('new-b-pass').value.trim(),
    cutoffDays: Number(document.getElementById('new-b-cutoff').value) || 2,
    brandName: document.getElementById('new-b-name').value.trim(),
    subtitle: document.getElementById('new-b-sub').value.trim(),
    bankCode: document.getElementById('new-b-bcode').value.trim(),
    bankName: document.getElementById('new-b-bname').value.trim(),
    accountName: document.getElementById('new-b-aname').value.trim(),
    accountNumber: document.getElementById('new-b-anum').value.trim(),
    notifyEmail: document.getElementById('new-b-email').value.trim(),
    notifyNote: document.getElementById('new-b-note').value.trim()
  };

  try {
    const res = await callBackendApi('createPartnerBakery', { bakeryData: payload });
    btn.disabled = false;
    btn.textContent = '建立';
    if (!res || !res.success) {
      showToast('建立失敗', (res && res.message) || '建立失敗', false);
      return;
    }
    AppState.isAddingBakery = false;
    showToast('已建立', res.message);
    AppState.bistroSubTab = 'partners';
    loadPartnerData();
  } catch (err) {
    btn.disabled = false;
    btn.textContent = '建立';
    showToast('系統錯誤', err.message, false);
  }
}

async function handleEditBakerySubmit(e) {
  e.preventDefault();
  const btn = document.getElementById('save-edit-bakery-btn');
  btn.disabled = true;
  btn.textContent = '儲存中...';

  const payload = {
    brandName: document.getElementById('edit-b-name').value.trim(),
    subtitle: document.getElementById('edit-b-sub').value.trim(),
    cutoffDays: Number(document.getElementById('edit-b-cutoff').value) || 2,
    newPassword: document.getElementById('edit-b-pass').value.trim(),
    bankCode: document.getElementById('edit-b-bcode').value.trim(),
    bankName: document.getElementById('edit-b-bname').value.trim(),
    accountName: document.getElementById('edit-b-aname').value.trim(),
    accountNumber: document.getElementById('edit-b-anum').value.trim(),
    notifyEmail: document.getElementById('edit-b-email').value.trim(),
    notifyNote: document.getElementById('edit-b-note').value.trim(),
    isPaused: document.getElementById('edit-b-paused').checked
  };

  try {
    const res = await callBackendApi('updatePartnerBakeryByAdmin', {
      bakeryId: AppState.editingBakeryId,
      bakeryData: payload
    });
    btn.disabled = false;
    btn.textContent = '儲存';
    if (!res || !res.success) {
      showToast('儲存失敗', (res && res.message) || '更新失敗', false);
      return;
    }
    AppState.editingBakeryId = null;
    showToast('已更新', '');
    loadPartnerData();
  } catch (err) {
    btn.disabled = false;
    btn.textContent = '儲存';
    showToast('系統錯誤', err.message, false);
  }
}

function copyPartnerOnboardingGuide(bakeryId, brandName) {
  const guideText =
    '【Feels studio. × ' + brandName + '】\n' +
    '網址：' + window.location.origin + window.location.pathname + '\n' +
    '帳號：' + bakeryId + '\n' +
    'LINE 綁定：加入 @feels_stu 並傳送「綁定:' + bakeryId + '」';
  copyText(guideText, '指引');
}

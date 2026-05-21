// ========== إعدادات API ==========
const API_URL = 'https://api.sheetbest.com/sheets/e1d1c7a0-d7e9-4e94-b7ab-66b1fc7da27e';
const SHEETS = {
    users: 'Users',
    rentals: 'Rentals',
    withdrawals: 'Withdrawals',
    settings: 'Settings',
    referrals: 'Referrals'
};

// ========== متغيرات عامة ==========
let currentUser = null;
let selectedAmount = 50;
let rentalInterval = null;
let currentRentalId = null;
let pendingConfirmCallback = null;

// ========== دوال مساعدة ==========
function normalizePhone(phone) {
    let cleaned = phone.toString().replace(/[^0-9]/g, '');
    if (cleaned.startsWith('0')) cleaned = cleaned.substring(1);
    return cleaned;
}

function formatNumber(num) {
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('ar-EG', { year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function showMessage(msg, type) {
    const existingMsg = document.querySelector('.message');
    if (existingMsg) existingMsg.remove();
    
    const msgDiv = document.createElement('div');
    msgDiv.className = `message ${type}`;
    msgDiv.innerHTML = `<i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}"></i> ${msg}`;
    document.body.appendChild(msgDiv);
    
    setTimeout(() => {
        msgDiv.remove();
    }, 3000);
}

function showLoading(show) {
    const loader = document.getElementById('loadingOverlay');
    if (loader) {
        show ? loader.classList.add('show') : loader.classList.remove('show');
    }
}

function getDeviceId() {
    let id = localStorage.getItem('deviceId');
    if (!id) {
        id = 'device_' + Date.now() + '_' + Math.random().toString(36).substr(2, 10);
        localStorage.setItem('deviceId', id);
    }
    return id;
}

function togglePassword(fieldId) {
    const field = document.getElementById(fieldId);
    if (field) {
        field.type = field.type === 'password' ? 'text' : 'password';
    }
}

function showRegisterPanel() {
    document.getElementById('loginSection').style.display = 'none';
    document.getElementById('registerSection').style.display = 'block';
}

function showLoginPanel() {
    document.getElementById('registerSection').style.display = 'none';
    document.getElementById('loginSection').style.display = 'block';
}

function logout() {
    localStorage.removeItem('currentUser');
    localStorage.removeItem('deviceId');
    document.getElementById('authPage').style.display = 'block';
    document.getElementById('dashboardPage').style.display = 'none';
    document.getElementById('loginPhone').value = '';
    document.getElementById('loginPassword').value = '';
    showMessage('تم تسجيل الخروج بنجاح', 'success');
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('show');
}

function copyToClipboard(text) {
    navigator.clipboard.writeText(text);
    showMessage('تم النسخ إلى الحافظة', 'success');
}

function copyReferralCode() {
    const code = document.getElementById('myReferralCode').innerText;
    copyToClipboard(code);
}

function copyRentalCode() {
    const code = document.getElementById('rentalCodeDisplay').innerText;
    copyToClipboard(code);
}

function showNotifications() {
    document.getElementById('notificationModal').classList.add('show');
    loadNotifications();
}

function showSupport() {
    document.getElementById('supportModal').classList.add('show');
}

function showFAQ() {
    const faqSection = document.getElementById('faqSection');
    if (faqSection.style.display === 'none') {
        faqSection.style.display = 'block';
        document.querySelectorAll('.faq-question').forEach(q => {
            q.onclick = function() {
                this.nextElementSibling.classList.toggle('show');
            };
        });
    } else {
        faqSection.style.display = 'none';
    }
}

function showConfirm(message, callback) {
    pendingConfirmCallback = callback;
    document.getElementById('confirmMessage').innerText = message;
    document.getElementById('confirmModal').classList.add('show');
}

function confirmAction(result) {
    document.getElementById('confirmModal').classList.remove('show');
    if (pendingConfirmCallback && result) {
        pendingConfirmCallback();
    }
    pendingConfirmCallback = null;
}

// ========== دوال API ==========
async function fetchFromSheet(sheetName) {
    try {
        const response = await fetch(`${API_URL}/tabs/${sheetName}`);
        if (!response.ok) return [];
        return await response.json();
    } catch (error) {
        console.error(`Error fetching ${sheetName}:`, error);
        return [];
    }
}

async function addToSheet(sheetName, data) {
    try {
        const response = await fetch(`${API_URL}/tabs/${sheetName}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify([data])
        });
        return await response.json();
    } catch (error) {
        console.error(`Error adding to ${sheetName}:`, error);
        throw error;
    }
}

async function updateSheet(sheetName, id, updates) {
    try {
        const response = await fetch(`${API_URL}/tabs/${sheetName}/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updates)
        });
        return await response.json();
    } catch (error) {
        console.error(`Error updating ${sheetName}:`, error);
        throw error;
    }
}

async function updateUser(userId, updates) {
    return updateSheet(SHEETS.users, userId, updates);
}

// ========== تسجيل الدخول ==========
async function login() {
    const phone = document.getElementById('loginPhone').value.trim();
    const password = document.getElementById('loginPassword').value;
    
    if (!phone || !password) {
        showMessage('❌ يرجى إدخال رقم الهاتف وكلمة المرور', 'error');
        return;
    }
    
    showLoading(true);
    
    try {
        const users = await fetchFromSheet(SHEETS.users);
        const normalizedPhone = normalizePhone(phone);
        const user = users.find(u => normalizePhone(u.phone) === normalizedPhone);
        
        if (!user) {
            showMessage('❌ هذا الرقم غير مسجل. يرجى إنشاء حساب أولاً', 'error');
            showLoading(false);
            return;
        }
        
        if (user.password !== password) {
            showMessage('❌ كلمة المرور غير صحيحة', 'error');
            showLoading(false);
            return;
        }
        
        if (user.isBanned === 'TRUE' || user.isBanned === true) {
            showMessage('🚫 هذا الحساب محظور. يرجى التواصل مع الدعم الفني', 'error');
            showLoading(false);
            return;
        }
        
        await updateUser(user.id, { deviceId: getDeviceId() });
        
        currentUser = {
            id: user.id,
            phone: user.phone,
            balance: parseFloat(user.balance) || 0,
            referrerCode: user.referrerCode
        };
        
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
        
        showMessage('✅ تم تسجيل الدخول بنجاح!', 'success');
        
        setTimeout(() => {
            document.getElementById('authPage').style.display = 'none';
            document.getElementById('dashboardPage').style.display = 'block';
            loadDashboard();
            startRealtimeUpdates();
        }, 1000);
        
    } catch (error) {
        console.error(error);
        showMessage('❌ حدث خطأ. يرجى التحقق من الاتصال بالإنترنت', 'error');
    }
    
    showLoading(false);
}

// ========== إنشاء حساب ==========
async function register() {
    const phone = document.getElementById('regPhone').value.trim();
    const password = document.getElementById('regPassword').value;
    const confirm = document.getElementById('confirmPassword').value;
    const referralCode = document.getElementById('referralInput').value.trim();
    
    if (!phone || !password || !confirm) {
        showMessage('❌ يرجى إدخال جميع البيانات المطلوبة', 'error');
        return;
    }
    
    if (password !== confirm) {
        showMessage('❌ كلمة المرور وتأكيدها غير متطابقين', 'error');
        return;
    }
    
    if (password.length < 4) {
        showMessage('❌ كلمة المرور يجب أن تكون 4 أحرف على الأقل', 'error');
        return;
    }
    
    if (!phone.startsWith('01') || phone.length !== 11) {
        showMessage('❌ يرجى إدخال رقم هاتف مصري صحيح (يبدأ بـ 01)', 'error');
        return;
    }
    
    showLoading(true);
    
    try {
        const users = await fetchFromSheet(SHEETS.users);
        const normalizedPhone = normalizePhone(phone);
        const existingUser = users.find(u => normalizePhone(u.phone) === normalizedPhone);
        
        if (existingUser) {
            showMessage('⚠️ هذا الرقم مسجل بالفعل. يرجى تسجيل الدخول', 'error');
            showLoading(false);
            return;
        }
        
        const newId = Date.now().toString();
        const newReferrerCode = Math.random().toString(36).substring(2, 8).toUpperCase();
        
        const newUser = {
            id: newId,
            phone: normalizedPhone,
            password: password,
            deviceId: getDeviceId(),
            balance: '50',
            isBanned: 'FALSE',
            referrerCode: newReferrerCode,
            referredBy: referralCode || '',
            createdAt: new Date().toISOString()
        };
        
        await addToSheet(SHEETS.users, newUser);
        
        if (referralCode) {
            const referrer = users.find(u => u.referrerCode === referralCode);
            if (referrer) {
                const newBalance = (parseFloat(referrer.balance) + 10).toString();
                await updateUser(referrer.id, { balance: newBalance });
                
                await addToSheet(SHEETS.referrals, {
                    id: Date.now().toString(),
                    referrerId: referrer.id,
                    referredId: newId,
                    earningsFromRentals: '0',
                    bonus10Received: 'TRUE',
                    createdAt: new Date().toISOString()
                });
                
                addNotification(referrer.id, `🎉 تم تسجيل مستخدم جديد بكود دعوتك! حصلت على 10 جنيه`);
            }
        }
        
        showMessage('✅ تم إنشاء الحساب بنجاح! تم إضافة 50 جنيه هدية الترحيب', 'success');
        
        setTimeout(() => {
            showLoginPanel();
            document.getElementById('regPhone').value = '';
            document.getElementById('regPassword').value = '';
            document.getElementById('confirmPassword').value = '';
            document.getElementById('referralInput').value = '';
        }, 2000);
        
    } catch (error) {
        console.error(error);
        showMessage('❌ حدث خطأ. يرجى المحاولة مرة أخرى', 'error');
    }
    
    showLoading(false);
}

// ========== دوال Dashboard ==========
async function loadDashboard() {
    const userStr = localStorage.getItem('currentUser');
    if (!userStr) {
        document.getElementById('authPage').style.display = 'block';
        document.getElementById('dashboardPage').style.display = 'none';
        return;
    }
    
    currentUser = JSON.parse(userStr);
    
    const users = await fetchFromSheet(SHEETS.users);
    const user = users.find(u => u.id === currentUser.id);
    if (user) {
        currentUser.balance = parseFloat(user.balance) || 0;
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
        document.getElementById('userBalance').innerText = formatNumber(currentUser.balance);
    }
    
    const settings = await fetchFromSheet(SHEETS.settings);
    const rentalPrice = settings.find(s => s.key === 'rentalPrice')?.value || '50';
    const isAvailable = settings.find(s => s.key === 'isAvailable')?.value === 'TRUE';
    
    document.getElementById('rentalPrice').innerHTML = rentalPrice;
    const rentalBtn = document.getElementById('rentalBtn');
    const rentalCard = document.getElementById('rentalCard');
    const statusEl = document.getElementById('rentalStatus');
    
    if (isAvailable) {
        statusEl.innerHTML = '<span class="status-dot available"></span> متوفر';
        statusEl.className = 'rental-status available';
        rentalBtn.disabled = false;
        rentalCard.classList.remove('disabled');
    } else {
        statusEl.innerHTML = '<span class="status-dot unavailable"></span> غير متوفر حالياً';
        statusEl.className = 'rental-status unavailable';
        rentalBtn.disabled = true;
        rentalCard.classList.add('disabled');
    }
    
    await loadRecentActivities();
}

async function loadRecentActivities() {
    const rentals = await fetchFromSheet(SHEETS.rentals);
    const withdrawals = await fetchFromSheet(SHEETS.withdrawals);
    
    const userRentals = rentals.filter(r => r.userId === currentUser.id).slice(0, 3);
    const userWithdrawals = withdrawals.filter(w => w.userId === currentUser.id).slice(0, 3);
    
    const allActivities = [
        ...userRentals.map(r => ({ type: 'rental', data: r, date: new Date(r.createdAt) })),
        ...userWithdrawals.map(w => ({ type: 'withdraw', data: w, date: new Date(w.createdAt) }))
    ];
    
    allActivities.sort((a, b) => b.date - a.date);
    const recent = allActivities.slice(0, 5);
    
    const container = document.getElementById('recentActivities');
    if (recent.length === 0) {
        container.innerHTML = '<div class="recent-placeholder">لا توجد عمليات حديثة</div>';
        return;
    }
    
    container.innerHTML = recent.map(act => {
        if (act.type === 'rental') {
            return `
                <div class="recent-item">
                    <div class="recent-icon"><i class="fas fa-exchange-alt"></i></div>
                    <div class="recent-details">
                        <div class="recent-title">عملية تأجير</div>
                        <div class="recent-date">${formatDate(act.data.createdAt)}</div>
                    </div>
                    <div class="recent-amount">-${act.data.amount} جنيه</div>
                </div>
            `;
        } else {
            return `
                <div class="recent-item">
                    <div class="recent-icon"><i class="fas fa-money-bill-wave"></i></div>
                    <div class="recent-details">
                        <div class="recent-title">طلب سحب</div>
                        <div class="recent-date">${formatDate(act.data.createdAt)}</div>
                    </div>
                    <div class="recent-amount">-${act.data.amount} جنيه</div>
                </div>
            `;
        }
    }).join('');
}

// ========== التأجير ==========
async function openRentalModal() {
    if (!currentUser) return;
    
    const settings = await fetchFromSheet(SHEETS.settings);
    const isAvailable = settings.find(s => s.key === 'isAvailable')?.value === 'TRUE';
    const rentalPrice = settings.find(s => s.key === 'rentalPrice')?.value || '50';
    
    if (!isAvailable) {
        showMessage('❌ خدمة التأجير غير متاحة حالياً', 'error');
        return;
    }
    
    document.getElementById('rentalPriceDisplay').innerText = rentalPrice;
    document.getElementById('whatsappNumber').value = '';
    document.getElementById('whatsappModal').classList.add('show');
}

async function requestRental() {
    const whatsappNumber = document.getElementById('whatsappNumber').value.trim();
    
    if (!whatsappNumber) {
        showMessage('❌ يرجى إدخال رقم واتساب', 'error');
        return;
    }
    
    if (!whatsappNumber.startsWith('01') || whatsappNumber.length !== 11) {
        showMessage('❌ يرجى إدخال رقم واتساب صحيح (مثال: 01012345678)', 'error');
        return;
    }
    
    closeModal('whatsappModal');
    showLoading(true);
    
    try {
        const settings = await fetchFromSheet(SHEETS.settings);
        const rentalPrice = settings.find(s => s.key === 'rentalPrice')?.value || '50';
        const adminCode = Math.random().toString(36).substring(2, 10).toUpperCase();
        const rentalId = Date.now().toString();
        
        await addToSheet(SHEETS.rentals, {
            id: rentalId,
            userId: currentUser.id,
            whatsappNumber: normalizePhone(whatsappNumber),
            amount: rentalPrice,
            adminCode: adminCode,
            userCode: '',
            status: 'pending',
            rentalWhatsapp: '',
            profit: '',
            createdAt: new Date().toISOString()
        });
        
        currentRentalId = rentalId;
        showLoading(false);
        showWaitingScreen();
        
    } catch (error) {
        console.error(error);
        showMessage('❌ حدث خطأ', 'error');
        showLoading(false);
    }
}

function showWaitingScreen() {
    const screen = document.getElementById('rentalLoadingScreen');
    document.getElementById('rentalCodeDisplay').innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري إرسال الكود...';
    document.getElementById('waitingText').innerHTML = 'جاري إرسال الكود...';
    screen.style.display = 'flex';
    
    if (rentalInterval) clearInterval(rentalInterval);
    
    rentalInterval = setInterval(async () => {
        const rentals = await fetchFromSheet(SHEETS.rentals);
        const rental = rentals.find(r => r.id === currentRentalId);
        
        if (rental) {
            // عرض الكود عندما يضعه الأدمن
            if (rental.userCode && rental.userCode !== '') {
                document.getElementById('rentalCodeDisplay').innerText = rental.userCode;
                document.getElementById('waitingText').innerHTML = '🔑 كود التأجير الخاص بك:';
                document.getElementById('progressText').innerHTML = '✅ تم استلام الكود! جاري تجهيز التأجير...';
            }
            
            // حالة جاري إرسال الرسائل
            if (rental.status === 'active') {
                document.getElementById('progressText').innerHTML = '<strong>📨 جاري إرسال الرسائل...</strong><br>الرجاء الانتظار';
                document.getElementById('progressFill').style.width = '75%';
                document.getElementById('rentalCodeDisplay').innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الإرسال...';
                document.getElementById('waitingText').innerHTML = '📨 حالة العملية:';
            }
            
            // اكتمال العملية
            if (rental.status === 'completed') {
                clearInterval(rentalInterval);
                rentalInterval = null;
                screen.style.display = 'none';
                showMessage(`✅ تمت العملية بنجاح!`, 'success');
                await loadDashboard();
                addNotification(currentUser.id, `✅ اكتملت عملية التأجير`);
            }
        }
        
        // تحديث شريط التحميل
        const fill = document.getElementById('progressFill');
        if (fill) {
            let width = parseInt(fill.style.width) || 0;
            width = (width + 2) % 100;
            fill.style.width = width + '%';
        }
    }, 500);
}

async function cancelRental() {
    if (rentalInterval) {
        clearInterval(rentalInterval);
        rentalInterval = null;
    }
    
    document.getElementById('rentalLoadingScreen').style.display = 'none';
    
    const rentals = await fetchFromSheet(SHEETS.rentals);
    const rental = rentals.find(r => r.id === currentRentalId);
    if (rental && rental.status === 'pending') {
        await updateSheet(SHEETS.rentals, rental.id, { status: 'cancelled' });
        showMessage('✅ تم إلغاء الطلب', 'success');
    }
}

// ========== دوال السحب ==========
function openWithdrawModal() {
    document.getElementById('withdrawModal').classList.add('show');
    selectedAmount = 50;
    updateAmountDisplay();
    document.querySelectorAll('.amount').forEach(btn => {
        if (btn.innerText == '50') {
            btn.classList.add('selected');
        } else {
            btn.classList.remove('selected');
        }
    });
}

function updateAmountDisplay() {
    document.getElementById('selectedAmountDisplay').innerText = selectedAmount;
    document.getElementById('totalAmountDisplay').innerText = selectedAmount + 10;
}

function setAmount(amount) {
    selectedAmount = amount;
    updateAmountDisplay();
    document.querySelectorAll('.amount').forEach(btn => {
        if (parseInt(btn.innerText) === amount) {
            btn.classList.add('selected');
        } else {
            btn.classList.remove('selected');
        }
    });
}

async function submitWithdraw() {
    const walletNumber = document.getElementById('walletNumber').value.trim();
    const finalAmount = selectedAmount + 10;
    
    if (!walletNumber) {
        showMessage('❌ يرجى إدخال رقم المحفظة', 'error');
        return;
    }
    
    if (currentUser.balance < finalAmount) {
        showMessage('❌ رصيدك غير كافٍ لعملية السحب', 'error');
        return;
    }
    
    showConfirm(`هل أنت متأكد من سحب مبلغ ${finalAmount} جنيه؟`, async () => {
        await processWithdraw(walletNumber, finalAmount);
    });
}

async function processWithdraw(walletNumber, finalAmount) {
    showLoading(true);
    
    try {
        const newBalance = currentUser.balance - finalAmount;
        await updateUser(currentUser.id, { balance: newBalance.toString() });
        currentUser.balance = newBalance;
        document.getElementById('userBalance').innerText = formatNumber(currentUser.balance);
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
        
        await addToSheet(SHEETS.withdrawals, {
            id: Date.now().toString(),
            userId: currentUser.id,
            amount: finalAmount.toString(),
            walletNumber: walletNumber,
            status: 'pending',
            createdAt: new Date().toISOString()
        });
        
        closeModal('withdrawModal');
        document.getElementById('walletNumber').value = '';
        showMessage('✅ تم إرسال طلب السحب بنجاح! سيتم مراجعته خلال 24 ساعة', 'success');
        addNotification(currentUser.id, `💰 تم إرسال طلب سحب بقيمة ${finalAmount} جنيه`);
        await loadRecentActivities();
        
    } catch (error) {
        console.error(error);
        showMessage('❌ حدث خطأ في طلب السحب', 'error');
    }
    
    showLoading(false);
}

// ========== دوال السجلات ==========
async function showHistory() {
    document.getElementById('historyModal').classList.add('show');
    await loadRentals();
    await loadWithdrawals();
}

async function loadRentals() {
    const rentals = await fetchFromSheet(SHEETS.rentals);
    const userRentals = rentals.filter(r => r.userId === currentUser.id).reverse();
    
    const container = document.getElementById('rentalsList');
    if (userRentals.length === 0) {
        container.innerHTML = '<div class="history-item">📭 لا توجد عمليات تأجير سابقة</div>';
        return;
    }
    
    container.innerHTML = userRentals.map(r => `
        <div class="history-item">
            <div><i class="fas fa-phone"></i> رقم الطلب: ${r.whatsappNumber}</div>
            <div><i class="fas fa-money-bill-wave"></i> المبلغ: ${r.amount} جنيه</div>
            <div><i class="fas fa-calendar"></i> التاريخ: ${formatDate(r.createdAt)}</div>
            <div class="status ${r.status === 'completed' ? 'success' : r.status === 'cancelled' ? 'failed' : 'pending'}">
                ${r.status === 'completed' ? '✅ اكتملت' : r.status === 'cancelled' ? '❌ ملغية' : '⏳ قيد التنفيذ'}
            </div>
        </div>
    `).join('');
}

async function loadWithdrawals() {
    const withdrawals = await fetchFromSheet(SHEETS.withdrawals);
    const userWithdrawals = withdrawals.filter(w => w.userId === currentUser.id).reverse();
    
    const container = document.getElementById('withdrawalsList');
    if (userWithdrawals.length === 0) {
        container.innerHTML = '<div class="history-item">📭 لا توجد طلبات سحب سابقة</div>';
        return;
    }
    
    container.innerHTML = userWithdrawals.map(w => `
        <div class="history-item">
            <div><i class="fas fa-money-bill-wave"></i> المبلغ: ${w.amount} جنيه</div>
            <div><i class="fas fa-qrcode"></i> المحفظة: ${w.walletNumber}</div>
            <div><i class="fas fa-calendar"></i> التاريخ: ${formatDate(w.createdAt)}</div>
            <div class="status ${w.status === 'completed' ? 'success' : w.status === 'rejected' ? 'failed' : 'pending'}">
                ${w.status === 'completed' ? '✅ تم السحب' : w.status === 'rejected' ? '❌ مرفوض' : '⏳ قيد المراجعة'}
            </div>
        </div>
    `).join('');
}

function showTab(tab) {
    if (tab === 'rentals') {
        document.getElementById('rentalsList').style.display = 'block';
        document.getElementById('withdrawalsList').style.display = 'none';
        document.querySelectorAll('.tab')[0].classList.add('active');
        document.querySelectorAll('.tab')[1].classList.remove('active');
    } else {
        document.getElementById('rentalsList').style.display = 'none';
        document.getElementById('withdrawalsList').style.display = 'block';
        document.querySelectorAll('.tab')[1].classList.add('active');
        document.querySelectorAll('.tab')[0].classList.remove('active');
    }
}

// ========== دوال الدعوات ==========
async function showReferrals() {
    const users = await fetchFromSheet(SHEETS.users);
    const referrals = await fetchFromSheet(SHEETS.referrals);
    
    const myCode = currentUser.referrerCode;
    const myReferrals = referrals.filter(r => r.referrerId === currentUser.id);
    
    let referredUsers = [];
    let totalEarnings = 0;
    
    for (const ref of myReferrals) {
        const referred = users.find(u => u.id === ref.referredId);
        if (referred) {
            referredUsers.push({
                phone: referred.phone,
                createdAt: referred.createdAt,
                earnings: ref.earningsFromRentals || '0'
            });
        }
        totalEarnings += parseFloat(ref.earningsFromRentals || 0);
    }
    
    document.getElementById('myReferralCode').innerText = myCode;
    document.getElementById('referralCount').innerText = referredUsers.length;
    document.getElementById('referralEarnings').innerText = formatNumber(totalEarnings);
    
    const container = document.getElementById('referralsList');
    if (referredUsers.length === 0) {
        container.innerHTML = '<div class="referral-item">📭 لم تقم بدعوة أي أصدقاء حتى الآن</div>';
    } else {
        container.innerHTML = referredUsers.map(ref => `
            <div class="referral-item">
                <div><i class="fas fa-phone"></i> رقم الهاتف: ${ref.phone}</div>
                <div><i class="fas fa-calendar"></i> تاريخ التسجيل: ${formatDate(ref.createdAt)}</div>
                <div><i class="fas fa-chart-line"></i> أرباحك منه: ${ref.earnings} جنيه</div>
            </div>
        `).join('');
    }
    
    document.getElementById('referralModal').classList.add('show');
}

// ========== الإشعارات ==========
async function addNotification(userId, message) {
    const newNotification = {
        id: Date.now().toString(),
        userId: userId,
        message: message,
        read: 'FALSE',
        createdAt: new Date().toISOString()
    };
    await addToSheet('Notifications', newNotification);
}

async function loadNotifications() {
    const notificationsList = await fetchFromSheet('Notifications') || [];
    const userNotifications = notificationsList.filter(n => n.userId === currentUser.id).reverse();
    
    const container = document.getElementById('notificationsList');
    if (userNotifications.length === 0) {
        container.innerHTML = '<div class="notification-empty">📭 لا توجد إشعارات جديدة</div>';
        return;
    }
    
    container.innerHTML = userNotifications.slice(0, 20).map(n => `
        <div class="notification-item">
            <div class="notification-icon"><i class="fas fa-bell"></i></div>
            <div class="notification-content">
                <div class="notification-title">${n.message}</div>
                <div class="notification-time">${formatDate(n.createdAt)}</div>
            </div>
        </div>
    `).join('');
}

// ========== تحديث فوري ==========
function startRealtimeUpdates() {
    setInterval(async () => {
        if (document.getElementById('dashboardPage').style.display === 'block' && currentUser) {
            const users = await fetchFromSheet(SHEETS.users);
            const user = users.find(u => u.id === currentUser.id);
            if (user && parseFloat(user.balance) !== currentUser.balance) {
                currentUser.balance = parseFloat(user.balance);
                document.getElementById('userBalance').innerText = formatNumber(currentUser.balance);
                localStorage.setItem('currentUser', JSON.stringify(currentUser));
            }
            
            const settings = await fetchFromSheet(SHEETS.settings);
            const rentalPriceSetting = settings.find(s => s.key === 'rentalPrice');
            const isAvailableSetting = settings.find(s => s.key === 'isAvailable');
            
            if (rentalPriceSetting) {
                document.getElementById('rentalPrice').innerHTML = rentalPriceSetting.value;
            }
            
            if (isAvailableSetting) {
                const isAvailable = isAvailableSetting.value === 'TRUE';
                const rentalBtn = document.getElementById('rentalBtn');
                const statusEl = document.getElementById('rentalStatus');
                const rentalCard = document.getElementById('rentalCard');
                
                if (isAvailable) {
                    if (!rentalBtn.disabled) return;
                    statusEl.innerHTML = '<span class="status-dot available"></span> متوفر';
                    statusEl.className = 'rental-status available';
                    rentalBtn.disabled = false;
                    rentalCard.classList.remove('disabled');
                } else {
                    if (rentalBtn.disabled) return;
                    statusEl.innerHTML = '<span class="status-dot unavailable"></span> غير متوفر حالياً';
                    statusEl.className = 'rental-status unavailable';
                    rentalBtn.disabled = true;
                    rentalCard.classList.add('disabled');
                }
            }
        }
    }, 500);
}

// ========== تهيئة الصفحة ==========
document.addEventListener('DOMContentLoaded', () => {
    const savedUser = localStorage.getItem('currentUser');
    if (savedUser) {
        currentUser = JSON.parse(savedUser);
        document.getElementById('authPage').style.display = 'none';
        document.getElementById('dashboardPage').style.display = 'block';
        loadDashboard();
        startRealtimeUpdates();
    } else {
        document.getElementById('authPage').style.display = 'block';
        document.getElementById('dashboardPage').style.display = 'none';
    }
    
    window.togglePassword = togglePassword;
    window.showRegisterPanel = showRegisterPanel;
    window.showLoginPanel = showLoginPanel;
    window.login = login;
    window.register = register;
    window.logout = logout;
    window.openRentalModal = openRentalModal;
    window.requestRental = requestRental;
    window.cancelRental = cancelRental;
    window.openWithdrawModal = openWithdrawModal;
    window.closeModal = closeModal;
    window.setAmount = setAmount;
    window.submitWithdraw = submitWithdraw;
    window.showHistory = showHistory;
    window.showReferrals = showReferrals;
    window.showSupport = showSupport;
    window.showFAQ = showFAQ;
    window.showNotifications = showNotifications;
    window.showTab = showTab;
    window.copyReferralCode = copyReferralCode;
    window.copyRentalCode = copyRentalCode;
    window.confirmAction = confirmAction;
});

console.log('✅ B WTS - النظام العالمي جاهز للعمل');
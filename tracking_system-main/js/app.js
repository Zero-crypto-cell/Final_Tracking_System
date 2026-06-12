// Storage key for localStorage
const STORAGE_KEY = 'mheo_ceramics_data';

function createEmptyDatabase() {
    return { categories: [], companies: [], transactions: [], selectedCategoryId: null };
}

function normalizeDatabase(value) {
    if (!value || typeof value !== 'object') {
        return createEmptyDatabase();
    }

    return {
        categories: Array.isArray(value.categories) ? value.categories : [],
        companies: Array.isArray(value.companies) ? value.companies : [],
        transactions: Array.isArray(value.transactions) ? value.transactions : [],
        selectedCategoryId: typeof value.selectedCategoryId === 'string' ? value.selectedCategoryId : null
    };
}

function loadDatabase() {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        return stored ? normalizeDatabase(JSON.parse(stored)) : createEmptyDatabase();
    } catch (e) {
        console.error('Error loading database:', e);
        return createEmptyDatabase();
    }
}

function saveDatabase(database) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(database));
        return true;
    } catch (e) {
        console.error('Error saving database:', e);
        return false;
    }
}

let state = createEmptyDatabase();
let currentCategoryId = null;
let sortColumn = { company: null, direction: 'asc' };

function loadData() {
    state = loadDatabase();
    currentCategoryId = state.selectedCategoryId || null;
    renderMenu();
    if (currentCategoryId) {
        const categoryExists = state.categories.some(cat => cat.id === currentCategoryId);
        if (categoryExists) selectCategory(currentCategoryId);
        else currentCategoryId = null;
    }
}

// Save data to localStorage
function saveData() {
    state.selectedCategoryId = currentCategoryId;
    if (saveDatabase(state)) {
        showWarning('✓ Data saved successfully (offline)');
    } else {
        showWarning('⚠️ Error saving data');
    }
}

function showWarning(message) {
    const banner = document.getElementById('warningBanner');
    const isError = message.includes('⚠️');
    const isSuccess = message.includes('✓');
    
    banner.classList.remove('bg-emerald-50', 'border-emerald-200', 'text-emerald-900', 'bg-red-50', 'border-red-200', 'text-red-900');
    if (isSuccess) {
        banner.classList.add('bg-emerald-50', 'border-emerald-200', 'text-emerald-900');
    } else if (isError) {
        banner.classList.add('bg-red-50', 'border-red-200', 'text-red-900');
    }
    
    banner.innerHTML = message;
    banner.classList.remove('hidden');
    setTimeout(() => banner.classList.add('hidden'), 4000);
}

function renderMenu() {
    const menu = document.getElementById('menuList');
    const count = document.getElementById('placesCount');
    menu.innerHTML = state.categories.map(cat => `
        <li class="group rounded-2xl border border-slate-700 bg-slate-800/50 px-4 py-3 sidebar-item-hover ${currentCategoryId === cat.id ? 'ring-2 ring-indigo-500/50 bg-slate-800' : ''}">
            <div class="flex items-center justify-between gap-3">
                <button onclick="selectCategory('${cat.id}')" class="text-left text-sm font-medium text-slate-200 hover:text-white flex-1 transition">${cat.name}</button>
                <button onclick="deleteCategory('${cat.id}')" class="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-700 hover:text-red-400 opacity-0 group-hover:opacity-100">✕</button>
            </div>
        </li>
    `).join('');
    count.textContent = `${state.categories.length} item${state.categories.length === 1 ? '' : 's'}`;
}

function addCategory() {
    const input = document.getElementById('newPlaceInput');
    const name = input.value.trim();
    if (!name) {
        showWarning('⚠️ Please enter a place name.');
        return;
    }
    if (state.categories.some(c => c.name.toLowerCase() === name.toLowerCase())) {
        showWarning('⚠️ A place with this name already exists.');
        return;
    }
    const id = 'cat_' + Date.now();
    state.categories.push({ id, name });
    input.value = '';
    saveData();
    selectCategory(id);
    showWarning('✓ Place added successfully.');
}

function deleteCategory(id) {
    if (!confirm('Delete this place and all contained companies and transactions?')) return;
    const place = state.categories.find(c => c.id === id);
    state.categories = state.categories.filter(cat => cat.id !== id);
    state.companies = state.companies.filter(company => company.categoryId !== id);
    state.transactions = state.transactions.filter(tx => tx.categoryId !== id);
    if (currentCategoryId === id) {
        currentCategoryId = null;
        document.getElementById('currentPlaceTitle').innerText = 'Select a place from the sidebar';
        document.getElementById('currentPlaceSubtitle').innerText = 'Choose a place to register companies and manage transactions.';
        document.getElementById('companyPanel').classList.add('hidden');
        document.getElementById('noSelectionMessage').classList.remove('hidden');
        document.getElementById('companyForm').classList.add('hidden');
    }
    saveData();
    renderMenu();
    showWarning(`✓ Place "${place.name}" deleted.`);
}

function selectCategory(id) {
    currentCategoryId = id;
    const selected = state.categories.find(cat => cat.id === id);
    document.getElementById('currentPlaceTitle').innerText = selected.name;
    document.getElementById('currentPlaceSubtitle').innerText = 'Register companies and add transaction records below.';
    document.getElementById('companyPanel').classList.remove('hidden');
    document.getElementById('noSelectionMessage').classList.add('hidden');
    document.getElementById('companyForm').classList.remove('hidden');
    renderMenu();
    renderCompanies();
}

function getCompanies() {
    return state.companies.filter(company => company.categoryId === currentCategoryId);
}

function getSortedTransactions(companyId) {
    const transactions = state.transactions.filter(tx => tx.companyId === companyId);
    if (!sortColumn.company) return transactions;
    const key = sortColumn.company === 'date' ? 'date' : sortColumn.company === 'amount' ? 'amount' : sortColumn.company;
    return [...transactions].sort((a, b) => {
        let aVal = a[key];
        let bVal = b[key];
        if (key === 'amount') { aVal = parseFloat(aVal); bVal = parseFloat(bVal); }
        if (aVal < bVal) return sortColumn.direction === 'asc' ? -1 : 1;
        if (aVal > bVal) return sortColumn.direction === 'asc' ? 1 : -1;
        return 0;
    });
}

function toggleSort(column) {
    if (sortColumn.company === column) {
        sortColumn.direction = sortColumn.direction === 'asc' ? 'desc' : 'asc';
    } else {
        sortColumn.company = column;
        sortColumn.direction = 'asc';
    }
    renderCompanies();
}

function renderCompanies() {
    const panel = document.getElementById('companyPanel');
    const companies = getCompanies();
    if (!companies.length) {
        panel.innerHTML = `
            <div class="empty-state premium-shadow p-16 text-center space-y-3">
                <div class="flex justify-center mb-4">
                    <div class="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center text-2xl opacity-40">🏢</div>
                </div>
                <p class="text-lg font-semibold text-slate-700">No companies yet.</p>
                <p class="text-sm text-slate-500 max-w-sm mx-auto">Use the form above to add companies for this place.</p>
            </div>
        `;
        return;
    }
    panel.innerHTML = companies.map(company => renderCompanyCard(company)).join('');
}

function renderCompanyCard(company) {
    const transactions = getSortedTransactions(company.id);
    const arrowClass = (col) => sortColumn.company === col ? (sortColumn.direction === 'asc' ? ' ↑' : ' ↓') : '';
    const rows = transactions.length ? transactions.map(tx => `
        <tr class="table-hover-row">
            <td class="px-4 py-3 font-medium text-slate-700">${tx.tracking}</td>
            <td class="px-4 py-3 text-slate-600 text-sm">${tx.date}</td>
            <td class="px-4 py-3 text-slate-700 font-medium">$${parseFloat(tx.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
            <td class="px-4 py-3 text-slate-600 text-sm">${tx.dueDate}</td>
            <td class="px-4 py-3 text-right space-x-3">
                <button onclick="openModal('${company.id}', '${tx.id}')" class="text-indigo-600 hover:text-indigo-700 text-xs font-semibold transition">Edit</button>
                <button onclick="deleteTransaction('${tx.id}')" class="text-red-600 hover:text-red-700 text-xs font-semibold transition">Delete</button>
            </td>
        </tr>
    `).join('') : `
        <tr><td colspan="5" class="px-4 py-8 text-center text-slate-400 text-sm">No transactions yet for this company.</td></tr>
    `;
    return `
        <article class="company-card p-7 space-y-6">
            <div class="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
                <div class="flex-1">
                    <div class="flex items-center gap-3">
                        <h3 class="text-xl font-semibold text-slate-950">${company.name}</h3>
                        <span class="px-3 py-1 bg-indigo-50 text-indigo-700 text-xs font-semibold rounded-full">${transactions.length}</span>
                    </div>
                    <p class="mt-2 text-sm text-slate-500">Transaction record${transactions.length === 1 ? '' : 's'}</p>
                </div>
                <div class="flex gap-2">
                    <button onclick="openModal('${company.id}')" class="btn-primary rounded-2xl px-5 py-3 text-sm font-semibold text-white shadow-md">+ Add Transaction</button>
                    <button onclick="deleteCompany('${company.id}')" class="btn-secondary rounded-2xl border px-4 py-3 text-sm font-semibold transition">✕</button>
                </div>
            </div>

            <div class="overflow-x-auto -mx-7">
                <table class="w-full text-left text-sm">
                    <thead class="bg-slate-50 text-slate-600 uppercase text-[0.7rem] tracking-[0.25em] border-t border-b border-slate-200">
                        <tr>
                            <th class="px-4 py-4 font-semibold cursor-pointer hover:text-slate-900 transition" onclick="toggleSort('tracking')">Tracking # ${arrowClass('tracking')}</th>
                            <th class="px-4 py-4 font-semibold cursor-pointer hover:text-slate-900 transition" onclick="toggleSort('date')">Registered Date ${arrowClass('date')}</th>
                            <th class="px-4 py-4 font-semibold cursor-pointer hover:text-slate-900 transition" onclick="toggleSort('amount')">Amount ${arrowClass('amount')}</th>
                            <th class="px-4 py-4 font-semibold">Due Date</th>
                            <th class="px-4 py-4 font-semibold text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 text-slate-700">
                        ${rows}
                    </tbody>
                </table>
            </div>
        </article>
    `;
}

function addCompany(event) {
    event.preventDefault();
    const input = document.getElementById('newCompanyInput');
    const name = input.value.trim();
    if (!name) {
        showWarning('⚠️ Please enter a company name.');
        return;
    }
    if (!currentCategoryId) {
        showWarning('⚠️ No place selected. Please select a place first.');
        return;
    }
    const existing = state.companies.find(c => c.categoryId === currentCategoryId && c.name.toLowerCase() === name.toLowerCase());
    if (existing) {
        showWarning('⚠️ This company already exists in this place.');
        return;
    }
    state.companies.push({ id: 'cmp_' + Date.now(), categoryId: currentCategoryId, name });
    input.value = '';
    saveData();
    renderCompanies();
    showWarning('✓ Company added successfully.');
}

function deleteCompany(id) {
    if (!confirm('Delete this company and all associated transactions?')) return;
    const company = state.companies.find(c => c.id === id);
    if (!company) {
        showWarning('⚠️ Company not found.');
        return;
    }
    state.companies = state.companies.filter(c => c.id !== id);
    state.transactions = state.transactions.filter(tx => tx.companyId !== id);
    saveData();
    renderCompanies();
    showWarning(`✓ Company "${company.name}" deleted.`);
}

function openModal(companyId, txId = '') {
    const modal = document.getElementById('txModal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    document.getElementById('txCompanyId').value = companyId;
    document.getElementById('modalValidationError').classList.add('hidden');
    if (txId) {
        const tx = state.transactions.find(entry => entry.id === txId);
        if (!tx) {
            showWarning('⚠️ Transaction not found.');
            closeModal();
            return;
        }
        document.getElementById('txId').value = tx.id;
        document.getElementById('txTracking').value = tx.tracking;
        document.getElementById('txDate').value = tx.date;
        document.getElementById('txAmount').value = tx.amount;
        document.getElementById('txDueDate').value = tx.dueDate;
        document.getElementById('modalTitle').innerText = 'Edit Transaction';
    } else {
        document.getElementById('txForm').reset();
        document.getElementById('txId').value = '';
        document.getElementById('modalTitle').innerText = 'Add Transaction';
    }
}

function closeModal() {
    const modal = document.getElementById('txModal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
}

function saveTransaction(e) {
    e.preventDefault();
    const id = document.getElementById('txId').value;
    const companyId = document.getElementById('txCompanyId').value;
    const tracking = document.getElementById('txTracking').value.trim();
    const date = document.getElementById('txDate').value;
    const amount = document.getElementById('txAmount').value;
    const dueDate = document.getElementById('txDueDate').value;
    const errorDiv = document.getElementById('modalValidationError');

    if (!tracking || !date || !amount || !dueDate) {
        errorDiv.innerText = '⚠️ All fields are required.';
        errorDiv.classList.remove('hidden');
        return;
    }
    if (parseFloat(amount) < 0) {
        errorDiv.innerText = '⚠️ Amount cannot be negative.';
        errorDiv.classList.remove('hidden');
        return;
    }
    if (new Date(date) > new Date(dueDate)) {
        errorDiv.innerText = '⚠️ Registered Date cannot be after Due Date.';
        errorDiv.classList.remove('hidden');
        return;
    }

    if (id) {
        const index = state.transactions.findIndex(entry => entry.id === id);
        if (index === -1) {
            errorDiv.innerText = '⚠️ Transaction not found.';
            errorDiv.classList.remove('hidden');
            return;
        }
        state.transactions[index] = { ...state.transactions[index], tracking, date, amount, dueDate };
    } else {
        if (!companyId) {
            errorDiv.innerText = '⚠️ Invalid company selected.';
            errorDiv.classList.remove('hidden');
            return;
        }
        state.transactions.push({ id: 'tx_' + Date.now(), categoryId: currentCategoryId, companyId, tracking, date, amount, dueDate });
    }
    saveData();
    renderCompanies();
    closeModal();
    showWarning('✓ Transaction saved successfully.');
}

function deleteTransaction(id) {
    if (!confirm('Delete this transaction?')) return;
    const transaction = state.transactions.find(tx => tx.id === id);
    if (!transaction) {
        showWarning('⚠️ Transaction not found.');
        return;
    }
    state.transactions = state.transactions.filter(tx => tx.id !== id);
    saveData();
    renderCompanies();
    showWarning('✓ Transaction deleted.');
}

function downloadData() {
    const dataStr = JSON.stringify(state, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mheo-ceramics-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showWarning('✓ Data exported as JSON.');
}

function downloadCSV() {
    let csv = 'Place,Company,Tracking Number,Registered Date,Amount,Due Date\n';
    state.categories.forEach(place => {
        const companies = state.companies.filter(c => c.categoryId === place.id);
        companies.forEach(company => {
            const transactions = state.transactions.filter(t => t.companyId === company.id);
            transactions.forEach(tx => {
                csv += `"${place.name}","${company.name}","${tx.tracking}","${tx.date}","${tx.amount}","${tx.dueDate}"\n`;
            });
        });
    });
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mheo-ceramics-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showWarning('✓ Data exported as CSV.');
}

window.onload = loadData;

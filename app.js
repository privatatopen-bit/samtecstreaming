import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged, createUserWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-auth.js";
import { getFirestore, collection, doc, getDoc, setDoc, getDocs, updateDoc, deleteDoc, query, where } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyCWcw_myzx0BTyYtHHSaUdDEzU00Gi3JMY",
    authDomain: "samtecstreaming.firebaseapp.com",
    projectId: "samtecstreaming",
    storageBucket: "samtecstreaming.firebasestorage.app",
    messagingSenderId: "539712777278",
    appId: "1:539712777278:web:698759076bfb92f704356f",
    measurementId: "G-TS66HHL1J4"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const path = window.location.pathname;
const isIndex = path.includes('index.html') || path === '/' || path.endsWith('samtecstreaming/');
const isAdminPage = path.includes('admin.html');
const isUserPage = path.includes('user.html');

onAuthStateChanged(auth, async (user) => {
    if (user) {
        if (isIndex) {
            const userDoc = await getDoc(doc(db, "users", user.uid));
            if (userDoc.exists()) {
                const role = userDoc.data().role;
                window.location.href = role === 'admin' ? 'admin.html' : 'user.html';
            } else {
                if(user.email === 'sam@tec.com') {
                   await createAdminDoc(user);
                   window.location.href = 'admin.html';
                }
            }
        } else if (isAdminPage) {
            loadAdminDashboard();
            document.getElementById('adminBody').classList.remove('hidden');
        } else if (isUserPage) {
            loadUserDashboard(user.uid);
            document.getElementById('userBody').classList.remove('hidden');
        }
    } else {
        if (!isIndex) window.location.href = 'index.html';
    }
});

async function createAdminDoc(user) {
    await setDoc(doc(db, "users", user.uid), { nome: "Admin Sam", email: user.email, role: "admin", status: "active" });
}

const loginForm = document.getElementById('loginForm');
if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = document.getElementById('email').value;
        const pass = document.getElementById('password').value;
        const errorMsg = document.getElementById('errorMsg');
        signInWithEmailAndPassword(auth, email, pass).catch((error) => {
            errorMsg.innerText = "Erro: " + error.message; errorMsg.style.display = 'block';
        });
    });
}

const logoutBtn = document.getElementById('logoutBtn');
if (logoutBtn) {
    logoutBtn.addEventListener('click', () => { signOut(auth).then(() => window.location.href = 'index.html'); });
}

async function loadAdminDashboard() {
    const tableBody = document.getElementById('userTableBody');
    const totalEl = document.getElementById('totalUsers');
    const activeEl = document.getElementById('activeUsers');
    const expiredEl = document.getElementById('expiredUsers');
    const q = query(collection(db, "users"), where("role", "!=", "admin")); 
    const querySnapshot = await getDocs(q);
    let total = 0, active = 0, expired = 0;
    tableBody.innerHTML = '';
    querySnapshot.forEach((docSnap) => {
        const u = docSnap.data();
        const uid = docSnap.id;
        total++;
        const isExpired = new Date(u.vencimento) < new Date();
        const statusDisplay = isExpired ? 'Vencido' : 'Ativo';
        const statusClass = isExpired ? 'status-expired' : 'status-active';
        if(isExpired) expired++; else active++;
        const row = `<tr><td>${u.nome}<br><small>${u.email}</small></td><td>${u.plano}</td><td>${formatDate(u.vencimento)}</td><td class="${statusClass}">${statusDisplay}</td><td><button class="btn btn-sm btn-primary" onclick="renewUser('${uid}', '${u.vencimento}')">Renovar</button> <button class="btn btn-sm btn-danger" onclick="deleteUserFunc('${uid}')">X</button></td></tr>`;
        tableBody.innerHTML += row;
    });
    totalEl.innerText = total; activeEl.innerText = active; expiredEl.innerText = expired;
}

window.renewUser = async (uid) => {
    const today = new Date();
    const nextMonth = new Date(today.setMonth(today.getMonth() + 1));
    await updateDoc(doc(db, "users", uid), { vencimento: nextMonth.toISOString().split('T')[0], status: 'active' });
    alert('Renovado!'); loadAdminDashboard();
};

window.deleteUserFunc = async (uid) => {
    if(confirm('Tem certeza?')) { await deleteDoc(doc(db, "users", uid)); loadAdminDashboard(); }
};

const createUserForm = document.getElementById('createUserForm');
if(createUserForm) {
    createUserForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        alert("Atenção: Ao criar cliente aqui, você será deslogado para registrar o Auth.");
        try {
            const userCredential = await createUserWithEmailAndPassword(auth, document.getElementById('newEmail').value, document.getElementById('newPass').value);
            const d = new Date(); d.setDate(d.getDate() + 30);
            await setDoc(doc(db, "users", userCredential.user.uid), {
                nome: document.getElementById('newName').value, email: document.getElementById('newEmail').value, telefone: document.getElementById('newPhone').value,
                plano: document.getElementById('newPlan').value, role: 'user', status: 'active', vencimento: d.toISOString().split('T')[0], observacoes: 'Criado pelo Admin'
            });
            alert("Criado!"); window.location.reload();
        } catch (error) { alert("Erro: " + error.message); }
    });
}

async function loadUserDashboard(uid) {
    const docSnap = await getDoc(doc(db, "users", uid));
    if (docSnap.exists()) {
        const data = docSnap.data();
        const today = new Date(); const expiry = new Date(data.vencimento); const diffDays = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24)); 
        const isExpired = diffDays < 0;
        document.getElementById('userPlan').innerText = data.plano; document.getElementById('userExpiry').innerText = formatDate(data.vencimento);
        document.getElementById('daysLeft').innerText = isExpired ? 0 : diffDays;
        const statusEl = document.getElementById('userStatus');
        if (isExpired) { statusEl.innerText = "EXPIRADO"; statusEl.style.color = "var(--danger)"; document.getElementById('statusCard').style.borderLeftColor = "var(--danger)"; }
        else { statusEl.innerText = "ATIVO"; statusEl.style.color = "var(--success)"; document.getElementById('statusCard').style.borderLeftColor = "var(--success)"; }
    }
}
function formatDate(dateString) { if(!dateString) return '--'; const parts = dateString.split('-'); return `${parts[2]}/${parts[1]}/${parts[0]}`; }
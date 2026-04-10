/**
 * NOVA STATION CORE ENGINE v5.0
 * Centralized Logic & Firebase Integration
 */

// 1. CONFIGURACIÓN DE FIREBASE (Tus credenciales reales)
const firebaseConfig = {
    apiKey: "AIzaSyBQo2NM1EqzsxPqYXpFqTCFw4Prw7ApaZg",
    authDomain: "nova-station.firebaseapp.com",
    projectId: "nova-station",
    databaseURL: "https://nova-station-default-rtdb.firebaseio.com/", 
    storageBucket: "nova-station.firebasestorage.app",
    messagingSenderId: "528499971860",
    appId: "1:528499971860:web:690f3a4ab1817e5ed05401"
};

// Inicialización de servicios
firebase.initializeApp(firebaseConfig);
const db = firebase.database();
const chatRef = db.ref('nova_station_chat');
const presenceRef = db.ref('system/presence');

const NovaStation = {
    // ==========================================
    // ESTADO DEL SISTEMA Y USUARIO
    // ==========================================
user: {
    // Verificamos si ya existe una "cuenta" en el navegador
    isRegistered: localStorage.getItem('ns_registered') === 'true',
    name: localStorage.getItem('ns_user_name') || "",
    pass: localStorage.getItem('ns_user_pass') || "",
    uid: localStorage.getItem('ns_user_uid') || "NS-" + Date.now().toString(36),
    level: parseInt(localStorage.getItem('ns_user_level')) || 1,
    xp: parseInt(localStorage.getItem('ns_user_xp')) || 0,
    rank: "EXPLORADOR"
},

    config: {
        xpPerMessage: 15,
        xpToLevelUp: 100,
        maxMessages: 50
    },

    // ==========================================
    // INICIALIZACIÓN
    // ==========================================
    init() {
        this.cacheDOM();
        this.bindEvents();
        this.setupFirebase();
        this.updateUI();
        this.handleLoader();
        console.log(`Nova Station iniciada como: ${this.user.name}`);
    },

    cacheDOM() {
        this.loader = document.getElementById('loader');
        this.views = document.querySelectorAll('.view');
        this.tabs = document.querySelectorAll('.tab-item');
        this.chatInput = document.getElementById('chat-input');
        this.chatContainer = document.getElementById('chat-messages');
        this.sendBtn = document.getElementById('send-btn');
        this.statusText = document.querySelector('.brand-status');
        
        // Elementos de Perfil
        this.nickInput = document.getElementById('edit-nick');
        this.displayGreeting = document.getElementById('greeting');
        this.displayFullName = document.getElementById('full-name-display');
        this.levelDisplay = document.querySelector('.p-stat strong'); // El primero es nivel
    },

    bindEvents() {
        // Navegación
        this.tabs.forEach(tab => {
            tab.addEventListener('click', (e) => {
                const view = e.currentTarget.getAttribute('onclick').match(/'([^']+)'/)[1];
                this.switchView(view, e.currentTarget);
            });
        });

        // Chat
        this.sendBtn.addEventListener('click', () => this.handleSendMessage());
        this.chatInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleSendMessage();
        });

        // Escribiendo...
        this.chatInput.addEventListener('input', () => this.handleTyping());
    },

    // ==========================================
    // LÓGICA DE FIREBASE (TIEMPO REAL)
    // ==========================================
    setupFirebase() {
        // 1. Escuchar Chat
        chatRef.limitToLast(this.config.maxMessages).on('child_added', (snap) => {
            const data = snap.val();
            this.renderMessage(data);
        });

        // 2. Sistema de Presencia
        const userPresenceRef = db.ref(`system/presence/${this.user.uid}`);
        const connectedRef = db.ref('.info/connected');

        connectedRef.on('value', (snap) => {
            if (snap.val() === true) {
                userPresenceRef.onDisconnect().remove();
                userPresenceRef.set({
                    name: this.user.name,
                    status: 'online',
                    lastSeen: firebase.database.ServerValue.TIMESTAMP
                });
            }
        });

        // 3. Contador de Usuarios
        presenceRef.on('value', (snap) => {
            const count = snap.numChildren();
            this.statusText.innerText = `${count} USUARIOS EN ÓRBITA`;
            this.statusText.style.color = count > 0 ? "var(--accent)" : "";
        });

        // 4. Escuchar si alguien escribe
        db.ref('system/typing').on('value', (snap) => {
            const typingUser = snap.val();
            const brandTitle = document.querySelector('.brand-title');
            if (typingUser && typingUser !== this.user.name) {
                brandTitle.innerText = "ESCRIBIENDO...";
                brandTitle.style.color = "var(--accent)";
            } else {
                brandTitle.innerText = "NOVA STATION";
                brandTitle.style.color = "";
            }
        });
    },

    // ==========================================
    // LÓGICA DE USUARIO Y XP
    // ==========================================
    handleSendMessage() {
        const text = this.chatInput.value.trim();
        if (!text) return;

        // Comandos de sistema
        if (text.startsWith('/')) return this.executeCommand(text);

        const msgData = {
            uid: this.user.uid,
            user: this.user.name,
            text: text,
            level: this.user.level,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            timestamp: firebase.database.ServerValue.TIMESTAMP
        };

        chatRef.push(msgData);
        this.addXP();
        this.chatInput.value = '';
        db.ref('system/typing').remove();
    },

    addXP() {
        this.user.xp += this.config.xpPerMessage;
        
        if (this.user.xp >= this.config.xpToLevelUp) {
            this.user.level++;
            this.user.xp = 0;
            this.user.rank = this.calculateRank(this.user.level);
            alert(`¡ASCENSO! Ahora eres Nivel ${this.user.level} [${this.user.rank}]`);
        }
        this.saveUser();
        this.updateUI();
    },

    calculateRank(lvl) {
        if (lvl >= 20) return "COMANDANTE";
        if (lvl >= 10) return "PILOTO";
        if (lvl >= 5) return "CADETE";
        return "EXPLORADOR";
    },

    saveUser() {
        localStorage.setItem('ns_user_name', this.user.name);
        localStorage.setItem('ns_user_uid', this.user.uid);
        localStorage.setItem('ns_user_level', this.user.level);
        localStorage.setItem('ns_user_xp', this.user.xp);
        
        // Sincronizar nombre con presencia
        db.ref(`system/presence/${this.user.uid}/name`).set(this.user.name);
    },
updateProfile() {
    const name = document.getElementById('edit-nick').value.trim();
    const pass = document.getElementById('edit-pass')?.value.trim(); // Asegúrate de tener este input en tu HTML
    
    if (name && name.length > 3 && pass && pass.length > 3) {
        this.user.name = name;
        this.user.pass = pass;
        this.user.isRegistered = true;

        // Guardar todo en LocalStorage
        localStorage.setItem('ns_user_name', name);
        localStorage.setItem('ns_user_pass', pass);
        localStorage.setItem('ns_registered', 'true');
        localStorage.setItem('ns_user_uid', this.user.uid);

        alert("¡CUENTA CREADA! Bienvenido a la red Nova Station.");
        
        // Recargar para aplicar cambios y desbloquear el chat
        location.reload(); 
    } else {
        alert("Error: El nombre y la contraseña deben tener al menos 4 caracteres.");
    }
},

 updateUI() {
    // 1. Actualizar el Saludo (Hola, Nombre)
    const greeting = document.getElementById('greeting');
    if (greeting) {
        greeting.innerText = this.user.isRegistered ? `Hola, ${this.user.name}` : "Hola, Invitado";
    }

    // 2. Actualizar el Rango Visual (PLATINUM, EXPLORADOR, etc.)
    const rankValue = document.querySelector('.rank-value');
    if (rankValue) {
        rankValue.innerText = this.user.isRegistered ? this.user.rank.toUpperCase() : "INVITADO";
    }

    // 3. Actualizar el Rol/Subtítulo (Opcional: puedes poner el Rango y Nivel aquí)
    const userRole = document.querySelector('.user-role');
    if (userRole && this.user.isRegistered) {
        userRole.innerText = `${this.user.rank} · LVL ${this.user.level}`;
    }

    // 4. Actualizar el nombre en la tarjeta de perfil detallada (si existe)
    if (this.displayFullName) {
        this.displayFullName.innerText = this.user.name || "Usuario Nuevo";
    }

    // --- Lógica del formulario (la que ya teníamos) ---
    const formContainer = document.getElementById('profile-form-container');
    if (formContainer) {
        if (this.user.isRegistered) {
            formContainer.innerHTML = `
                <div style="background: rgba(255,255,255,0.05); padding: 15px; border-radius: 12px; text-align: center; border: 1px solid var(--accent);">
                    <p style="color: var(--accent); font-size: 0.8rem; margin-bottom: 10px;">✓ SESIÓN INICIADA</p>
                    <button onclick="NovaStation.logout()" style="background: #ff3e3e; color: white; border: none; padding: 8px 15px; border-radius: 6px; cursor: pointer;">CERRAR SESIÓN</button>
                </div>
            `;
        } else {
            formContainer.innerHTML = `
                <div class="input-field">
                    <label>NOMBRE DE USUARIO</label>
                    <input type="text" id="edit-nick" placeholder="Ej: Alonso_Pro">
                </div>
                <div class="input-field">
                    <label>CONTRASEÑA</label>
                    <input type="password" id="edit-pass" placeholder="Mínimo 4 caracteres">
                </div>
                <button class="btn-save-profile" onclick="updateProfile()">REGISTRAR CUENTA</button>
            `;
        }
    }
}
,
// Función extra para cerrar sesión (borrar cuenta local)


    renderMessage(msg) {
        const isMe = msg.uid === this.user.uid;
        const msgDiv = document.createElement('div');
        msgDiv.className = `msg-bubble ${isMe ? 'me' : 'them'}`;
        
        msgDiv.innerHTML = `
            <div class="msg-header" style="display:flex; justify-content:space-between; gap:10px; margin-bottom:4px;">
                <span style="font-size:0.6rem; font-weight:800; color:var(--accent);">
                    ${msg.user.toUpperCase()} <small style="opacity:0.5; font-weight:400;">Lvl.${msg.level}</small>
                </span>
                <span style="font-size:0.55rem; opacity:0.4;">${msg.time}</span>
            </div>
            <div class="msg-body">${msg.text}</div>
        `;

        this.chatContainer.appendChild(msgDiv);
        this.chatContainer.scrollTop = this.chatContainer.scrollHeight;
    },

  switchView(viewId, element) {
    // Si intenta entrar al CHAT pero no está registrado
    if (viewId === 'chat' && !this.user.isRegistered) {
        this.renderBlockedChat();
        // Forzamos que la pestaña activa visualmente sea la de perfil
        return; 
    }

    this.views.forEach(v => v.classList.remove('active'));
    document.getElementById(`view-${viewId}`).classList.add('active');
    
    this.tabs.forEach(t => t.classList.remove('active'));
    if(element) element.classList.add('active');
},

renderBlockedChat() {
    const chatView = document.getElementById('view-chat');
    chatView.classList.add('active'); // Mostramos la vista pero con el bloqueo
    
    chatView.innerHTML = `
        <div style="height: 70vh; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 30px; background: rgba(255,0,0,0.05); border: 1px dashed #ff3e3e; border-radius: 24px;">
            <div style="font-size: 3rem; margin-bottom: 20px;">⚠️</div>
            <h2 style="color: #ff3e3e; font-weight: 800; margin-bottom: 10px;">ACCESO DENEGADO</h2>
            <p style="color: var(--text-secondary); font-size: 0.9rem; margin-bottom: 25px;">
                Usted no posee una cuenta activa en Nova Station. Para participar en el chat global debe configurar sus credenciales.
            </p>
            <button onclick="navTo('profile', document.querySelector('.tab-item:last-child'))" 
                    style="background: #fff; color: #000; border: none; padding: 12px 25px; border-radius: 12px; font-weight: 800; cursor: pointer;">
                IR A PERFIL Y CREAR CUENTA
            </button>
        </div>
    `;
},

    handleTyping() {
        if (this.chatInput.value.length > 0) {
            db.ref('system/typing').set(this.user.name);
        } else {
            db.ref('system/typing').remove();
        }
    },

    handleLoader() {
        setTimeout(() => {
            this.loader.style.opacity = '0';
            setTimeout(() => this.loader.style.display = 'none', 600);
        }, 2000);
    },

    executeCommand(text) {
        const cmd = text.toLowerCase();
        if (cmd === '/clear') {
            if(confirm("¿Purgar registros de Nova Station?")) chatRef.remove();
        } else if (cmd === '/reboot') {
            location.reload();
        }
        this.chatInput.value = '';
    }
};
NovaStation.logout = function() {
    if(confirm("¿Seguro que quieres cerrar sesión? Perderás el acceso local.")) {
        localStorage.clear();
        location.reload();
    }
};
// Global hooks para el HTML
window.navTo = (id, el) => NovaStation.switchView(id, el);
window.updateProfile = () => NovaStation.updateProfile();
window.executeAction = function(type) {
    if (type === 'games') {
        // Redirigimos a la sección interna de juegos
        console.log("Cambiando a sección de juegos...");
        
        // Usamos navTo para cambiar la vista a 'games'
        // Si tienes una función para marcar la pestaña activa, úsala aquí
        navTo('games'); 
        
    } else if (type === 'cloud') {
        alert("📡 Sincronizando datos con Alonixz Cloud...");
        NovaStation.saveUser(); 
        
    } else {
        // El resto sigue bloqueado por falta de rango
        alert("⚠️ ACCESO RESTRINGIDO\nFALTA DE RANGO: Se requiere nivel de ADMINISTRADOR.");
    }
};
// Ignición del sistema
document.addEventListener('DOMContentLoaded', () => NovaStation.init());
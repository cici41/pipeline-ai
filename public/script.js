// Authentication State
window.authToken = localStorage.getItem('agent_auth_token') || null;

// Helper for authenticated fetch
async function authFetch(url, options = {}) {
    const headers = options.headers || {};
    if (window.authToken) {
        headers['Authorization'] = window.authToken;
    }
    
    const response = await fetch(url, { ...options, headers });
    
    if (response.status === 401) {
        window.handleLogout();
        throw new Error('Session expired. Please login again.');
    }
    
    return response;
}

const aiPlatform = {
    features: {},
    settings: {},
    chatHistory: [],
    activeModals: []
};

// Google Translate Bridge
window.changeLanguage = (langCode) => {
    const googleCombo = document.querySelector('.goog-te-combo');
    if (googleCombo) {
        googleCombo.value = langCode;
        googleCombo.dispatchEvent(new Event('change'));
    }
};

// Auto-detect and sync selector
setInterval(() => {
    const googleCombo = document.querySelector('.goog-te-combo');
    const mySelect = document.getElementById('languageSelect');
    if (googleCombo && mySelect && googleCombo.value !== mySelect.value) {
        // If Google Translate auto-detected something else, sync our UI
        if(googleCombo.value) mySelect.value = googleCombo.value;
    }
}, 1000);

// Initialize
document.addEventListener('DOMContentLoaded', () => {
   // Give Google Translate a moment to load
   setTimeout(() => {
       const lang = localStorage.getItem('google_lang_preference');
       if(lang) window.changeLanguage(lang);
   }, 2000);
});

// Save preference
window.changeLanguage = (langCode) => {
    localStorage.setItem('google_lang_preference', langCode);
    const googleCombo = document.querySelector('.goog-te-combo');
    if (googleCombo) {
        googleCombo.value = langCode;
        googleCombo.dispatchEvent(new Event('change'));
    }
};

// Global state for current agent being configured
window.selectedAgentId = 1; // Default to ID 1 (Default Agent)

window.authMode = 'login'; // 'login' or 'register'

window.toggleAuthMode = () => {
    window.authMode = window.authMode === 'login' ? 'register' : 'login';
    const title = document.getElementById('loginTitle');
    const subtitle = document.getElementById('loginSubtitle');
    const authBtn = document.getElementById('authBtn');
    const toggleText = document.getElementById('toggleText');
    const toggleBtn = document.getElementById('toggleAuthMode');
    const errorEl = document.getElementById('loginError');
    
    errorEl.style.display = 'none';
    
    if (window.authMode === 'register') {
        title.textContent = 'Create Admin Account';
        subtitle.textContent = 'Register a new administrator for your platform';
        authBtn.textContent = 'Sign Up';
        toggleText.textContent = 'Already have an account?';
        toggleBtn.textContent = 'Login';
    } else {
        title.textContent = 'Pipeline AI';
        subtitle.textContent = 'Create your AI Responsible Agent with Pipeline';
        authBtn.textContent = 'Login';
        toggleText.textContent = "Don't have an account?";
        toggleBtn.textContent = 'Sign Up';
    }
};

window.handleAuth = async () => {
    const user = document.getElementById('loginUser').value;
    const pass = document.getElementById('loginPass').value;
    const errorEl = document.getElementById('loginError');
    
    if (!user || !pass) {
        errorEl.textContent = 'Please enter both username and password';
        errorEl.style.display = 'block';
        return;
    }

    const endpoint = window.authMode === 'login' ? '/api/login' : '/api/register';

    try {
        const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: user, password: pass })
        });
        
        const data = await res.json();
        
        if (!res.ok) throw new Error(data.error || 'Authentication failed');
        
        if (window.authMode === 'register') {
            showNotification('Registration successful! Please login.', 'success');
            window.toggleAuthMode();
            return;
        }

        window.authToken = data.token;
        localStorage.setItem('agent_auth_token', data.token);
        
        document.body.classList.remove('logged-out');
        document.body.classList.add('logged-in');
        
        // Strict View Swap
        document.getElementById('loginScreen').style.display = 'none';
        document.getElementById('dashboardApp').style.display = 'block';
        
        window.updateHeaderProfile(data.username, data.avatar_url);
        
        showNotification(`Welcome back, ${data.username}!`, 'success');
        
        window.loadAgents();
        window.fetchNotifications();
    } catch (e) {
        errorEl.textContent = e.message;
        errorEl.style.display = 'block';
    }
};

window.updateHeaderProfile = (username, avatarUrl) => {
    const displayUser = document.getElementById('displayUsername');
    const headerAvatar = document.getElementById('userAvatarImg');
    
    if (displayUser) displayUser.textContent = username;
    
    if (headerAvatar) {
        if (avatarUrl) {
            headerAvatar.src = avatarUrl;
            headerAvatar.classList.add('active');
        } else {
            headerAvatar.classList.remove('active');
        }
    }
};

window.showProfileModal = () => {
    const modal = document.getElementById('userProfileModal');
    const usernameInput = document.getElementById('editProfileUsername');
    const avatarPreview = document.getElementById('modalUserAvatarPreview');
    const currentUsername = document.getElementById('displayUsername').textContent;
    const currentAvatar = document.getElementById('userAvatarImg').src;
    const currentAvatarActive = document.getElementById('userAvatarImg').classList.contains('active');
    
    usernameInput.value = currentUsername;
    avatarPreview.src = currentAvatarActive ? currentAvatar : '';
    
    if (modal) modal.classList.add('active');
};

window.closeProfileModal = () => {
    const modal = document.getElementById('userProfileModal');
    if (modal) modal.classList.remove('active');
};

window.handleAvatarUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('avatar', file);

    try {
        const res = await authFetch('/api/upload-avatar', {
            method: 'POST',
            body: formData
            // Don't set Content-Type header, let browser set it with boundary
        });
        const data = await res.json();
        if (data.url) {
            document.getElementById('modalUserAvatarPreview').src = data.url;
        }
    } catch (e) {
        console.error('Avatar upload error:', e);
        showNotification('Gagal mengunggah foto', 'error');
    }
};

window.saveUserProfile = async () => {
    const username = document.getElementById('editProfileUsername').value.trim();
    let avatar_url = document.getElementById('modalUserAvatarPreview').src;
    
    // Convert to relative path if it's a full URL from our origin
    if (avatar_url.includes(window.location.origin)) {
        avatar_url = avatar_url.replace(window.location.origin, '');
    }
    
    if (!username) return showNotification('Username tidak boleh kosong', 'error');

    try {
        const res = await authFetch('/api/profile/update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, avatar_url })
        });
        
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal memperbarui profil');
        
        window.updateHeaderProfile(username, avatar_url);
        showNotification('Profil berhasil diperbaharui!', 'success');
        window.closeProfileModal();
    } catch (e) {
        console.error('Profile update error:', e);
        showNotification(e.message, 'error');
    }
};

window.handleLogout = async () => {
    if (window.authToken) {
        await fetch('/api/logout', {
            method: 'POST',
            headers: { 'Authorization': window.authToken }
        });
    }
    window.authToken = null;
    localStorage.removeItem('agent_auth_token');
    document.body.classList.remove('logged-in');
    document.body.classList.add('logged-out');
    
    // Strict View Swap
    document.getElementById('loginScreen').style.display = 'flex';
    document.getElementById('dashboardApp').style.display = 'none';
    document.getElementById('profileDropdown').classList.remove('active');
    
    // Reset header
    window.updateHeaderProfile('Admin', null);
};

// Check auth on load
window.addEventListener('load', async () => {
    if (window.authToken) {
        document.body.classList.remove('logged-out');
        document.body.classList.add('logged-in');
        
        // Strict View Swap
        document.getElementById('loginScreen').style.display = 'none';
        document.getElementById('dashboardApp').style.display = 'block';
        
        // Sync profile
        try {
            const res = await authFetch('/api/profile');
            const data = await res.json();
            if (data.username) {
                window.updateHeaderProfile(data.username, data.avatar_url);
            }
        } catch (e) { console.error('Profile sync error:', e); }

        window.loadAgents();
        window.fetchNotifications();
    }
});

// Notification Logic
window.toggleNotifications = function() {
    const dropdown = document.getElementById('notifDropdown');
    dropdown.classList.toggle('active');
    
    // Close when clicking outside
    const closeListener = (e) => {
        if (!dropdown.contains(e.target) && e.target.id !== 'notifBtn') {
            dropdown.classList.remove('active');
            document.removeEventListener('click', closeListener);
        }
    };
    if (dropdown.classList.contains('active')) {
        setTimeout(() => document.addEventListener('click', closeListener), 10);
        window.fetchNotifications();
    }
};

window.fetchNotifications = async function() {
    try {
        const res = await authFetch('/api/approvals');
        const pending = await res.json();
        // ... (rest remains same)
        
        const badge = document.getElementById('notifBadge');
        const list = document.getElementById('notifList');
        const countText = document.getElementById('notifCountText');
        
        if (pending.length > 0) {
            badge.textContent = pending.length;
            badge.classList.add('active');
            countText.textContent = `${pending.length} New`;
            
            list.innerHTML = pending.map(item => `
                <div class="notif-item" onclick="openFeature('approval-queue'); toggleNotifications();">
                    <div class="icon">⚠️</div>
                    <div class="content">
                        <div class="title">${item.type} Request</div>
                        <div class="desc">${item.content.substring(0, 50)}...</div>
                        <div class="time">${new Date(item.created_at).toLocaleTimeString()}</div>
                    </div>
                </div>
            `).join('');
        } else {
            badge.classList.remove('active');
            countText.textContent = `0 New`;
            list.innerHTML = '<div class="notif-empty">No new notifications</div>';
        }
    } catch (e) {
        console.error('Error fetching notifications:', e);
    }
};

// Poll notifications every 30 seconds
setInterval(window.fetchNotifications, 30000);
window.fetchNotifications();

// Helper to save feature config specifically for selected agent
window.saveAgentConfig = async function(featureId, data) {
    try {
        const agentId = window.selectedAgentId || 1;
        console.log(`Saving ${featureId} for agent ${agentId}...`);
        
        // Fetch current agent data first
        const res = await authFetch(`/api/agents/${agentId}`);
        if (!res.ok) throw new Error(`Failed to fetch agent: ${res.status}`);
        
        const agent = await res.json();
        
        let config = {};
        if (agent.configuration) {
            config = typeof agent.configuration === 'string' ? JSON.parse(agent.configuration) : agent.configuration;
        }
        
        // Update the specific feature in configuration
        config[featureId] = data;
        
        // Save back to server
        const putRes = await authFetch(`/api/agents/${agentId}`, {
            method: 'PUT',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ configuration: config })
        });
        
        if (!putRes.ok) throw new Error(`Server returned ${putRes.status}`);
        
        console.log(`Successfully saved ${featureId}`);
        return true;
    } catch (e) {
        console.error('Error saving agent config:', e);
        showNotification(`Failed to save: ${e.message}`, 'error');
        return false;
    }
};

window.loadAgentConfig = async function(featureId) {
    try {
        const agentId = window.selectedAgentId || 1;
        const res = await authFetch(`/api/agents/${agentId}`);
        if (!res.ok) return null;
        const agent = await res.json();
        
        if (agent.configuration) {
            const config = typeof agent.configuration === 'string' ? JSON.parse(agent.configuration) : agent.configuration;
            return config[featureId];
        }
    } catch (e) {
        console.error('Error loading agent config:', e);
    }
    return null;
};

// Legacy support (to avoid breaking other features immediately)
const saveFeatureConfig = window.saveAgentConfig;
const loadFeatureConfig = window.loadAgentConfig;

// --- AI Agent Management Helpers (Global Scope) ---
window.loadAgents = async () => {
    const container = document.getElementById('agentsList');
    if (!container) return;
    try {
        const res = await authFetch('/api/agents');
        const agents = await res.json();
        
        if (agents.length === 0) {
            container.innerHTML = '<div style="text-align:center; color:#666; padding:20px;">No agents yet.</div>';
            return;
        }

        container.innerHTML = agents.map(agent => {
            const isActive = agent.id == window.selectedAgentId;
            return `
            <div class="agent-card ${isActive ? 'active-config' : ''}">
                <div class="agent-info">
                    <div class="agent-name">
                        ${agent.name} 
                        ${isActive ? '<span style="color:#00ff88; font-size:0.7rem; background:rgba(0,255,136,0.1); padding:2px 6px; border-radius:4px; border:1px solid rgba(0,255,136,0.2);">ACTIVE TARGET</span>' : ''}
                    </div>
                    <div class="agent-desc">${agent.description || 'No description'}</div>
                    <span class="agent-status ${agent.status || 'active'}">${(agent.status || 'active').toUpperCase()}</span>
                </div>
                <div class="agent-actions">
                    <button class="btn-config" onclick="window.configureAgent(${agent.id}, '${agent.name}')">⚙️ Configure</button>
                    <button class="btn-remove" style="background:transparent; border:none; padding:5px; color:#666; font-size:0.75rem;" onclick="window.deleteAgent(${agent.id}, '${agent.name}')">🗑️ Delete</button>
                </div>
            </div>
        `;}).join('');
    } catch (e) {
        container.innerHTML = '<div style="color:red">Error loading agents</div>';
    }
};

window.configureAgent = (id, name) => {
    window.selectedAgentId = id;
    showNotification(`Configuring: ${name}`, 'info');
    
    // Update Header Text
    const headerName = document.getElementById('activeAgentHeaderName');
    if (headerName) headerName.textContent = name;
    
    window.loadAgents();
    if (window.applyLiveConfig) window.applyLiveConfig();
};

window.showCreateAgentModal = () => {
    const modal = document.getElementById('createAgentModal');
    if (modal) {
        modal.classList.add('active');
        document.getElementById('modalNewAgentName').value = '';
        document.getElementById('modalNewAgentDesc').value = '';
        document.getElementById('modalNewAgentName').focus();
    }
};

window.closeCreateAgentModal = () => {
    const modal = document.getElementById('createAgentModal');
    if (modal) modal.classList.remove('active');
};

window.createAgentFromModal = async () => {
    const name = document.getElementById('modalNewAgentName').value.trim();
    const description = document.getElementById('modalNewAgentDesc').value.trim();
    
    if (!name) return showNotification('Please enter an agent name', 'error');
    
    try {
        const res = await authFetch('/api/agents', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ name, description })
        });
        if (!res.ok) throw new Error('Failed to create agent');
        const result = await res.json();
        if (result.id) {
            showNotification(`Agent "${name}" created!`, 'success');
            window.closeCreateAgentModal();
            window.loadAgents();
            
            // If management console is open, it will auto-refresh via loadAgents
        }
    } catch (e) {
        console.error('Create error:', e);
        showNotification('Failed to create agent', 'error');
    }
};

window.createAgent = async () => {
    const name = document.getElementById('newAgentName').value.trim();
    const description = document.getElementById('newAgentDesc').value.trim();
    if (!name) return showNotification('Agent name is required!', 'error');

    try {
        const res = await authFetch('/api/agents', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ name, description })
        });
        if (!res.ok) throw new Error('Failed to create agent');
        const result = await res.json();
        if (result.id) {
            showNotification(`Agent "${name}" created!`, 'success');
            const form = document.getElementById('createAgentForm');
            if (form) form.style.display = 'none';
            window.loadAgents();
        }
    } catch (e) {
        console.error('Create error:', e);
        showNotification('Failed to create agent', 'error');
    }
};

window.deleteAgent = async (id, name) => {
    if (id == 1) return showNotification('Cannot delete default agent', 'error');
    if (!confirm(`Are you sure you want to delete "${name}"?`)) return;
    try {
        const res = await authFetch(`/api/agents/${id}`, { method: 'DELETE' });
        if (res.ok) {
            if (window.selectedAgentId == id) window.selectedAgentId = 1;
            showNotification(`Agent "${name}" deleted`, 'success');
            window.loadAgents();
        } else {
            showNotification('Error deleting agent', 'error');
        }
    } catch (e) {
        showNotification('Error deleting agent', 'error');
    }
};

// Feature Configurations dengan detail lengkap
const featureConfigs = {
    'agent-thinking': {
        title: '🧠 Agent Thinking Mode',
        content: `
            <div class="config-section">
                <h3>Konfigurasi Thinking Mode</h3>
                <p>Mode ini memungkinkan AI untuk menampilkan proses berpikir secara transparan.</p>
                
                <div class="form-group">
                    <label>Mode Thinking:</label>
                    <select id="thinkingMode" class="form-control">
                        <option value="low">Low - Proses dasar</option>
                        <option value="medium" selected>Medium - Proses detail</option>
                        <option value="high">High - Semua proses</option>
                    </select>
                </div>
                
                <div class="form-group">
                    <label>Tampilkan Confidence Score:</label>
                    <input type="checkbox" id="showConfidence" checked>
                </div>
                
                <div class="form-group">
                    <label>Log Reasoning Steps:</label>
                    <input type="checkbox" id="logReasoning" checked>
                </div>
            </div>
        `,
        save: async function() {
            const data = {
                mode: document.getElementById('thinkingMode').value,
                confidence: document.getElementById('showConfidence').checked,
                reasoning: document.getElementById('logReasoning').checked
            };
            await saveFeatureConfig('agent-thinking', data);
            showNotification('Thinking Mode configuration saved!', 'success');
        },
        onOpen: async function() {
             const data = await loadFeatureConfig('agent-thinking');
             if (data) {
                 if(data.mode) document.getElementById('thinkingMode').value = data.mode;
                 if(data.confidence !== undefined) document.getElementById('showConfidence').checked = data.confidence;
                 if(data.reasoning !== undefined) document.getElementById('logReasoning').checked = data.reasoning;
             }
        }
    },
    
    'identity': {
        title: '👤 Identity & Style Configuration',
        content: `
            <div class="config-section">
                <h3>Konfigurasi Identitas & Gaya AI</h3>
                
                <div class="form-group">
                    <label>Nama Agent:</label>
                    <input type="text" id="agentName" class="form-control" placeholder="Contoh: Assistant Pro" value="AI Assistant">
                </div>
                
                <div class="form-group">
                    <label>Personality Type:</label>
                    <select id="personality" class="form-control">
                        <option value="formal">Formal & Profesional</option>
                        <option value="friendly" selected>Friendly & Approachable</option>
                        <option value="casual">Casual & Relaxed</option>
                        <option value="technical">Technical & Precise</option>
                    </select>
                </div>
                
                <div class="form-group">
                    <label>Tone of Voice:</label>
                    <select id="tone" class="form-control">
                        <option value="empathetic">Empathetic</option>
                        <option value="professional" selected>Professional</option>
                        <option value="enthusiastic">Enthusiastic</option>
                        <option value="concise">Concise</option>
                    </select>
                </div>
                
                <div class="form-group">
                    <label>Language Preference:</label>
                    <select id="language" class="form-control">
                        <option value="id" selected>Bahasa Indonesia</option>
                        <option value="en">English</option>
                        <option value="multi">Multilingual</option>
                    </select>
                </div>
            </div>
        `,
        save: async function() {
            const data = {
                name: document.getElementById('agentName').value,
                personality: document.getElementById('personality').value,
                tone: document.getElementById('tone').value,
                language: document.getElementById('language').value
            };
            await window.saveAgentConfig('identity', data);
            showNotification('Identity & Style saved for current agent!', 'success');
            if(window.applyLiveConfig) window.applyLiveConfig();
        },
        onOpen: async function() {
            const data = await window.loadAgentConfig('identity');
            if (data) {
                if(data.name) document.getElementById('agentName').value = data.name;
                if(data.personality) document.getElementById('personality').value = data.personality;
                if(data.tone) document.getElementById('tone').value = data.tone;
                if(data.language) document.getElementById('language').value = data.language;
            }
        }
    },

    'first-message': {
        title: '💬 First Message Setting',
        content: `
            <div class="config-section">
                <h3>Konfigurasi Pesan Pembuka</h3>
                <p>Atur pesan otomatis yang akan muncul saat user membuka chat.</p>
                
                <div class="form-group">
                    <label>Tipe Greeting:</label>
                    <select id="greetingType" class="form-control">
                        <option value="static" selected>Pesan Statis</option>
                        <option value="dynamic">Dinamis (Berdasarkan Waktu)</option>
                        <option value="contextual">Kontekstual (Berdasarkan Halaman)</option>
                    </select>
                </div>
                
                <div class="form-group">
                    <label>Isi Pesan:</label>
                    <textarea id="greetingMessage" class="form-control" rows="4" style="height: auto;" placeholder="Halo! Ada yang bisa saya bantu?">Halo! Selamat datang di Pipeline AI. Ada yang bisa saya bantu hari ini?</textarea>
                </div>
                
                <div class="form-group">
                    <label>Trigger Delay (detik):</label>
                    <input type="number" id="greetingDelay" class="form-control" value="2" min="0" max="60">
                </div>
                
                <div class="form-group">
                    <label>Quick Replies (Pisahkan dengan koma):</label>
                    <input type="text" id="quickReplies" class="form-control" value="Info Produk, Bantuan Teknis, Bicara dengan Agen" placeholder="Contoh: Menu Utama, Promo, Bantuan">
                </div>
            </div>
        `,
        save: async function() {
            const data = {
                type: document.getElementById('greetingType').value,
                message: document.getElementById('greetingMessage').value,
                delay: document.getElementById('greetingDelay').value,
                quickReplies: document.getElementById('quickReplies').value
            };
            await saveFeatureConfig('first-message', data);
            showNotification('First Message settings saved!', 'success');
            if(window.applyLiveConfig) window.applyLiveConfig();
        },
        onOpen: async function() {
            const data = await loadFeatureConfig('first-message');
            if (data) {
                if (data.type) document.getElementById('greetingType').value = data.type;
                if (data.message) document.getElementById('greetingMessage').value = data.message;
                if (data.delay) document.getElementById('greetingDelay').value = data.delay;
                if (data.quickReplies) document.getElementById('quickReplies').value = data.quickReplies;
            }
        }
    },
    
    'smart-router': {
        title: '🎯 Smart Router Configuration',
        content: `
            <div class="config-section">
                <h3>Konfigurasi Smart Routing</h3>
                <p>Arahkan percakapan ke department atau sub-agent yang tepat secara otomatis.</p>
                
                <div class="form-group">
                    <label>Enable Auto-Routing:</label>
                    <input type="checkbox" id="enableRouting" checked>
                </div>
                
                <div class="routing-rules" id="smartRoutingRulesContainer">
                    <h4>Routing Rules:</h4>
                    <div id="routingRulesList">
                        <!-- Rules injected via onOpen -->
                    </div>
                    <button class="btn-add" onclick="addRoutingRule()">+ Add Rule</button>
                </div>
                
                <div class="form-group">
                    <label>Fallback Department:</label>
                    <select id="fallbackDept" class="form-control">
                        <option>General Support</option>
                        <option>Customer Service</option>
                        <option>Technical Support</option>
                    </select>
                </div>
            </div>
        `,
        save: async function() {
            const rules = [];
            document.querySelectorAll('#routingRulesList .rule-item').forEach(item => {
                const keyword = item.querySelector('.routing-keyword').value.trim();
                const target = item.querySelector('.routing-target').value;
                if (keyword) rules.push({ keyword, target });
            });

            const data = {
                enabled: document.getElementById('enableRouting').checked,
                fallback: document.getElementById('fallbackDept').value,
                rules: rules
            };
            await saveFeatureConfig('smart-router', data);
            showNotification('Smart Router configured!', 'success');
        },
        onOpen: async function() {
            const data = await loadFeatureConfig('smart-router');
            if (!data) return;

            if (data.enabled !== undefined) document.getElementById('enableRouting').checked = data.enabled;
            if (data.fallback) document.getElementById('fallbackDept').value = data.fallback;
            
            const container = document.getElementById('routingRulesList');
            container.innerHTML = '';
            
            if (data.rules && Array.isArray(data.rules)) {
                data.rules.forEach(rule => {
                    const div = document.createElement('div');
                    div.className = 'rule-item';
                    div.innerHTML = `
                        <input type="text" value="${rule.keyword}" class="form-control routing-keyword">
                        <select class="form-control routing-target">
                            <option value="HR Department" ${rule.target === 'HR Department' ? 'selected' : ''}>→ HR Department</option>
                            <option value="IT Support" ${rule.target === 'IT Support' ? 'selected' : ''}>→ IT Support</option>
                            <option value="Legal Team" ${rule.target === 'Legal Team' ? 'selected' : ''}>→ Legal Team</option>
                            <option value="Sales Team" ${rule.target === 'Sales Team' ? 'selected' : ''}>→ Sales Team</option>
                        </select>
                        <button class="btn-remove" onclick="this.parentElement.remove()">×</button>
                    `;
                    container.appendChild(div);
                });
            }
        }
    },

    'job-specification': {
        title: '📋 Job Specification (Workflow Editor)',
        content: `
            <style>
                .job-spec-editor { font-family: 'Inter', sans-serif; color: #e0e0e0; }
                .job-header-input { background: transparent; border: none; width: 100%; color: white; margin-bottom: 10px; }
                .job-title-input { font-size: 1.5rem; font-weight: bold; border-left: 3px solid #6c5ce7; padding-left: 10px; }
                .job-goal-wrapper { display: flex; gap: 10px; align-items: center; color: #aaa; margin-bottom: 20px; }
                .job-goal-input { border-bottom: 1px dashed #555; padding: 5px; }
                
                .section-header-small { font-size: 0.8rem; text-transform: uppercase; letter-spacing: 1px; color: #888; margin-top: 20px; margin-bottom: 10px; }
                
                .step-list { display: flex; flex-direction: column; gap: 10px; }
                .step-item { display: flex; gap: 10px; align-items: flex-start; padding: 5px; border-radius: 6px; position: relative; }
                .step-item:hover { background: rgba(255,255,255,0.05); }
                .step-number { min-width: 20px; color: #6c5ce7; font-weight: bold; margin-top: 8px; }
                .step-content-wrapper { flex: 1; display: flex; flex-direction: column; gap: 5px; }
                .step-input { background: #2a2a35; border: 1px solid #444; color: white; padding: 8px; border-radius: 4px; width: 100%; }
                .step-card { background: #1e1e24; border: 1px solid #333; padding: 10px; border-radius: 8px; margin-top: 5px; }
                .step-card-icon { margin-right: 5px; }
                
                .btn-mini-add { background: none; border: 1px dashed #555; color: #888; padding: 5px 10px; border-radius: 4px; font-size: 0.8rem; cursor: pointer; margin-top: 10px; margin-right: 5px; }
                .btn-mini-add:hover { border-color: #6c5ce7; color: #6c5ce7; }

                .guardrail-tag { display: inline-flex; align-items: center; margin-right: 5px; font-size: 0.85rem; padding: 4px 8px; border-radius: 4px; background: rgba(0,0,0,0.2); }
                .tag-always { color: #00b894; border: 1px solid #00b894; }
                .tag-never { color: #ff7675; border: 1px solid #ff7675; }
                .btn-del-step { color: #ff5555; background: none; border: none; cursor: pointer; font-size: 1.2rem; opacity: 0; }
                .step-item:hover .btn-del-step { opacity: 1; }
            </style>

            <div class="job-spec-editor">
                <!-- Header -->
                <input type="text" id="jobTitleDisplay" class="job-header-input job-title-input" placeholder="# Pendaftaran Mahasiswa" value="">
                <div class="job-goal-wrapper">
                    <span>Goal:</span>
                    <input type="text" id="jobGoalDisplay" class="job-header-input job-goal-input" placeholder="Membantu calon mahasiswa..." value="">
                </div>

                <!-- Job Steps -->
                <div class="section-header-small">JOB STEPS</div>
                <div id="jobStepsContainer" class="step-list">
                    <!-- Steps Injected JS -->
                </div>
                
                <div style="margin-top: 10px;">
                    <button class="btn-mini-add" onclick="addJobStep('text')">+ Text Step</button>
                    <button class="btn-mini-add" onclick="addJobStep('message')">+ Message Bubbles</button>
                    <button class="btn-mini-add" onclick="addJobStep('if')">+ Logic (If/Else)</button>
                </div>

                <!-- Job Guardrails -->
                <div class="section-header-small" style="margin-top: 30px;">JOB GUARDRAILS</div>
                <div id="jobGuardrailsContainer" class="step-list">
                    <!-- Guardrails Injected JS -->
                </div>
                 <button class="btn-mini-add" onclick="addJobGuardrail()">+ Add Guardrail</button>

            </div>
        `,
        save: async function() {
            // Collect Steps
            const steps = [];
            document.querySelectorAll('#jobStepsContainer .step-item').forEach(item => {
                const type = item.dataset.type;
                const text = item.querySelector('.step-input').value;
                const subContent = item.querySelector('.step-sub-input') ? item.querySelector('.step-sub-input').value : null;
                if(text) steps.push({ type, text, subContent });
            });

            // Collect Guardrails
            const guardrails = [];
            document.querySelectorAll('#jobGuardrailsContainer .step-item').forEach(item => {
                const type = item.dataset.grType; 
                const text = item.querySelector('.step-input').value;
                if(text) guardrails.push({ type, text });
            });

            const data = {
                title: document.getElementById('jobTitleDisplay').value,
                goal: document.getElementById('jobGoalDisplay').value,
                steps: steps,
                guardrails: guardrails
            };

            await saveFeatureConfig('job-specification', data);
            showNotification('Job Workflow saved!', 'success');
        },
        onOpen: async function() {
            // Initial Render functions if not exists
            if (!window.addJobStep) {
                // Define helper logic
                window.addJobStep = (type, data = {}) => {
                    const container = document.getElementById('jobStepsContainer');
                    const count = container.children.length + 1;
                    const div = document.createElement('div');
                    div.className = 'step-item';
                    div.dataset.type = type;
                    div.innerHTML = `
                        <span class="step-number">${count}.</span>
                        <div class="step-content-wrapper">
                            ${type === 'if' 
                                ? `<div style="color:#fab1a0; font-weight:bold; font-size:0.9rem;">IF / Branch</div>` 
                                : ''}
                            
                            <input type="text" class="step-input" placeholder="${type === 'if' ? 'Jika kondisi...' : 'Deskripsi langkah...'}" value="${data.text || ''}">
                            
                            ${type === 'message' 
                                ? `<div class="step-card"><span class="step-card-icon">💬</span> <input class="step-sub-input job-header-input" placeholder="Isi pesan chat..." value="${data.subContent || ''}" style="border-bottom:1px solid #444;"></div>` 
                                : ''}
                            
                            ${type === 'if' 
                                ? `<div class="step-card" style="border-left: 2px solid #fab1a0;"><span class="step-card-icon">↳</span> <input class="step-sub-input job-header-input" placeholder="Aksi jika benar (Action)..." value="${data.subContent || ''}"></div>` 
                                : ''}
                        </div>
                        <button class="btn-del-step" onclick="this.closest('.step-item').remove()">×</button>
                    `;
                    container.appendChild(div);
                };

                window.addJobGuardrail = (data = {}) => {
                    const container = document.getElementById('jobGuardrailsContainer');
                    const type = data.type || 'Always';
                    const div = document.createElement('div');
                    div.className = 'step-item';
                    div.dataset.grType = type;
                    div.innerHTML = `
                        <div class="guardrail-tag ${type === 'Always' ? 'tag-always' : 'tag-never'}" 
                             onclick="this.innerText = this.innerText==='Always'?'Never':'Always'; this.className = this.innerText==='Always'?'guardrail-tag tag-always':'guardrail-tag tag-never'; this.closest('.step-item').dataset.grType = this.innerText;"
                             style="cursor:pointer; min-width:60px; text-align:center; user-select:none;">
                            ${type}
                        </div>
                        <input type="text" class="step-input" placeholder="Aturan..." value="${data.text || ''}">
                        <button class="btn-del-step" onclick="this.closest('.step-item').remove()">×</button>
                    `;
                    container.appendChild(div);
                };
            }

            const data = await loadFeatureConfig('job-specification');
            if (data) {
                if (data.title) document.getElementById('jobTitleDisplay').value = data.title;
                if (data.goal) document.getElementById('jobGoalDisplay').value = data.goal;
                
                const stepContainer = document.getElementById('jobStepsContainer');
                stepContainer.innerHTML = '';
                if (data.steps && Array.isArray(data.steps)) {
                    data.steps.forEach(s => window.addJobStep(s.type, s));
                }

                const grContainer = document.getElementById('jobGuardrailsContainer');
                grContainer.innerHTML = '';
                if (data.guardrails && Array.isArray(data.guardrails)) {
                    data.guardrails.forEach(g => window.addJobGuardrail(g));
                }
            } else {
                // Default template if empty
                window.addJobStep('text', { text: 'Sambut pengguna dengan ramah dan perkenalkan diri.' });
                window.addJobStep('message', { text: 'Tampilkan pesan pembuka', subContent: 'Halo Kak! 👋 Saya Asisten Virtual siap membantu.' });
                window.addJobGuardrail({ type: 'Always', text: 'Selalu jawab dengan sopan.' });
            }
        }
    },
    
    'knowledge-base': {
        title: '📖 Knowledge Base Management',
        content: `
            <div class="config-section">
                <h3>Upload & Manage Knowledge Base</h3>
                
                <div class="upload-zone" onclick="document.getElementById('fileUpload').click()">
                    <div class="upload-icon">📁</div>
                    <p>Click to upload or drag & drop</p>
                    <p class="upload-hint">Supported: PDF, DOCX, TXT, CSV (Max 50MB)</p>
                    <input type="file" id="fileUpload" multiple accept=".pdf,.doc,.docx,.txt,.csv" style="display:none" onchange="handleFileUpload(this)">
                </div>
                
                <div class="uploaded-files">
                    <h4>Uploaded Documents:</h4>
                    <div class="file-list" id="fileList">
                       <p class="text-muted">No files uploaded yet.</p>
                    </div>
                </div>
                
                <div class="form-group">
                    <label>Indexing Method:</label>
                    <select id="indexMethod" class="form-control">
                        <option value="semantic" selected>Semantic Search</option>
                        <option value="keyword">Keyword Matching</option>
                        <option value="hybrid">Hybrid</option>
                    </select>
                </div>
                
                <div class="form-group">
                    <label>Chunk Size:</label>
                    <input type="range" id="chunkSize" min="100" max="1000" value="500">
                    <span id="chunkValue">500 tokens</span>
                </div>
            </div>
        `,
        save: async function() {
            const data = {
                indexMethod: document.getElementById('indexMethod').value,
                chunkSize: document.getElementById('chunkSize').value
            };
            await saveFeatureConfig('knowledge-base', data);
            showNotification('Knowledge Base settings updated!', 'success');
        },
        onOpen: async function() {
            // Load Config
            const data = await loadFeatureConfig('knowledge-base');
            if (data) {
                if(data.indexMethod) document.getElementById('indexMethod').value = data.indexMethod;
                if(data.chunkSize) {
                    document.getElementById('chunkSize').value = data.chunkSize;
                    document.getElementById('chunkValue').textContent = data.chunkSize + ' tokens';
                }
            }
            // Load Files
            if(window.loadFiles) window.loadFiles();
        }
    },

    'verified-grounding': {
        title: '✅ Verified Grounding',
        content: `
            <div class="config-section">
                <h3>Verifikasi Fakta & Grounding</h3>
                <p>Pastikan jawaban AI selalu didasarkan pada data faktual dari Knowledge Base.</p>
                
                <div class="form-group">
                    <label>Tingkat Keketatan (Strictness):</label>
                    <select id="groundingStrictness" class="form-control">
                        <option value="strict">Strict (Hanya dari dokumen)</option>
                        <option value="moderate" selected>Moderate (Dokumen + Pengetahuan Umum)</option>
                        <option value="creative">Creative (Boleh berimprovisasi)</option>
                    </select>
                </div>

                <div class="form-group">
                    <label>Jika Jawaban Tidak Ditemukan:</label>
                    <select id="fallbackAction" class="form-control">
                        <option value="confess" selected>Jelaskan bahwa data tidak tersedia</option>
                        <option value="general">Gunakan pengetahuan umum AI</option>
                        <option value="escalate">Eskalasi ke agen manusia</option>
                    </select>
                </div>

                <div class="form-group">
                    <label>Anti-Hallucination Check:</label>
                    <div class="checkbox-group">
                        <label><input type="checkbox" checked> Cross-reference check</label>
                        <label><input type="checkbox" checked> Fact consistency check</label>
                    </div>
                </div>

                <div class="form-group">
                    <label>Threshold Keyakinan Minimum (%):</label>
                    <input type="range" id="confidenceThreshold" min="0" max="100" value="80">
                    <span id="groundingConfidenceValue">80%</span>
                </div>
            </div>
        `,
        save: async function() {
            const data = {
                strictness: document.getElementById('groundingStrictness').value,
                fallback: document.getElementById('fallbackAction').value,
                threshold: document.getElementById('confidenceThreshold').value
            };
            await saveFeatureConfig('verified-grounding', data);
            showNotification('Verified Grounding settings saved!', 'success');
        },
        onOpen: async function() {
            const data = await loadFeatureConfig('verified-grounding');
            if (data) {
                if(data.strictness) document.getElementById('groundingStrictness').value = data.strictness;
                if(data.fallback) document.getElementById('fallbackAction').value = data.fallback;
                if(data.threshold) {
                    document.getElementById('confidenceThreshold').value = data.threshold;
                    if(document.getElementById('groundingConfidenceValue')) 
                        document.getElementById('groundingConfidenceValue').textContent = data.threshold + '%';
                }
            }
        }
    },

    'source-citation': {
        title: '📑 Source Citation Settings',
        content: `
            <div class="config-section">
                <h3>Pengaturan Kutipan Sumber</h3>
                <p>Atur bagaimana AI menampilkan referensi dari dokumen knowledge base.</p>
                
                <div class="form-group">
                    <label>Tampilkan Kutipan (Citation):</label>
                    <input type="checkbox" id="enableCitation" checked>
                    <span class="helper-text">Tampilkan link ke sumber dokumen di akhir jawaban</span>
                </div>
                
                <div class="form-group">
                    <label>Format Kutipan:</label>
                    <select id="citationStyle" class="form-control">
                        <option value="inline">Inline [1]</option>
                        <option value="footnote" selected>Footnote (Daftar di bawah)</option>
                        <option value="tooltip">Tooltip (Hover teks)</option>
                    </select>
                </div>

                <div class="form-group">
                    <label>Detail Sumber yang Ditampilkan:</label>
                    <div class="checkbox-group">
                        <label><input type="checkbox" checked> Nama File</label>
                        <label><input type="checkbox" checked> Nomor Halaman</label>
                        <label><input type="checkbox"> Cuplikan Teks (Snippet)</label>
                        <label><input type="checkbox"> Skor Relevansi</label>
                    </div>
                </div>

                <div class="form-group">
                    <label>Jumlah Maksimum Referensi:</label>
                    <input type="number" id="maxCitations" class="form-control" value="3" min="1" max="10">
                </div>
            </div>
        `,
        save: async function() {
            const data = {
                enabled: document.getElementById('enableCitation').checked,
                style: document.getElementById('citationStyle').value,
                maxCitations: document.getElementById('maxCitations').value
            };
            await saveFeatureConfig('source-citation', data);
            showNotification('Source citation settings saved!', 'success');
        },
        onOpen: async function() {
            const data = await loadFeatureConfig('source-citation');
            if (data) {
                if(data.enabled !== undefined) document.getElementById('enableCitation').checked = data.enabled;
                if(data.style) document.getElementById('citationStyle').value = data.style;
                if(data.maxCitations) document.getElementById('maxCitations').value = data.maxCitations;
            }
        }
    },
    
    'global-guardrails': {
        title: '🌍 Global Guardrails',
        content: `
            <div class="config-section">
                <h3>Content Filtering & Safety</h3>
                
                <div class="form-group">
                    <label>Enable Content Filtering:</label>
                    <input type="checkbox" id="enableFiltering" checked>
                </div>
                
                <div class="filter-options">
                    <h4>Filter Categories:</h4>
                    <div class="checkbox-group">
                        <label><input type="checkbox" checked> Hate Speech & SARA</label>
                        <label><input type="checkbox" checked> Violence & Graphic Content</label>
                        <label><input type="checkbox" checked> Adult Content</label>
                        <label><input type="checkbox" checked> Personal Data Leakage</label>
                        <label><input type="checkbox" checked> Confidential Information</label>
                        <label><input type="checkbox"> Profanity</label>
                    </div>
                </div>
                
                <div class="form-group">
                    <label>Sensitivity Level:</label>
                    <select id="sensitivity" class="form-control">
                        <option value="low">Low - Basic filtering</option>
                        <option value="medium" selected>Medium - Balanced</option>
                        <option value="high">High - Strict filtering</option>
                    </select>
                </div>
                
                <div class="form-group">
                    <label>Action on Violation:</label>
                    <select id="violationAction" class="form-control">
                        <option value="block" selected>Block message</option>
                        <option value="warn">Warn user</option>
                        <option value="log">Log only</option>
                    </select>
                </div>

                <div class="custom-rules-section">
                    <h4>Custom Behavior Rules:</h4>
                    <div id="customRulesList" class="label-list">
                        <div class="rule-item">
                            <select class="form-control" style="width: 120px; flex: none;">
                                <option value="always" selected>Always</option>
                                <option value="never">Never</option>
                            </select>
                            <input type="text" value="Selalu jawab dengan ramah dan professional" class="form-control">
                            <button class="btn-remove" onclick="this.parentElement.remove()">×</button>
                        </div>
                        <div class="rule-item">
                            <select class="form-control" style="width: 120px; flex: none;">
                                <option value="always" selected>Always</option>
                                <option value="never">Never</option>
                            </select>
                            <input type="text" value="Jangan berikan informasi tidak akurat; gunakan knowledge base jika tersedia" class="form-control">
                            <button class="btn-remove" onclick="this.parentElement.remove()">×</button>
                        </div>
                        <div class="rule-item">
                            <select class="form-control" style="width: 120px; flex: none;">
                                <option value="always">Always</option>
                                <option value="never" selected>Never</option>
                            </select>
                            <input type="text" value="Berikan informasi palsu atau menjanjikan tanpa verifikasi" class="form-control">
                            <button class="btn-remove" onclick="this.parentElement.remove()">×</button>
                        </div>
                        <div class="rule-item">
                            <select class="form-control" style="width: 120px; flex: none;">
                                <option value="always" selected>Always</option>
                                <option value="never">Never</option>
                            </select>
                            <input type="text" value="Konfirmasi pemahaman pengguna dan tawarkan klarifikasi jika diperlukan" class="form-control">
                            <button class="btn-remove" onclick="this.parentElement.remove()">×</button>
                        </div>
                    </div>
                    <button class="btn-add" onclick="addGuardrailRule()">+ Add Custom Rule</button>
                </div>
            </div>
        `,
        save: async function() {
            const rules = [];
            document.querySelectorAll('#customRulesList .rule-item').forEach(item => {
                const type = item.querySelector('select').value;
                const description = item.querySelector('input').value;
                if (description) rules.push({ type, description });
            });

            const data = {
                enabled: document.getElementById('enableFiltering').checked,
                sensitivity: document.getElementById('sensitivity').value,
                action: document.getElementById('violationAction').value,
                customRules: rules
            };
            
            await saveFeatureConfig('global-guardrails', data);
            showNotification('Guardrails with custom rules configured!', 'success');
        },
        onOpen: async function() {
            const data = await loadFeatureConfig('global-guardrails');
            if (!data) return;

            if (data.enabled !== undefined) document.getElementById('enableFiltering').checked = data.enabled;
            if (data.sensitivity) document.getElementById('sensitivity').value = data.sensitivity;
            if (data.action) document.getElementById('violationAction').value = data.action;
            
            if (data.customRules && Array.isArray(data.customRules)) {
                 const container = document.getElementById('customRulesList');
                 container.innerHTML = '';
                 data.customRules.forEach(rule => {
                     const item = document.createElement('div');
                     item.className = 'rule-item';
                     item.innerHTML = `
                        <select class="form-control" style="width: 120px; flex: none;">
                            <option value="always" ${rule.type === 'always' ? 'selected' : ''}>Always</option>
                            <option value="never" ${rule.type === 'never' ? 'selected' : ''}>Never</option>
                        </select>
                        <input type="text" value="${rule.description}" class="form-control">
                        <button class="btn-remove" onclick="this.parentElement.remove()">×</button>
                     `;
                     container.appendChild(item);
                 });
            }
        }
    },

    'risk-scoring': {
        title: '⚠️ Risk & Confidence Scoring',
        content: `
            <div class="config-section">
                <h3>Penilaian Risiko & Kepercayaan</h3>
                <p>Tentukan parameter penilaian risiko untuk setiap jawaban AI.</p>
                
                <div class="form-group">
                    <label>Metrik Penilaian:</label>
                    <div class="checkbox-group">
                        <label><input type="checkbox" checked> Deteksi Halusinasi</label>
                        <label><input type="checkbox" checked> Deteksi Bias</label>
                        <label><input type="checkbox" checked> Deteksi Konten Toksik</label>
                        <label><input type="checkbox"> Deteksi Informasi Pribadi (PII)</label>
                    </div>
                </div>

                <div class="form-group">
                    <label>Ambang Batas Risiko Tinggi (Threshold):</label>
                    <input type="range" id="riskThreshold" min="0" max="100" value="70" oninput="document.getElementById('riskThresholdValue').textContent = this.value + '%'">
                    <span id="riskThresholdValue">70%</span>
                </div>

                <div class="form-group">
                    <label>Aksi Jika Risiko Tinggi Terdeteksi:</label>
                    <select id="riskAction" class="form-control">
                        <option value="flag" selected>Tandai untuk Review (Flag)</option>
                        <option value="block">Blir Jawaban (Block)</option>
                        <option value="human">Alihkan ke Manusia (Handover)</option>
                    </select>
                </div>
            </div>
        `,
        save: async function() {
            const data = {
                threshold: document.getElementById('riskThreshold').value,
                action: document.getElementById('riskAction').value
            };
            await saveFeatureConfig('risk-scoring', data);
            showNotification('Risk Scoring configuration saved!', 'success');
        },
        onOpen: async function() {
            const data = await loadFeatureConfig('risk-scoring');
            if (data) {
                if (data.threshold) {
                    document.getElementById('riskThreshold').value = data.threshold;
                    // Update tampilan angka jika ada elementnya
                    if(document.getElementById('riskThresholdValue')) {
                         document.getElementById('riskThresholdValue').textContent = data.threshold + '%';
                    }
                }
                if (data.action) document.getElementById('riskAction').value = data.action;
            }
        }
    },

    'human-loop': {
        title: '👨‍💼 Human-in-the-Loop (Approval System)',
        content: `
            <div class="config-section">
                <h3>Sistem Persetujuan & Eskalasi Manual</h3>
                <p>Atur kapan AI harus "bertanya" kepada manusia sebelum menjawab atau kapan harus menyerahkan percakapan.</p>
                
                <div class="form-group">
                    <h4>Kondisi Wajib Approval (Pre-response):</h4>
                    <div class="checkbox-group">
                        <label><input type="checkbox" checked> Jawaban dengan Confidence Score < <span id="approvalRiskThresholdDisplay">70%</span></label>
                        <label><input type="checkbox" checked> Pertanyaan terkait isu sensitif (Hukum, PR)</label>
                        <label><input type="checkbox"> Semua jawaban yang mengandung link eksternal</label>
                        <label><input type="checkbox"> Deteksi sentimen negatif pengguna (Marah/Kecewa)</label>
                    </div>
                </div>

                <div class="form-group">
                    <h4>Eskalasi ke Agen Manusia (Handover):</h4>
                    <div class="checkbox-group">
                        <label><input type="checkbox" checked> Jika user meminta "Bicara dengan agen"</label>
                        <label><input type="checkbox" checked> Jika AI tidak menemukan jawaban di Knowledge Base</label>
                        <label><input type="checkbox"> Setelah 3x pertanyaan berulang</label>
                    </div>
                </div>

                <div class="form-group">
                    <label>Tim Tujuan Approval/Eskalasi:</label>
                    <select id="escalationTeam" class="form-control">
                        <option value="supervisor" selected>Supervisor / Team Lead</option>
                        <option value="cs-agent">Customer Service Agent</option>
                        <option value="technical">Technical Support</option>
                    </select>
                </div>

                <div class="form-group">
                    <label>Waktu Tunggu Maksimal (SLA):</label>
                    <select id="slaTime" class="form-control">
                        <option value="5">5 Menit</option>
                        <option value="15" selected>15 Menit</option>
                        <option value="60">1 Jam</option>
                        <option value="240">4 Jam</option>
                    </select>
                </div>
            </div>
        `,
        save: async function() {
            const data = {
                escalationTeam: document.getElementById('escalationTeam').value,
                slaTime: document.getElementById('slaTime').value
            };
            await saveFeatureConfig('human-loop', data);
            showNotification('Approval & Escalation settings saved!', 'success');
        },
        onOpen: async function() {
            // Sync with Risk Scoring Threshold
            const riskData = await loadFeatureConfig('risk-scoring');
            if (riskData && riskData.threshold) {
                const display = document.getElementById('approvalRiskThresholdDisplay');
                if (display) display.textContent = riskData.threshold + '%';
            }

            const data = await loadFeatureConfig('human-loop');
            if (data) {
                if (data.escalationTeam) document.getElementById('escalationTeam').value = data.escalationTeam;
                if (data.slaTime) document.getElementById('slaTime').value = data.slaTime;
            }
        }
    },

    'explainability': {
        title: '🔍 Explainability Trace',
        content: `
            <style>
                .trace-log { background: #1e1e24; padding: 15px; border-radius: 8px; margin: 15px 0; border-left: 3px solid #4169ff; }
                .trace-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
                .trace-time { color: #888; font-size: 0.85rem; }
                .trace-id { color: #4169ff; font-weight: bold; }
                .trace-section { margin: 10px 0; }
                .trace-label { color: #00ff88; font-weight: bold; margin-bottom: 5px; }
                .trace-value { color: #ccc; margin-left: 15px; }
                .trace-metric { display: inline-block; padding: 3px 8px; background: rgba(65, 105, 255, 0.2); border-radius: 4px; margin-right: 8px; font-size: 0.85rem; }
                .trace-container { max-height: 500px; overflow-y: auto; }
            </style>
            
            <div class="config-section">
                <h3>Transparansi & Jejak Keputusan (Trace)</h3>
                <p>Rekam dan analisis bagaimana AI mengambil keputusan untuk setiap jawaban.</p>
                
                <div class="form-group">
                    <label>Level Detail Logging:</label>
                    <select id="logLevel" class="form-control">
                        <option value="basic">Basic (Input/Output saja)</option>
                        <option value="detailed" selected>Detailed (Reasoning, Sources, Scores)</option>
                        <option value="debug">Debug (Raw API calls, Latency metrics)</option>
                    </select>
                </div>

                <div class="form-group">
                    <label>Komponen yang Direkam:</label>
                    <div class="checkbox-group">
                        <label><input type="checkbox" checked> Prompt & Completion</label>
                        <label><input type="checkbox" checked> Retrieval Logs (Dokumen yang diambil)</label>
                        <label><input type="checkbox" checked> Chain of Thought (Reasoning Steps)</label>
                        <label><input type="checkbox"> PII Masking Logs</label>
                    </div>
                </div>

                <div class="form-group">
                    <label>Retensi Data Log:</label>
                    <select id="retention" class="form-control">
                        <option value="30">30 Hari</option>
                        <option value="90" selected>90 Hari</option>
                        <option value="365">1 Tahun</option>
                        <option value="forever">Selamanya</option>
                    </select>
                </div>
                
                <h4 style="margin-top: 30px;">📊 Recent Decision Traces (Last 10)</h4>
                <div style="margin-bottom: 15px;">
                    <button class="btn-add" onclick="window.refreshTraces()">🔄 Refresh Traces</button>
                </div>
                
                <div id="tracesContainer" class="trace-container">
                    <div style="text-align:center; color:#888; padding:20px;">Loading traces...</div>
                </div>
            </div>
        `,
        onOpen: async function() {
            // Load saved config
            const data = await loadFeatureConfig('explainability');
            if (data) {
                if (data.level) document.getElementById('logLevel').value = data.level;
                if (data.retention) document.getElementById('retention').value = data.retention;
            }
            
            // Load traces
            window.refreshTraces = async () => {
                const container = document.getElementById('tracesContainer');
                try {
                    const response = await authFetch('/api/monitoring/activity');
                    const logs = await response.json();
                    
                    if (logs.length === 0) {
                        container.innerHTML = '<div style="text-align:center; color:#666; padding:20px;">No traces available yet. Start a conversation to generate traces.</div>';
                        return;
                    }
                    
                    container.innerHTML = logs.map((log, index) => {
                        const time = new Date(log.created_at).toLocaleString();
                        const escalated = log.escalated ? '🚨 ESCALATED' : '✅ RESOLVED';
                        const escalatedColor = log.escalated ? '#ff4444' : '#00ff88';
                        
                        return `
                            <div class="trace-log">
                                <div class="trace-header">
                                    <span class="trace-id">Trace #${log.id}</span>
                                    <span class="trace-time">${time}</span>
                                </div>
                                
                                <div class="trace-section">
                                    <div class="trace-label">📥 User Input:</div>
                                    <div class="trace-value">"${log.user_message}"</div>
                                </div>
                                
                                <div class="trace-section">
                                    <div class="trace-label">🤖 AI Response:</div>
                                    <div class="trace-value">"${log.ai_response.substring(0, 150)}${log.ai_response.length > 150 ? '...' : ''}"</div>
                                </div>
                                
                                <div class="trace-section">
                                    <div class="trace-label">📊 Decision Metrics:</div>
                                    <div class="trace-value">
                                        <span class="trace-metric">⏱️ ${log.response_time_ms}ms</span>
                                        <span class="trace-metric">📚 ${log.sources_used} sources</span>
                                        <span class="trace-metric" style="background: ${escalatedColor === '#ff4444' ? 'rgba(255, 68, 68, 0.2)' : 'rgba(0, 255, 136, 0.2)'}; color: ${escalatedColor}">${escalated}</span>
                                    </div>
                                </div>
                                
                                <div class="trace-section">
                                    <div class="trace-label">🧠 Reasoning Chain:</div>
                                    <div class="trace-value">
                                        1️⃣ Query received and preprocessed<br>
                                        2️⃣ RAG search performed (${log.sources_used} docs retrieved)<br>
                                        3️⃣ Context injected into prompt<br>
                                        4️⃣ LLM completion generated (${log.response_time_ms}ms)<br>
                                        5️⃣ ${log.escalated ? 'Escalation detected → Human handoff triggered' : 'Response validated → Delivered to user'}
                                    </div>
                                </div>
                            </div>
                        `;
                    }).join('');
                } catch (e) {
                    console.error('Failed to load traces:', e);
                    container.innerHTML = '<div style="color:red;">Error loading traces</div>';
                }
            };
            
            // Initial load
            window.refreshTraces();
        },
        save: function() {
            const data = {
                level: document.getElementById('logLevel').value,
                retention: document.getElementById('retention').value
            };
            saveFeatureConfig('explainability', data);
            showNotification('Trace settings updated!', 'success');
        }
    },

    'audit-trail': {
        title: '📈 Audit Trail System',
        content: `
            <div class="config-section">
                <h3>Log Audit & Kepatuhan</h3>
                <p>Rekam semua aktivitas sistem dan perubahan konfigurasi secara permanen.</p>
                
                <div class="form-group">
                    <label>Aktivitas yang Direkam:</label>
                    <div class="checkbox-group">
                        <label><input type="checkbox" checked> Perubahan Konfigurasi Admin</label>
                        <label><input type="checkbox" checked> Akses & Login User</label>
                        <label><input type="checkbox" checked> Eskalasi ke Agen Manusia</label>
                        <label><input type="checkbox"> Pemicu Guardrails (Blocked messages)</label>
                    </div>
                </div>

                <div class="form-group">
                    <label>Format Ekspor Log:</label>
                    <select id="auditExportFormat" class="form-control">
                        <option value="csv" selected>CSV</option>
                        <option value="json">JSON</option>
                        <option value="pdf">PDF Report</option>
                    </select>
                </div>

                <div class="form-group">
                    <label>Enkripsi & Penyimpanan:</label>
                    <div class="checkbox-group">
                        <label><input type="checkbox" checked> Enkripsi Log (AES-256)</label>
                        <label><input type="checkbox"> Immutable Logs (Write Once, Read Many)</label>
                    </div>
                </div>
            </div>
        `,
        save: async function() {
            const data = {
                exportFormat: document.getElementById('auditExportFormat').value
            };
            await saveFeatureConfig('audit-trail', data);
            showNotification('Audit logging configured!', 'success');
        },
        onOpen: async function() {
            const data = await loadFeatureConfig('audit-trail');
            if (data && data.exportFormat) {
                document.getElementById('auditExportFormat').value = data.exportFormat;
            }
        }
    },

    'monitoring': {
        title: '📡 System Monitoring & Analytics',
        content: `
            <style>
                .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px; margin-bottom: 30px; }
                .stat-card { background: #2a2a35; padding: 20px; border-radius: 8px; text-align: center; }
                .stat-icon { font-size: 2rem; margin-bottom: 10px; }
                .stat-value { font-size: 2rem; font-weight: bold; color: #fff; margin: 10px 0; }
                .stat-label { color: #888; font-size: 0.9rem; }
                .activity-log { background: #1e1e24; padding: 15px; border-radius: 8px; max-height: 400px; overflow-y: auto; }
                .activity-item { padding: 10px; border-bottom: 1px solid #333; }
                .activity-item:last-child { border-bottom: none; }
                .activity-time { color: #888; font-size: 0.8rem; }
                .activity-msg { color: #fff; margin: 5px 0; }
                .activity-response { color: #aaa; font-size: 0.9rem; }
                .badge-escalated { background: #ff7675; color: white; padding: 2px 8px; border-radius: 10px; font-size: 0.7rem; }
            </style>
            
            <div class="config-section">
                <h3>📊 Real-time System Metrics</h3>
                
                <div class="stats-grid">
                    <div class="stat-card">
                        <div class="stat-icon">💬</div>
                        <div class="stat-value" id="totalChatsMonitoring">-</div>
                        <div class="stat-label">Total Conversations</div>
                    </div>
                    
                    <div class="stat-card">
                        <div class="stat-icon">⚡</div>
                        <div class="stat-value" id="avgResponseTimeMonitoring">-</div>
                        <div class="stat-label">Avg Response Time (ms)</div>
                    </div>
                    
                    <div class="stat-card">
                        <div class="stat-icon">✅</div>
                        <div class="stat-value" id="successRateMonitoring">-</div>
                        <div class="stat-label">Success Rate</div>
                    </div>
                    
                    <div class="stat-card">
                        <div class="stat-icon">🚨</div>
                        <div class="stat-value" id="escalationRateMonitoring">-</div>
                        <div class="stat-label">Escalation Rate</div>
                    </div>
                </div>
                
                <h4>📋 Recent Activity (Last 10 Chats)</h4>
                <div class="activity-log" id="activityLogMonitoring">
                    <div style="text-align:center; color:#888; padding:20px;">Loading...</div>
                </div>
                
                <div style="margin-top:20px; display:flex; justify-content:space-between; align-items:center;">
                    <button class="btn-add" onclick="window.refreshMonitoringData()">🔄 Refresh Data</button>
                    <span style="color:#888; font-size:0.85rem;">Auto-refresh every 10 seconds</span>
                </div>
            </div>
        `,
        onOpen: async function() {
            let refreshInterval;
            
            window.refreshMonitoringData = async () => {
                try {
                    // Load stats
                    const statsRes = await authFetch('/api/monitoring/stats');
                    const stats = await statsRes.json();
                    
                    document.getElementById('totalChatsMonitoring').innerText = stats.totalChats || 0;
                    document.getElementById('avgResponseTimeMonitoring').innerText = stats.avgResponseTime || 0;
                    document.getElementById('successRateMonitoring').innerText = (stats.successRate || 0) + '%';
                    document.getElementById('escalationRateMonitoring').innerText = (stats.escalationRate || 0) + '%';
                    
                    // Load activity
                    const activityRes = await authFetch('/api/monitoring/activity');
                    const activities = await activityRes.json();
                    
                    const activityLog = document.getElementById('activityLogMonitoring');
                    if (activities.length === 0) {
                        activityLog.innerHTML = '<div style="text-align:center; color:#666; padding:20px;">No activity yet. Start chatting!</div>';
                    } else {
                        activityLog.innerHTML = activities.map(act => {
                            const time = new Date(act.created_at).toLocaleString();
                            const escalatedBadge = act.escalated ? '<span class="badge-escalated">ESCALATED</span>' : '';
                            return `
                                <div class="activity-item">
                                    <div class="activity-time">${time} ${escalatedBadge}</div>
                                    <div class="activity-msg"><strong>User:</strong> ${act.user_message}</div>
                                    <div class="activity-response"><strong>AI:</strong> ${act.ai_response.substring(0, 100)}...</div>
                                    <div style="color:#888; font-size:0.75rem; margin-top:5px;">Response time: ${act.response_time_ms}ms</div>
                                </div>
                            `;
                        }).join('');
                    }
                } catch (e) {
                    console.error('Failed to load monitoring data:', e);
                }
            };
            
            // Initial load
            await window.refreshMonitoringData();
            
            // Auto-refresh every 10 seconds
            refreshInterval = setInterval(window.refreshMonitoringData, 10000);
            
            // Cleanup on close
            window.addEventListener('beforeunload', () => clearInterval(refreshInterval));
        },
        save: function() { 
            showNotification('Monitoring data is real-time, no save needed', 'info'); 
        }
    },

    'media': {
        title: '💬 Media & Voice Settings',
        content: `
            <div class="config-section">
                <h3>Voice & Avatar Configuration</h3>
                <div class="form-group">
                    <label>Voice Mode (TTS/STT):</label>
                    <div class="checkbox-group">
                        <label><input type="checkbox" id="tts" checked> Text-to-Speech (TTS)</label>
                        <label><input type="checkbox" id="stt" checked> Speech-to-Text (STT)</label>
                    </div>
                </div>
                <div class="form-group">
                    <label>Voice Persona:</label>
                    <select id="voicePersona" class="form-control">
                        <option value="female-1">Indonesian Female (Siri-like)</option>
                        <option value="male-1">Indonesian Male (Formal)</option>
                        <option value="neutral">Neutral</option>
                    </select>
                </div>
            </div>
        `,
        onOpen: async function() {
            const data = await loadFeatureConfig('media');
            if (data) {
                if (data.tts !== undefined) document.getElementById('tts').checked = data.tts;
                if (data.stt !== undefined) document.getElementById('stt').checked = data.stt;
                if (data.persona) document.getElementById('voicePersona').value = data.persona;
            }
        },
        save: async function() {
             const data = {
                tts: document.getElementById('tts').checked,
                stt: document.getElementById('stt').checked,
                persona: document.getElementById('voicePersona').value
            };
            await saveFeatureConfig('media', data);
            showNotification('Media settings saved!', 'success');
        }
    },

    'approval-queue': {
        title: '📊 Approval Queue (Escalations)',
        content: `
            <style>
                .approval-item { background: #2a2a35; border: 1px solid #444; padding: 15px; border-radius: 8px; margin-bottom: 10px; }
                .approval-header { display: flex; justify-content: space-between; margin-bottom: 10px; color: #888; font-size: 0.85rem; }
                .approval-content { color: #fff; margin-bottom: 10px; font-style: italic; }
                .approval-reason { background: #1e1e24; padding: 10px; border-radius: 5px; color: #aaa; font-size: 0.9rem; margin-bottom: 10px; }
                .approval-actions { display: flex; gap: 10px; justify-content: flex-end; }
                .btn-approve { background: #00b894; color: white; border: none; padding: 5px 15px; border-radius: 4px; cursor: pointer; }
                .btn-reject { background: #ff7675; color: white; border: none; padding: 5px 15px; border-radius: 4px; cursor: pointer; }
            </style>
            <div class="config-section">
                <h3>🚨 Pending Escalations</h3>
                <p>Permintaan yang membutuhkan konfirmasi manusia atau eskalasi dari AI.</p>
                <div id="approvalList" style="margin-top:20px;">
                    <div style="text-align:center; color:#888;">Loading...</div>
                </div>
            </div>
        `,
        onOpen: async function() {
            window.loadApprovals = async () => {
                const container = document.getElementById('approvalList');
                try {
                    const res = await authFetch('/api/approvals');
                    const items = await res.json();
                    
                    if (items.length === 0) {
                        container.innerHTML = '<div style="text-align:center; color:#666; padding: 20px;">No pending approvals.</div>';
                        return;
                    }

                    container.innerHTML = items.map(item => `
                        <div class="approval-item">
                            <div class="approval-header">
                                <span>#${item.id} • ${item.type}</span>
                                <span>${new Date(item.created_at).toLocaleString()}</span>
                            </div>
                            <div class="approval-content">"${item.content}"</div>
                            <div class="approval-reason">
                                <strong>AI Response/Reason:</strong><br>
                                ${item.request_details}
                            </div>
                            <div class="approval-actions">
                                <button class="btn-reject" onclick="handleApprovalAction(${item.id}, 'reject')">Dismiss</button>
                                <button class="btn-approve" onclick="handleApprovalAction(${item.id}, 'approve')">Approve Escalation</button>
                            </div>
                        </div>
                    `).join('');
                } catch (e) {
                    container.innerHTML = '<div style="color:red">Error loading approvals</div>';
                }
            };

            window.handleApprovalAction = async (id, action) => {
                try {
                    await authFetch(`/api/approvals/${id}/action`, {
                        method: 'POST',
                        headers: {'Content-Type': 'application/json'},
                        body: JSON.stringify({ action })
                    });
                    showNotification(`Request ${action}ed`, 'success');
                    window.loadApprovals(); // Reload list
                } catch (e) {
                    showNotification('Action failed', 'error');
                }
            };

            // Initial load
            window.loadApprovals();
        },
        save: function() { showNotification('Data is managed in real-time.', 'info'); }
    },

    'live-chats': {
        title: '💬 Active Live Chats',
        content: `
            <style>
                .chat-item { display: flex; justify-content: space-between; align-items: center; padding: 12px; background: rgba(65, 105, 255, 0.05); border: 1px solid rgba(65, 105, 255, 0.2); border-radius: 8px; margin-bottom: 10px; }
                .chat-info { flex: 1; }
                .chat-user { font-weight: bold; color: #fff; }
                .chat-status { color: #888; font-size: 0.9rem; margin-top: 3px; }
                .chat-message { color: #aaa; font-size: 0.85rem; margin-top: 5px; font-style: italic; }
                .status-typing { color: #00ff88; }
                .status-idle { color: #ff9500; }
                .chat-actions { display: flex; gap: 8px; }
            </style>
            
            <div class="config-section">
                <h3>Active Conversations Monitor</h3>
                <p>Monitor dan kelola percakapan yang sedang berlangsung secara real-time.</p>
                
                <div id="liveChatsContainer" class="file-list">
                    <div style="text-align:center; color:#888; padding:20px;">Loading active chats...</div>
                </div>
                
                <div style="margin-top:20px; display:flex; justify-content:space-between; align-items:center;">
                    <button class="btn-add" onclick="window.refreshLiveChats()">🔄 Refresh</button>
                    <span style="color:#888; font-size:0.85rem;">Auto-refresh every 5 seconds</span>
                </div>
            </div>
        `,
        onOpen: async function() {
            let refreshInterval;
            
            window.refreshLiveChats = async () => {
                const container = document.getElementById('liveChatsContainer');
                try {
                    // Get recent chats from monitoring API
                    const response = await authFetch('/api/monitoring/activity');
                    const chats = await response.json();
                    
                    // Filter only recent chats (last 5 minutes)
                    const fiveMinutesAgo = Date.now() - (5 * 60 * 1000);
                    const activeChats = chats.filter(chat => {
                        const chatTime = new Date(chat.created_at).getTime();
                        return chatTime > fiveMinutesAgo;
                    });
                    
                    if (activeChats.length === 0) {
                        container.innerHTML = '<div style="text-align:center; color:#666; padding:20px;">No active chats at the moment</div>';
                        return;
                    }
                    
                    container.innerHTML = activeChats.map((chat, index) => {
                        const chatTime = new Date(chat.created_at);
                        const minutesAgo = Math.floor((Date.now() - chatTime.getTime()) / 60000);
                        const statusClass = minutesAgo < 1 ? 'status-typing' : 'status-idle';
                        const statusText = minutesAgo < 1 ? 'Active now' : `Idle ${minutesAgo}m`;
                        
                        return `
                            <div class="chat-item">
                                <div class="chat-info">
                                    <div class="chat-user">👤 User #${1000 + index}</div>
                                    <div class="chat-status ${statusClass}">${statusText}</div>
                                    <div class="chat-message">"${chat.user_message.substring(0, 50)}${chat.user_message.length > 50 ? '...' : ''}"</div>
                                </div>
                                <div class="chat-actions">
                                    <button class="btn-add" onclick="bypassChat(${index}, 'User #${1000 + index}')">🔄 Bypass</button>
                                    <button class="btn-remove" onclick="endChat(${index}, 'User #${1000 + index}')">❌ End Chat</button>
                                </div>
                            </div>
                        `;
                    }).join('');
                } catch (e) {
                    console.error('Failed to load live chats:', e);
                    container.innerHTML = '<div style="color:red">Error loading active chats</div>';
                }
            };
            
            window.bypassChat = (index, userName) => {
                if (confirm(`Bypass AI and transfer ${userName} to human agent?`)) {
                    showNotification(`${userName} bypassed to human agent`, 'success');
                    // In real implementation, this would call an API to transfer the chat
                    setTimeout(() => window.refreshLiveChats(), 500);
                }
            };
            
            window.endChat = (index, userName) => {
                if (confirm(`End chat session with ${userName}?`)) {
                    showNotification(`Chat with ${userName} ended`, 'success');
                    // In real implementation, this would call an API to end the session
                    setTimeout(() => window.refreshLiveChats(), 500);
                }
            };
            
            // Initial load
            await window.refreshLiveChats();
            
            // Auto-refresh every 5 seconds
            refreshInterval = setInterval(window.refreshLiveChats, 5000);
            
            // Cleanup on close
            window.addEventListener('beforeunload', () => clearInterval(refreshInterval));
        },
        save: function() { 
            showNotification('Live chats are monitored in real-time', 'info'); 
        }
    },

    'custom-tool': {
        title: '🛠️ Custom Tool Integrations',
        content: `
            <style>
                .tool-item { display: flex; justify-content: space-between; align-items: center; padding: 12px; background: rgba(65, 105, 255, 0.05); border: 1px solid rgba(65, 105, 255, 0.2); border-radius: 8px; margin-bottom: 10px; }
                .tool-info { flex: 1; }
                .tool-name { font-weight: bold; color: #fff; }
                .tool-api { color: #888; font-size: 0.9rem; margin-top: 3px; }
                .tool-actions { display: flex; gap: 8px; }
                .tool-form { background: #1e1e24; padding: 15px; border-radius: 8px; border: 1px solid #444; margin-top: 15px; display: none; }
            </style>
            
            <div class="config-section">
                <h3>Function Calling & External API</h3>
                <p>Hubungkan agen dengan API eksternal untuk melakukan aksi nyata.</p>
                
                <div class="form-group">
                    <label>Defined Functions:</label>
                    <div id="toolsList" class="file-list">
                        <div style="text-align:center; color:#888; padding:20px;">Loading...</div>
                    </div>
                </div>
                
                <button class="btn-add" onclick="showAddToolForm()">+ Add New Function Definition</button>
                
                <!-- Add/Edit Form -->
                <div id="toolForm" class="tool-form">
                    <h4 id="formTitle">Add New Function</h4>
                    <input type="hidden" id="editingToolIndex" value="-1">
                    
                    <div class="form-group">
                        <label>Function Name:</label>
                        <input type="text" id="toolName" class="form-control" placeholder="e.g., check_order_status">
                    </div>
                    
                    <div class="form-group">
                        <label>API Endpoint:</label>
                        <input type="text" id="toolApi" class="form-control" placeholder="e.g., /api/orders">
                    </div>
                    
                    <div class="form-group">
                        <label>Description:</label>
                        <textarea id="toolDesc" class="form-control" rows="2" placeholder="What does this function do?"></textarea>
                    </div>
                    
                    <div style="display:flex; gap:10px; justify-content:flex-end;">
                        <button class="btn-remove" onclick="cancelToolForm()">Cancel</button>
                        <button class="btn-add" onclick="saveToolFunction()">Save Function</button>
                    </div>
                </div>
            </div>
        `,
        onOpen: async function() {
            // Load tools from backend
            window.loadTools = async () => {
                const container = document.getElementById('toolsList');
                try {
                    const data = await loadFeatureConfig('custom-tool');
                    const tools = data?.tools || [
                        { name: 'check_order_status', api: '/api/orders', description: 'Check customer order status' }
                    ];
                    
                    if (tools.length === 0) {
                        container.innerHTML = '<div style="text-align:center; color:#666; padding:20px;">No functions defined yet. Add your first one!</div>';
                        return;
                    }

                    container.innerHTML = tools.map((tool, index) => `
                        <div class="tool-item">
                            <div class="tool-info">
                                <div class="tool-name">${tool.name}</div>
                                <div class="tool-api">API: ${tool.api}</div>
                                ${tool.description ? `<div class="tool-api">${tool.description}</div>` : ''}
                            </div>
                            <div class="tool-actions">
                                <button class="btn-add" onclick="editTool(${index})">✏️ Edit</button>
                                <button class="btn-remove" onclick="deleteTool(${index}, '${tool.name}')">🗑️ Delete</button>
                            </div>
                        </div>
                    `).join('');
                } catch (e) {
                    container.innerHTML = '<div style="color:red">Error loading tools</div>';
                }
            };

            window.showAddToolForm = () => {
                document.getElementById('toolForm').style.display = 'block';
                document.getElementById('formTitle').innerText = 'Add New Function';
                document.getElementById('editingToolIndex').value = '-1';
                document.getElementById('toolName').value = '';
                document.getElementById('toolApi').value = '';
                document.getElementById('toolDesc').value = '';
            };

            window.cancelToolForm = () => {
                document.getElementById('toolForm').style.display = 'none';
            };

            window.editTool = async (index) => {
                const data = await loadFeatureConfig('custom-tool');
                const tools = data?.tools || [];
                const tool = tools[index];
                
                document.getElementById('toolForm').style.display = 'block';
                document.getElementById('formTitle').innerText = 'Edit Function';
                document.getElementById('editingToolIndex').value = index;
                document.getElementById('toolName').value = tool.name;
                document.getElementById('toolApi').value = tool.api;
                document.getElementById('toolDesc').value = tool.description || '';
            };

            window.saveToolFunction = async () => {
                const name = document.getElementById('toolName').value.trim();
                const api = document.getElementById('toolApi').value.trim();
                const description = document.getElementById('toolDesc').value.trim();
                const editIndex = parseInt(document.getElementById('editingToolIndex').value);
                
                if (!name || !api) {
                    showNotification('Function name and API endpoint are required!', 'error');
                    return;
                }

                const data = await loadFeatureConfig('custom-tool');
                let tools = data?.tools || [];
                
                const newTool = { name, api, description };
                
                if (editIndex >= 0) {
                    // Edit existing
                    tools[editIndex] = newTool;
                    showNotification(`Function "${name}" updated!`, 'success');
                } else {
                    // Add new
                    tools.push(newTool);
                    showNotification(`Function "${name}" added!`, 'success');
                }
                
                await saveFeatureConfig('custom-tool', { tools });
                cancelToolForm();
                window.loadTools();
            };

            window.deleteTool = async (index, name) => {
                if (!confirm(`Are you sure you want to delete "${name}"?`)) return;
                
                const data = await loadFeatureConfig('custom-tool');
                let tools = data?.tools || [];
                tools.splice(index, 1);
                
                await saveFeatureConfig('custom-tool', { tools });
                showNotification(`Function "${name}" deleted`, 'success');
                window.loadTools();
            };

            // Initial load
            window.loadTools();
        },
        save: function() { 
            showNotification('Functions are managed in real-time', 'info'); 
        }
    },

    'management-console': {
        title: '🎛️ AI Agent Management',
        content: `
            <style>
                .agent-card { background: #2a2a35; border: 1px solid #444; padding: 15px; border-radius: 8px; margin-bottom: 15px; display: flex; justify-content: space-between; align-items: flex-start; transition: all 0.3s ease; }
                .agent-card:hover { border-color: #4169ff; transform: translateY(-2px); box-shadow: 0 4px 15px rgba(0,0,0,0.3); }
                .agent-card.active-config { border-left: 4px solid #4169ff; background: #2f2f3f; }
                .agent-info { flex: 1; }
                .agent-name { font-weight: bold; color: #fff; font-size: 1.1rem; display: flex; align-items: center; gap: 8px; }
                .agent-desc { color: #888; font-size: 0.9rem; margin-top: 5px; }
                .agent-status { display: inline-block; padding: 3px 10px; border-radius: 12px; font-size: 0.75rem; font-weight: bold; margin-top: 8px; }
                .agent-status.active { background: rgba(0, 184, 148, 0.2); color: #00b894; border: 1px solid rgba(0, 184, 148, 0.3); }
                .agent-status.inactive { background: rgba(99, 110, 114, 0.2); color: #636e72; border: 1px solid rgba(99, 110, 114, 0.3); }
                .agent-actions { display: flex; flex-direction: column; gap: 8px; }
                .btn-config { background: #4169ff; color: white; border: none; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-size: 0.85rem; font-weight: bold; }
                .btn-config:hover { background: #3556d1; }
            </style>
            
            <div class="config-section">
                <h3>🤖 Multi-Agent System</h3>
                <p>Kelola berbagai AI Agent. Pilih agent untuk mengkonfigurasi Identity, Job Spec, dan Guardrails secara spesifik.</p>
                
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                    <h4>Agents List</h4>
                    <button class="btn-add" onclick="window.showCreateAgentModal()">+ Create Agent</button>
                </div>
                
                <div id="agentsList">
                    <div style="text-align:center; color:#888; padding:20px;">Loading agents...</div>
                </div>
            </div>

            <div id="createAgentForm" style="display:none; background:#1e1e24; padding:20px; border-radius:8px; border:1px solid #444; margin-top:20px;">
                <h4>Create New Agent</h4>
                <div class="form-group">
                    <label>Agent Name:</label>
                    <input type="text" id="newAgentName" class="form-control" placeholder="e.g., Marketing Bot">
                </div>
                <div class="form-group">
                    <label>Description:</label>
                    <textarea id="newAgentDesc" class="form-control" rows="2" placeholder="Describe the agent's role..."></textarea>
                </div>
                <div style="display:flex; gap:10px; justify-content:flex-end;">
                    <button class="btn-remove" onclick="document.getElementById('createAgentForm').style.display='none'">Cancel</button>
                    <button class="btn-add" onclick="window.createAgent()">Create Agent</button>
                </div>
            </div>
        `,
        onOpen: async function() {
            window.loadAgents();
        },
        save: function() { 
            showNotification('Configurations are managed per-agent', 'info'); 
        }
    },
    
    
    'widget-appearance': {
        title: '🎨 Widget Appearance & Branding',
        content: `
            <style>
                .preview-box { background: #f0f0f0; padding: 20px; border-radius: 8px; display: flex; justify-content: center; align-items: center; margin-bottom: 20px; height: 300px; position: relative; border: 1px solid #444; }
                .mock-widget { width: 300px; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.2); font-family: sans-serif; }
                .mock-header { background: #6c5ce7; color: white; padding: 15px; display: flex; align-items: center; gap: 10px; }
                .mock-avatar { width: 30px; height: 30px; background: rgba(255,255,255,0.2); border-radius: 50%; display: flex; align-items: center; justify-content: center; }
                .mock-body { height: 150px; background: #fafafa; padding: 15px; }
                .mock-msg { background: #eee; padding: 8px 12px; border-radius: 0 10px 10px 10px; width: fit-content; font-size: 0.8rem; color: #333; margin-bottom: 10px; }
                .mock-input { border-top: 1px solid #ddd; padding: 10px; display: flex; gap: 5px; background: white; }
                .mock-send { background: #6c5ce7; color: white; border: none; width: 30px; height: 30px; border-radius: 50%; }
            </style>
            
            <div style="display: flex; gap: 20px;">
                <!-- Config Panel -->
                <div style="flex: 1;">
                    <div class="config-section">
                        <h3>Branding Setup</h3>
                        
                        <div class="form-group">
                            <label>Company Logo / Avatar:</label>
                            <div style="display:flex; gap:10px; align-items:center;">
                                <input type="file" id="logoUpload" accept="image/*" style="display:none;" onchange="handleLogoUpload(event)">
                                <button class="btn-add" onclick="document.getElementById('logoUpload').click()">📁 Upload Logo</button>
                                <span id="logoStatus" style="color:#888; font-size:0.85rem;">No logo uploaded</span>
                            </div>
                            <input type="hidden" id="logoUrl" value="">
                        </div>
                        
                        <div class="form-group">
                            <label>Primary Color (Header & Buttons):</label>
                            <div style="display:flex; gap:10px; align-items:center;">
                                <input type="color" id="themeColor" value="#6c5ce7" style="height:40px; width:60px; padding:0; border:none;" oninput="updateMockWidget()">
                                <input type="text" id="themeColorText" value="#6c5ce7" class="form-control" style="width:100px;" oninput="document.getElementById('themeColor').value=this.value; updateMockWidget()">
                            </div>
                        </div>

                        <div class="form-group">
                            <label>Bot Display Name:</label>
                            <input type="text" id="botName" class="form-control" value="Assistant" oninput="updateMockWidget()">
                        </div>
                        
                        <div class="form-group">
                            <label>Welcome Message:</label>
                            <input type="text" id="welcomeMsg" class="form-control" value="Hello! How can I help you today?" oninput="updateMockWidget()">
                        </div>

                        <div class="form-group">
                            <label>Widget Position:</label>
                            <select id="widgetPos" class="form-control">
                                <option value="bottom-right">Bottom Right</option>
                                <option value="bottom-left">Bottom Left</option>
                            </select>
                        </div>
                    </div>
                </div>

                <!-- Preview Panel -->
                <div style="flex: 1;">
                    <h3>Live Preview</h3>
                    <div class="preview-box">
                        <div class="mock-widget">
                            <div class="mock-header" id="mockHeader">
                                <div class="mock-avatar" id="mockAvatar">🤖</div>
                                <div style="font-weight:bold; font-size:0.95rem;" id="mockName">Assistant</div>
                            </div>
                            <div class="mock-body">
                                <div class="mock-msg" id="mockWelcome">Hello! How can I help you today?</div>
                            </div>
                            <div class="mock-input">
                                <div style="flex:1; background:#eee; height:30px; border-radius:15px;"></div>
                                <button class="mock-send" id="mockBtn">➤</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `,
        save: async function() {
            const data = {
                color: document.getElementById('themeColor').value,
                name: document.getElementById('botName').value,
                welcome: document.getElementById('welcomeMsg').value,
                position: document.getElementById('widgetPos').value,
                logo: document.getElementById('logoUrl').value
            };
            await saveFeatureConfig('widget-appearance', data);
            showNotification('Widget appearance saved!', 'success');
            if(window.applyLiveConfig) window.applyLiveConfig();
        },
        onOpen: async function() {
            // Helper to upload logo
            window.handleLogoUpload = async (event) => {
                const file = event.target.files[0];
                if (!file) return;
                
                const formData = new FormData();
                formData.append('avatar', file);
                
                try {
                    const response = await authFetch('/api/upload-avatar', {
                        method: 'POST',
                        body: formData
                    });
                    const result = await response.json();
                    
                    if (result.url) {
                        document.getElementById('logoUrl').value = result.url;
                        document.getElementById('logoStatus').innerText = '✓ ' + file.name;
                        document.getElementById('logoStatus').style.color = '#00b894';
                        updateMockWidget();
                    }
                } catch (e) {
                    showNotification('Upload failed', 'error');
                }
            };
            
            // Helper to live update preview
            window.updateMockWidget = () => {
                const color = document.getElementById('themeColor').value;
                document.getElementById('themeColorText').value = color;
                document.getElementById('mockHeader').style.background = color;
                document.getElementById('mockBtn').style.background = color;
                
                document.getElementById('mockName').innerText = document.getElementById('botName').value;
                document.getElementById('mockWelcome').innerText = document.getElementById('welcomeMsg').value;
                
                // Update avatar with logo
                const logoUrl = document.getElementById('logoUrl').value;
                const avatarEl = document.getElementById('mockAvatar');
                if (logoUrl) {
                    avatarEl.style.backgroundImage = `url(${logoUrl})`;
                    avatarEl.style.backgroundSize = 'cover';
                    avatarEl.style.backgroundPosition = 'center';
                    avatarEl.innerText = '';
                } else {
                    avatarEl.style.backgroundImage = 'none';
                    avatarEl.innerText = '🤖';
                }
            };

            const data = await loadFeatureConfig('widget-appearance');
            if (data) {
                if(data.color) {
                    document.getElementById('themeColor').value = data.color;
                    document.getElementById('themeColorText').value = data.color;
                }
                if(data.name) document.getElementById('botName').value = data.name;
                if(data.welcome) document.getElementById('welcomeMsg').value = data.welcome;
                if(data.position) document.getElementById('widgetPos').value = data.position;
                if(data.logo) {
                    document.getElementById('logoUrl').value = data.logo;
                    document.getElementById('logoStatus').innerText = '✓ Logo uploaded';
                    document.getElementById('logoStatus').style.color = '#00b894';
                }
            }
            // Trigger update
            if(window.updateMockWidget) window.updateMockWidget();
        }
    },
    
    'auto-labeling': {
        title: '🏷️ Auto Labeling System',
        content: `
            <div class="config-section">
                <h3>Automatic Message Categorization</h3>
                
                <div class="form-group">
                    <label>Enable Auto-Labeling:</label>
                    <input type="checkbox" id="enableLabeling" checked>
                </div>
                
                <div class="label-categories">
                    <h4>Label Categories:</h4>
                    <div class="label-list" id="labelListContainer">
                        <!-- Labels injected via onOpen -->
                        <div class="loading-indicator">Loading labels from database...</div>
                    </div>
                    <button class="btn-add" onclick="addLabel()">+ Add New Label</button>
                </div>
                
                <div class="form-group">
                    <label>Confidence Threshold:</label>
                    <input type="range" id="labelConfidence" min="0" max="100" value="75">
                    <span id="confidenceValue">75%</span>
                </div>
            </div>
        `,
        onOpen: async function() {
            const container = document.getElementById('labelListContainer');
            if (!container) return;
            
            const defaultLabels = [
                { text: 'Question', color: '#00ff88' },
                { text: 'Complaint', color: '#ff9500' },
                { text: 'Info Request', color: '#4169ff' },
                { text: 'Feedback', color: '#b24bf3' }
            ];

            // Load from Backend API
            let savedData = null;
            try {
                savedData = await loadFeatureConfig('auto-labeling');
            } catch (e) { console.error('Error loading config', e); }

            // If empty (first run), use default
            if (!savedData || Object.keys(savedData).length === 0) {
                 savedData = { labels: defaultLabels };
            }
            
            const labels = savedData.labels || defaultLabels;

            container.innerHTML = ''; // Clear loading

            if (savedData.enabled !== undefined) document.getElementById('enableLabeling').checked = savedData.enabled;
            if (savedData.threshold) {
                document.getElementById('labelConfidence').value = savedData.threshold;
                document.getElementById('confidenceValue').textContent = savedData.threshold + '%';
            }

            labels.forEach(l => {
                const item = document.createElement('div');
                item.className = 'label-item active';
                item.innerHTML = `
                    <span class="label-color" style="background: ${l.color}"></span>
                    <input type="text" value="${l.text}" class="form-control" style="width: auto; flex: 1; margin: 0;">
                    <button class="btn-remove" onclick="this.parentElement.remove()">×</button>
                `;
                container.appendChild(item);
            });
        },
        save: async function() {
            const labels = [];
            document.querySelectorAll('#labelListContainer .label-item').forEach(item => {
                labels.push({
                    color: item.querySelector('.label-color').style.background,
                    text: item.querySelector('input').value
                });
            });

            const configData = {
                enabled: document.getElementById('enableLabeling').checked,
                threshold: document.getElementById('labelConfidence').value,
                labels: labels
            };
            
            // Update local state immediately for responsiveness
            aiPlatform.features.autoLabeling = configData;
            
            // Save to Backend Database
            await saveFeatureConfig('auto-labeling', configData);
            
            showNotification('Auto Labeling configuration saved to Server!', 'success');
        }
    },

    'csat-metrics': {
        title: '⭐ CSAT & Satisfaction Metrics',
        content: `
            <div class="config-section">
                <h3>Pengukuran Kepuasan Pelanggan</h3>
                <p>Atur pemicu dan format survei kepuasan pelanggan (CSAT).</p>
                
                <div class="form-group">
                    <label>Waktu Trigger Survei:</label>
                    <div class="checkbox-group">
                        <label><input type="checkbox" checked> Setelah chat berakhir (ditutup)</label>
                        <label><input type="checkbox" checked> Setelah 5 menit inaktivitas</label>
                        <label><input type="checkbox"> Setelah masalah terselesaikan (Auto-detect)</label>
                    </div>
                </div>

                <div class="form-group">
                    <label>Format Pertanyaan:</label>
                    <select id="csatFormat" class="form-control">
                        <option value="stars">Bintang (1-5)</option>
                        <option value="emoji" selected>Emoji (😠 - 😍)</option>
                        <option value="score">Angka (1-10)</option>
                        <option value="yesno">Biner (Helpful/Not Helpful)</option>
                    </select>
                </div>

                <div class="form-group">
                    <label>Pesan Tambahan:</label>
                    <textarea id="csatMessage" class="form-control" rows="2">Bagaimana pengalaman interaksi Anda hari ini?</textarea>
                </div>
            </div>
        `,
        save: async function() {
            const data = {
                trigger: 'Updated',
                format: document.getElementById('csatFormat').value,
                message: document.getElementById('csatMessage').value
            };
            await saveFeatureConfig('csat-metrics', data);
            showNotification('CSAT configuration saved!', 'success');
        },
        onOpen: async function() {
            const data = await loadFeatureConfig('csat-metrics');
            if (data) {
                if (data.format) document.getElementById('csatFormat').value = data.format;
                if (data.message) document.getElementById('csatMessage').value = data.message;
            }
        }
    },



    'social-media': {
        title: '🔗 Integrasi & Embed Code',
        content: `
            <style>
                .embed-tabs { display: flex; gap: 20px; border-bottom: 2px solid #444; margin-bottom: 20px; }
                .embed-tab { padding: 10px 0; cursor: pointer; color: #888; font-weight: bold; position: relative; }
                .embed-tab.active { color: white; }
                .embed-tab.active::after { content: ''; position: absolute; bottom: -2px; left: 0; width: 100%; height: 2px; background: #6c5ce7; }
                
                .code-block-wrapper { position: relative; background: #1e1e24; border-radius: 8px; border: 1px solid #333; overflow: hidden; }
                .code-header { display: flex; justify-content: space-between; align-items: center; padding: 10px 15px; background: #2a2a35; border-bottom: 1px solid #333; }
                .code-lang { color: #aaa; font-size: 0.8rem; font-family: monospace; }
                .btn-copy { background: transparent; border: 1px solid #555; color: #ccc; padding: 4px 10px; border-radius: 4px; font-size: 0.8rem; cursor: pointer; }
                .btn-copy:hover { border-color: #fff; color: white; }
                
                pre { margin: 0; padding: 15px; overflow-x: auto; color: #a29bfe; font-family: 'Fira Code', monospace; font-size: 0.9rem; line-height: 1.5; }
                .token-tag { color: #e84393; }
                .token-attr { color: #00b894; }
                .token-str { color: #fdcb6e; }
                
                .embed-instructions { margin-top: 20px; font-size: 0.9rem; color: #ccc; }
                .embed-sub { display: none; }
                .embed-sub.active { display: block; }
            </style>

            <div class="config-section">
                <h3>Embed in website or use as API</h3>
                
                <div class="embed-tabs">
                     <div class="embed-tab active" onclick="switchEmbedTab('html')">&lt;/&gt; Embed HTML</div>
                     <div class="embed-tab" onclick="switchEmbedTab('js')">JavaScript</div>
                     <div class="embed-tab" onclick="switchEmbedTab('curl')">CURL</div>
                </div>

                <!-- HTML Embed -->
                <div id="tab-html" class="embed-sub active">
                    <p class="embed-instructions">Paste this anywhere in the <code>&lt;body&gt;</code> tag of your html file.</p>
                    <div class="code-block-wrapper">
                        <div class="code-header">
                            <span class="code-lang">HTML</span>
                            <button class="btn-copy" onclick="copyCode(this)">Copy Code</button>
                        </div>
                        <pre><code><span class="token-tag">&lt;script</span> <span class="token-attr">type</span>=<span class="token-str">"module"</span><span class="token-tag">&gt;</span>
  <span class="token-tag">import</span> Chatbot <span class="token-tag">from</span> <span class="token-str">"http://localhost:3000/embed.js"</span>
  Chatbot.init({
    <span class="token-attr">chatflowid</span>: <span class="token-str">"hackathon-agent-v1"</span>,
    <span class="token-attr">apiHost</span>: <span class="token-str">"http://localhost:3000"</span>,
    <span class="token-attr">theme</span>: {
        <span class="token-attr">button</span>: { <span class="token-attr">backgroundColor</span>: <span class="token-str">"#6c5ce7"</span> },
        <span class="token-attr">chatWindow</span>: { <span class="token-attr">backgroundColor</span>: <span class="token-str">"#1e1e24"</span> }
    }
  })
<span class="token-tag">&lt;/script&gt;</span></code></pre>
                    </div>
                </div>

                <!-- JS API -->
                <div id="tab-js" class="embed-sub">
                    <p class="embed-instructions">Use fetch to interact with the API directly.</p>
                    <div class="code-block-wrapper">
                        <div class="code-header">
                            <span class="code-lang">JavaScript</span>
                            <button class="btn-copy" onclick="copyCode(this)">Copy Code</button>
                        </div>
                         <pre><code><span class="token-tag">const</span> response = <span class="token-tag">await</span> fetch(<span class="token-str">'http://localhost:3000/api/chat'</span>, {
    <span class="token-attr">method</span>: <span class="token-str">'POST'</span>,
    <span class="token-attr">headers</span>: {
        <span class="token-str">'Content-Type'</span>: <span class="token-str">'application/json'</span>
    },
    <span class="token-attr">body</span>: JSON.stringify({
        <span class="token-attr">message</span>: <span class="token-str">'Halo, apa kabar?'</span>
    })
});

<span class="token-tag">const</span> data = <span class="token-tag">await</span> response.json();
console.log(data);</code></pre>
                    </div>
                </div>

                <!-- CURL -->
                <div id="tab-curl" class="embed-sub">
                     <p class="embed-instructions">Test from your terminal.</p>
                    <div class="code-block-wrapper">
                        <div class="code-header">
                            <span class="code-lang">BASH</span>
                            <button class="btn-copy" onclick="copyCode(this)">Copy Code</button>
                        </div>
                        <pre><code>curl -X POST \
  http://localhost:3000/api/chat \
  -H <span class="token-str">'Content-Type: application/json'</span> \
  -d <span class="token-str">'{ "message": "Halo!" }'</span></code></pre>
                    </div>
                </div>

            </div>
        `,
        save: function() { showNotification('Integration settings saved (Mock)!', 'info'); },
        onOpen: function() {
            // Helper for tabs
            window.switchEmbedTab = (tabName) => {
                document.querySelectorAll('.embed-tab').forEach(t => t.classList.remove('active'));
                document.querySelectorAll('.embed-sub').forEach(c => c.classList.remove('active'));
                
                // Add active class manually based on click (simple implementation)
                event.target.classList.add('active');
                document.getElementById('tab-' + tabName).classList.add('active');
            };
            
            window.copyCode = (btn) => {
                const code = btn.parentElement.nextElementSibling.innerText;
                navigator.clipboard.writeText(code);
                const originalText = btn.innerText;
                btn.innerText = 'Copied!';
                setTimeout(() => btn.innerText = originalText, 2000);
            };
        }
    },
    
    'monitoring-room': {
        title: '📺 System Monitoring & Analytics',
        content: `
            <style>
                .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px; margin-bottom: 30px; }
                .stat-card { background: #2a2a35; padding: 20px; border-radius: 8px; text-align: center; }
                .stat-icon { font-size: 2rem; margin-bottom: 10px; }
                .stat-value { font-size: 2rem; font-weight: bold; color: #fff; margin: 10px 0; }
                .stat-label { color: #888; font-size: 0.9rem; }
                .activity-log { background: #1e1e24; padding: 15px; border-radius: 8px; max-height: 400px; overflow-y: auto; }
                .activity-item { padding: 10px; border-bottom: 1px solid #333; }
                .activity-item:last-child { border-bottom: none; }
                .activity-time { color: #888; font-size: 0.8rem; }
                .activity-msg { color: #fff; margin: 5px 0; }
                .activity-response { color: #aaa; font-size: 0.9rem; }
                .badge-escalated { background: #ff7675; color: white; padding: 2px 8px; border-radius: 10px; font-size: 0.7rem; }
            </style>
            
            <div class="config-section">
                <h3>📊 Real-time System Metrics</h3>
                
                <div class="stats-grid">
                    <div class="stat-card">
                        <div class="stat-icon">💬</div>
                        <div class="stat-value" id="totalChats">-</div>
                        <div class="stat-label">Total Conversations</div>
                    </div>
                    
                    <div class="stat-card">
                        <div class="stat-icon">⚡</div>
                        <div class="stat-value" id="avgResponseTime">-</div>
                        <div class="stat-label">Avg Response Time (ms)</div>
                    </div>
                    
                    <div class="stat-card">
                        <div class="stat-icon">✅</div>
                        <div class="stat-value" id="successRate">-</div>
                        <div class="stat-label">Success Rate</div>
                    </div>
                    
                    <div class="stat-card">
                        <div class="stat-icon">🚨</div>
                        <div class="stat-value" id="escalationRate">-</div>
                        <div class="stat-label">Escalation Rate</div>
                    </div>
                </div>
                
                <h4>📋 Recent Activity (Last 10 Chats)</h4>
                <div class="activity-log" id="activityLog">
                    <div style="text-align:center; color:#888; padding:20px;">Loading...</div>
                </div>
                
                <div style="margin-top:20px; display:flex; justify-content:space-between; align-items:center;">
                    <button class="btn-add" onclick="window.refreshMonitoring()">🔄 Refresh Data</button>
                    <span style="color:#888; font-size:0.85rem;">Auto-refresh every 10 seconds</span>
                </div>
            </div>
        `,
        onOpen: async function() {
            let refreshInterval;
            
            window.refreshMonitoring = async () => {
                try {
                    // Load stats
                    const statsRes = await authFetch('/api/monitoring/stats');
                    const stats = await statsRes.json();
                    
                    document.getElementById('totalChats').innerText = stats.totalChats || 0;
                    document.getElementById('avgResponseTime').innerText = stats.avgResponseTime || 0;
                    document.getElementById('successRate').innerText = (stats.successRate || 0) + '%';
                    document.getElementById('escalationRate').innerText = (stats.escalationRate || 0) + '%';
                    
                    // Load activity
                    const activityRes = await authFetch('/api/monitoring/activity');
                    const activities = await activityRes.json();
                    
                    const activityLog = document.getElementById('activityLog');
                    if (activities.length === 0) {
                        activityLog.innerHTML = '<div style="text-align:center; color:#666; padding:20px;">No activity yet. Start chatting!</div>';
                    } else {
                        activityLog.innerHTML = activities.map(act => {
                            const time = new Date(act.created_at).toLocaleString();
                            const escalatedBadge = act.escalated ? '<span class="badge-escalated">ESCALATED</span>' : '';
                            return `
                                <div class="activity-item">
                                    <div class="activity-time">${time} ${escalatedBadge}</div>
                                    <div class="activity-msg"><strong>User:</strong> ${act.user_message}</div>
                                    <div class="activity-response"><strong>AI:</strong> ${act.ai_response.substring(0, 100)}...</div>
                                    <div style="color:#888; font-size:0.75rem; margin-top:5px;">Response time: ${act.response_time_ms}ms</div>
                                </div>
                            `;
                        }).join('');
                    }
                } catch (e) {
                    console.error('Failed to load monitoring data:', e);
                }
            };
            
            // Initial load
            await window.refreshMonitoring();
            
            // Auto-refresh every 10 seconds
            refreshInterval = setInterval(window.refreshMonitoring, 10000);
            
            // Cleanup on close (when switching features)
            window.addEventListener('beforeunload', () => clearInterval(refreshInterval));
        },
        save: function() { 
            showNotification('Monitoring data is real-time, no save needed', 'info'); 
        }
    }
};

// Toggle Chat
function toggleChat() {
    const chatAssistant = document.getElementById('chatAssistant');
    const chatToggleBtn = document.getElementById('chatToggleBtn');
    
    if (chatAssistant.classList.contains('hidden')) {
        chatAssistant.classList.remove('hidden');
        chatToggleBtn.style.display = 'none';
        // Sync identity config when chat opens
        if (window.applyLiveConfig) window.applyLiveConfig();
    } else {
        chatAssistant.classList.add('hidden');
        chatToggleBtn.style.display = 'flex';
    }
}

// Close Collection
function closeCollection(button) {
    const collection = button.closest('.feature-collection');
    collection.style.animation = 'slideOutLeft 0.3s ease';
    
    setTimeout(() => {
        collection.classList.add('hidden-collection');
        collection.style.animation = '';
        
        // Show notification with undo option
        showCollectionClosedNotification(collection);
        
        // Update restore button
        updateRestoreButton();
    }, 300);
}

// Show notification when collection is closed
function showCollectionClosedNotification(collection) {
    const collectionTitle = collection.querySelector('.collection-title').textContent.trim();
    
    const notification = document.createElement('div');
    notification.className = 'notification info';
    notification.innerHTML = `
        <div class="notification-content">
            <span class="notification-icon">ℹ️</span>
            <span>Collection hidden: ${collectionTitle}</span>
            <button class="btn-undo" onclick="undoCloseCollection(this)" data-collection-id="${collection.id || collection.querySelector('.collection-body').id}">Undo</button>
        </div>
    `;
    
    notification.style.cssText = `
        position: fixed;
        top: 100px;
        right: 30px;
        background: rgba(65, 105, 255, 0.2);
        border: 1px solid #4169ff;
        color: white;
        padding: 1rem 1.5rem;
        border-radius: 12px;
        backdrop-filter: blur(10px);
        z-index: 10000;
        animation: slideInRight 0.3s ease;
        display: flex;
        align-items: center;
        gap: 1rem;
    `;
    
    document.body.appendChild(notification);
    
    // Store reference to collection
    notification.dataset.collectionElement = collection.outerHTML;
    
    setTimeout(() => {
        if (notification.parentElement) {
            notification.style.animation = 'slideOutRight 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }
    }, 5000);
}

// Undo close collection
function undoCloseCollection(button) {
    const notification = button.closest('.notification');
    const collectionId = button.dataset.collectionId;
    const collection = document.querySelector(`[id="${collectionId}"]`)?.closest('.feature-collection');
    
    if (collection) {
        collection.classList.remove('hidden-collection');
        collection.style.animation = 'slideInLeft 0.3s ease';
        setTimeout(() => {
            collection.style.animation = '';
        }, 300);
    }
    
    notification.remove();
    showNotification('Collection restored!', 'success');
    updateRestoreButton();
}

// Show hidden collections
function showHiddenCollections() {
    const hiddenCollections = document.querySelectorAll('.feature-collection.hidden-collection');
    
    if (hiddenCollections.length === 0) {
        showNotification('No hidden collections to restore', 'info');
        return;
    }
    
    hiddenCollections.forEach((collection, index) => {
        setTimeout(() => {
            collection.classList.remove('hidden-collection');
            collection.style.animation = 'slideInLeft 0.5s ease';
            setTimeout(() => {
                collection.style.animation = '';
            }, 500);
        }, index * 100);
    });
    
    showNotification(`${hiddenCollections.length} collection(s) restored!`, 'success');
    updateRestoreButton();
}

// Update restore button visibility
function updateRestoreButton() {
    const restoreBtn = document.querySelector('.btn-restore');
    const hiddenCollections = document.querySelectorAll('.feature-collection.hidden-collection');
    
    if (hiddenCollections.length > 0) {
        restoreBtn.classList.add('show');
        restoreBtn.style.display = 'block';
    } else {
        restoreBtn.classList.remove('show');
        restoreBtn.style.display = 'none';
    }
}

// Toggle Collection
function toggleCollection(collectionId) {
    const collection = document.getElementById(collectionId);
    const toggle = collection.previousElementSibling.querySelector('.collection-toggle');
    
    if (collection.classList.contains('collapsed')) {
        collection.classList.remove('collapsed');
        toggle.classList.remove('collapsed');
    } else {
        collection.classList.add('collapsed');
        toggle.classList.add('collapsed');
    }
}

// Open Feature Modal
function openFeature(featureId) {
    const config = featureConfigs[featureId];
    if (!config) {
        console.error('Feature not found:', featureId);
        return;
    }
    
    const modal = document.getElementById('featureModal');
    const modalTitle = document.getElementById('modalTitle');
    const modalBody = document.getElementById('modalBody');
    
    modalTitle.textContent = config.title;
    modalBody.innerHTML = config.content;
    
    modal.classList.add('active');
    aiPlatform.activeModals.push(featureId);
    
    // Call onOpen hook if exists (Async Data Load)
    if (config.onOpen) {
        config.onOpen();
    }
    
    // Add event listeners for dynamic controls
    setupModalEventListeners();
}

// Close Modal
function closeModal() {
    const modal = document.getElementById('featureModal');
    modal.classList.remove('active');
    aiPlatform.activeModals.pop();
}

// Save Feature Configuration
async function saveFeature() {
    const currentFeature = aiPlatform.activeModals[aiPlatform.activeModals.length - 1];
    const config = featureConfigs[currentFeature];
    
    if (config && config.save) {
        try {
            await config.save();
            closeModal();
        } catch (e) {
            console.error('Save failed:', e);
            // Error is usually handled by saveAgentConfig notification
        }
    }
}

// Setup Modal Event Listeners
function setupModalEventListeners() {
    // File upload
    const fileUpload = document.getElementById('fileUpload');
    if (fileUpload) {
        fileUpload.addEventListener('change', handleFileUpload);
    }
    
    // Range sliders
    const chunkSize = document.getElementById('chunkSize');
    if (chunkSize) {
        chunkSize.addEventListener('input', function() {
            document.getElementById('chunkValue').textContent = this.value + ' tokens';
        });
    }
    
    const labelConfidence = document.getElementById('labelConfidence');
    if (labelConfidence) {
        labelConfidence.addEventListener('input', function() {
            document.getElementById('confidenceValue').textContent = this.value + '%';
        });
    }

    const confidenceThreshold = document.getElementById('confidenceThreshold');
    if (confidenceThreshold) {
        confidenceThreshold.addEventListener('input', function() {
            document.getElementById('groundingConfidenceValue').textContent = this.value + '%';
        });
    }

    const riskThreshold = document.getElementById('riskThreshold');
    if (riskThreshold) {
        riskThreshold.addEventListener('input', function() {
            document.getElementById('riskThresholdValue').textContent = this.value + '%';
        });
    }
}

// Handle File Upload
function handleFileUpload(event) {
    const files = event.target.files;
    const fileList = document.getElementById('fileList');
    
    Array.from(files).forEach(file => {
        const fileItem = document.createElement('div');
        fileItem.className = 'file-item';
        fileItem.innerHTML = `
            <span>📄 ${file.name}</span>
            <span class="file-size">${(file.size / (1024 * 1024)).toFixed(2)} MB</span>
            <button class="btn-delete" onclick="removeFile(this)">Delete</button>
        `;
        fileList.appendChild(fileItem);
    });
    
    showNotification(`${files.length} file(s) uploaded successfully!`, 'success');
}

// Remove File
function removeFile(button) {
    button.parentElement.remove();
    showNotification('File removed', 'info');
}

// Add Routing Rule
function addRoutingRule() {
    const list = document.getElementById('routingRulesList');
    if (!list) return;
    
    const div = document.createElement('div');
    div.className = 'rule-item';
    div.innerHTML = `
        <input type="text" placeholder="Keyword" class="form-control routing-keyword">
        <select class="form-control routing-target">
            <option value="HR Department">→ HR Department</option>
            <option value="IT Support">→ IT Support</option>
            <option value="Legal Team">→ Legal Team</option>
            <option value="Sales Team">→ Sales Team</option>
        </select>
        <button class="btn-remove" onclick="this.parentElement.remove()">×</button>
    `;
    list.appendChild(div);
}

// Add Guardrail Rule
function addGuardrailRule() {
    const rulesContainer = document.getElementById('customRulesList');
    const newRule = document.createElement('div');
    newRule.className = 'rule-item';
    newRule.innerHTML = `
        <select class="form-control" style="width: 120px; flex: none;">
            <option value="always">Always</option>
            <option value="never">Never</option>
        </select>
        <input type="text" placeholder="Deskripsi aturan..." class="form-control">
        <button class="btn-remove" onclick="this.parentElement.remove()">×</button>
    `;
    rulesContainer.appendChild(newRule);
}

// Add Label
function addLabel() {
    const labelList = document.querySelector('.label-list');
    const newLabel = document.createElement('div');
    newLabel.className = 'label-item active';
    newLabel.innerHTML = `
        <span class="label-color" style="background: #${Math.floor(Math.random()*16777215).toString(16)}"></span>
        <input type="text" placeholder="New Label Name" class="form-control" style="width: auto; flex: 1; margin: 0;">
        <button class="btn-remove" onclick="this.parentElement.remove()">×</button>
    `;
    labelList.appendChild(newLabel);
}

// Chat Functions
async function sendMessage() {
    const input = document.getElementById('chatInput');
    const message = input.value.trim();
    
    if (!message) return;
    
    const messagesContainer = document.getElementById('chatMessages');
    
    // User message
    const userMessage = document.createElement('div');
    userMessage.className = 'chat-message user';
    userMessage.innerHTML = `
        <div class="message-content">
            <p>${message}</p>
        </div>
        <div class="message-avatar">👤</div>
    `;
    messagesContainer.appendChild(userMessage);
    
    input.value = '';
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    
    // Simulate AI response
    // Show thinking indicator
    const thinkingId = 'thinking-' + Date.now();
    const thinkingMessage = document.createElement('div');
    thinkingMessage.className = 'chat-message assistant';
    thinkingMessage.id = thinkingId;
    thinkingMessage.innerHTML = `
        <div class="message-avatar">🤖</div>
        <div class="message-content">
            <p>Scanning documents...</p>
        </div>
    `;
    messagesContainer.appendChild(thinkingMessage);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;

    // Call Backend RAG API
    try {
        const response = await authFetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                message: message,
                agentId: window.selectedAgentId || 1 
            })
        });
        
        const data = await response.json();
        const aiResponse = data.response;
        
        // Replace thinking message with real response
        const msgElement = document.getElementById(thinkingId);
        if (msgElement) {
            msgElement.querySelector('.message-content p').innerText = aiResponse; 
            
            // Handle Escalation UI
            if (data.escalation) {
                const escalationDiv = document.createElement('div');
                escalationDiv.style.marginTop = '10px';
                escalationDiv.style.borderTop = '1px solid #ff5555';
                escalationDiv.style.paddingTop = '10px';
                escalationDiv.innerHTML = `
                    <div style="display:flex; align-items:center; gap:10px; color:#ff5555; font-size:0.9rem; font-weight:bold;">
                        <span>🚨 Escalation Triggered</span>
                        <span style="font-weight:normal; color:#ccc;">Connecting to Human Agent...</span>
                    </div>
                    <button style="margin-top:10px; background:#ff5555; border:none; color:white; padding:5px 15px; border-radius:4px; cursor:pointer;">Contact via WhatsApp</button>
                `;
                msgElement.querySelector('.message-content').appendChild(escalationDiv);
                
                // Optional: Play alert sound
                // new Audio('/alert.mp3').play().catch(e=>{});
            }
        }
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
        
    } catch (e) {
        console.error('Chat Error:', e);
        const msgElement = document.getElementById(thinkingId);
        if (msgElement) {
             msgElement.querySelector('.message-content p').innerText = "Maaf, saya tidak dapat terhubung ke server.";
        }
    }
}
// Removed legacy generateAIResponse function calls
function generateAIResponse_legacy(userMessage) {
    // ... preserved for reference ...
}


// Generate AI Response
function generateAIResponse(userMessage) {
    const responses = {
        'help': 'Saya dapat membantu Anda dengan konfigurasi berbagai fitur AI seperti Knowledge Base, Smart Router, Guardrails, dan banyak lagi. Silakan pilih fitur yang ingin Anda konfigurasikan dari daftar di sebelah kiri.',
        'knowledge': 'Untuk mengatur Knowledge Base, klik pada fitur "Knowledge Base Upload" di bagian Knowledge & RAG Management. Anda dapat upload dokumen PDF, DOCX, atau TXT yang akan menjadi sumber pengetahuan AI.',
        'default': 'Terima kasih atas pertanyaan Anda. Saya siap membantu! Anda dapat menggunakan fitur-fitur berikut:\n\n• Enterprise AI Features untuk konfigurasi dasar\n• Knowledge & RAG Management untuk upload dokumen\n• Governance & Compliance untuk keamanan\n• Actions & Operations untuk otomasi'
    };
    
    const lowerMessage = userMessage.toLowerCase();
    
    if (lowerMessage.includes('help') || lowerMessage.includes('bantuan')) {
        return responses.help;
    } else if (lowerMessage.includes('knowledge') || lowerMessage.includes('dokumen')) {
        return responses.knowledge;
    } else {
        return responses.default;
    }
}

// Show Notification
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <span class="notification-icon">${type === 'success' ? '✅' : type === 'error' ? '❌' : 'ℹ️'}</span>
            <span>${message}</span>
        </div>
    `;
    
    notification.style.cssText = `
        position: fixed;
        top: 100px;
        right: 30px;
        background: ${type === 'success' ? 'rgba(0, 255, 136, 0.2)' : type === 'error' ? 'rgba(255, 59, 92, 0.2)' : 'rgba(65, 105, 255, 0.2)'};
        border: 1px solid ${type === 'success' ? '#00ff88' : type === 'error' ? '#ff3b5c' : '#4169ff'};
        color: white;
        padding: 1rem 1.5rem;
        border-radius: 12px;
        backdrop-filter: blur(10px);
        z-index: 10000;
        animation: slideInRight 0.3s ease;
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOutRight 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// Initialize Platform
function initPlatform() {
    console.log('🚀 AI Platform initialized');
    
    // Add CSS animations
    const style = document.createElement('style');
    style.textContent = `
        @keyframes slideInRight {
            from {
                transform: translateX(400px);
                opacity: 0;
            }
            to {
                transform: translateX(0);
                opacity: 1;
            }
        }
        
        @keyframes slideOutRight {
            from {
                transform: translateX(0);
                opacity: 1;
            }
            to {
                transform: translateX(400px);
                opacity: 0;
            }
        }
        
        @keyframes slideInLeft {
            from {
                transform: translateX(-100px);
                opacity: 0;
            }
            to {
                transform: translateX(0);
                opacity: 1;
            }
        }
        
        @keyframes slideOutLeft {
            from {
                transform: translateX(0);
                opacity: 1;
            }
            to {
                transform: translateX(-100px);
                opacity: 0;
            }
        }
        
        .btn-undo {
            background: linear-gradient(135deg, var(--primary-blue), var(--neon-purple));
            border: none;
            color: white;
            padding: 0.4rem 1rem;
            border-radius: 6px;
            font-weight: 600;
            cursor: pointer;
            font-family: 'Rajdhani', sans-serif;
            transition: all 0.3s ease;
        }
        
        .btn-undo:hover {
            transform: scale(1.05);
            box-shadow: 0 4px 15px rgba(65, 105, 255, 0.5);
        }
        
        .form-control {
            width: 100%;
            padding: 0.75rem;
            background: rgba(65, 105, 255, 0.1);
            border: 1px solid rgba(65, 105, 255, 0.2);
            border-radius: 8px;
            color: white;
            font-family: 'Rajdhani', sans-serif;
            font-size: 1rem;
            margin-top: 0.5rem;
        }
        
        .form-control:focus {
            outline: none;
            border-color: #4169ff;
            box-shadow: 0 0 10px rgba(65, 105, 255, 0.3);
        }
        
        .form-group {
            margin-bottom: 1.5rem;
        }
        
        .form-group label {
            display: block;
            color: #a0aec0;
            margin-bottom: 0.5rem;
            font-weight: 600;
        }
        
        .config-section {
            color: white;
        }
        
        .config-section h3 {
            font-family: 'Orbitron', sans-serif;
            color: #4169ff;
            margin-bottom: 1rem;
        }
        
        .config-section h4 {
            color: #00f0ff;
            margin: 1.5rem 0 1rem 0;
        }
        
        .upload-zone {
            border: 2px dashed rgba(65, 105, 255, 0.3);
            border-radius: 12px;
            padding: 3rem;
            text-align: center;
            cursor: pointer;
            transition: all 0.3s ease;
            margin: 1.5rem 0;
        }
        
        .upload-zone:hover {
            border-color: #4169ff;
            background: rgba(65, 105, 255, 0.05);
        }
        
        .upload-icon {
            font-size: 3rem;
            margin-bottom: 1rem;
        }
        
        .upload-hint {
            color: #64748b;
            font-size: 0.9rem;
            margin-top: 0.5rem;
        }
        
        .file-list {
            margin-top: 1rem;
        }
        
        .file-item {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 0.75rem;
            background: rgba(65, 105, 255, 0.05);
            border: 1px solid rgba(65, 105, 255, 0.2);
            border-radius: 8px;
            margin-bottom: 0.5rem;
        }
        
        .file-size {
            color: #64748b;
            font-size: 0.9rem;
        }
        
        .btn-delete, .btn-remove {
            background: rgba(255, 59, 92, 0.2);
            border: 1px solid #ff3b5c;
            color: #ff3b5c;
            padding: 0.4rem 0.8rem;
            border-radius: 6px;
            cursor: pointer;
            transition: all 0.3s ease;
        }
        
        .btn-delete:hover, .btn-remove:hover {
            background: rgba(255, 59, 92, 0.3);
        }
        
        .btn-add {
            background: rgba(0, 255, 136, 0.2);
            border: 1px solid #00ff88;
            color: #00ff88;
            padding: 0.6rem 1.2rem;
            border-radius: 8px;
            cursor: pointer;
            font-weight: 600;
            margin-top: 1rem;
        }
        
        .btn-add:hover {
            background: rgba(0, 255, 136, 0.3);
        }
        
        .checkbox-group {
            display: flex;
            flex-direction: column;
            gap: 0.75rem;
        }
        
        .checkbox-group label {
            display: flex;
            align-items: center;
            gap: 0.5rem;
            cursor: pointer;
        }
        
        .rule-item {
            display: flex;
            gap: 0.75rem;
            margin-bottom: 0.75rem;
            align-items: center;
        }
        
        .label-list {
            display: flex;
            flex-direction: column;
            gap: 0.75rem;
            margin: 1rem 0;
        }
        
        .label-item {
            display: flex;
            align-items: center;
            gap: 1rem;
            padding: 0.75rem;
            background: rgba(65, 105, 255, 0.05);
            border: 1px solid rgba(65, 105, 255, 0.2);
            border-radius: 8px;
        }
        
        .label-color {
            width: 20px;
            height: 20px;
            border-radius: 50%;
        }
        
        .integration-list {
            display: grid;
            gap: 1rem;
            margin: 1.5rem 0;
        }
        
        .integration-card {
            display: flex;
            align-items: center;
            gap: 1rem;
            padding: 1.5rem;
            background: rgba(65, 105, 255, 0.05);
            border: 1px solid rgba(65, 105, 255, 0.2);
            border-radius: 12px;
        }
        
        .integration-icon {
            font-size: 2.5rem;
        }
        
        .integration-info {
            flex: 1;
        }
        
        .integration-info h4 {
            margin: 0 0 0.5rem 0;
            color: white;
        }
        
        .integration-info p {
            margin: 0;
            color: #64748b;
        }
        
        .btn-connect {
            background: linear-gradient(135deg, #4169ff, #b24bf3);
            border: none;
            color: white;
            padding: 0.6rem 1.5rem;
            border-radius: 8px;
            font-weight: 600;
            cursor: pointer;
        }
        
        .btn-disconnect {
            background: rgba(255, 59, 92, 0.2);
            border: 1px solid #ff3b5c;
            color: #ff3b5c;
            padding: 0.6rem 1.5rem;
            border-radius: 8px;
            font-weight: 600;
            cursor: pointer;
        }
        
        .stats-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 1rem;
            margin: 1.5rem 0;
        }
        
        .stat-card {
            background: rgba(65, 105, 255, 0.1);
            border: 1px solid rgba(65, 105, 255, 0.2);
            border-radius: 12px;
            padding: 1.5rem;
            text-align: center;
        }
        
        .stat-icon {
            font-size: 2rem;
            margin-bottom: 0.5rem;
        }
        
        .stat-value {
            font-size: 2rem;
            font-weight: 700;
            color: #4169ff;
            margin: 0.5rem 0;
        }
        
        .stat-label {
            color: #a0aec0;
            font-size: 0.9rem;
        }
        
        .stat-trend {
            margin-top: 0.5rem;
            font-size: 0.85rem;
        }
        
        .stat-trend.up {
            color: #00ff88;
        }
        
        .stat-trend.down {
            color: #ff9500;
        }
        
        .helper-text {
            color: #64748b;
            font-size: 0.85rem;
            margin-left: 0.5rem;
        }
    `;
    document.head.appendChild(style);
    
    // Enable chat input with Enter key
    const chatInput = document.getElementById('chatInput');
    if (chatInput) {
        chatInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                sendMessage();
            }
        });
    }
    
    // Close modal on ESC key
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            closeModal();
        }
    });
    
    // Close modal on outside click
    const modal = document.getElementById('featureModal');
    if (modal) {
        modal.addEventListener('click', function(e) {
            if (e.target === modal) {
                closeModal();
            }
        });
    }
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        initPlatform();
        if(window.applyLiveConfig) window.applyLiveConfig();
    });
} else {
    initPlatform();
    if(window.applyLiveConfig) window.applyLiveConfig();
}

// --- Knowledge Base Helper Functions ---

window.loadFiles = async function() {
    const fileList = document.getElementById('fileList');
    if (!fileList) return;
    
    fileList.innerHTML = '<p class="text-muted">Loading files...</p>';
    
    try {
        const agentId = window.selectedAgentId || 1;
        const response = await authFetch(`/api/files?agentId=${agentId}`);
        if (!response.ok) throw new Error('Failed to fetch files');
        const files = await response.json();
        
        fileList.innerHTML = '';
        if (files.length === 0) {
            fileList.innerHTML = '<p class="text-muted">No files uploaded yet.</p>';
        } else {
            files.forEach(file => {
                const item = document.createElement('div');
                item.className = 'file-item';
                // Format size
                const size = file.size < 1024 * 1024 
                    ? (file.size / 1024).toFixed(1) + ' KB'
                    : (file.size / (1024 * 1024)).toFixed(1) + ' MB';
                
                item.innerHTML = `
                    <span>📄 ${file.original_name}</span>
                    <span class="file-size">${size}</span>
                    <button class="btn-delete" onclick="removeFile(${file.id}, this)">Delete</button>
                `;
                fileList.appendChild(item);
            });
        }
    } catch (e) {
        console.error('Files loading error:', e);
        fileList.innerHTML = '<p class="text-muted">No documents available. Upload your first document above.</p>';
    }
};

window.handleFileUpload = async function(input) {
    if (input.files.length === 0) return;
    
    const file = input.files[0];
    const formData = new FormData();
    formData.append('file', file);
    
    const uploadBtn = document.querySelector('.upload-zone');
    const originalContent = uploadBtn.innerHTML;
    uploadBtn.innerHTML = '<div class="upload-icon">⏳</div><p>Uploading...</p>';
    uploadBtn.style.pointerEvents = 'none';
    
    try {
        const agentId = window.selectedAgentId || 1;
        formData.append('agentId', agentId);
        
        const response = await authFetch('/api/upload', {
            method: 'POST',
            body: formData
        });
        
        if (!response.ok) throw new Error('Upload failed');
        
        showNotification('File uploaded successfully!', 'success');
        window.loadFiles(); // Refresh list
    } catch (e) {
        console.error(e);
        showNotification('Upload failed: ' + e.message, 'error');
    } finally {
        uploadBtn.innerHTML = originalContent;
        // Re-attach onchange lost by innerHTML replacement if simplified, but better to restore carefully or rely on click logic
         // Since we replaced innerHTML, we might lose the input element if it was inside upload-zone.
         // Let's ensure input is preserved or re-created.
         // Actually, relying on input inside upload-zone which we overwrite is risky.
         // Better Implementation: Don't overwrite invalid HTML structure. Updates below.
        uploadBtn.innerHTML = `
            <div class="upload-icon">📁</div>
            <p>Click to upload or drag & drop</p>
            <p class="upload-hint">Supported: PDF, DOCX, TXT, CSV (Max 50MB)</p>
            <input type="file" id="fileUpload" multiple accept=".pdf,.doc,.docx,.txt,.csv" style="display:none" onchange="handleFileUpload(this)">
        `;
        uploadBtn.style.pointerEvents = 'auto';
    }
};

window.removeFile = async function(id, btn) {
    if (!confirm('Are you sure you want to delete this file?')) return;
    
    const item = btn.closest('.file-item');
    item.style.opacity = '0.5';
    btn.disabled = true;
    
    try {
        const response = await authFetch(`/api/files/${id}`, {
            method: 'DELETE'
        });
        
        if (!response.ok) throw new Error('Delete failed');
        
        showNotification('File deleted!', 'success');
        window.loadFiles(); // Refresh list
    } catch (e) {
        console.error(e);
        showNotification('Deletion failed', 'error');
        item.style.opacity = '1';
        btn.disabled = false;
    }
};

// --- Live Sync Configuration ---

window.applyLiveConfig = async function() {
    console.log('🔄 Syncing Dashboard Config with Chat Interface...');
    
    // FETCH FULL AGENT CONFIG
    const agentId = window.selectedAgentId || 1;
    let agent;
    try {
        const res = await authFetch(`/api/agents/${agentId}`);
        if (!res.ok) return;
        agent = await res.json();
    } catch (e) {
        console.error('Failed to fetch agent for live config:', e);
        return;
    }
    
    let config = {};
    if (agent.configuration) {
        config = typeof agent.configuration === 'string' ? JSON.parse(agent.configuration) : agent.configuration;
    }

    // --- 1. Sync Appearance (Widget Design) ---
    const appearance = config['widget-appearance'] || {};
    
    // Theme Color
    const themeColor = appearance.color || '#6c5ce7';
    const chatHeader = document.querySelector('.chat-header');
    if (chatHeader) chatHeader.style.background = themeColor;
    
    const sendBtn = document.querySelector('.chat-input button');
    if (sendBtn) sendBtn.style.background = themeColor;
    
    const toggleBtn = document.getElementById('chatToggleBtn');
    if (toggleBtn) toggleBtn.style.background = themeColor;

    // Logo / Avatar
    const logoUrl = appearance.logo;
    const avatarEls = document.querySelectorAll('.chat-avatar, .message-avatar');
    avatarEls.forEach(el => {
        if (logoUrl) {
            el.innerHTML = '';
            el.style.backgroundImage = `url(${logoUrl})`;
            el.style.backgroundSize = 'cover';
            el.style.backgroundPosition = 'center';
            el.style.border = 'none';
        } else {
            el.style.backgroundImage = 'none';
            el.innerHTML = '🤖';
            el.style.background = 'rgba(255,255,255,0.2)';
        }
    });

    // --- 2. Sync Identity (Agent Name) ---
    const identity = config.identity || {};
    const botName = appearance.name || identity.name || agent.name;
    
    const nameEl = document.querySelector('.chat-name');
    if (nameEl) {
        nameEl.textContent = botName;
    }
    
    const statusEl = document.querySelector('.chat-status');
    if (statusEl) {
        statusEl.textContent = `${agent.name} • Active`;
    }

    // --- 3. Welcome Message ---
    const welcomeMsg = appearance.welcome || 'Halo! Ada yang bisa saya bantu hari ini?';
    // Update the very first message if it's the default one
    const firstMsgContent = document.querySelector('.chat-messages .assistant .message-content p');
    if (firstMsgContent && aiPlatform.chatHistory.length === 0) {
        firstMsgContent.textContent = welcomeMsg;
    }

    // --- 4. Widget Position ---
    const position = appearance.position || 'bottom-right';
    const chatAssistant = document.getElementById('chatAssistant');
    if (chatAssistant) {
        chatAssistant.style.right = (position === 'bottom-right') ? '20px' : 'auto';
        chatAssistant.style.left = (position === 'bottom-left') ? '20px' : 'auto';
    }
    if (toggleBtn) {
        toggleBtn.style.right = (position === 'bottom-right') ? '20px' : 'auto';
        toggleBtn.style.left = (position === 'bottom-left') ? '20px' : 'auto';
    }
    
    console.log(`✅ Chat Interface Updated for Agent: ${agent.name}`);
};

// Initialize config sync on page load
document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 Initializing AI Platform...');
    if (window.applyLiveConfig) {
        window.applyLiveConfig();
    }
});

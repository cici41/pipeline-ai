const aiPlatform = {
    features: {},
    settings: {},
    chatHistory: [],
    activeModals: []
};

// --- API Helpers (Fullstack) ---
async function saveFeatureConfig(featureId, data) {
    try {
        const response = await fetch(`/api/features/${featureId}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(data)
        });
        if (!response.ok) throw new Error('API Error');
        console.log(`💾 Feature ${featureId} saved to Backend Database`);
    } catch (error) {
        console.error('Save failed:', error);
        showNotification('Failed to save to backend', 'error');
    }
}

async function loadFeatureConfig(featureId) {
    try {
        const response = await fetch(`/api/features/${featureId}`);
        if (!response.ok) throw new Error('API Error');
        const data = await response.json();
        // Merge into local state if data exists
        if (Object.keys(data).length > 0) {
           aiPlatform.features[featureId] = data;
        }
        return data;
    } catch (error) {
        console.error('Load failed:', error);
        return null; // Return null on failure or empty
    }
}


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
        save: function() {
            const mode = document.getElementById('thinkingMode').value;
            const confidence = document.getElementById('showConfidence').checked;
            const reasoning = document.getElementById('logReasoning').checked;
            
            aiPlatform.features.thinkingMode = { mode, confidence, reasoning };
            console.log('Thinking Mode saved:', aiPlatform.features.thinkingMode);
            showNotification('Thinking Mode configuration saved!', 'success');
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
        save: function() {
            aiPlatform.features.identity = {
                name: document.getElementById('agentName').value,
                personality: document.getElementById('personality').value,
                tone: document.getElementById('tone').value,
                language: document.getElementById('language').value
            };
            console.log('Identity saved:', aiPlatform.features.identity);
            showNotification('Identity & Style saved successfully!', 'success');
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
                    <textarea id="greetingMessage" class="form-control" rows="4" style="height: auto;" placeholder="Halo! Ada yang bisa saya bantu?">Halo! Selamat datang di AI Agent Platform Enterprise. Ada yang bisa saya bantu hari ini?</textarea>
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
        save: function() {
            aiPlatform.features.firstMessage = {
                type: document.getElementById('greetingType').value,
                message: document.getElementById('greetingMessage').value,
                delay: document.getElementById('greetingDelay').value,
                quickReplies: document.getElementById('quickReplies').value.split(',').map(s => s.trim())
            };
            console.log('First Message saved:', aiPlatform.features.firstMessage);
            showNotification('First Message settings saved!', 'success');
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
                
                <div class="routing-rules">
                    <h4>Routing Rules:</h4>
                    <div class="rule-item">
                        <input type="text" placeholder="Keyword: HR, recruitment" class="form-control">
                        <select class="form-control">
                            <option>→ HR Department</option>
                            <option>→ IT Support</option>
                            <option>→ Legal Team</option>
                            <option>→ Sales Team</option>
                        </select>
                        <button class="btn-remove">×</button>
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
        save: function() {
            const routing = {
                enabled: document.getElementById('enableRouting').checked,
                fallback: document.getElementById('fallbackDept').value,
                rules: []
            };
            aiPlatform.features.smartRouter = routing;
            console.log('Smart Router saved:', routing);
            showNotification('Smart Router configured!', 'success');
        }
    },

    'job-specification': {
        title: '📋 Job Specification',
        content: `
            <div class="config-section">
                <h3>Definisi Pekerjaan & Role</h3>
                <p>Tetapkan spesifikasi tugas, tanggung jawab, dan batasan pekerjaan agen.</p>
                
                <div class="form-group">
                    <label>Job Title / Role:</label>
                    <input type="text" id="jobTitle" class="form-control" placeholder="e.g. Senior Customer Support, HR Specialist" value="Customer Support Specialist">
                </div>
                
                <div class="form-group">
                    <label>Deskripsi Tugas (Responsibilities):</label>
                    <textarea id="responsibilities" class="form-control" rows="4" placeholder="- Menjawab pertanyaan pelanggan\n- Menangani keluhan\n- Memberikan rekomendasi produk">- Menjawab pertanyaan umum terkait produk dan layanan
- Membantu proses troubleshooting dasar
- Mencatat tiket keluhan pelanggan
- Eskalasi isu kompleks ke tim manusia</textarea>
                </div>
                
                <div class="form-group">
                    <label>Batasan (Limitations):</label>
                    <textarea id="limitations" class="form-control" rows="3" placeholder="Apa yang TIDAK BOLEH dilakukan agen">- Tidak boleh memberikan nasihat keuangan atau hukum
- Tidak boleh menjanjikan diskon di luar yang tertera di sistem
- Tidak memiliki akses ke database kartu kredit user</textarea>
                </div>

                <div class="form-group">
                    <label>Key Performance Indicators (KPIs):</label>
                    <div class="checkbox-group">
                        <label><input type="checkbox" checked> CSAT Score > 4.5</label>
                        <label><input type="checkbox" checked> Response Time < 30s</label>
                        <label><input type="checkbox" checked> Resolution Rate > 80%</label>
                    </div>
                </div>
            </div>
        `,
        save: function() {
            aiPlatform.features.jobSpecification = {
                title: document.getElementById('jobTitle').value,
                responsibilities: document.getElementById('responsibilities').value,
                limitations: document.getElementById('limitations').value
            };
            console.log('Job Specification saved:', aiPlatform.features.jobSpecification);
            showNotification('Job Specification saved!', 'success');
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
                    <input type="file" id="fileUpload" multiple accept=".pdf,.doc,.docx,.txt,.csv" style="display:none">
                </div>
                
                <div class="uploaded-files">
                    <h4>Uploaded Documents:</h4>
                    <div class="file-list" id="fileList">
                        <div class="file-item">
                            <span>📄 company_policy.pdf</span>
                            <span class="file-size">2.3 MB</span>
                            <button class="btn-delete" onclick="removeFile(this)">Delete</button>
                        </div>
                        <div class="file-item">
                            <span>📄 product_catalog.docx</span>
                            <span class="file-size">1.8 MB</span>
                            <button class="btn-delete" onclick="removeFile(this)">Delete</button>
                        </div>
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
        save: function() {
            aiPlatform.features.knowledgeBase = {
                indexMethod: document.getElementById('indexMethod').value,
                chunkSize: document.getElementById('chunkSize').value
            };
            console.log('Knowledge Base saved:', aiPlatform.features.knowledgeBase);
            showNotification('Knowledge Base updated!', 'success');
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
        save: function() {
            aiPlatform.features.verifiedGrounding = {
                strictness: document.getElementById('groundingStrictness').value,
                fallback: document.getElementById('fallbackAction').value,
                threshold: document.getElementById('confidenceThreshold').value
            };
            console.log('Verified Grounding saved:', aiPlatform.features.verifiedGrounding);
            showNotification('Verified Grounding settings saved!', 'success');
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
        save: function() {
            aiPlatform.features.sourceCitation = {
                enabled: document.getElementById('enableCitation').checked,
                style: document.getElementById('citationStyle').value,
                maxCitations: document.getElementById('maxCitations').value
            };
            console.log('Source Citation saved:', aiPlatform.features.sourceCitation);
            showNotification('Source citation settings saved!', 'success');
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
        save: function() {
            const rules = [];
            const ruleItems = document.querySelectorAll('#customRulesList .rule-item');
            ruleItems.forEach(item => {
                const type = item.querySelector('select').value;
                const description = item.querySelector('input').value;
                if (description) {
                    rules.push({ type, description });
                }
            });

            aiPlatform.features.guardrails = {
                enabled: document.getElementById('enableFiltering').checked,
                sensitivity: document.getElementById('sensitivity').value,
                action: document.getElementById('violationAction').value,
                customRules: rules
            };
            console.log('Guardrails saved:', aiPlatform.features.guardrails);
            showNotification('Guardrails with custom rules configured!', 'success');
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
                    <input type="range" id="riskThreshold" min="0" max="100" value="70">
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
        save: function() {
            aiPlatform.features.riskScoring = {
                metrics: 'Updated',
                threshold: document.getElementById('riskThreshold').value,
                action: document.getElementById('riskAction').value
            };
            console.log('Risk Scoring saved:', aiPlatform.features.riskScoring);
            showNotification('Risk Scoring configuration saved!', 'success');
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
                        <label><input type="checkbox" checked> Jawaban dengan Confidence Score < 60%</label>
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
        save: function() {
            aiPlatform.features.humanInTheLoop = {
                escalationTeam: document.getElementById('escalationTeam').value,
                slaTime: document.getElementById('slaTime').value,
                conditions: 'Updated' // Simplified for demo
            };
            console.log('Human-in-the-Loop saved:', aiPlatform.features.humanInTheLoop);
            showNotification('Approval & Escalation settings saved!', 'success');
        }
    },

    'explainability': {
        title: '🔍 Explainability Trace',
        content: `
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
            </div>
        `,
        save: function() {
            aiPlatform.features.explainability = {
                level: document.getElementById('logLevel').value,
                retention: document.getElementById('retention').value
            };
            console.log('Explainability Trace saved:', aiPlatform.features.explainability);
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
        save: function() {
            aiPlatform.features.auditTrail = {
                exportFormat: document.getElementById('auditExportFormat').value
            };
            console.log('Audit Trail settings saved:', aiPlatform.features.auditTrail);
            showNotification('Audit logging configured!', 'success');
        }
    },

    'media': {
        title: '💬 Media & Voice Settings',
        content: `
            <div class="config-section">
                <h3>Voice & Avatar Configuration</h3>
                <p>Konfigurasi kemampuan suara dan avatar visual untuk agen.</p>
                
                <div class="form-group">
                    <label>Voice Mode (TTS/STT):</label>
                    <div class="checkbox-group">
                        <label><input type="checkbox" checked> Text-to-Speech (TTS)</label>
                        <label><input type="checkbox" checked> Speech-to-Text (STT)</label>
                    </div>
                </div>
                <div class="form-group">
                    <label>Voice Persona:</label>
                    <select class="form-control">
                        <option value="female-1" selected>Indonesian Female (Siri-like)</option>
                        <option value="male-1">Indonesian Male (Formal)</option>
                        <option value="neutral">Neutral</option>
                    </select>
                </div>
            </div>
        `,
        save: function() { showNotification('Media settings saved!', 'success'); }
    },

    'approval-queue': {
        title: '📊 Approval Queue',
        content: `
            <div class="config-section">
                <h3>Pending Approvals (Simulasi)</h3>
                <div class="file-list">
                    <div class="file-item">
                        <span>❓ User #2491: "Bagaimana cara refund dana?" (Conf: 45%)</span>
                        <button class="btn-add">Approve</button>
                    </div>
                </div>
            </div>
        `,
        save: function() { showNotification('No changes to save in view mode.', 'info'); }
    },

    'monitoring': {
        title: '📡 System Monitoring',
        content: `
            <div class="config-section">
                <h3>System Health & Metrics</h3>
                <div class="stats-grid">
                    <div class="stat-card">
                        <div class="stat-icon">🟢</div>
                        <div class="stat-value">99.9%</div>
                        <div class="stat-label">Uptime</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-icon">⚡</div>
                        <div class="stat-value">120ms</div>
                        <div class="stat-label">Avg Latency</div>
                    </div>
                </div>
                <div class="form-group">
                    <label>Alert Threshold (Latency > X ms):</label>
                    <input type="number" class="form-control" value="500">
                </div>
            </div>
        `,
        save: function() { showNotification('Monitoring thresholds updated!', 'success'); }
    },

    'live-chats': {
        title: '💬 Active Live Chats',
        content: `
            <div class="config-section">
                <h3>Active Conversations Monitor</h3>
                <div class="file-list">
                    <div class="file-item">
                        <span>👤 User_123 (Sedang mengetik...)</span>
                        <button class="btn-remove">Bypass</button>
                    </div>
                    <div class="file-item">
                        <span>👤 User_999 (Idle 2m)</span>
                        <button class="btn-remove">End Chat</button>
                    </div>
                </div>
            </div>
        `,
        save: function() { showNotification('Action performed successfully.', 'success'); }
    },

    'custom-tool': {
        title: '🛠️ Custom Tool Integrations',
        content: `
            <div class="config-section">
                <h3>Function Calling & External API</h3>
                <p>Hubungkan agen dengan API eksternal untuk melakukan aksi nyata.</p>
                <div class="form-group">
                    <label>Defined Functions:</label>
                    <div class="file-list">
                        <div class="file-item">
                            <span>check_order_status (API: /orders)</span>
                            <button class="btn-remove">Edit</button>
                        </div>
                    </div>
                </div>
                <button class="btn-add">+ Add New Function Definition</button>
            </div>
        `,
        save: function() { showNotification('Tool definitions saved!', 'success'); }
    },

    'management-console': {
        title: '🎛️ Management Console',
        content: `
            <div class="config-section">
                <h3>Admin Control Panel</h3>
                <p>Pusat kontrol navigasi dan status agen secara menyeluruh.</p>
                <div class="stats-grid">
                    <div class="stat-card">
                        <div class="stat-icon">👤</div>
                        <div class="stat-value">Active</div>
                        <div class="stat-label">Agent Status</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-icon">📚</div>
                        <div class="stat-value">12</div>
                        <div class="stat-label">Documents</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-icon">⚡</div>
                        <div class="stat-value">24ms</div>
                        <div class="stat-label">Latency</div>
                    </div>
                </div>

                <div class="form-group">
                    <label>Quick Actions:</label>
                    <div class="file-list">
                        <div class="file-item">
                            <span>🔄 Restart Agent Service</span>
                            <button class="btn-delete">Execute</button>
                        </div>
                        <div class="file-item">
                            <span>🧹 Clear System Cache</span>
                            <button class="btn-delete">Execute</button>
                        </div>
                        <div class="file-item">
                            <span>📦 Backup All Configurations</span>
                            <button class="btn-add">Download</button>
                        </div>
                    </div>
                </div>
            </div>
        `,
        save: function() { showNotification('System actions executed successfully!', 'success'); }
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
        save: function() {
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
            saveFeatureConfig('auto-labeling', configData);
            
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
        save: function() {
            aiPlatform.features.csatMetrics = {
                trigger: 'Updated',
                format: document.getElementById('csatFormat').value,
                message: document.getElementById('csatMessage').value
            };
            console.log('CSAT Metrics saved:', aiPlatform.features.csatMetrics);
            showNotification('CSAT configuration saved!', 'success');
        }
    },



    'social-media': {
        title: '📱 Social Media Integration',
        content: `
            <div class="config-section">
                <h3>Connect Social Media Channels</h3>
                
                <div class="integration-list">
                    <div class="integration-card">
                        <div class="integration-icon">💬</div>
                        <div class="integration-info">
                            <h4>WhatsApp Business</h4>
                            <p>Connect your WhatsApp Business account</p>
                        </div>
                        <button class="btn-connect">Connect</button>
                    </div>
                    
                    <div class="integration-card connected">
                        <div class="integration-icon">📱</div>
                        <div class="integration-info">
                            <h4>Telegram Bot</h4>
                            <p>Token: xxxxxxxx-xxxxx</p>
                        </div>
                        <button class="btn-disconnect">Disconnect</button>
                    </div>
                    
                    <div class="integration-card">
                        <div class="integration-icon">📷</div>
                        <div class="integration-info">
                            <h4>Instagram Direct</h4>
                            <p>Respond to Instagram messages</p>
                        </div>
                        <button class="btn-connect">Connect</button>
                    </div>
                    
                    <div class="integration-card">
                        <div class="integration-icon">🐦</div>
                        <div class="integration-info">
                            <h4>Twitter / X</h4>
                            <p>Handle mentions and DMs</p>
                        </div>
                        <button class="btn-connect">Connect</button>
                    </div>
                </div>
                
                <div class="form-group">
                    <label>Unified Inbox:</label>
                    <input type="checkbox" id="unifiedInbox" checked>
                    <span class="helper-text">Combine all messages in one place</span>
                </div>
            </div>
        `,
        save: function() {
            aiPlatform.features.socialMedia = {
                unifiedInbox: document.getElementById('unifiedInbox').checked
            };
            console.log('Social Media saved:', aiPlatform.features.socialMedia);
            showNotification('Social Media integration updated!', 'success');
        }
    },
    
    'monitoring-room': {
        title: '📺 Monitoring Room',
        content: `
            <div class="config-section">
                <h3>Real-time Analytics Dashboard</h3>
                
                <div class="stats-grid">
                    <div class="stat-card">
                        <div class="stat-icon">💬</div>
                        <div class="stat-value">1,234</div>
                        <div class="stat-label">Total Conversations</div>
                        <div class="stat-trend up">+12% from last week</div>
                    </div>
                    
                    <div class="stat-card">
                        <div class="stat-icon">⭐</div>
                        <div class="stat-value">4.8</div>
                        <div class="stat-label">Avg CSAT Score</div>
                        <div class="stat-trend up">+0.3 from last week</div>
                    </div>
                    
                    <div class="stat-card">
                        <div class="stat-icon">⚡</div>
                        <div class="stat-value">2.5m</div>
                        <div class="stat-label">Avg Response Time</div>
                        <div class="stat-trend down">-0.5m from last week</div>
                    </div>
                    
                    <div class="stat-card">
                        <div class="stat-icon">✅</div>
                        <div class="stat-value">89%</div>
                        <div class="stat-label">Resolution Rate</div>
                        <div class="stat-trend up">+5% from last week</div>
                    </div>
                </div>
                
                <div class="chart-container">
                    <h4>Conversation Volume (Last 7 Days)</h4>
                    <canvas id="conversationChart"></canvas>
                </div>
                
                <div class="form-group">
                    <label>Refresh Rate:</label>
                    <select id="refreshRate" class="form-control">
                        <option value="5">5 seconds</option>
                        <option value="10" selected>10 seconds</option>
                        <option value="30">30 seconds</option>
                        <option value="60">1 minute</option>
                    </select>
                </div>
            </div>
        `,
        save: function() {
            aiPlatform.features.monitoring = {
                refreshRate: document.getElementById('refreshRate').value
            };
            console.log('Monitoring saved:', aiPlatform.features.monitoring);
            showNotification('Monitoring settings updated!', 'success');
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
function saveFeature() {
    const currentFeature = aiPlatform.activeModals[aiPlatform.activeModals.length - 1];
    const config = featureConfigs[currentFeature];
    
    if (config && config.save) {
        config.save();
        closeModal();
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
    const rulesContainer = document.querySelector('.routing-rules');
    const newRule = document.createElement('div');
    newRule.className = 'rule-item';
    newRule.innerHTML = `
        <input type="text" placeholder="Keyword" class="form-control">
        <select class="form-control">
            <option>→ HR Department</option>
            <option>→ IT Support</option>
            <option>→ Legal Team</option>
            <option>→ Sales Team</option>
        </select>
        <button class="btn-remove" onclick="this.parentElement.remove()">×</button>
    `;
    rulesContainer.insertBefore(newRule, rulesContainer.lastElementChild);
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
function sendMessage() {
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
    setTimeout(() => {
        const aiResponse = generateAIResponse(message);
        const aiMessage = document.createElement('div');
        aiMessage.className = 'chat-message assistant';
        aiMessage.innerHTML = `
            <div class="message-avatar">🤖</div>
            <div class="message-content">
                <p>${aiResponse}</p>
            </div>
        `;
        messagesContainer.appendChild(aiMessage);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }, 1000);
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
    document.addEventListener('DOMContentLoaded', initPlatform);
} else {
    initPlatform();
}

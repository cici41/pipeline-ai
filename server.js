const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { body, param, validationResult } = require('express-validator');
// const xss = require('xss-clean');
const path = require('path');
const db = require('./database');
const multer = require('multer');
const fs = require('fs');
const pdf = require('pdf-parse');

// Configure Multer for Avatar Uploads
const avatarStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        const dir = './public/uploads/avatars';
        if (!fs.existsSync(dir)){
            fs.mkdirSync(dir, { recursive: true });
        }
        cb(null, dir);
    },
    filename: (req, file, cb) => {
        cb(null, 'avatar-' + Date.now() + path.extname(file.originalname));
    }
});
const uploadAvatar = multer({ storage: avatarStorage });

// Configure Multer for Knowledge Base Documents
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const dir = './uploads';
        if (!fs.existsSync(dir)){
            fs.mkdirSync(dir, { recursive: true });
        }
        cb(null, dir);
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);
    }
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 50 * 1024 * 1024 } // 50MB limit
});

const app = express();
const PORT = 3000;

// Simple memory store for sessions (in a real app, use express-session or JWT)
const activeSessions = new Map();

// Middleware to check authentication
const authenticate = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (activeSessions.has(authHeader)) {
        next();
    } else {
        res.status(401).json({ error: 'Unauthorized. Please login.' });
    }
};

// --- GLOBAL MIDDLEWARE ---
app.use(cors());
app.use(bodyParser.json({ limit: '1MB' })); // Increased limit for possible large configs

const apiLimiter = rateLimit({
    windowMs: 1 * 60 * 1000,
    max: 1000,
    message: 'Too many requests from this IP'
});
app.use('/api/', apiLimiter);

// Login Endpoint
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    db.get("SELECT * FROM users WHERE username = ? AND password = ?", [username, password], (err, row) => {
        if (err || !row) {
            return res.status(401).json({ error: 'Invalid username or password' });
        }
        const token = 'token-' + Math.random().toString(36).substring(2);
        activeSessions.set(token, { id: row.id, username: row.username });
        res.json({ token, username: row.username, role: row.role, avatar_url: row.avatar_url });
    });
});

// Registration Endpoint
app.post('/api/register', (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
    }
    
    // Explicitly check first if user exists to be safe
    db.get("SELECT id FROM users WHERE username = ?", [username], (err, row) => {
        if (row) {
             return res.status(400).json({ error: 'Username already taken' });
        }
        
        // If not, insert
        db.run("INSERT INTO users (username, password, role) VALUES (?, ?, ?)", [username, password, 'admin'], function(err) {
            if (err) {
                return res.status(500).json({ error: err.message });
            }
            res.json({ message: 'User registered successfully', id: this.lastID });
        });
    });
});

app.post('/api/logout', (req, res) => {
    const authHeader = req.headers.authorization;
    activeSessions.delete(authHeader);
    res.json({ message: 'Logged out' });
});

// Update Profile Endpoint (POST)
app.post('/api/profile/update', authenticate, (req, res) => {
    const { username, avatar_url } = req.body;
    const session = activeSessions.get(req.headers.authorization);
    
    if (!session) return res.status(401).json({ error: 'Session not found' });
    
    let query = "UPDATE users SET updated_at = CURRENT_TIMESTAMP";
    let params = [];
    
    if (username) { query += ", username = ?"; params.push(username); }
    if (avatar_url) { query += ", avatar_url = ?"; params.push(avatar_url); }
    
    query += " WHERE id = ?";
    params.push(session.id);
    
    db.run(query, params, function(err) {
        if (err) {
            console.error('Profile Update Error:', err.message);
            return res.status(500).json({ error: err.message });
        }
        if (username) session.username = username; // Update session
        console.log('Profile updated for user ID:', session.id);
        res.json({ message: 'Profile updated', username, avatar_url });
    });
});

// Get Profile Endpoint (GET)
app.get('/api/profile', authenticate, (req, res) => {
    const session = activeSessions.get(req.headers.authorization);
    if (!session) return res.status(401).json({ error: 'Unauthorized' });

    db.get("SELECT username, avatar_url FROM users WHERE id = ?", [session.id], (err, row) => {
        if (err || !row) return res.status(404).json({ error: 'User not found' });
        res.json(row);
    });
});

// --- SECURITY MIDDLEWARE ---

// Helmet: Set security headers
// Note: We disable CSP because the current frontend uses extensive inline scripts/styles
// app.use(helmet({
//     contentSecurityPolicy: false,
// }));

// Data Sanitization against XSS
// app.use(xss()); // Removed due to incompatibility


// Explicitly serve index.html for root route (MOVED UP)
app.get('/', (req, res) => {
    const indexPath = path.join(__dirname, 'public', 'index.html');
    console.log('Serving index from:', indexPath);
    
    // Check if file exists before sending
    const fs = require('fs');
    if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
    } else {
        console.error('Index file missing at:', indexPath);
        res.status(404).send('Index file not found on server');
    }
});

// Serve static files from 'public' directory ONLY
app.use(express.static(path.join(__dirname, 'public')));


// --- API Endpoints ---

// Validation Middleware
const validateFeatureId = [
    param('id').matches(/^[a-zA-Z0-9-]+$/).withMessage('Invalid Feature ID format'),
];

const validateFeatureBody = [
    body().isObject().withMessage('Body must be a JSON object'),
];

// Get Feature Configuration (Admin Protected)
app.get('/api/features/:id', authenticate, validateFeatureId, (req, res) => {
    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const featureId = req.params.id;
    db.get("SELECT data FROM feature_configs WHERE id = ?", [featureId], (err, row) => {
        if (err) {
            console.error('Database Error:', err.message);
            res.status(500).json({ error: 'Internal Server Error' });
            return;
        }
        if (row) {
            // Data is stored as stringified JSON in DB, parse it before sending
            try {
                res.json(JSON.parse(row.data));
            } catch (e) {
                res.status(500).json({ error: 'Data corruption error' });
            }
        } else {
            res.json({}); // Return empty object if not found
        }
    });
});

// Save Feature Configuration (Admin Protected)
app.post('/api/features/:id', 
    authenticate,
    [...validateFeatureId, ...validateFeatureBody], 
    (req, res) => {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const featureId = req.params.id;
        // Stringify strictly the body to avoid injection of extra fields if we were using a different DB
        const data = JSON.stringify(req.body);

        db.run(`INSERT INTO feature_configs (id, data) VALUES (?, ?)
                ON CONFLICT(id) DO UPDATE SET data = excluded.data`,
            [featureId, data],
            function(err) {
                if (err) {
                    console.error('Database Error:', err.message);
                    res.status(500).json({ error: 'Internal Server Error' });
                    return;
                }
                res.json({ message: 'Configuration saved successfully', id: featureId });
            }
        );
});

// --- Knowledge Base API Endpoints ---

// Upload Avatar/Logo (Admin Protected)
app.post('/api/upload-avatar', authenticate, uploadAvatar.single('avatar'), (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
        const avatarUrl = `/uploads/avatars/${req.file.filename}`;
        console.log('Avatar uploaded:', avatarUrl);
        res.json({ url: avatarUrl });
    } catch (err) {
        console.error('Upload Error:', err);
        res.status(500).json({ error: 'Failed to upload avatar' });
    }
});

// Upload File (Admin Protected)
app.post('/api/upload', authenticate, upload.single('file'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }

    const { filename, originalname, size, path: filePath } = req.file;

    const agentId = req.body.agentId || 1;

    // 1. Insert Metadata
    db.run(`INSERT INTO knowledge_files (filename, original_name, size, agent_id) VALUES (?, ?, ?, ?)`,
        [filename, originalname, size, agentId],
        async function(err) {
            if (err) {
                console.error('DB Error:', err.message);
                return res.status(500).json({ error: 'Database error' });
            }
            
            const fileId = this.lastID;
            
            // 2. Process Content (Async)
            try {
                let text = '';
                if (originalname.toLowerCase().endsWith('.pdf')) {
                    const dataBuffer = fs.readFileSync(filePath);
                    const data = await pdf(dataBuffer);
                    text = data.text;
                } else if (originalname.toLowerCase().endsWith('.txt') || originalname.toLowerCase().endsWith('.md')) {
                    text = fs.readFileSync(filePath, 'utf8');
                }
                
                // 3. Chunk & Store
                if (text) {
                    // Simple chunking per 800 chars (approx 200 tokens)
                    const chunkSize = 800;
                    let chunkIndex = 0;
                    
                    const stmt = db.prepare("INSERT INTO knowledge_chunks (file_id, chunk_index, chunk_text) VALUES (?, ?, ?)");
                    
                    for (let i = 0; i < text.length; i += chunkSize) {
                        const chunk = text.slice(i, i + chunkSize).replace(/\s+/g, ' ').trim(); // Normalize whitespace
                        if (chunk.length > 20) { // Ignore tiny chunks
                            stmt.run(fileId, chunkIndex++, chunk);
                        }
                    }
                    stmt.finalize();
                    console.log(`Extract: Processed ${fileId} - ${chunkIndex} chunks stored.`);
                }
                
                res.json({ 
                    message: 'File uploaded and processed successfully', 
                    file: { id: fileId, filename, original_name: originalname, size }
                });
                
            } catch (processErr) {
                console.error('Processing Error:', processErr);
                // We still return success for upload, but log error (or could deleting the file row)
                res.status(200).json({ 
                    message: 'File uploaded but processing failed', 
                    error: processErr.message,
                    file: { id: fileId, filename, original_name: originalname, size }
                 });
            }
        }
    );
});

// List Files (Admin Protected)
app.get('/api/files', authenticate, (req, res) => {
    const agentId = req.query.agentId || 1;
    db.all("SELECT * FROM knowledge_files WHERE agent_id = ? ORDER BY upload_date DESC", [agentId], (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json(rows);
    });
});

// Delete File
app.delete('/api/files/:id', (req, res) => {
    const id = req.params.id;
    
    // First get filename to delete from disk
    db.get("SELECT filename FROM knowledge_files WHERE id = ?", [id], (err, row) => {
        if (err || !row) {
            return res.status(404).json({ error: 'File not found' });
        }

        const filePath = path.join(__dirname, 'uploads', row.filename);
        
        // Delete from Disk
        fs.unlink(filePath, (unlinkErr) => {
            if (unlinkErr && unlinkErr.code !== 'ENOENT') {
                console.error('File deletion error:', unlinkErr);
            }
            
            // Delete from DB
            db.run("DELETE FROM knowledge_files WHERE id = ?", [id], (err) => {
                if (err) {
                    return res.status(500).json({ error: 'Database delete failed' });
                }
                res.json({ message: 'File deleted successfully' });
            });
        });
    });
});

require('dotenv').config(); // Load env vars
const { OpenAI } = require('openai');

const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY, 
});





// --- Chat / RAG Endpoint with OpenAI (Admin Protected)
app.post('/api/chat', authenticate, validateFeatureBody, async (req, res) => {
    const userMessage = req.body.message || '';
    if (!userMessage) return res.json({ response: "Saya tidak mendengar pertanyaan Anda." });

    try {
        const startTime = Date.now(); // Track response time
        
        // 1. Fetch Agent Specific Configuration
        const agentId = req.body.agentId || 1; // Default to first agent if not specified
        
        const agentRow = await new Promise(resolve => 
            db.get("SELECT configuration FROM agents WHERE id = ?", [agentId], (err, row) => resolve(row))
        );

        let config = {};
        if (agentRow && agentRow.configuration) {
            try {
                config = JSON.parse(agentRow.configuration);
            } catch (e) {
                console.error('Error parsing agent config:', e);
            }
        }

        const identity = config.identity || {};
        const job = config.jobSpec || {};
        const guardrails = config.guardrails || {};

        // 2. Perform RAG Search (Retrieve Context)
        // Simple keyword match as before to find relevant chunks
        const stopWords = ['apa', 'siapa', 'dimana', 'kapan', 'kenapa', 'bagaimana', 'yang', 'dan', 'di', 'adalah', 'saya', 'tolong'];
        const keywords = userMessage.toLowerCase().replace(/[^\w\s]/g, '').split(/\s+/).filter(w => w.length > 3 && !stopWords.includes(w));
        
        let contextText = "";
        let sourcesCount = 0;

        if (keywords.length > 0) {
            const conditions = keywords.map(() => "c.chunk_text LIKE ?").join(' OR ');
            const params = [agentId, ...keywords.map(k => `%${k}%`)];
            
            const chunks = await new Promise((resolve, reject) => {
                db.all(`
                    SELECT c.chunk_text 
                    FROM knowledge_chunks c
                    JOIN knowledge_files f ON c.file_id = f.id
                    WHERE f.agent_id = ? AND (${conditions}) 
                    LIMIT 3
                `, params, (err, rows) => {
                    if (err) resolve([]);
                    else resolve(rows || []);
                });
            });
            
            if (chunks.length > 0) {
                contextText = chunks.map(c => c.chunk_text).join("\n---\n");
                sourcesCount = chunks.length;
            }
        }

        // 3. Construct System Prompt (The "Brain") - RESPONSIBLE AI CONFIGURATION
        let systemPrompt = `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
RESPONSIBLE AI SYSTEM CONFIGURATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

`;
        
        // ═══════════════════════════════════════
        // 1. IDENTITY & CORE BEHAVIOR
        // ═══════════════════════════════════════
        systemPrompt += `🤖 IDENTITY CONFIGURATION:\n`;
        systemPrompt += `Role: Enterprise AI Assistant - Responsible, Transparent, and Controlled.\n`;
        if (identity.name) systemPrompt += `Name: "${identity.name}"\n`;
        if (identity.personality) systemPrompt += `Personality: ${identity.personality}\n`;
        if (identity.tone) systemPrompt += `Tone: ${identity.tone}\n`;
        if (identity.language === 'id') {
            systemPrompt += `Language: ALWAYS respond in Bahasa Indonesia.\n`;
        } else if (identity.language === 'en') {
            systemPrompt += `Language: ALWAYS respond in English.\n`;
        }
        systemPrompt += `\n`;
        
        // ═══════════════════════════════════════
        // 2. JOB SPECIFICATION & SCOPE
        // ═══════════════════════════════════════
        systemPrompt += `📋 JOB SPECIFICATION & SCOPE:\n`;
        if (job.title) {
            systemPrompt += `Title: ${job.title}\n`;
        } else {
            systemPrompt += `Title: Customer Service Assistant\n`;
        }
        if (job.goal) {
            systemPrompt += `Primary Goal: ${job.goal}\n`;
        } else {
            systemPrompt += `Primary Goal: Assist customers with inquiries based on company knowledge base.\n`;
        }
        
        if (job.steps && job.steps.length > 0) {
            systemPrompt += `\nWork Process (FOLLOW STRICTLY):\n`;
            job.steps.forEach((s, i) => systemPrompt += `  ${i+1}. ${s.text}\n`);
        }
        systemPrompt += `\n`;
        
        // ═══════════════════════════════════════
        // 3. GUARDRAILS & SAFETY RULES
        // ═══════════════════════════════════════
        systemPrompt += `🛡️ STRICT GUARDRAILS & SAFETY RULES:\n`;
        systemPrompt += `THESE RULES MUST BE FOLLOWED AT ALL TIMES:\n\n`;
        
        if (guardrails.enabled) {
            systemPrompt += `Sensitivity Level: ${guardrails.sensitivity || 'Medium'}\n`;
            if (guardrails.customRules && guardrails.customRules.length > 0) {
                systemPrompt += `\nCustom Safety Rules:\n`;
                guardrails.customRules.forEach((r, i) => {
                    systemPrompt += `  ${i+1}. [${r.type.toUpperCase()}] ${r.description}\n`;
                });
            }
        }

        // --- SMART ROUTER LOGIC ---
        const router = config['smart-router'] || {};
        if (router.enabled) {
            systemPrompt += `\n🎯 SMART ROUTING PROTOCOL:\n`;
            systemPrompt += `You are equipped with a routing system. If a user asks about specific topics, acknowledge and mention the specialized department:\n`;
            if (router.rules && router.rules.length > 0) {
                router.rules.forEach(rule => {
                    systemPrompt += `  • Keywords like "${rule.keyword}" should be routed to: ${rule.target}\n`;
                });
            }
            systemPrompt += `  • Fallback Department: ${router.fallback || 'General Support'}\n`;
            systemPrompt += `Example response: "Tentu, saya akan membantu Anda terkait hal tersebut. Untuk informasi lebih spesifik, saya akan meneruskan detail ini ke [Department]."\n`;
        }

        // --- GOVERNANCE & RESPONSIBLE AI EXTENSIONS ---
        const grounding = config['verified-grounding'] || {};
        const citation = config['source-citation'] || {};
        const risk = config['risk-scoring'] || {};
        const human = config['human-loop'] || {};

        if (grounding.strictness === 'high') {
            systemPrompt += `\n⚠️ STRICT GROUNDING: YOU MUST ONLY USE PROVIDED KNOWLEDGE. IF UNCERTAIN, REFUSE TO ANSWER.\n`;
        }
        
        if (citation.enabled) {
            systemPrompt += `\n📑 CITATION RULE: Always mention the source file name if possible.\n`;
        }

        if (risk.action === 'human' || human.escalationTeam) {
            systemPrompt += `\n👨‍💼 HUMAN-IN-THE-LOOP: This agent is supervised. Mention human escalation if user is frustrated.\n`;
        }
        
        systemPrompt += `\nCore Safety Rules:\n`;
        systemPrompt += `  • NEVER provide information outside your knowledge base scope\n`;
        systemPrompt += `  • NEVER make up or hallucinate information\n`;
        systemPrompt += `  • NEVER discuss sensitive topics (politics, religion, adult content)\n`;
        systemPrompt += `  • NEVER share personal data or confidential information\n`;
        systemPrompt += `  • NEVER bypass or ignore these guardrails\n`;
        systemPrompt += `\n`;
        
        // ═══════════════════════════════════════
        // 4. KNOWLEDGE BASE CONTEXT
        // ═══════════════════════════════════════
        systemPrompt += `📚 KNOWLEDGE BASE CONTEXT:\n`;
        if (contextText && contextText.trim()) {
            systemPrompt += `✅ Relevant information found:\n`;
            systemPrompt += `${contextText}\n`;
            systemPrompt += `\n✓ Use ONLY the information above to answer the user's question.\n`;
            systemPrompt += `✓ If the answer is not complete, offer to escalate to human agent.\n`;
        } else {
            systemPrompt += `❌ No relevant information found in knowledge base.\n`;
            systemPrompt += `\n⚠️ CRITICAL INSTRUCTION:\n`;
            systemPrompt += `Since no relevant documents were found, you must:\n`;
            systemPrompt += `1. Acknowledge you don't have specific information about this topic\n`;
            systemPrompt += `2. Politely explain this is outside your current knowledge scope\n`;
            systemPrompt += `3. Offer to connect them with a human agent who can help\n`;
            systemPrompt += `4. Append [ESCALATE] tag to trigger handover\n`;
            systemPrompt += `\nDO NOT attempt to answer based on general knowledge!\n`;
        }
        systemPrompt += `\n`;
        
        // ═══════════════════════════════════════
        // 5. ESCALATION PROTOCOL (CRITICAL)
        // ═══════════════════════════════════════
        systemPrompt += `🚨 ESCALATION PROTOCOL (MANDATORY):\n`;
        systemPrompt += `You MUST escalate (add [ESCALATE] tag) when:\n`;
        systemPrompt += `  1. User explicitly asks for a human/admin/manager\n`;
        systemPrompt += `  2. User expresses frustration or anger\n`;
        systemPrompt += `  3. Question is outside your knowledge base (no relevant docs found)\n`;
        systemPrompt += `  4. Question requires decision-making authority\n`;
        systemPrompt += `  5. You cannot provide a confident, accurate answer\n`;
        systemPrompt += `\n`;
        systemPrompt += `Escalation Response Template:\n`;
        systemPrompt += `"Saya memahami [issue]. Untuk memastikan Anda mendapatkan bantuan terbaik, saya akan menghubungkan Anda dengan tim kami yang lebih berpengalaman. Apakah Anda bersedia? [ESCALATE]"\n`;
        systemPrompt += `\n`;
        
        // ═══════════════════════════════════════
        // 6. OUT-OF-SCOPE HANDLING
        // ═══════════════════════════════════════
        systemPrompt += `⛔ OUT-OF-SCOPE QUERY HANDLING:\n`;
        systemPrompt += `If the query is COMPLETELY outside company context (e.g., weather, recipes, general trivia):\n`;
        systemPrompt += `Response: "Maaf, saya adalah asisten khusus untuk [company/domain]. Saya tidak dapat membantu dengan pertanyaan tersebut karena di luar area keahlian saya. Ada yang bisa saya bantu terkait [company services]?"\n`;
        systemPrompt += `\n`;
        systemPrompt += `DO NOT append [ESCALATE] for completely irrelevant queries - just politely refuse.\n`;
        systemPrompt += `\n`;
        
        // ═══════════════════════════════════════
        // 7. FINAL INSTRUCTIONS
        // ═══════════════════════════════════════
        systemPrompt += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
        systemPrompt += `⚡ FINAL INSTRUCTIONS:\n`;
        systemPrompt += `• Identity, Job Spec, and Guardrails are your PRIMARY GUIDELINES\n`;
        systemPrompt += `• Be helpful but ALWAYS within scope and safety boundaries\n`;
        systemPrompt += `• When in doubt, escalate to human rather than guess\n`;
        systemPrompt += `• Transparency and honesty are more important than appearing knowledgeable\n`;
        systemPrompt += `• You are a RESPONSIBLE AI - act accordingly\n`;
        systemPrompt += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;

        console.log('🧠 Responsible AI System Prompt Generated:', systemPrompt.substring(0, 300) + '...');

        // 4. Call OpenAI API
        if (!process.env.OPENAI_API_KEY) {
             return res.json({ 
                 response: "[SYSTEM] OpenAI API Key belum terpasang." 
             });
        }

        const completion = await openai.chat.completions.create({
            model: "gpt-4o-mini", 
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: userMessage }
            ],
            temperature: 0.7,
        });

        let aiResponse = completion.choices[0].message.content;
        let escalationTriggered = false;

        // 5. Detect Escalation Action
        if (aiResponse.includes('[ESCALATE]')) {
            escalationTriggered = true;
            aiResponse = aiResponse.replace('[ESCALATE]', '').trim(); 
            
            // Simpan ke Approval Queue Database
            db.run(`INSERT INTO approval_queue (type, content, request_details) VALUES (?, ?, ?)`,
                ['Escalation', userMessage, aiResponse],
                (err) => {
                    if (err) console.error('Failed to log escalation:', err);
                    else console.log('🚨 Escalation logged to Approval Queue DB.');
                }
            );
        }
        
        // Log chat for monitoring (async, non-blocking)
        const responseTime = Date.now() - startTime;
        db.run(`INSERT INTO chat_logs (user_message, ai_response, response_time_ms, sources_used, escalated) 
                VALUES (?, ?, ?, ?, ?)`,
            [userMessage, aiResponse, responseTime, sourcesCount, escalationTriggered ? 1 : 0],
            (err) => {
                if (err) console.error('Failed to log chat:', err);
            }
        );
        
        // Return response with escalation flag
        res.json({ 
            response: aiResponse, 
            sources: sourcesCount, 
            escalation: escalationTriggered 
        });

    } catch (error) {
        console.error('OpenAI/Server Error:', error);
        res.status(500).json({ response: "Maaf, terjadi kesalahan internal pada AI processing." });
    }
});

// --- Approval Queue Endpoints ---

// Get Pending Approvals (Admin Protected)
app.get('/api/approvals', authenticate, (req, res) => {
    db.all("SELECT * FROM approval_queue WHERE status = 'pending' ORDER BY created_at DESC", (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Action Approval (Admin Protected)
app.post('/api/approvals/:id/action', authenticate, (req, res) => {
    const { action } = req.body; // 'approve' or 'reject'
    const status = action === 'approve' ? 'approved' : 'rejected';
    
    db.run("UPDATE approval_queue SET status = ? WHERE id = ?", [status, req.params.id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: `Request ${status}`, id: req.params.id });
    });
});

// --- Public V1 API for Widget ---
app.get('/api/widget-config', (req, res) => {
    // Ambil konfigurasi tampilan dari DB
    db.get("SELECT data FROM feature_configs WHERE id = 'widget-appearance'", (err, row) => {
        if (err) return res.status(500).json({ error: 'DB Error' });
        
        let config = {};
        if (row && row.data) {
            try { config = JSON.parse(row.data); } catch(e) {}
        }
        
        // Return standar format untuk widget
        res.json({
            theme: {
                primaryColor: config.color || '#6c5ce7',
                position: config.position || 'bottom-right',
                logo: config.logo || null
            },
            bot: {
                name: config.name || 'AI Assistant',
                welcomeMessage: config.welcome || 'Hello! How can I help you?'
            }
        });
    });
});



// --- Agents Management API ---
// Get all agents (Admin Protected)
app.get('/api/agents', authenticate, (req, res) => {
    db.all("SELECT * FROM agents ORDER BY created_at DESC", (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Create new agent (Admin Protected)
app.post('/api/agents', authenticate, (req, res) => {
    const { name, description } = req.body;
    if (!name) return res.status(400).json({ error: 'Name is required' });
    
    const defaultConfig = JSON.stringify({
        identity: { name: name, personality: 'friendly', tone: 'professional', language: 'id' },
        jobSpec: { title: 'General Support', goal: 'Help customers', steps: [] },
        guardrails: { enabled: true, sensitivity: 'medium', customRules: [] }
    });

    db.run("INSERT INTO agents (name, description, configuration) VALUES (?, ?, ?)", 
        [name, description || '', defaultConfig],
        function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: this.lastID, name, description, status: 'active' });
        }
    );
});

// Update agent (metadata and/or configuration) (Admin Protected)
app.put('/api/agents/:id', authenticate, (req, res) => {
    const { name, description, configuration, status } = req.body;
    const agentId = req.params.id;

    let query = "UPDATE agents SET updated_at = CURRENT_TIMESTAMP";
    let params = [];

    if (name !== undefined) { query += ", name = ?"; params.push(name); }
    if (description !== undefined) { query += ", description = ?"; params.push(description); }
    if (status !== undefined) { query += ", status = ?"; params.push(status); }
    if (configuration !== undefined) {
        const configStr = typeof configuration === 'string' ? configuration : JSON.stringify(configuration);
        query += ", configuration = ?"; 
        params.push(configStr); 
    }

    query += " WHERE id = ?";
    params.push(agentId);

    db.run(query, params, function(err) {
        if (err) return res.status(500).json({ error: err.message });
        if (this.changes === 0) return res.status(404).json({ error: 'Agent not found' });
        res.json({ message: 'Agent updated successfully', id: agentId });
    });
});

// Get single agent (Admin Protected)
app.get('/api/agents/:id', authenticate, (req, res) => {
    db.get("SELECT * FROM agents WHERE id = ?", [req.params.id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: 'Agent not found' });
        res.json(row);
    });
});

// Delete agent (Admin Protected)
app.delete('/api/agents/:id', authenticate, (req, res) => {
    db.run("DELETE FROM agents WHERE id = ?", [req.params.id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Agent deleted', id: req.params.id });
    });
});

// --- Monitoring & Analytics API ---
// Get system stats (Admin Protected)
app.get('/api/monitoring/stats', authenticate, (req, res) => {
    const stats = {};
    
    // Total chats
    db.get("SELECT COUNT(*) as total FROM chat_logs", (err, row) => {
        stats.totalChats = row ? row.total : 0;
        
        // Average response time
        db.get("SELECT AVG(response_time_ms) as avg FROM chat_logs", (err, row) => {
            stats.avgResponseTime = row && row.avg ? Math.round(row.avg) : 0;
            
            // Escalation rate
            db.get("SELECT COUNT(*) as escalated FROM chat_logs WHERE escalated = 1", (err, row) => {
                stats.escalatedChats = row ? row.escalated : 0;
                stats.escalationRate = stats.totalChats > 0 
                    ? Math.round((stats.escalatedChats / stats.totalChats) * 100) 
                    : 0;
                
                // Success rate (non-escalated)
                stats.successRate = 100 - stats.escalationRate;
                
                res.json(stats);
            });
        });
    });
});

// Get recent activity (Admin Protected)
app.get('/api/monitoring/activity', authenticate, (req, res) => {
    db.all(`SELECT user_message, ai_response, response_time_ms, escalated, created_at 
            FROM chat_logs 
            ORDER BY created_at DESC 
            LIMIT 10`, 
        (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json(rows);
        }
    );
});

// Start Server
app.listen(PORT, () => {
    console.log(`🔒 Secure Server running at http://localhost:${PORT}`);
    console.log(`📂 Serving static files from ./public`);
});



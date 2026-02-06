
// Basic Flowise-like Embed Script (Mock)
const Chatbot = {
    init: function(config) {
        console.log('Chatbot Embed Initialized', config);
        
        // Buat iframe atau floating button di sini
        const btn = document.createElement('div');
        Object.assign(btn.style, {
            position: 'fixed',
            bottom: '20px',
            right: '20px',
            width: '60px',
            height: '60px',
            borderRadius: '50%',
            backgroundColor: config.theme?.button?.backgroundColor || '#000',
            boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: '9999',
            transition: 'transform 0.3s'
        });
        btn.innerHTML = '💬'; // Icon
        btn.style.fontSize = '30px';
        
        btn.onclick = () => {
             alert('Chatbot Widget Placeholder. \nThis script successfully connected to: ' + config.apiHost);
        };
        
        document.body.appendChild(btn);
    }
};

export default Chatbot;

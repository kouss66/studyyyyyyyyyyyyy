// Main Application Logic

let llmClient;
let agentSystem;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    llmClient = new LLMClient();
    agentSystem = new AgentSystem(llmClient);
    
    setupEventListeners();
    loadSavedConfig();
    updateModelOptions();
});

// Event Listeners
function setupEventListeners() {
    // API Provider change
    document.getElementById('apiProvider').addEventListener('change', (e) => {
        llmClient.provider = e.target.value;
        updateModelOptions();
        toggleLocalUrl();
    });

    // Model change
    document.getElementById('modelSelect').addEventListener('change', (e) => {
        llmClient.model = e.target.value;
    });

    // API Key input
    document.getElementById('apiKey').addEventListener('input', (e) => {
        llmClient.apiKey = e.target.value;
        saveConfig();
    });

    // Local URL input
    document.getElementById('localUrl').addEventListener('input', (e) => {
        llmClient.localUrl = e.target.value;
    });

    // Test Connection
    document.getElementById('testConnection').addEventListener('click', testConnection);

    // Show API Info
    document.getElementById('showApiInfo').addEventListener('click', () => {
        document.getElementById('apiInfoModal').classList.remove('hidden');
    });

    // Close Modal
    document.querySelector('.close').addEventListener('click', () => {
        document.getElementById('apiInfoModal').classList.add('hidden');
    });

    // Form Submit
    document.getElementById('planForm').addEventListener('submit', handleFormSubmit);

    // Export buttons
    document.getElementById('copyPlan').addEventListener('click', copyToClipboard);
    document.getElementById('exportJSON').addEventListener('click', exportAsJSON);
}

// Update model options based on provider
function updateModelOptions() {
    const modelSelect = document.getElementById('modelSelect');
    const models = llmClient.getModelOptions(llmClient.provider);
    
    modelSelect.innerHTML = models.map(m => 
        `<option value="${m.value}">${m.label}</option>`
    ).join('');
    
    llmClient.model = models[0].value;
}

// Toggle local URL field
function toggleLocalUrl() {
    const localUrlGroup = document.getElementById('localUrlGroup');
    localUrlGroup.style.display = llmClient.provider === 'local' ? 'block' : 'none';
}

// Test API Connection
async function testConnection() {
    const btn = document.getElementById('testConnection');
    const status = document.getElementById('connectionStatus');
    
    btn.disabled = true;
    btn.textContent = 'Testing...';
    status.textContent = '';
    
    try {
        const result = await llmClient.testConnection();
        
        if (result.success) {
            status.textContent = '✓ ' + result.message;
            status.className = 'success';
        } else {
            status.textContent = '✗ ' + result.message;
            status.className = 'error';
        }
    } catch (error) {
        status.textContent = '✗ Connection failed: ' + error.message;
        status.className = 'error';
    } finally {
        btn.disabled = false;
        btn.textContent = 'Test Connection';
    }
}

// Handle form submission
async function handleFormSubmit(e) {
    e.preventDefault();
    
    // Check API configuration
    if (llmClient.provider !== 'local' && !llmClient.apiKey) {
        alert('Please enter your API key or switch to Local mode');
        return;
    }
    
    // Collect form data
    const userData = {
        subject: document.getElementById('subject').value,
        currentLevel: document.getElementById('currentLevel').value,
        targetLevel: document.getElementById('targetLevel').value,
        hoursPerWeek: parseInt(document.getElementById('hoursPerWeek').value),
        deadline: document.getElementById('deadline').value,
        goals: document.getElementById('goals').value
    };
    
    // Show agents section
    document.getElementById('agentsSection').classList.remove('hidden');
    document.getElementById('finalPlanSection').classList.add('hidden');
    
    // Reset agents
    resetAgents();
    
    // Disable form
    const generateBtn = document.getElementById('generateBtn');
    generateBtn.disabled = true;
    generateBtn.textContent = '🔄 Generating...';
    
    try {
        // Run agents sequentially
        const curriculumResult = await runCurriculumAgentUI(userData);
        await sleep(500);
        
        const timeResult = await runTimeEstimationAgentUI(curriculumResult, userData);
        await sleep(500);
        
        const criticResult = await runCriticAgentUI(curriculumResult, timeResult, userData);
        await sleep(500);
        
        // Display final plan
        displayFinalPlan(curriculumResult, timeResult, criticResult, userData);
    } catch (error) {
        console.error('Error:', error);
        alert('Error generating plan: ' + error.message);
    } finally {
        generateBtn.disabled = false;
        generateBtn.textContent = '🚀 Generate Study Plan';
    }
}

// Run Curriculum Agent with UI updates
async function runCurriculumAgentUI(userData) {
    const card = document.querySelector('[data-agent="curriculum"]');
    const status = document.getElementById('curriculumStatus');
    const output = document.getElementById('curriculumOutput');
    
    card.classList.add('active');
    status.textContent = 'Working';
    status.classList.add('working');
    output.innerHTML = '<div class="spinner"></div> Analyzing requirements and generating learning roadmap...';
    
    const result = await agentSystem.runCurriculumAgent(userData);
    
    output.innerHTML = `<strong>✓ Roadmap Generated</strong>\n\n` +
        `${result.phases.length} phases over ${result.totalWeeks} weeks\n\n` +
        result.phases.map((p, i) => 
            `${i + 1}. ${p.name} (${p.duration_weeks}w)\n` +
            `   Topics: ${p.topics.slice(0, 3).join(', ')}`
        ).join('\n\n');
    
    status.textContent = 'Complete';
    status.classList.remove('working');
    
    return result;
}

// Run Time Estimation Agent with UI updates
async function runTimeEstimationAgentUI(curriculumData, userData) {
    const card = document.querySelector('[data-agent="time"]');
    const status = document.getElementById('timeStatus');
    const output = document.getElementById('timeOutput');
    
    card.classList.add('active');
    status.textContent = 'Working';
    status.classList.add('working');
    output.innerHTML = '<div class="spinner"></div> Validating schedule feasibility...';
    
    const result = await agentSystem.runTimeEstimationAgent(curriculumData, userData);
    
    output.innerHTML = `<strong>✓ Validation Complete</strong>\n\n` +
        `Total: ${result.totalHours}h over ${curriculumData.totalWeeks} weeks\n` +
        `Pace: ${result.paceAnalysis}\n` +
        `Feasibility: ${result.isFeasible ? '✓ Realistic' : '✗ Needs adjustment'}\n` +
        `Completion: ${result.completion}%\n\n` +
        `Recommendation: ${result.recommendation}`;
    
    status.textContent = 'Complete';
    status.classList.remove('working');
    
    return result;
}

// Run Critic Agent with UI updates
async function runCriticAgentUI(curriculumData, timeData, userData) {
    const card = document.querySelector('[data-agent="critic"]');
    const status = document.getElementById('criticStatus');
    const output = document.getElementById('criticOutput');
    
    card.classList.add('active');
    status.textContent = 'Working';
    status.classList.add('working');
    output.innerHTML = '<div class="spinner"></div> Performing critical review...';
    
    const result = await agentSystem.runCriticAgent(curriculumData, timeData, userData);
    
    output.innerHTML = `<strong>✓ Review Complete</strong>\n\n` +
        `Score: ${result.overallScore}\n` +
        `Severity: ${result.severity}\n\n` +
        `Issues:\n${result.issues.map(i => '• ' + i).join('\n')}\n\n` +
        `Suggestions:\n${result.suggestions.map(s => '• ' + s).join('\n')}`;
    
    status.textContent = 'Complete';
    status.classList.remove('working');
    
    return result;
}

// Display final plan
function displayFinalPlan(curriculumData, timeData, criticData, userData) {
    const section = document.getElementById('finalPlanSection');
    const content = document.getElementById('finalPlanContent');
    
    const html = `
        <div class="plan-meta">
            <h3>${userData.subject} - Study Plan</h3>
            <p>${curriculumData.totalWeeks} weeks | ${timeData.hoursPerWeek}h/week | ${timeData.totalHours}h total</p>
            <p>Status: ${criticData.isValidated ? '✓ Validated' : '⚠ Needs Review'} | Score: ${criticData.overallScore}</p>
        </div>
        
        <div class="plan-roadmap">
            <h4>📚 Learning Roadmap</h4>
            ${curriculumData.phases.map((phase, i) => `
                <div class="phase-card">
                    <strong>${phase.name}</strong> (${phase.duration_weeks} weeks)
                    <ul>
                        ${phase.topics.map(t => `<li>${t}</li>`).join('')}
                    </ul>
                </div>
            `).join('')}
        </div>
        
        <div class="plan-timeline">
            <h4>⏰ Timeline</h4>
            <p>• ${timeData.paceAnalysis} pace</p>
            <p>• ${timeData.recommendation}</p>
        </div>
        
        <div class="plan-review">
            <h4>🔍 Critical Review</h4>
            <p><strong>Issues:</strong></p>
            <ul>${criticData.issues.map(i => `<li>${i}</li>`).join('')}</ul>
            <p><strong>Suggestions:</strong></p>
            <ul>${criticData.suggestions.map(s => `<li>${s}</li>`).join('')}</ul>
        </div>
    `;
    
    content.innerHTML = html;
    section.classList.remove('hidden');
    section.scrollIntoView({ behavior: 'smooth' });
    
    // Store plan for export
    window.currentPlan = { curriculumData, timeData, criticData, userData };
}

// Reset agents
function resetAgents() {
    document.querySelectorAll('.agent-card').forEach(card => {
        card.classList.remove('active');
    });
    document.querySelectorAll('.agent-status').forEach(status => {
        status.textContent = 'Idle';
        status.classList.remove('working');
    });
    document.querySelectorAll('.agent-output').forEach(output => {
        output.innerHTML = '';
    });
}

// Copy to clipboard
function copyToClipboard() {
    const content = document.getElementById('finalPlanContent').innerText;
    navigator.clipboard.writeText(content).then(() => {
        alert('Plan copied to clipboard!');
    });
}

// Export as JSON
function exportAsJSON() {
    if (!window.currentPlan) return;
    
    const json = JSON.stringify(window.currentPlan, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'study-plan.json';
    a.click();
}

// Utilities
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function saveConfig() {
    localStorage.setItem('llm_config', JSON.stringify({
        provider: llmClient.provider,
        apiKey: llmClient.apiKey,
        model: llmClient.model
    }));
}

function loadSavedConfig() {
    const saved = localStorage.getItem('llm_config');
    if (saved) {
        const config = JSON.parse(saved);
        llmClient.provider = config.provider;
        llmClient.apiKey = config.apiKey || '';
        llmClient.model = config.model;
        
        document.getElementById('apiProvider').value = config.provider;
        document.getElementById('apiKey').value = config.apiKey || '';
    }
}

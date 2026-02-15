// LLM API Client - Supports multiple providers with robust error handling

class LLMClient {
    constructor() {
        this.provider = 'groq';
        this.apiKey = '';
        this.model = 'llama-3.1-8b-instant';
        this.localUrl = 'http://localhost:11434';
    }

    // API Endpoints
    getEndpoint() {
        const endpoints = {
            groq: 'https://api.groq.com/openai/v1/chat/completions',
            together: 'https://api.together.xyz/v1/chat/completions',
            openrouter: 'https://openrouter.ai/api/v1/chat/completions',
            huggingface: 'https://api-inference.huggingface.co/models/',
            local: `${this.localUrl}/api/generate`
        };
        return endpoints[this.provider];
    }

    // Model configurations
    getModelOptions(provider) {
        const models = {
            groq: [
                { value: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B (Fast)' },
                { value: 'mixtral-8x7b-32768', label: 'Mixtral 8x7B' }
            ],
            together: [
                { value: 'meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo', label: 'Llama 3.1 8B' },
                { value: 'mistralai/Mistral-7B-Instruct-v0.2', label: 'Mistral 7B' },
                { value: 'Qwen/Qwen2.5-7B-Instruct-Turbo', label: 'Qwen 2.5 7B' }
            ],
            openrouter: [
                { value: 'meta-llama/llama-3-8b-instruct:free', label: 'Llama 3 8B (Free)' },
                { value: 'mistralai/mistral-7b-instruct:free', label: 'Mistral 7B (Free)' }
            ],
            huggingface: [
                { value: 'meta-llama/Meta-Llama-3-8B-Instruct', label: 'Llama 3 8B' },
                { value: 'mistralai/Mistral-7B-Instruct-v0.2', label: 'Mistral 7B' }
            ],
            local: [
                { value: 'llama3.1:8b', label: 'Llama 3.1 8B' },
                { value: 'mistral:7b', label: 'Mistral 7B' },
                { value: 'qwen2.5:7b', label: 'Qwen 2.5 7B' },
                { value: 'phi3:mini', label: 'Phi-3 Mini' }
            ]
        };
        return models[provider] || models.groq;
    }

    // Test connection
    async testConnection() {
        try {
            const response = await this.call('Say "Connection successful!" in one sentence.', { max_tokens: 50 });
            return { success: true, message: 'Connected successfully!' };
        } catch (error) {
            return { success: false, message: error.message };
        }
    }

    // Main API call method
    async call(prompt, options = {}) {
        const {
            max_tokens = 2000,
            temperature = 0.7,
            system = null
        } = options;

        try {
            if (this.provider === 'local') {
                return await this.callLocal(prompt, max_tokens, temperature);
            } else if (this.provider === 'huggingface') {
                return await this.callHuggingFace(prompt, max_tokens);
            } else {
                return await this.callOpenAIFormat(prompt, max_tokens, temperature, system);
            }
        } catch (error) {
            console.error('LLM API Error:', error);
            throw new Error(`API call failed: ${error.message}`);
        }
    }

    // OpenAI-compatible format (Groq, Together, OpenRouter)
    async callOpenAIFormat(prompt, max_tokens, temperature, system) {
        const messages = [];
        
        if (system) {
            messages.push({ role: 'system', content: system });
        }
        
        messages.push({ role: 'user', content: prompt });

        const response = await fetch(this.getEndpoint(), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.apiKey}`,
                ...(this.provider === 'openrouter' && {
                    'HTTP-Referer': window.location.href,
                    'X-Title': 'Multi-Agent Study Planner'
                })
            },
            body: JSON.stringify({
                model: this.model,
                messages: messages,
                max_tokens: max_tokens,
                temperature: temperature
            })
        });

        if (!response.ok) {
            const errorText = await response.text();
            let errorMsg = 'API request failed';
            try {
                const error = JSON.parse(errorText);
                errorMsg = error.error?.message || errorText;
            } catch (e) {
                errorMsg = errorText;
            }
            throw new Error(errorMsg);
        }

        const data = await response.json();
        return data.choices[0].message.content;
    }

    // Hugging Face format
    async callHuggingFace(prompt, max_tokens) {
        const response = await fetch(this.getEndpoint() + this.model, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.apiKey}`
            },
            body: JSON.stringify({
                inputs: prompt,
                parameters: {
                    max_new_tokens: max_tokens,
                    temperature: 0.7,
                    return_full_text: false
                }
            })
        });

        if (!response.ok) {
            throw new Error('Hugging Face API request failed');
        }

        const data = await response.json();
        
        if (Array.isArray(data) && data[0]) {
            return data[0].generated_text || data[0].generation;
        }
        
        throw new Error('Invalid response format from Hugging Face');
    }

    // Local Ollama format
    async callLocal(prompt, max_tokens, temperature) {
        const response = await fetch(this.getEndpoint(), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                model: this.model,
                prompt: prompt,
                stream: false,
                options: {
                    num_predict: max_tokens,
                    temperature: temperature
                }
            })
        });

        if (!response.ok) {
            throw new Error('Local LLM server not responding. Make sure Ollama is running.');
        }

        const data = await response.json();
        return data.response;
    }
}

// Export for use in other files
window.LLMClient = LLMClient;

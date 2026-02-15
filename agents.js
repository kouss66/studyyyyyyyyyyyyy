// Multi-Agent System with Real LLM Integration - FIXED VERSION

class AgentSystem {
    constructor(llmClient) {
        this.llmClient = llmClient;
    }

    // Helper: Extract JSON from LLM response
    extractJSON(text) {
        // Try to find JSON in the response
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
            try {
                return JSON.parse(jsonMatch[0]);
            } catch (e) {
                console.error('JSON parse error:', e);
            }
        }
        
        // Try alternative: look for code blocks
        const codeBlockMatch = text.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
        if (codeBlockMatch) {
            try {
                return JSON.parse(codeBlockMatch[1]);
            } catch (e) {
                console.error('Code block parse error:', e);
            }
        }
        
        return null;
    }

    // Curriculum Agent - Generates learning roadmap
    async runCurriculumAgent(userData) {
        const prompt = `You are a Curriculum Planning Agent. Create a detailed learning roadmap.

Subject: ${userData.subject}
Current Level: ${userData.currentLevel}
Target Level: ${userData.targetLevel}
Goals: ${userData.goals || 'General mastery'}

Create a structured learning plan with 4-6 phases. For each phase provide:
1. Phase name
2. Duration (in weeks)
3. Key topics to cover (3-5 topics)
4. Learning objectives

Respond ONLY with valid JSON in this exact format:
{
  "phases": [
    {
      "name": "Phase 1: Foundations",
      "duration_weeks": 4,
      "topics": ["topic1", "topic2", "topic3"],
      "objectives": "Build strong foundation"
    }
  ],
  "totalWeeks": 24,
  "approach": "Progressive learning approach"
}`;

        try {
            console.log('Curriculum Agent: Calling LLM...');
            const response = await this.llmClient.call(prompt, {
                temperature: 0.7,
                max_tokens: 1500
            });

            console.log('Curriculum Agent: Raw response received');
            const parsed = this.extractJSON(response);
            
            if (parsed && parsed.phases && Array.isArray(parsed.phases)) {
                console.log('Curriculum Agent: Successfully parsed JSON');
                return parsed;
            }
            
            console.warn('Curriculum Agent: Invalid JSON, using fallback');
            return this.getFallbackCurriculum(userData);
        } catch (error) {
            console.error('Curriculum Agent Error:', error);
            return this.getFallbackCurriculum(userData);
        }
    }

    // Time Estimation Agent - Validates feasibility
    async runTimeEstimationAgent(curriculumData, userData) {
        const prompt = `You are a Time Estimation Agent. Validate the study plan's feasibility.

Curriculum Plan:
- Total weeks: ${curriculumData.totalWeeks}
- Phases: ${curriculumData.phases.length}

Student Constraints:
- Hours per week: ${userData.hoursPerWeek}
- Deadline: ${userData.deadline || 'None'}

Calculate and respond ONLY with valid JSON in this exact format:
{
  "totalHours": 240,
  "hoursPerWeek": ${userData.hoursPerWeek},
  "isFeasible": true,
  "paceAnalysis": "Moderate pace",
  "completion": 85,
  "recommendation": "Your recommendation here"
}`;

        try {
            console.log('Time Estimation Agent: Calling LLM...');
            const response = await this.llmClient.call(prompt, {
                temperature: 0.5,
                max_tokens: 800
            });

            console.log('Time Estimation Agent: Raw response received');
            const parsed = this.extractJSON(response);
            
            if (parsed && typeof parsed.totalHours === 'number') {
                console.log('Time Estimation Agent: Successfully parsed JSON');
                return parsed;
            }
            
            console.warn('Time Estimation Agent: Invalid JSON, using fallback');
            return this.getFallbackTimeEstimation(curriculumData, userData);
        } catch (error) {
            console.error('Time Estimation Error:', error);
            return this.getFallbackTimeEstimation(curriculumData, userData);
        }
    }

    // Critic Agent - Reviews and flags issues
    async runCriticAgent(curriculumData, timeData, userData) {
        const prompt = `You are a Critical Review Agent. Analyze the study plan for issues.

Plan Details:
- Subject: ${userData.subject}
- Total weeks: ${curriculumData.totalWeeks}
- Hours/week: ${timeData.hoursPerWeek}
- Feasible: ${timeData.isFeasible}

Review for potential issues and respond ONLY with valid JSON in this exact format:
{
  "issues": ["Issue 1 if any", "Issue 2 if any"],
  "suggestions": ["Suggestion 1", "Suggestion 2"],
  "overallScore": "Excellent",
  "isValidated": true,
  "severity": "low"
}

Be constructive and helpful.`;

        try {
            console.log('Critic Agent: Calling LLM...');
            const response = await this.llmClient.call(prompt, {
                temperature: 0.6,
                max_tokens: 1000
            });

            console.log('Critic Agent: Raw response received');
            const parsed = this.extractJSON(response);
            
            if (parsed && Array.isArray(parsed.issues)) {
                console.log('Critic Agent: Successfully parsed JSON');
                return parsed;
            }
            
            console.warn('Critic Agent: Invalid JSON, using fallback');
            return this.getFallbackCritique(curriculumData, timeData, userData);
        } catch (error) {
            console.error('Critic Agent Error:', error);
            return this.getFallbackCritique(curriculumData, timeData, userData);
        }
    }

    // Fallback methods (when LLM fails)
    getFallbackCurriculum(userData) {
        return {
            phases: [
                {
                    name: `Phase 1: Foundations of ${userData.subject}`,
                    duration_weeks: 4,
                    topics: ['Core concepts', 'Basic terminology', 'Fundamental principles'],
                    objectives: 'Build strong foundation'
                },
                {
                    name: 'Phase 2: Intermediate Skills',
                    duration_weeks: 6,
                    topics: ['Practical applications', 'Problem solving', 'Hands-on practice'],
                    objectives: 'Develop working knowledge'
                },
                {
                    name: 'Phase 3: Advanced Topics',
                    duration_weeks: 8,
                    topics: ['Complex concepts', 'Real-world projects', 'Best practices'],
                    objectives: 'Master advanced techniques'
                },
                {
                    name: 'Phase 4: Mastery & Projects',
                    duration_weeks: 6,
                    topics: ['Portfolio projects', 'Optimization', 'Expert-level work'],
                    objectives: 'Achieve target proficiency'
                }
            ],
            totalWeeks: 24,
            approach: 'Progressive learning with practical focus'
        };
    }

    getFallbackTimeEstimation(curriculumData, userData) {
        const totalHours = curriculumData.totalWeeks * userData.hoursPerWeek;
        const minRequired = 200;
        const isFeasible = totalHours >= minRequired;

        return {
            totalHours,
            hoursPerWeek: userData.hoursPerWeek,
            isFeasible,
            paceAnalysis: userData.hoursPerWeek < 10 ? 'Moderate' : 'Intensive',
            completion: Math.min(Math.round((totalHours / minRequired) * 100), 100),
            recommendation: isFeasible ? 
                'Plan is realistic and achievable' : 
                'Consider extending timeline or increasing weekly hours'
        };
    }

    getFallbackCritique(curriculumData, timeData, userData) {
        const issues = [];
        const suggestions = [];

        if (!timeData.isFeasible) {
            issues.push('Insufficient time allocated for comprehensive learning');
            suggestions.push('Increase weekly study hours or extend the deadline');
        }

        if (timeData.hoursPerWeek > 20) {
            issues.push('Risk of burnout with very intensive pace');
            suggestions.push('Consider reducing to 15-20 hours per week for sustainability');
        }

        if (issues.length === 0) {
            issues.push('No major issues detected');
        }

        if (suggestions.length === 0) {
            suggestions.push('Plan looks well-balanced and achievable');
        }

        return {
            issues,
            suggestions,
            overallScore: timeData.isFeasible ? 'Good' : 'Needs Improvement',
            isValidated: timeData.isFeasible,
            severity: timeData.isFeasible ? 'low' : 'medium'
        };
    }
}

// Export
window.AgentSystem = AgentSystem;

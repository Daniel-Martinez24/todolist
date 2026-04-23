import { GoogleGenAI, Type } from '@google/genai';
import { SmartTaskResponse } from '../types';

export const parseSmartTask = async (input: string): Promise<SmartTaskResponse> => {
  // Initialize the SDK strictly following guidelines
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY, vertexai: true });
  
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Parse the following natural language task into structured data: "${input}"`,
      config: {
        systemInstruction: "You are a helpful assistant that parses natural language task descriptions into structured JSON data. Extract the core task, determine a logical priority (Low, Medium, High), and assign a short 1-2 word category.",
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            text: {
              type: Type.STRING,
              description: 'The core task description, cleaned up.',
            },
            priority: {
              type: Type.STRING,
              description: 'The priority of the task. Must be exactly "Low", "Medium", or "High".',
            },
            category: {
              type: Type.STRING,
              description: 'A short, 1-2 word category for the task (e.g., "Groceries", "Work", "Errands").',
            },
          },
          required: ['text', 'priority', 'category'],
        },
      },
    });

    const jsonStr = response.text.trim();
    const parsed = JSON.parse(jsonStr) as SmartTaskResponse;
    
    // Ensure priority is one of the allowed values, default to Medium if confused
    if (!['Low', 'Medium', 'High'].includes(parsed.priority)) {
        parsed.priority = 'Medium';
    }
    
    return parsed;
  } catch (error) {
    console.error("Error parsing smart task with Gemini:", error);
    throw new Error("Failed to parse task intelligently.");
  }
};

import { GoogleGenAI } from "@google/genai";
import { Product } from '../types';

const apiKey = process.env.API_KEY || '';
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

export const generateProductDescription = async (name: string, category: string): Promise<string> => {
  if (!ai) return "AI services unavailable (Missing API Key).";

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Write a short, professional product description (max 2 sentences) for a product named "${name}" in the category "${category}".`,
    });
    return response.text || "No description generated.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "Failed to generate description.";
  }
};

export const analyzeInventoryHealth = async (products: Product[]): Promise<string> => {
  if (!ai) return "AI services unavailable (Missing API Key).";

  // Create a lightweight summary to send to LLM to avoid token limits with 300+ products
  const lowStock = products.filter(p => p.currentStock <= p.minStock).map(p => p.name);
  const totalValue = products.reduce((acc, p) => acc + (p.currentStock * p.price), 0);
  
  const summary = `
    Total Products: ${products.length}
    Total Value: $${totalValue.toFixed(2)}
    Low Stock Items (${lowStock.length}): ${lowStock.slice(0, 10).join(', ')} ${lowStock.length > 10 ? '...' : ''}
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Analyze this inventory summary and provide 3 brief, actionable bullet points for the warehouse manager to optimize stock levels and efficiency. Focus on risk management.
      
      Data:
      ${summary}`,
    });
    return response.text || "Analysis unavailable.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "Failed to analyze inventory.";
  }
};

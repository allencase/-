import { GoogleGenAI } from "@google/genai";

// Initialize the Gemini client
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Generates a short, warm greeting message based on the recipient's name and occasion.
 */
export const generateGreetingMessage = async (name: string, occasion: string = "通用"): Promise<string> => {
  try {
    const prompt = `
      請為一位名叫「${name}」的人寫一句簡短、溫馨的${occasion}賀詞。
      字數限制在 30 字以內。
      語氣要親切、真誠。
      只要回傳賀詞內容即可，不要有其他引言。
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });

    return response.text?.trim() || `祝 ${name} 天天開心！`;
  } catch (error) {
    console.error("Error generating greeting:", error);
    return `祝 ${name} 事事順心！`; // Fallback
  }
};

/**
 * Generates a background image description based on a simple prompt using Gemini 2.5 Flash Image.
 */
export const generateBackgroundImage = async (description: string): Promise<string | null> => {
  try {
    const prompt = `A beautiful, artistic background image suitable for a greeting card. Theme: ${description}. No text, high quality, soft lighting, abstract or scenic.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            text: prompt,
          },
        ],
      },
      config: {
        imageConfig: {
          aspectRatio: "4:3", // Good for cards
        }
      }
    });

    // Iterate through parts to find the image
    if (response.candidates?.[0]?.content?.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData && part.inlineData.data) {
          const base64EncodeString = part.inlineData.data;
          // Determine mime type, default to png if not specified (though API usually returns jpeg/png)
          const mimeType = part.inlineData.mimeType || 'image/png';
          return `data:${mimeType};base64,${base64EncodeString}`;
        }
      }
    }
    
    return null;
  } catch (error) {
    console.error("Error generating image:", error);
    throw error;
  }
};

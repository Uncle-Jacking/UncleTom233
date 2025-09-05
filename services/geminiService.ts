import { GoogleGenAI, Modality, GenerateContentResponse } from "@google/genai";

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

// The angles for generation, grouped by their source image
const ANGLES_FROM_USER_IMAGE = ['Front view'];
const ANGLES_FROM_GENERATED_FRONT = ['Side view', 'Back view', 'Top-down view', 'Close-up shot'];
const ALL_ANGLES = ['Front view', 'Side view', 'Back view', 'Top-down view', 'Close-up shot'];


// Helper to extract image from a response
const extractImageFromResponse = (response: GenerateContentResponse, angle: string): string => {
    let generatedImage: string | null = null;

    if (response.candidates && response.candidates[0].content.parts) {
        for (const part of response.candidates[0].content.parts) {
            if (part.inlineData) {
                generatedImage = part.inlineData.data;
                break;
            }
        }
    }

    if (!generatedImage) {
        throw new Error(`The model did not return an image for the ${angle}. Please try again.`);
    }
    return generatedImage;
};

export const generateFigurineScene = async (
  imageBase64: string,
  mimeType: string,
  height: string
): Promise<{ angle: string; image: string; }[]> => {
  try {
    const model = 'gemini-2.5-flash-image-preview';
    const basePrompt = `A commercial statue with a size and height of "${height}CM" depicting the characters in the image was created in a realistic style and environment. The small statue was placed on a computer desk. The content on the computer screen is in the shape of a brush. Next to the computer screen is a BANDAI style toy box with the original artwork printed on it.`;

    // --- Step 1: Generate the Front View from the user's uploaded image ---
    const userImagePart = {
      inlineData: {
        data: imageBase64,
        mimeType: mimeType,
      },
    };

    const frontViewAngle = ANGLES_FROM_USER_IMAGE[0];
    const textPartForFrontView = { text: `${basePrompt} The camera angle is a ${frontViewAngle.toLowerCase()}.` };
    
    const frontViewResponse = await ai.models.generateContent({
        model: model,
        contents: { parts: [userImagePart, textPartForFrontView] },
        config: { responseModalities: [Modality.IMAGE, Modality.TEXT] },
    });
    
    const generatedFrontViewBase64 = extractImageFromResponse(frontViewResponse, frontViewAngle);
    const frontViewResult = { angle: frontViewAngle, image: generatedFrontViewBase64 };
    
    if (!generatedFrontViewBase64) {
        throw new Error('Failed to generate the essential Front view image.');
    }
    
    // --- Step 2: Generate other views using the generated Front View image ---
    const generatedImagePart = {
        inlineData: {
            data: generatedFrontViewBase64,
            mimeType: 'image/png', // The API output is PNG
        },
    };

    const frontViewBasedPromises = ANGLES_FROM_GENERATED_FRONT.map(angle => {
      let promptText: string;
      
      const sceneDescription = `The figurine is ${height}CM tall. Place it in the original environment: a computer desk with a BANDAI style toy box nearby, in a realistic commercial photography style.`

      if (angle === 'Close-up shot') {
        promptText = `Generate a close-up shot focusing on the figurine from the provided image. Magnify the view to highlight the details, texture, and craftsmanship of the figurine. The figurine, which is ${height}CM tall, should be the central focus, with the computer desk background softly blurred to create a sense of depth.`;
      } else if (angle === 'Side view') {
        promptText = `Using the figurine character from the provided image, generate a new picture showing its 90-degree side profile. ${sceneDescription}`;
      } else if (angle === 'Back view') {
        promptText = `Using the figurine character from the provided image, generate a new picture showing its back view. ${sceneDescription}`;
      } else if (angle === 'Top-down view') {
        promptText = `${basePrompt} The camera angle is a top-down view, shot directly from above the figurine's head.`;
      }
      else {
        promptText = `${basePrompt} The camera angle is a ${angle.toLowerCase()}.`;
      }
      
      const textPart = { text: promptText };

      return ai.models.generateContent({
        model: model,
        contents: {
          parts: [generatedImagePart, textPart],
        },
        config: {
          responseModalities: [Modality.IMAGE, Modality.TEXT],
        },
      });
    });

    const frontViewBasedResponses = await Promise.all(frontViewBasedPromises);

    const frontViewBasedResults = frontViewBasedResponses.map((response, index) => {
        const angle = ANGLES_FROM_GENERATED_FRONT[index];
        const generatedImage = extractImageFromResponse(response, angle);
        return { angle, image: generatedImage };
    });
    
    // --- Step 3: Combine and return all results in the correct order ---
    const allResults = [frontViewResult, ...frontViewBasedResults];
    allResults.sort((a, b) => ALL_ANGLES.indexOf(a.angle) - ALL_ANGLES.indexOf(b.angle));

    return allResults;

  } catch (error) {
    console.error("Error calling Gemini API:", error);
    if (error instanceof Error) {
        throw new Error(`Failed to generate scenes: ${error.message}`);
    }
    throw new Error("An unknown error occurred while communicating with the API.");
  }
};
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { prompt, action, text } = await req.json();

    if (!process.env.GEMINI_API_KEY) {
      return new NextResponse("Gemini API key not configured", { status: 500 });
    }

    let systemInstruction = "";
    switch (action) {
      case "improve":
        systemInstruction = "You are an expert editor. Improve the writing of the following text, making it clearer and more professional.";
        break;
      case "rewrite":
        systemInstruction = "Rewrite the following text entirely while maintaining its core meaning.";
        break;
      case "grammar":
        systemInstruction = "Fix any grammatical errors in the following text. Only return the corrected text.";
        break;
      case "summarize":
        systemInstruction = "Summarize the following text concisely.";
        break;
      case "translate":
        systemInstruction = "Translate the following text into English if it isn't, or improve it. Only return the translated/improved text.";
        break;
      default:
        systemInstruction = "You are a helpful assistant.";
    }

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: `${systemInstruction}\n\nText: ${text}\n\n${prompt ? `Additional instructions: ${prompt}` : ""}` }
            ]
          }
        ],
        generationConfig: {
          temperature: 0.7,
        }
      })
    });

    if (!response.ok) {
      throw new Error("Failed to call Gemini API");
    }

    const data = await response.json();
    const resultText = data.candidates?.[0]?.content?.parts?.[0]?.text || "";

    return NextResponse.json({ result: resultText });
  } catch (error) {
    console.error("AI Error:", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

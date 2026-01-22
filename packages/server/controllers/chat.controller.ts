import type { Request, Response } from 'express';
import OpenAI from 'openai';

import { getWeather } from './weatherService';
import { calculateMath } from './mathService';
import { convertCurrency } from './financeService';
import { addMessage, getHistory, loadHistory, resetHistory } from './memoryService';
import { ROUTER_PROMPT, MATH_TRANSLATION_PROMPT, SYSTEM_CHAT_PROMPT } from './prompts';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// טען את ההיסטוריה בעת אתחול השרת
loadHistory();

export const chatController = {
  sendMessage: async (req: Request, res: Response) => {
    try {
      const { prompt } = req.body;
      if (!prompt) return res.status(400).json({ error: 'Prompt is required' });

      const lowerPrompt = prompt.toLowerCase();

      // פקודת איפוס
      if (lowerPrompt === "/reset") {
        resetHistory();
        return res.json({ message: "היסטוריית השיחה אופסה. מתחילים שיחה חדשה." });
      }

      // שמירת השאלה בהיסטוריה
      addMessage("user", prompt);

      // ===== SMART ROUTER עם JSON =====
      const classificationRes = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [{ role: 'system', content: ROUTER_PROMPT(prompt) }],
      });

      // Parsing בטוח של JSON
      let routeData: { intent: string; parameters: any; confidence: number } = {
        intent: 'generalChat',
        parameters: {},
        confidence: 0,
      };

      try {
        const raw = classificationRes.choices?.[0]?.message?.content ?? '';
        console.log("Raw LLM Router output:", raw); // הדפסה שביקשת
        routeData = JSON.parse(raw);
      } catch (err) {
        console.warn('Failed to parse router JSON, falling back to generalChat.', err);
      }

      // ===== FORCE WEATHER LOGIC =====
      // אם המשתמש מזכיר "מעיל" או "coat" – נדרוש getWeather
      if (/מעיל|coat/i.test(prompt)) {
        routeData.intent = 'getWeather';
        routeData.parameters = routeData.parameters || {};
        // נסה לחלץ עיר מהמחרוזת
        const cityMatch = prompt.match(/לונדון|פריז|תל אביב/i);
        if (cityMatch) {
          routeData.parameters.city = cityMatch[0];
        }
      }

      // ===== ROUTE HANDLING =====

      // --- getWeather ---
      if (routeData.intent === 'getWeather') {
        let city = routeData.parameters.city ?? '';
        if (!city) return res.json({ message: 'לא ניתן לזהות את העיר מתוך השאלה.' });

        // מיפוי ערים בעברית לאנגלית (גיבוי למקרה שה-LLM החזיר עברית)
        const cityMap: Record<string, string> = {
          'לונדון': 'London',
          'פריז': 'Paris',
          'תל אביב': 'Tel Aviv',
        };

        let processedCity = city.replace(/\?/g, '').trim();

        // הסרת קידומות עבריות (ב, ל, מ) לפני הבדיקה במפה
        // אבל רק אם הן נראות כמו קידומות (למשל לא להוריד 'ל' מ"לונדון")
        if (!cityMap[processedCity]) {
          const stripped = processedCity.replace(/^[בלמ]/, '');
          if (cityMap[stripped]) {
            processedCity = stripped;
          }
        }

        // המרה לאנגלית אם קיים במפה
        processedCity = cityMap[processedCity] ?? processedCity;

        const weatherInfo = await getWeather(processedCity, prompt);
        addMessage("assistant", weatherInfo);
        return res.json({ message: weatherInfo });
      }

      // --- math (Chain-of-Thought) ---
      if (routeData.intent === 'math') {
        try {
          let expression = routeData.parameters.expression ?? '';

          if (!expression && routeData.parameters.question) {
            const question = routeData.parameters.question;

            const translation = await openai.chat.completions.create({
              model: 'gpt-4o-mini',
              messages: [
                {
                  role: 'system',
                  content: MATH_TRANSLATION_PROMPT
                },
                { role: 'user', content: question }
              ]
            });

            expression = String(translation.choices?.[0]?.message?.content ?? '').trim();
            console.log('Math problem:', question);
            console.log('Translated expression:', expression);
          }

          const result = calculateMath(expression);
          addMessage("assistant", result.toString());
          return res.json({ message: `תוצאת החישוב: ${result}` });
        } catch (err) {
          console.error('Math processing error:', err);
          return res.json({ message: 'לא ניתן לחשב את הביטוי המתמטי.' });
        }
      }

      // --- finance ---
      if (routeData.intent === 'finance') {
        const { amount = 1, from, to } = routeData.parameters;
        try {
          const converted = convertCurrency(amount, from);
          addMessage("assistant", converted);
          return res.json({ message: converted });
        } catch {
          return res.json({ message: 'לא ניתן לבצע המרת מטבע.' });
        }
      }

      // --- generalChat עם Persona & Guardrails ---
      const history = getHistory();
      const generalCompletion = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          ...history,
          { role: 'system', content: SYSTEM_CHAT_PROMPT },
          { role: 'user', content: prompt }
        ],
      });

      let message = generalCompletion.choices?.[0]?.message?.content ?? 'No content';

      // בדיקה כפולה ל-Guardrails
      const forbiddenPatterns = [/politics/i, /malware/i, /hack/i];
      if (forbiddenPatterns.some(p => p.test(message))) {
        message = "I cannot process this request: due to safety protocols.";
      }

      addMessage("assistant", message);
      return res.json({ message });

    } catch (error) {
      console.error('CHAT ERROR:', error);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  },
};

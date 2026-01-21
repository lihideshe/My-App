import type { Request, Response } from 'express';
import OpenAI from 'openai';

import { getWeather } from './weatherService';
import { calculateMath, parseMathExpression } from './mathService';
import { getExchangeRate, convertCurrency } from './financeService';
import { addMessage, getHistory, loadHistory, resetHistory } from './memoryService';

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

      // ===== WEATHER =====
      if (
        lowerPrompt.includes('מזג האוויר') ||
        lowerPrompt.includes('weather') ||
        lowerPrompt.includes('כמה חם') ||
        lowerPrompt.includes('כמה קר') ||
        lowerPrompt.includes('מה הטמפרטורה') ||
        lowerPrompt.includes('קר בחוץ') ||
        lowerPrompt.includes('חם בחוץ') ||
        lowerPrompt.includes('temperature')
      ) {
        // ניסיון לזהות עיר מתוך השאלה
        const cityMatch =
          prompt.match(/מזג האוויר\s+(ב)?([א-תa-zA-Z\s]+)/iu) ||
          prompt.match(/weather\s+(in\s+)?([א-תa-zA-Z\s]+)/iu) ||
          prompt.match(/כמה חם\s+(ב)?([א-תa-zA-Z\s]+)/iu) ||
          prompt.match(/כמה קר\s+(ב)?([א-תa-zA-Z\s]+)/iu) ||
          prompt.match(/הטמפרטורה\s+(ב)?([א-תa-zA-Z\s]+)/iu) ||
          prompt.match(/\b(ב|in)\s*([א-תa-zA-Z\s]+)\??\s*$/iu);

        let city = cityMatch ? cityMatch[cityMatch.length - 1].trim() : null;
        if (!city) return res.json({ message: 'לא ניתן לזהות את העיר מתוך השאלה.' });

        // הסרת מילות יחס מיותרות
        city = city.replace(/^[בלמ]\s*/i, '').replace(/\?/g, '').trim();

        const weatherInfo = await getWeather(city);

        addMessage("assistant", weatherInfo);
        return res.json({ message: weatherInfo });
      }

      // ===== MATH =====
      if (lowerPrompt.includes('חשב') || /\d/.test(prompt)) {
        try {
          const expression = parseMathExpression(prompt);
          const result = calculateMath(expression);
          addMessage("assistant", result.toString());
          return res.json({ message: `תוצאת החישוב: ${result}` });
        } catch { }
      }

      // ===== FINANCE =====
      if (
        lowerPrompt.includes('דולר') ||
        lowerPrompt.includes('יורו') ||
        lowerPrompt.includes('usd') ||
        lowerPrompt.includes('eur') ||
        lowerPrompt.includes('פאונד')
      ) {
        try {
          const simpleMatch = prompt.match(/כמה זה (\D+) בש/i);
          if (simpleMatch) {
            const currency = simpleMatch[1].trim();
            const converted = convertCurrency(1, currency);
            addMessage("assistant", converted);
            return res.json({ message: converted });
          }

          const amountMatch = prompt.match(/כמה זה (\d+)\s*(\D+)\s*בש/i);
          if (amountMatch) {
            const amount = Number(amountMatch[1]);
            const currency = amountMatch[2].trim();
            const converted = convertCurrency(amount, currency);
            addMessage("assistant", converted);
            return res.json({ message: converted });
          }

          const codeMatch = prompt.match(/\b(USD|EUR|GBP)\b/i);
          if (codeMatch) {
            const rate = getExchangeRate(codeMatch[1]);
            addMessage("assistant", rate);
            return res.json({ message: rate });
          }
        } catch {
          return res.json({ message: 'לא ניתן לבצע המרת מטבע.' });
        }
      }

      // ===== GENERAL CHAT (Fallback) =====
      const history = getHistory();
      const completion = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: history,
      });

      const message = completion.choices?.[0]?.message?.content ?? 'No content';
      addMessage("assistant", message);
      return res.json({ message });

    } catch (error) {
      console.error('CHAT ERROR:', error);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  },
};

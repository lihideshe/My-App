import type { Request, Response } from 'express';
import OpenAI from 'openai';

import { getWeather } from './weatherService';
import { calculateMath } from './mathService';
import { convertCurrency } from './financeService';
import { addMessage, getHistory, loadHistory, resetHistory } from './memoryService';
import { ROUTER_PROMPT, MATH_TRANSLATION_PROMPT, SYSTEM_CHAT_PROMPT, REVIEW_ANALYZER_PROMPT } from './prompts';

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
                console.log("\n========================================");
                console.log("GPT ROUTER JSON OUTPUT:");
                console.log(raw);
                console.log("========================================\n");
                routeData = JSON.parse(raw.replace(/```json|```/g, '').trim());
            } catch (err) {
                console.warn('Failed to parse router JSON, falling back to generalChat.', err);
            }

            // ===== FORCE WEATHER LOGIC =====
            if (/מעיל|coat/i.test(prompt)) {
                routeData.intent = 'getWeather';
                routeData.parameters = routeData.parameters || {};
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

                const cityMap: Record<string, string> = {
                    'לונדון': 'London',
                    'פריז': 'Paris',
                    'תל אביב': 'Tel Aviv',
                };

                let processedCity = city.replace(/\?/g, '').trim();

                if (!cityMap[processedCity]) {
                    const stripped = processedCity.replace(/^[בלמ]/, '');
                    if (cityMap[stripped]) {
                        processedCity = stripped;
                    }
                }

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
                                { role: 'system', content: MATH_TRANSLATION_PROMPT },
                                { role: 'user', content: question }
                            ]
                        });

                        expression = String(translation.choices?.[0]?.message?.content ?? '').trim();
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
                const { amount = 1, from } = routeData.parameters;
                try {
                    const converted = convertCurrency(amount, from);
                    addMessage("assistant", converted);
                    return res.json({ message: converted });
                } catch {
                    return res.json({ message: 'לא ניתן לבצע המרת מטבע.' });
                }
            }

            // --- analyzeReview ---
            if (routeData.intent === 'analyzeReview') {
                try {
                    const reviewText = routeData.parameters.reviewText ?? prompt;
                    const analysis = await openai.chat.completions.create({
                        model: 'gpt-4o-mini',
                        messages: [
                            { role: 'system', content: REVIEW_ANALYZER_PROMPT },
                            { role: 'user', content: reviewText }
                        ],
                    });

                    const rawJson = analysis.choices?.[0]?.message?.content ?? '';

                    // הדפסת ה-JSON הגולמי לקונסול (כפי שהתבקש בהוראה)
                    console.log("\n========================================");
                    console.log("REVIEW ANALYSIS RAW JSON:");
                    console.log(rawJson);
                    console.log("========================================\n");

                    // ניסיון לפרסר את ה-JSON כדי להציג תשובה יפה בצאט
                    try {
                        let parsed = JSON.parse(rawJson.replace(/```json|```/g, '').trim());

                        // ===== בחינת שפיות (Sanity Check) =====
                        if (parsed.score < 4 && parsed.overall_sentiment === 'Positive') {
                            console.log("SANTITY CHECK: Inconsistency detected (Score < 4 but Positive sentiment). Asking for fix...");

                            const correctionRes = await openai.chat.completions.create({
                                model: 'gpt-4o-mini',
                                messages: [
                                    { role: 'system', content: REVIEW_ANALYZER_PROMPT },
                                    { role: 'user', content: `You detected a Positive sentiment but gave a score of ${parsed.score}. Please fix this inconsistency based on the review: "${reviewText}". The current incorrect JSON is: ${rawJson}. Return ONLY the fixed JSON.` }
                                ],
                            });

                            const fixedRaw = correctionRes.choices?.[0]?.message?.content ?? '';
                            console.log("FIXED JSON FROM LLM:");
                            console.log(fixedRaw);
                            parsed = JSON.parse(fixedRaw.replace(/```json|```/g, '').trim());
                        }

                        const formattedMessage = `
**סיכום הביקורת:** ${parsed.summary}
**סנטימנט כללי:** ${parsed.overall_sentiment}
**ציון:** ${parsed.score}/10

**פירוט היבטים:**
${parsed.aspects.map((a: any) => `- **${a.topic}** (${a.sentiment}): ${a.detail}`).join('\n')}
                        `.trim();

                        addMessage("assistant", formattedMessage);
                        return res.json({ message: formattedMessage });
                    } catch (e) {
                        // אם הפירסור נכשל, נציג את הטקסט הגולמי כגיבוי
                        addMessage("assistant", rawJson);
                        return res.json({ message: rawJson });
                    }
                } catch (err) {
                    console.error('Review analysis error:', err);
                    return res.json({ message: 'לא ניתן לנתח את הביקורת.' });
                }
            }

            // --- generalChat ---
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

            // Guardrails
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

import { existsSync } from "fs";
import { readFileSync, writeFileSync, rmSync } from "fs";

const HISTORY_FILE = "./history.json";

interface Message {
  role: "user" | "assistant";
  content: string;
}

let messages: Message[] = [];

/** טעינת ההיסטוריה מהקובץ בעת אתחול */
export function loadHistory() {
  if (existsSync(HISTORY_FILE)) {
    const fileData = readFileSync(HISTORY_FILE, "utf-8");
    messages = JSON.parse(fileData);
    console.log("ברוך שובך! היסטוריית השיחה נטענה.");
  } else {
    messages = [];
  }
  return messages;
}

/** שמירה של ההיסטוריה לקובץ */
export function saveHistory() {
  try {
    writeFileSync(HISTORY_FILE, JSON.stringify(messages, null, 2), "utf-8");
  } catch (err) {
    console.error("שגיאה בשמירת ההיסטוריה:", err);
  }
}

/** הוספת הודעה חדשה */
export function addMessage(role: "user" | "assistant", content: string) {
  messages.push({ role, content });
  saveHistory(); // שמירה מיד לאחר כל אינטראקציה
}

/** החזרת כל ההיסטוריה לצורך הזרקה ל-LLM */
export function getHistory(): Message[] {
  return messages;
}

/** איפוס היסטוריה */
export function resetHistory() {
  messages = [];
  try {
    rmSync(HISTORY_FILE);
  } catch {}
  console.log("היסטוריית השיחה אופסה.");
}

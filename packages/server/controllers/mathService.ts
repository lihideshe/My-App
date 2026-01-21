export function calculateMath(expression: string): number {
  // אבטחה בסיסית – רק מספרים ואופרטורים
  if (!/^[0-9+\-*/().\s]+$/.test(expression)) {
    throw new Error('Invalid math expression');
  }

  // חישוב דטרמיניסטי
  // eslint-disable-next-line no-new-func
  return Function(`"use strict"; return (${expression})`)();
}
export function parseMathExpression(text: string): string {
  return text
    .replace(/כמה זה|חשב|=?/g, '')
    .replace(/ועוד/g, '+')
    .replace(/פלוס/g, '+')
    .replace(/פחות/g, '-')
    .replace(/מינוס/g, '-')
    .replace(/כפול/g, '*')
    .replace(/לחלק|חלקי/g, '/')
    .replace(/[^0-9+\-*/().\s]/g, '')
    .trim();
}

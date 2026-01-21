import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import router from './routes';

console.log(
  'OPENAI KEY:',
  process.env.OPENAI_API_KEY
    ? process.env.OPENAI_API_KEY.slice(0, 12) + '...'
    : 'MISSING'
);

console.log(
  'DATABASE_URL:',
  process.env.DATABASE_URL
    ? process.env.DATABASE_URL.slice(0, 18) + '...'
    : 'MISSING'
);

const app = express();

app.use(cors());
app.use(express.json());
app.use('/api', router);

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});

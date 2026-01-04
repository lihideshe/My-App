import express,{Router}  from 'express'
import dotenv from 'dotenv'; 
import router from './routes'; 

dotenv.config();

// const client = new OpenAI({ 
//     apiKey: process.env.OPEN_API_KEY
// }); 

const app = express();
app.use(express.json());  
app.use(router); 

const port = process.env.PORT || 3000;

app.listen(port, () => {
   console.log(`Server is running on http://localhost:${port}`);
});

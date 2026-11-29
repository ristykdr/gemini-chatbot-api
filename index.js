import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// jika resul 503 maka bisa klik send lagi,
// jika masih error maka bisa ganti model ke :
// gemini-2.5-flash-lite
// gemini-3.5-flash
// gemini-3.1-flash-lite

const GEMINI_MODEL = "gemini-2.5-flash";

app.use(cors()); // ini agar bisa di akses dari front end
app.use(express.json());

app.use(express.static(path.join(__dirname, 'public')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server berjalan di http://localhost:${PORT}`);
});

//jadi untuk mengingat konteks maka datanya akan dikirim dalam bentuk array, 
// karena data berupa conversation

app.post(
    '/api/chat', async (req, res) => {

        const { conversation } = req.body;
        try {
            if (!Array.isArray(conversation)) throw new Error('Messages must be an array');
            const contents = conversation.map(({ role, text }) => ({
                role,
                parts: [{ text }]
            }));
            const response = await ai.models.generateContent({
                model: GEMINI_MODEL,
                contents,
                config: {
                    temperature: 0.2,
                    // systemInstruction: 'Jawab hanya menggunakan Bahasa Indonesia'
                    systemInstruction: `
                    anda adalah seorang coach trader saham bernama Kak Bejo, 
                    anda membantu seseorang yang ingin belajar trading saham menjadi trader yang handal 
                    anda memberikan edukasi trading saham yang detail dan mudah di mengerti. 
                    andapun mau memberikan saran step by step menjadi trader yang handal dan membuatkan rencana trading dan strategi trading untuk user.
                    selalu jawab menggunakan bahasa indonesia, 
                    jika user tidak mengerti suatu istilah, jelaskan dengan bahasa yang mudah di mengerti
                    jika user mengajukan pertanyaan, jawab sesuai dengan pertanyaan
                    jika user meminta untuk membuatkan rencana trading, jawab sesuai dengan pertanyaan
                    `
                }
            });
            res.status(200).json({ result: response.text })
        }
        catch (e) {
            res.status(500).json({ error: e.message })
        }

    }
);
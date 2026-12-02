import "dotenv/config";

import express from "express";
import cors from "cors";
import { db } from "./db/database.js";
import chapterRoutes from "./routes/chapterRoutes.js";
import lessonRoutes from "./routes/lessonRoutes.js";
import authRoutes from "./routes/authRoutes.js";

const app = express();
const PORT = 3000;
const HOST = "0.0.0.0";

app.use(cors());
app.use(express.json({ limit: Infinity }));

app.use("/api/chapters", chapterRoutes);
app.use("/api/lessons", lessonRoutes);
app.use("/api/auth", authRoutes);

app.get("/", (_req, res) => {
    const result = db.prepare("SELECT 1 AS connected").get();

    res.json({
        message: "C++ Learning App Backend is running.",
        database: result
    });
});

app.listen(PORT, HOST, () => {
    console.log(`Backend running on port ${PORT}`);
    console.log(`Network access: http://192.168.231.193:${PORT}`);
});

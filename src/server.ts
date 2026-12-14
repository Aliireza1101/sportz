import "reflect-metadata";
import express from "express";
import matchesRouter from "./routes/matches.js";
import homeRouter from "./routes/home.js";

const app = express();
const PORT = process.env.PORT ?? 3000;

app.use(express.json());

app.get("/", homeRouter);
app.use("/matches", matchesRouter);

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});

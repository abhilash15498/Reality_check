# ⬡ Reality Check – AI Idea Validator

Stop dreaming. Start validating. Reality Check is a sleek, AI-powered web application that analyzes your startup or business ideas, providing deep market insights, competitor analysis, and a structured launch roadmap—all delivered with absolute brutal honesty.

![Reality Check Preview](https://via.placeholder.com/800x400.png?text=Reality+Check+UI) <!-- Update this with an actual screenshot -->

## ✨ Features

- **Brutally Honest AI Analysis**: Uses the advanced Groq Llama 3.1 model to dissect your idea's potential.
- **Data-Driven Feedback**: Returns a Viability Score, Market Demand metrics, Competitor Breakdown, and Monetization strategies.
- **Phased Kickstart Roadmap**: Provides a 4-phase, actionable roadmap (Validate → Build MVP → Launch → Scale) specifically tailored to your idea.
- **ChatGPT-Style History Sidebar**: All your tested ideas are automatically saved in a sleek local sidebar for instant switching and review.
- **Roast Mode 🔥**: Toggle "Roast Mode" to let the AI absolutely destroy your idea with witty, savage sarcasm before giving you real advice.
- **Zero Dependencies**: Pure vanilla HTML/CSS/JS frontend and a lightweight Node.js backend using strictly built-in modules.

## 🚀 Tech Stack

- **Frontend**: Vanilla HTML5, CSS3 (Custom Variables, Flexbox/Grid), Vanilla JavaScript (ES6+).
- **Backend**: Node.js (Built-in `http`, `fs`, `path` modules).
- **AI Engine**: Groq API (`llama-3.1-8b-instant`).
- **Database**: `localStorage` (Zero configuration, infinitely scalable for local users).

## 🛠️ Local Installation

Since Reality Check has zero external NPM dependencies, getting it running takes literally 10 seconds.

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/reality-check.git
   cd reality-check
   ```

2. **Configure your Environment**
   Rename `.env.example` to `.env` and add your completely free Groq API key:
   ```bash
   GROQ_API_KEY=your_key_here
   ```

3. **Start the Server**
   ```bash
   node server.js
   ```
   *(Alternatively, run `npm start`)*

4. Open your browser and go to `http://localhost:3000`

## 🌍 Deployment

Ready to share it with the world? Reality Check is optimized for platforms like **Render**, **Railway**, or **Heroku**.

1. Create a New Web Service connected to this repository.
2. Leave the **Build Command** blank (no dependencies to install!).
3. Set the **Start Command** to `npm start`.
4. Add your `GROQ_API_KEY` to the Environment Variables settings.
5. Deploy.

## 📄 License
This project is open-source and available under the MIT License.

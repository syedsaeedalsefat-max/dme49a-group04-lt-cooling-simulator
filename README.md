# DME49A Group 04 — LT Cooling Simulator & Analytical Calculation Dashboard

**Course:** DME49A — Diploma in Marine Engineering  
**Project Title:** Structural Integrity Review of a Low-Temperature (LT) Central Cooling-Water Pump Support Bracket  
**Equipment:** LT Central Cooling-Water Pump  
**Team:**  
- **S1:** Iftekhar Alam Ifti  
- **S2:** Izzat Mustaqim Bin Mohd Radhi  
- **S3:** Jeevathashan A/L Muralli  

---

## Tech Stack
- **Vite 6** + **React 18** + **TypeScript**
- **Tailwind CSS** (Marine HVAC & Chilled Water theme)
- **Three.js** via `@react-three/fiber` and `@react-three/drei`
- **Recharts** & **lucide-react**
- Client-side `localStorage` persistence (`dme49a_g04_*`)

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Start local development server
npm run dev

# 3. Type-check and build for production
npm run build
```

## Deployment
`vite.config.ts` is configured with `base: './'`, so the generated `dist/` folder can be deployed directly to Vercel, Netlify, or GitHub Pages (root or subpath) without additional configuration.
